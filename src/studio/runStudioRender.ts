import { preparePdf } from "./pdfRender";
import type { Recording } from "../core/src";
import type { EditorActorRef } from "../core/src/useNextEditor";
import type { NextEditorActions } from "../contexts/NextEditorContext";
import type { WorkspaceActions } from "../stores/workspaceActions";
import type { RuntimePanelStoreInstance } from "../stores/runtimePanelStore";
import {
  DEFAULT_PREVIEW_STATE,
  openedSlidePreviewState,
  type SlidesStoreInstance,
} from "../stores/slidesStore";
import type { WhiteboardStoreInstance } from "../stores/whiteboardStore";
import { EMPTY_WHITEBOARD_SCENE } from "../core/src/whiteboard";
import { OGG_OPUS_MIME } from "../core/src/utils/oggOpus";
import { loadWhiteboardPanel } from "../components/whiteboardPanelLoader";
import { buildRecordingFiles } from "../storage/recordingExport";
import type { WorkspaceProject } from "../types/workspace";
import { collectWorkspaceFolders } from "../types/workspacePaths";
import { createWorkspaceFile } from "../starters/shared";
import { workspacePathFromMonacoModelUri } from "../monaco";
import { extractRenderSemantics, type RenderSemantics } from "./compare";
import { StudioActionError, waitForVisibleDocument, waitUntil } from "./async";
import { createStudioDriver, type StudioDriverDeps, type StudioPageReading } from "./driver";
import { sha256Hex, sha256HexOfJson, hashWorkspaceFiles } from "./hash";
import { runtimeDockStartsCollapsed } from "./plan";
import type { StudioPlan, StudioRuntimeMode } from "./plan";
import { performPlan } from "./performer";
import { runArtifactChecks } from "./qa";
import type { ActionEndObservation } from "./qaCapture";
import { planRunsOffWallClock } from "./qaPreview";
import {
  REAL_RENDER_CLOCK,
  createVirtualRenderClock,
  type RenderClock,
  type RenderClockKind,
  type RenderSpeed,
} from "./renderClock";
import { encodeWavToOggOpus } from "./tts/opus";
import { decodeWavPcm16 } from "./tts/wav";
import {
  computeTimingStats,
  renderOutcomeOf,
  timingGateCheck,
  type ActionReceipt,
  type StudioBuildManifest,
  type StudioCheckResult,
  type StudioRenderReport,
} from "./report";

/**
 * One end-to-end studio render (docs/agent-lesson-production.md §4.1): pin the
 * workspace, start a narrated take or a silent test, perform the
 * compiled plan, finalize the recording, attach captions, encode
 * the bundle, and run the mechanical QA gates. Fails closed: any perform or
 * gate failure stops the performance, keeps the diagnostic report, and never
 * yields a downloadable lesson bundle. An advisory check only warns.
 */

export interface StudioRunDeps {
  actor: EditorActorRef;
  nextEditor: Pick<
    NextEditorActions,
    | "startRecording"
    | "stopRecording"
    | "clearRecording"
    | "addCaptionTrack"
    | "setChapters"
    | "handleWorkspaceEvent"
    | "handleRuntimeEvent"
    | "handleSlideEvent"
    | "handleWhiteboardEvent"
    | "handlePreviewEvent"
  >;
  getEditor: StudioDriverDeps["getEditor"];
  workspace: Pick<
    WorkspaceActions,
    "getFile" | "getProject" | "setActiveFilePath" | "loadProject" | "startSidebarCollapsed"
  >;
  runtimePanelStore: RuntimePanelStoreInstance;
  slidesStore: SlidesStoreInstance;
  whiteboardStore: WhiteboardStoreInstance;
  nodeRuntime: StudioDriverDeps["nodeRuntime"];
  preview: StudioDriverDeps["preview"];
  onProgress?: (receipt: ActionReceipt) => void;
  onPhase?: (phase: string) => void;
}

export type StudioRunArtifacts = {
  neBlob: Blob;
  /** The finalized in-memory recording — the draft-upload flow consumes it. */
  recording: Recording;
} & ({ audioBlob: Blob; audioFileName: string } | { audioBlob?: never; audioFileName?: never });

export interface StudioRunResult {
  report: StudioRenderReport;
  manifest: StudioBuildManifest;
  semantics: RenderSemantics | null;
  /** Present only when the render passed every gate. */
  artifacts: StudioRunArtifacts | null;
}

function workspaceProjectFromPlan(plan: StudioPlan): WorkspaceProject {
  const files = Object.fromEntries(
    Object.entries(plan.workspace.files).map(([path, content]) => [
      path,
      createWorkspaceFile(path, content),
    ]),
  );
  return {
    id: `studio-${plan.lesson.slug}`,
    name: plan.workspace.name,
    lessonType: plan.workspace.lessonType,
    entryFilePath: plan.workspace.entryFilePath,
    folders: collectWorkspaceFolders(Object.keys(files)),
    files,
  };
}

/**
 * The phase a render reports while it holds the performance for a hidden tab.
 * Exported so the studio UI can map it to an instruction; the rule itself
 * (when to wait, and for what) lives in runStudioRender.
 */
export const WAITING_FOR_VISIBLE_TAB_PHASE = "waiting-for-visible-tab";

const PREPARE_TIMEOUT_MS = 15_000;
const RECORDING_START_TIMEOUT_MS = 8_000;
const FINALIZE_GRACE_MS = 10_000;
/** Max drift tolerated between the narration audio and the plan's pinned duration. */
const AUDIO_DURATION_TOLERANCE_MS = 1_500;
// How long the whiteboard stays open before the clock starts, for Excalidraw to
// mount once, and the longest that warm-up then waits for its font.
const WHITEBOARD_WARM_UP_MS = 400;
const WHITEBOARD_FONT_WAIT_MS = 2_000;

export type StudioRenderOptions = {
  pdfSource?: import("../core/src/pdf").PdfDocument;
  /**
   * Optional opt-in screen capture, pre-acquired in the "Start render" click
   * handler (`getDisplayMedia` needs transient user activation). The recorder
   * machine owns this stream: it mixes tab audio (the narration playing in the
   * tab), records the performance to a standalone video, and delivers it via
   * `onScreenRecordingReady` → `saveScreenRecordingLocally`. The video never
   * enters the `Recording`, the `.ne` bundle, or any publish path.
   */
  screenStream?: MediaStream;
  /**
   * When the caller's render began, if earlier than this call — the studio
   * synthesizes and compiles narration first, and the report's start time and
   * wall duration should cover that too. Defaults to now.
   */
  startedAt?: { iso: string; performanceNowMs: number };
  /**
   * "full" asks for the render to run off the wall clock when it can
   * (renderClockFor); "real", the default, performs the lesson in real time.
   */
  speed?: RenderSpeed;
} & (
  | {
      noAudio?: false;
      /** The in-page Director synthesized these bytes. The plan's audioPath is never fetched. */
      narration: { blob: Blob; bytes: Uint8Array; audioSha256: string };
    }
  | { noAudio: true; narration?: null }
);

/**
 * The clock a render performs on (renderClock.ts). Virtual only when every
 * condition holds: full speed was asked for; nothing in the plan waits on a
 * live preview, a booting runtime or a network run (planRunsOffWallClock); no
 * screen stream records the tab, which is a real-time video; and the camera
 * is off, since a camera records in real time against the take's start.
 */
export function renderClockFor(input: {
  plan: StudioPlan;
  runtimeMode: StudioRuntimeMode;
  speed: RenderSpeed;
  recordsScreen: boolean;
  cameraOn: boolean;
}): RenderClockKind {
  return input.speed === "full" &&
    !input.recordsScreen &&
    !input.cameraOn &&
    planRunsOffWallClock(input.plan, input.runtimeMode)
    ? "virtual"
    : "real";
}

/** How long a PCM16 WAV plays: its sample count over its sample rate. */
function wavDurationMs(bytes: Uint8Array): number {
  const { pcm, sampleRate } = decodeWavPcm16(bytes);
  return (pcm.length / sampleRate) * 1000;
}

export async function runStudioRender(
  plan: StudioPlan,
  runtimeMode: StudioRuntimeMode,
  deps: StudioRunDeps,
  options: StudioRenderOptions,
): Promise<StudioRunResult> {
  const startedAtIso = options.startedAt?.iso ?? new Date().toISOString();
  const wallStart = options.startedAt?.performanceNowMs ?? performance.now();
  const abortController = new AbortController();
  const signal = abortController.signal;
  const receipts: ActionReceipt[] = [];
  const errors: string[] = [];
  const phase = (name: string) => deps.onPhase?.(name);
  // The page's clock until the take chooses one.
  let renderClock: RenderClock = REAL_RENDER_CLOCK;
  // What the report and manifest name as the render's clock: none until the
  // take has started, since a render that fails before then performed nothing
  // on any clock.
  let performedOn: RenderClockKind | null = null;

  let audioHash: string | null = options.noAudio ? null : "unfetched";
  // Hashed once: the plan embeds slides and word-level captions, and both the
  // manifest and the repeatability semantics carry this hash.
  const planHash = await sha256HexOfJson(plan);

  // Ownership of an opt-in screen-capture stream passes to the recorder machine
  // at startRecording; until then, any early failure here must release it so the
  // browser's capture indicator clears. After handoff the machine stops it.
  let screenHandedOff = false;
  const releaseUnusedScreenStream = () => {
    if (screenHandedOff || !options.screenStream) return;
    for (const track of options.screenStream.getTracks()) {
      try {
        track.stop();
      } catch {
        // Track may already have ended (user hit "Stop sharing"); ignore.
      }
    }
  };

  const failedResult = async (message: string): Promise<StudioRunResult> => {
    releaseUnusedScreenStream();
    errors.push(message);
    return {
      report: {
        outcome: "failed",
        noAudio: options.noAudio || undefined,
        planSlug: plan.lesson.slug,
        runtimeMode,
        clock: performedOn,
        startedAtIso,
        wallDurationMs: Math.round(performance.now() - wallStart),
        recordingDurationMs: null,
        receipts,
        timing: computeTimingStats(receipts, plan.dependencies),
        checks: [],
        errors,
      },
      manifest: await baseManifest(plan, runtimeMode, performedOn, audioHash, planHash, null),
      semantics: null,
      artifacts: null,
    };
  };

  // ---- Preflight -----------------------------------------------------------
  phase("preflight");
  if (options.noAudio && options.screenStream) {
    return failedResult("A silent test render cannot record the screen.");
  }
  // No session check: a live Playground render works signed out, because the
  // proxies serve signed-out callers too.
  if (plan.runtime.kind === "webcontainer" && runtimeMode !== "live") {
    return failedResult('Studio renders of a Node.js lesson require runtime mode "live"');
  }

  if (plan.runtime.kind === "webcontainer") {
    const metadata = deps.nodeRuntime.getMetadata();
    if (!metadata.isSupported) {
      return failedResult(
        "Studio renders of a Node.js lesson require a supported, cross-origin-isolated desktop browser",
      );
    }

    phase("prepare-runtime-contract");
    const runtime = plan.runtime;
    const actions = deps.nodeRuntime.getActions();
    actions.resetRuntime();
    actions.configureRuntime({
      environmentVariables: runtime.environment,
      runnerConfig: {
        enabled: true,
        runOnStartup: false,
        runOnFileSave: false,
        initCommand: runtime.initCommand,
        runCommand: runtime.runCommand,
      },
    });

    try {
      await waitUntil(
        () => {
          const current = deps.nodeRuntime.getMetadata();
          return (
            current.runnerConfig.enabled === true &&
            current.runnerConfig.runOnStartup === false &&
            current.runnerConfig.runOnFileSave === false &&
            current.runnerConfig.initCommand === runtime.initCommand &&
            current.runnerConfig.runCommand === runtime.runCommand &&
            Object.keys(current.environmentVariables).length ===
              Object.keys(runtime.environment).length &&
            Object.entries(runtime.environment).every(
              ([key, value]) => current.environmentVariables[key] === value,
            )
          );
        },
        {
          timeoutMs: 2_000,
          signal,
          description: "the pinned Node.js runtime runner contract to apply",
        },
      );
    } catch (error) {
      return failedResult(error instanceof Error ? error.message : String(error));
    }
  }

  if (!options.noAudio) audioHash = options.narration.audioSha256;

  // ---- Hold for a visible tab ------------------------------------------------
  // A first render synthesizes narration for minutes, so by now the studio tab
  // is often in the background. Chrome runs no animation frames — so no style,
  // layout or paint — in a hidden page, and from here on the render depends on
  // them: the slide warm-up below exists to pay first-paint cost before the
  // clock starts, the preview's rrweb recorder flushes on the next frame, and
  // the editor and whiteboard paint on frames. A silent hidden tab also gets
  // its chained timers throttled to one wake-up a minute. Nothing is recorded
  // or timed while holding, so the timing gate is unaffected; only the
  // report's wall duration grows. Event-driven, so the wait itself is not
  // throttled.
  const holdForVisibleTab = async (): Promise<string | null> => {
    if (document.visibilityState !== "hidden") return null;
    phase(WAITING_FOR_VISIBLE_TAB_PHASE);
    try {
      await waitForVisibleDocument(signal);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };
  const heldBeforePrepare = await holdForVisibleTab();
  if (heldBeforePrepare !== null) return failedResult(heldBeforePrepare);

  // ---- Pin the workspace + surface assets ----------------------------------
  phase("prepare-workspace");
  if (plan.actions.some((action) => action.type === "whiteboard.apply")) {
    phase("prepare-whiteboard");
    try {
      await loadWhiteboardPanel();
    } catch (error) {
      return failedResult(
        `Whiteboard preload failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  let pdfSource = options.pdfSource;
  if (plan.pdf && !pdfSource) {
    try {
      pdfSource = await preparePdf(plan);
    } catch (error) {
      return failedResult(
        `PDF preload failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  deps.nextEditor.clearRecording();
  deps.preview.close();
  deps.workspace.loadProject(workspaceProjectFromPlan(plan), plan.workspace.entryFilePath);
  // Slides/whiteboard start from a clean, closed state holding exactly the
  // plan's pinned assets — repeat renders must not inherit the previous run's.
  deps.slidesStore.trigger.setSlides({
    slides: plan.slides.map((slide, index) => ({
      id: slide.id,
      content: slide.content,
      contentType: slide.contentType,
      name: slide.name,
      order: index,
    })),
  });
  // Warm every deck-sourced slide once before the recording clock starts:
  // google-svg content embeds font data whose first paint is expensive, and
  // that jank would otherwise delay the actions scheduled right after a
  // slide.show/slide.close during the performance (timing-gate drift).
  for (const slide of plan.slides) {
    if (slide.contentType !== "google-svg") continue;
    deps.slidesStore.trigger.setPreviewState({
      previewState: openedSlidePreviewState(slide.id),
    });
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  deps.slidesStore.trigger.setPreviewState({
    previewState: { ...DEFAULT_PREVIEW_STATE },
  });
  // Warm the whiteboard the same way. Its chunk is loaded above, but the first
  // time the board opens Excalidraw still has to start and fetch its
  // hand-drawn font, which took the first few hundred milliseconds of the
  // lesson's first drawing: the box the narration was introducing popped in
  // half drawn, and its label was measured in a fallback font.
  if (plan.whiteboardAssets.length > 0) {
    deps.whiteboardStore.trigger.setScene({
      scene: { ...EMPTY_WHITEBOARD_SCENE, isOpen: true },
    });
    await new Promise((resolve) => setTimeout(resolve, WHITEBOARD_WARM_UP_MS));
    await Promise.race([
      document.fonts?.ready,
      new Promise((resolve) => setTimeout(resolve, WHITEBOARD_FONT_WAIT_MS)),
    ]);
  }
  deps.whiteboardStore.trigger.setScene({ scene: EMPTY_WHITEBOARD_SCENE });
  // The runner dock is stage furniture too. Pinning it here rather than with a
  // scheduled action means a lesson that starts shut is already shut in frame
  // one, instead of visibly closing a few hundred milliseconds in — and a
  // repeat render cannot inherit the previous one's dock.
  deps.runtimePanelStore.trigger.setIsCollapsed({
    collapsed: runtimeDockStartsCollapsed(plan.runtime),
  });
  // Same reasoning for the file explorer, and the same timing: set before the
  // clock starts, so it is shut in frame one and the recording's initial
  // workspace snapshot carries it to every viewer.
  deps.workspace.startSidebarCollapsed(plan.workspace.sidebarStartsCollapsed);
  try {
    await waitUntil(
      () => {
        const project = deps.workspace.getProject();
        if (project.id !== `studio-${plan.lesson.slug}`) {
          return false;
        }
        const model = deps.getEditor()?.getModel();
        return (
          !!model &&
          workspacePathFromMonacoModelUri(model.uri) === plan.workspace.entryFilePath &&
          deps.preview.getState() === null
        );
      },
      {
        timeoutMs: PREPARE_TIMEOUT_MS,
        signal,
        description: "the pinned workspace to load into the editor",
      },
    );
  } catch (error) {
    return failedResult(error instanceof Error ? error.message : String(error));
  }

  // The tab may have been hidden again during preparation; the check is free
  // when it is still in front.
  const heldBeforeRecording = await holdForVisibleTab();
  if (heldBeforeRecording !== null) return failedResult(heldBeforeRecording);

  // ---- Start recording ----------------------------------------------------
  phase("start-recording");
  const clockKind = renderClockFor({
    plan,
    runtimeMode,
    speed: options.speed ?? "real",
    recordsScreen: options.screenStream !== undefined,
    // Test takes turn off the camera and microphone regardless of user defaults.
    cameraOn:
      !options.noAudio && deps.actor.getSnapshot().context.defaultEnableCameraRecording === true,
  });
  // A virtual take keeps the narration but does not play it (nothing would
  // end it in time), so its length is read from the WAV itself — not copied
  // from the plan, or the mismatch check below would pass by construction.
  let keptNarrationMs: number | undefined;
  if (clockKind === "virtual") {
    try {
      if (!options.noAudio) keptNarrationMs = wavDurationMs(options.narration.bytes);
    } catch (error) {
      return failedResult(
        `The narration could not be read for a full-speed render: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    renderClock = createVirtualRenderClock();
  }
  // From here the recorder machine owns any screenStream (it stops the tracks on
  // the recording-state exit that every finalize path — pass or fail — takes).
  screenHandedOff = true;
  if (options.noAudio) {
    deps.nextEditor.startRecording({
      timeSource: renderClock,
      skipMicrophone: true,
      enableCamera: false,
    });
  } else {
    const audioBlob = options.narration.blob;
    deps.nextEditor.startRecording(
      keptNarrationMs === undefined
        ? { audioBlob, screenStream: options.screenStream }
        : { audioBlob, timeSource: renderClock, externalAudioDurationMs: keptNarrationMs },
    );
  }
  try {
    await waitUntil(
      () => {
        const snapshot = deps.actor.getSnapshot();
        if (snapshot.context.error) {
          if (options.noAudio)
            throw new StudioActionError(`Recording did not start: ${snapshot.context.error}`);
          throw new StudioActionError(
            `Recording did not start: ${snapshot.context.error} (browser autoplay policy blocks unattended audio unless the run is started from a click or the browser allows autoplay)`,
          );
        }
        return (
          snapshot.matches("recording") &&
          snapshot.context.session !== null &&
          (options.noAudio || snapshot.context.audio.externalDurationMs !== null)
        );
      },
      {
        timeoutMs: RECORDING_START_TIMEOUT_MS,
        signal,
        description: options.noAudio
          ? "the silent test recording to start"
          : "the recorder to start with external narration",
      },
    );
  } catch (error) {
    return failedResult(error instanceof Error ? error.message : String(error));
  }

  performedOn = renderClock.kind;
  const startSnapshot = deps.actor.getSnapshot();
  const sessionStartPerf = startSnapshot.context.session!.startedAtPerf;
  const takeDurationMs = options.noAudio
    ? plan.narration.expectedDurationMs
    : startSnapshot.context.audio.externalDurationMs!;
  if (
    !options.noAudio &&
    Math.abs(takeDurationMs - plan.narration.expectedDurationMs) > AUDIO_DURATION_TOLERANCE_MS
  ) {
    abortController.abort();
    await deps.nextEditor.stopRecording();
    return failedResult(
      `Narration duration mismatch: fetched audio is ${Math.round(takeDurationMs)}ms, plan pins ${plan.narration.expectedDurationMs}ms — wrong or stale audio asset`,
    );
  }

  // The take's session started on the render's clock (START_RECORDING.timeSource),
  // so receipts and recorded tracks share one origin and one time.
  const clock = { nowMs: () => renderClock.perfNow() - sessionStartPerf };

  // ---- Perform -------------------------------------------------------------
  phase("perform");
  const driver = createStudioDriver({
    sessionStartPerf,
    getEditor: deps.getEditor,
    workspace: deps.workspace,
    notifyWorkspaceEvent: () => deps.nextEditor.handleWorkspaceEvent(),
    notifyRuntimeEvent: () => deps.nextEditor.handleRuntimeEvent(),
    runtimePanelStore: deps.runtimePanelStore,
    slidesStore: deps.slidesStore,
    whiteboardStore: deps.whiteboardStore,
    pdfActor: deps.actor,
    pdfSource,
    notifySlideEvent: (event) => deps.nextEditor.handleSlideEvent(event),
    notifyWhiteboardEvent: (event) => deps.nextEditor.handleWhiteboardEvent(event),
    notifyPreviewEvent: (event) => deps.nextEditor.handlePreviewEvent(event),
    runtimeMode,
    runtime: plan.runtime,
    planSeed: plan.seed,
    whiteboardAssets: plan.whiteboardAssets,
    nodeRuntime: deps.nodeRuntime,
    preview: deps.preview,
    signal,
    clock: renderClock,
  });

  // What each action left on the page, read the moment it ended, and the
  // page read once more right before the take stops: the capture checks
  // compare the recording with these. Reading is synchronous and read-only,
  // so it moves nothing the recorder stamps.
  const actionEnds: ActionEndObservation[] = [];
  let endOfTake: StudioPageReading | null = null;
  // The checks these feed only warn, so a reading that throws must not fail
  // the action or the render: it is left out, and the checks say so.
  const readOrNull = <T>(read: () => T): T | null => {
    try {
      return read();
    } catch {
      return null;
    }
  };

  const performOutcome = await performPlan({
    plan,
    driver,
    clock,
    renderClock,
    signal,
    abort: (reason) => {
      errors.push(reason);
      abortController.abort(reason);
    },
    onProgress: (receipt) => {
      receipts.push(receipt);
      deps.onProgress?.(receipt);
    },
    onActionEnd: (receipt) => {
      const reading = readOrNull(driver.readActionEnd);
      if (reading) {
        actionEnds.push({
          actionId: receipt.actionId,
          endedAtMs: receipt.endedAtMs ?? clock.nowMs(),
          reading,
        });
      }
    },
  });

  // onProgress delivered receipts as they landed, so a background
  // runtime.start's sits after the actions that ran during its install; the
  // report and the repeatability semantics take the Performer's plan order.
  receipts.splice(0, receipts.length, ...performOutcome.receipts);

  // ---- Finalize ------------------------------------------------------------
  phase("finalize");
  const stopManually = options.noAudio || renderClock.kind === "virtual";
  if (performOutcome.status === "failed") {
    // Fail closed: stop audio + performance immediately, keep diagnostics only.
    try {
      await deps.nextEditor.stopRecording();
    } catch {
      // The machine may already have left `recording` via an audio error.
    }
  } else if (stopManually) {
    // No narration plays to end the take. Preserve the full caption timeline
    // and the recording tail even on a real-time test run.
    // A fresh signal, as for finalize: nothing cancels a performance that has
    // completed, and the take must be stopped either way.
    await renderClock.sleep(
      Math.max(0, takeDurationMs - clock.nowMs()),
      new AbortController().signal,
    );
    endOfTake = readOrNull(driver.readPage);
    try {
      await deps.nextEditor.stopRecording();
    } catch {
      // Finalize below reports a take that did not stop.
    }
  } else {
    // The narration stops a real take on its own; the render does nothing
    // more on the page from here, so this is its last state.
    endOfTake = readOrNull(driver.readPage);
  }

  // Only a real-time narrated take can still be playing at this point.
  const remainingMs = stopManually ? 0 : Math.max(0, takeDurationMs - clock.nowMs());
  try {
    // Deliberately not the perform signal: finalize must still be awaited (and
    // diagnostics collected) after a failed performance aborted that signal.
    await waitUntil(
      () => {
        const snapshot = deps.actor.getSnapshot();
        return !snapshot.matches("recording") && snapshot.context.recording !== null;
      },
      {
        timeoutMs: remainingMs + FINALIZE_GRACE_MS,
        signal: new AbortController().signal,
        description: "the recording to finalize",
        intervalMs: 50,
      },
    );
  } catch (error) {
    return failedResult(error instanceof Error ? error.message : String(error));
  }

  if (performOutcome.status === "failed") {
    const failed = await failedResult(performOutcome.error ?? "The performance failed");
    failed.report.recordingDurationMs =
      deps.actor.getSnapshot().context.recording?.duration ?? null;
    return failed;
  }

  // ---- Captions + encode + QA ---------------------------------------------
  phase("qa");
  const finalized = deps.actor.getSnapshot().context.recording;
  if (!finalized) {
    return failedResult("The finalized recording disappeared before encoding");
  }
  const { captions, chapters } = narrationTimelineOnRecordingClock(
    plan,
    finalized.audioStartOffsetMs ?? 0,
  );
  deps.nextEditor.addCaptionTrack(finalized.id, captions);
  if (chapters.length > 0) deps.nextEditor.setChapters(finalized.id, chapters);
  // Adding the track (and chapters) replaces the recording; encode the one that carries it.
  const recording: Recording | null = deps.actor.getSnapshot().context.recording;
  if (!recording) {
    return failedResult("The finalized recording disappeared before encoding");
  }

  const baseFilename = `lesson-${plan.lesson.slug}`;
  let checks: StudioCheckResult[] = [];
  try {
    // The render itself plays the PCM16 WAV, because timing, `audioHash`, and
    // the repeatability semantics are all anchored to its exact sample count.
    // Only the artifact is compressed: uncompressed narration runs ~5.8 MB per
    // minute, which puts a lesson of any real length past the upload's request
    // body cap and makes every viewer download it. Encoding failing is fatal —
    // falling back to the WAV would just ship the unpublishable bundle.
    const publishedAudioBlob = options.noAudio
      ? null
      : new Blob([await encodeWavToOggOpus(options.narration.bytes, { signal })], {
          type: OGG_OPUS_MIME,
        });
    const publishedRecording = publishedAudioBlob
      ? { ...recording, audioBlob: publishedAudioBlob }
      : recording;

    const files = await buildRecordingFiles(publishedRecording, baseFilename);
    if (Boolean(files.audio) !== Boolean(publishedAudioBlob)) {
      return failedResult("Exported audio does not match the selected render mode.");
    }
    const neBytes = new Uint8Array(await files.ne.arrayBuffer());
    // The QA gates decode `neBytes` and hand back the recording they vouched for.
    // The manifest's final-workspace hash and the repeatability semantics must be
    // derived from that same decoded artifact — never the in-memory recording —
    // so a passing bundle can never advertise state absent from the encoded `.ne`.
    const { checks: artifactChecks, artifactRecording } = await runArtifactChecks({
      noAudio: options.noAudio,
      recording: publishedRecording,
      neBytes,
      pdfSource,
      plan,
      capturePreviewScreenshot: deps.preview.captureScreenshot,
      capture: {
        clock: renderClock.kind,
        receipts,
        actionEnds,
        endOfTake,
        stageSends: driver.stageSends,
      },
    });
    checks = artifactChecks;
    const timing = computeTimingStats(receipts, plan.dependencies);
    if (plan.gates?.timingP95MaxMs !== undefined) {
      checks.push(timingGateCheck(timing, plan.gates.timingP95MaxMs, renderClock.kind));
    }

    const semantics = await extractRenderSemantics(artifactRecording, receipts, {
      audioSha256: audioHash,
      planSha256: planHash,
      dependencies: plan.dependencies,
    });
    const outcome = renderOutcomeOf(checks);
    const passed = outcome === "passed";
    if (!passed) {
      errors.push("One or more artifact checks failed");
    }

    const manifest = await baseManifest(plan, runtimeMode, renderClock.kind, audioHash, planHash, {
      neBytes: neBytes.byteLength,
      neHash: await sha256Hex(neBytes),
      audioFileName: files.audio?.name ?? null,
      audioMimeType: publishedAudioBlob?.type ?? null,
      recordingDurationMs: artifactRecording.duration,
      finalWorkspaceHash: semantics.finalWorkspaceHash,
    });
    const bundle = { neBlob: files.ne, recording: publishedRecording };
    const artifacts: StudioRunArtifacts =
      publishedAudioBlob && files.audio
        ? { ...bundle, audioBlob: publishedAudioBlob, audioFileName: files.audio.name }
        : bundle;

    return {
      report: {
        outcome,
        noAudio: options.noAudio || undefined,
        planSlug: plan.lesson.slug,
        runtimeMode,
        clock: renderClock.kind,
        startedAtIso,
        wallDurationMs: Math.round(performance.now() - wallStart),
        recordingDurationMs: artifactRecording.duration,
        receipts,
        timing,
        checks,
        errors,
      },
      manifest,
      semantics,
      artifacts: passed ? artifacts : null,
    };
  } catch (error) {
    const failed = await failedResult(
      `Encoding or QA failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    failed.report.recordingDurationMs = recording.duration;
    failed.report.checks = checks;
    return failed;
  }
}

/**
 * The plan's captions and chapters, moved from the narration clock they were
 * compiled on to the recording clock they are attached on. Narration starts
 * `audioStartOffsetMs` into the recording, the same shift generateCaptions
 * applies to transcribed cues. It is 0 for studio renders today; without the
 * shift a non-zero offset would put every cue and chapter that far early.
 */
export function narrationTimelineOnRecordingClock(
  plan: Pick<StudioPlan, "narration" | "chapters">,
  audioStartOffsetMs: number,
): { captions: StudioPlan["narration"]["captions"]; chapters: StudioPlan["chapters"] } {
  const captions = plan.narration.captions;
  if (audioStartOffsetMs === 0) {
    return { captions, chapters: plan.chapters };
  }
  return {
    captions: {
      ...captions,
      cues: captions.cues.map((cue) => ({
        ...cue,
        start: cue.start + audioStartOffsetMs,
        end: cue.end + audioStartOffsetMs,
        ...(cue.words
          ? {
              words: cue.words.map((word) => ({
                ...word,
                start: word.start + audioStartOffsetMs,
                end: word.end + audioStartOffsetMs,
              })),
            }
          : {}),
      })),
    },
    chapters: plan.chapters.map((chapter) => ({
      ...chapter,
      time: chapter.time + audioStartOffsetMs,
    })),
  };
}

async function baseManifest(
  plan: StudioPlan,
  runtimeMode: StudioRuntimeMode,
  clock: RenderClockKind | null,
  audioHash: string | null,
  planHash: string,
  artifact: StudioBuildManifest["artifact"],
): Promise<StudioBuildManifest> {
  const runtimeContract =
    plan.runtime.kind === "webcontainer"
      ? {
          kind: "webcontainer" as const,
          adapterVersion: plan.runtime.adapterVersion,
          initCommand: plan.runtime.initCommand,
          runCommand: plan.runtime.runCommand,
          expectedPort: plan.runtime.expectedPort ?? null,
          // A lesson may pin no lockfile; the contract then records null for
          // both the path and hash instead of advertising the SHA-256 of an
          // imaginary empty lockfile.
          lockfilePath: plan.runtime.lockfilePath ?? null,
          lockfileSha256: plan.runtime.lockfilePath
            ? await sha256Hex(
                new TextEncoder().encode(plan.workspace.files[plan.runtime.lockfilePath] ?? ""),
              )
            : null,
          environmentSha256: await sha256HexOfJson(plan.runtime.environment),
        }
      : null;

  return {
    manifestVersion: 2,
    noAudio: audioHash === null || undefined,
    planSlug: plan.lesson.slug,
    planTitle: plan.lesson.title,
    planHash,
    seed: plan.seed,
    workspaceHash: await hashWorkspaceFiles(plan.workspace.files),
    narrationAudioHash: audioHash,
    narrationMimeType: audioHash === null ? null : plan.narration.mimeType,
    captionsHash: await sha256HexOfJson(plan.narration.captions),
    runtimeKind: plan.runtime.kind,
    runtimeMode,
    runtimeContract,
    environment: {
      userAgent: typeof navigator === "undefined" ? "unknown" : navigator.userAgent,
      appMode: import.meta.env.MODE,
      clock,
    },
    artifact,
  };
}
