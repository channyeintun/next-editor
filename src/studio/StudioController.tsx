import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { bookDigest, subscribeToBook } from "./localBook";
import LocalBookPanel from "./LocalBookPanel";
import { useSelector } from "@xstate/store-react";
import { useSearchParams } from "react-router";
import { ChevronDown, ChevronUp, Info, TriangleAlert } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  invalidateAthanLabAccount,
  type OwnedPlaylist,
  UploadLessonModal,
  useAuth,
  useStudioCapabilities,
} from "@next-editor/infra";
import { NextEditorActorContext } from "../contexts/NextEditorActorContext";
import { useNextEditorActions } from "../hooks/useNextEditorContext";
import { useRuntimePanelStore } from "../contexts/RuntimePanelStoreContext";
import { useSlidesStore } from "../contexts/SlidesStoreContext";
import { useWhiteboardStore } from "../contexts/WhiteboardStoreContext";
import { useWorkspaceActions } from "../hooks/useWorkspace";
import {
  useNodeRuntimeActions,
  useNodeRuntimeMetadata,
  useNodeRuntimeSnapshotGetter,
} from "../hooks/useNodeRuntime";
import { usePreviewPanel } from "../contexts/PreviewPanelContext";
import { usePreviewAdapterHandle } from "../contexts/PreviewAdapterHandleContext";
import { markTourSeen } from "../components/tour/productTour";
import HoverRing from "../components/hoverRing/HoverRing";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useRecordingSettings } from "../hooks/useRecordingSettings";
import { recordingSettingsStore } from "../stores/recordingSettingsStore";
import { readStoredNarrationProvider, storeNarrationProvider } from "./tts/providerPreference";
import { readStoredPreference, writeStoredPreference } from "../stores/preferenceStorage";
import { acquireDisplayStream, isScreenCaptureSupported } from "../utils/displayCapture";
import { downloadBlob } from "../utils/downloadBlob";
import {
  createStudioAutomation,
  installStudioAutomation,
  runBundleFilesOf,
  studioWaitingFor,
  type StudioAutomationDeps,
} from "./automation";
import { describeDraftDescription, describeDraftProvenance } from "./draftProvenance";
import { buildTestRender } from "./buildTestRender";
import { buildPlanFromScript, synthesizeNarrationAhead } from "./inPageDirector";
import { importNarrationAudio } from "./narrationPack/audioImport";
import {
  offlineNarrationStore,
  selectNarrationImportRunning,
  type OfflineNarrationApi,
} from "./narrationPack/offlineNarration";
import { narrationCoverageOf } from "./narrationPack/coverage";
import { buildNarrationRequestPack } from "./narrationPack/requestPack";
import { defaultRuntimeModeOf, type StudioRuntimeMode } from "./plan";
import type { RenderSpeed } from "./renderClock";
import {
  parseRenderSpeedParam,
  parseRuntimeModeParam,
  shouldAutostartRender,
} from "./renderLaunch";
import {
  appendCompletedRun,
  checkRepeatability,
  runExposedForSelection,
  sourceRevisionOf,
} from "./runSelection";
import {
  defaultStudioPlanSlugFor,
  lessonUsabilityOf,
  parseLessonScriptYaml,
  useStudioLessons,
  type StudioLessonLoadOptions,
  type StudioLessonSource,
} from "./plans";
import { checkFailsRender, type ActionReceipt, type StudioCheckResult } from "./report";
import { CheckList, ReceiptList, RepeatabilityVerdict } from "./StudioRunResults";
import { patchStudioWindowHandle, type StudioWindowRun } from "./studioWindowHandle";
import {
  isVoxCpm2ReferenceReady,
  MAX_SAMPLE_SECONDS,
  MIN_VOXCPM2_REFERENCE_SECONDS,
  type SavedCustomVoice,
} from "./tts/customVoices";
import { isHowardReferenceReady } from "./tts/howard/protocol";
import { HOWARD_SERVER_NOT_REPORTED, type HowardServerReport } from "./tts/howard/server";
import { howardNarrationProfileOf } from "./tts/howardSynth";
import { audioVerifierOf } from "./tts/verification/audioVerifier";
import {
  equalAudioVerificationStates,
  initialAudioVerificationState,
  verificationReadiness,
  type AudioVerificationState,
} from "./tts/verification/settings";
import {
  athanLabProfileOf,
  customVoiceProfileOf,
  modalVoxCpm2BurmeseProfileOf,
  type VoiceProfile,
} from "./tts/profiles";
import {
  VOXCPM2_LOCAL_SERVER_NOT_REPORTED,
  type LocalVoxCpm2ServerReport,
} from "./tts/voxcpm2/localServer";
import { localVoxCpm2NarrationProfileOf } from "./tts/voxcpm2/localSynth";
import {
  equalVoxCpm2Options,
  readStoredVoxCpm2Options,
  type VoxCpm2SynthesisOptions,
} from "./tts/voxcpm2/options";
import { critiqueScript, type CritiqueNote } from "./script/critic";
import { extractScriptNarration } from "./script/markers";
import {
  runStudioRender,
  WAITING_FOR_VISIBLE_TAB_PHASE,
  type StudioRunResult,
} from "./runStudioRender";
import type { RenderSemantics } from "./compare";
import {
  isStudioNarrationProvider,
  narrationLanguageOf,
  narrationProviderLabel,
  validateProviderLocale,
  type StudioNarrationProvider,
} from "./narrationLanguage";
import AthanLabPanel from "./AthanLabPanel";
import HowardPanel from "./HowardPanel";
import NarratorVoicePanel, { type NarratorVoiceTask } from "./NarratorVoicePanel";
import AudioVerificationPanel from "./AudioVerificationPanel";
import StudioIntro from "./StudioIntro";
import VoxCpm2LocalPanel from "./VoxCpm2LocalPanel";
import VoxCpm2Panel from "./VoxCpm2Panel";
import {
  findPublishedLesson,
  listOwnLessons,
  replacePublishedLesson,
} from "./update/publishedLessonUpdate";
import { ReplacePublishedLesson } from "./update/ReplacePublishedLesson";
import AuthorPlaylists from "./workflow/AuthorPlaylists";
import StudioWorkflowPanel from "./workflow/StudioWorkflowPanel";
import { useStudioWorkflow } from "./workflow/useStudioWorkflow";
import type { LessonRenderAttempt, StudioWorkflowDeps } from "./workflow/workflowRunner";
import { workflowProgressOf } from "./workflow/workflowQueue";

/**
 * The studio render console: pick a lesson (the published ones are listed;
 * additional LessonScript YAML can be imported right here), render it into a
 * recorded lesson entirely client-side, and read receipts, QA gates, and the
 * two-render repeatability verdict (docs/agent-lesson-production.md). Results
 * are also published on `window.__NEXT_EDITOR_STUDIO__` so an automation
 * harness can read them without scraping the DOM.
 */

// Imported-at-runtime scripts (YAML text by slug), surviving reloads within
// the browsing session so an import → render → reload → re-render loop works.
const IMPORTED_SCRIPTS_KEY = "next-editor:studio:imported-scripts";
const FULL_SPEED_KEY = "next-editor:studio:full-speed";

/** No voice task running in <NarratorVoicePanel>. */
const NO_VOICE_TASK: NarratorVoiceTask = { busy: null, recording: false };

/**
 * The render phases the recorder runs in. The console steps off the screen for
 * them: it would sit over the stage, and in every frame of a screen recording.
 */
const RECORDING_PHASES: ReadonlySet<string> = new Set(["start-recording", "perform", "finalize"]);

/**
 * What a failed render reports as its error: the first gate or action that failed.
 * An advisory check that failed is a warning, not a reason the render failed.
 */
function renderFailureOf(report: StudioRunResult["report"]): string {
  const failedChecks = report.checks.filter(checkFailsRender);
  const failedAction = report.receipts.find((receipt) => receipt.status === "failed");
  if (failedAction?.error) {
    return `Action "${failedAction.actionId}" (${failedAction.actionType}) failed: ${failedAction.error}`;
  }
  if (failedChecks.length > 0) {
    return `The render failed ${failedChecks.length === 1 ? "a check" : `${failedChecks.length} checks`}: ${failedChecks
      .map((check) => `${check.id} — ${check.detail}`)
      .join("; ")}`;
  }
  return report.errors[0] ?? "The render failed";
}

/** Until <AthanLabPanel> reports, a render with AthanLab cannot start. */
const NARRATOR_REFERENCE_NEEDED = "Choose a narrator reference in the Render tab first.";
// A render started now would find takes the import has not filed yet missing,
// and buy them from the hosted voice.
const NARRATION_IMPORT_RUNNING = "Wait for the narration audio import to finish.";

const ATHANLAB_NOT_REPORTED = {
  ready: false,
  reason: "Checking your AthanLab setup…",
  configured: false,
};

/**
 * Why a loaded script cannot be narrated by the selected provider, or null.
 * Before the script is loaded, lessonUsabilityOf asks the same of the lesson
 * list's facts.
 */
function narrationSetupErrorOf(
  scriptLocale: string,
  provider: StudioNarrationProvider,
): string | null {
  return validateProviderLocale(scriptLocale, provider);
}

function readImportedScripts(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(IMPORTED_SCRIPTS_KEY) ?? "{}") as Record<
      string,
      string
    >;
  } catch {
    return {};
  }
}

function storeImportedScript(slug: string, yamlText: string): void {
  try {
    sessionStorage.setItem(
      IMPORTED_SCRIPTS_KEY,
      JSON.stringify({ ...readImportedScripts(), [slug]: yamlText }),
    );
  } catch {
    // Session storage unavailable — the import still works until reload.
  }
}

interface StudioRunEntry {
  index: number;
  mode: StudioRuntimeMode;
  /** The lesson slug this run actually performed — the selection may have moved on since. */
  slug: string;
  /**
   * Identity of the source at render time. An imported script edited between
   * runs (same slug, new YAML) changes this, so a stale bundle is never offered
   * for the newly imported content (STUDIO-02).
   */
  sourceRevision: string;
  /** Human title captured at render time; the draft-upload flow uses THIS, never the current selection. */
  title: string;
  /** Display name of the voice used for this run, or null for the script default. */
  voiceName: string | null;
  /** What `voiceName` names — see DraftProvenanceRun. */
  voiceKind: "cloned" | "reference" | "athanlab" | null;
  /** TTS implementation used to produce this run's narration. */
  narrationProvider: string | null;
  /** Its artifacts are kept for the newest run only (appendCompletedRun). */
  result: StudioRunResult;
}

// Module-level so StrictMode remounts and rerenders never re-trigger or lose
// runs; cleared only by a full page load.
const runHistory: StudioRunEntry[] = [];
let autostartFired = false;

function semanticsStorageKey(slug: string, mode: StudioRuntimeMode): string {
  // v2 stores passing renders only; ignore older session entries that may have
  // been written by a failed artifact check and poisoned the next comparison.
  return `next-editor:studio:passed-semantics:v2:${slug}:${mode}`;
}

function readStoredSemantics(slug: string, mode: StudioRuntimeMode): RenderSemantics | null {
  try {
    const raw = sessionStorage.getItem(semanticsStorageKey(slug, mode));
    return raw ? (JSON.parse(raw) as RenderSemantics) : null;
  } catch {
    return null;
  }
}

function storeSemantics(slug: string, mode: StudioRuntimeMode, semantics: RenderSemantics): void {
  try {
    sessionStorage.setItem(semanticsStorageKey(slug, mode), JSON.stringify(semantics));
  } catch {
    // Session storage unavailable — cross-reload comparison is best-effort.
  }
}

/** The runs in this page as the window handle carries them. */
function handleRunsOf(history: readonly StudioRunEntry[]): StudioWindowRun[] {
  return history.map((entry) => ({
    index: entry.index,
    mode: entry.mode,
    outcome: entry.result.report.outcome,
    report: entry.result.report,
    manifest: entry.result.manifest,
  }));
}

export default function StudioController() {
  const [searchParams, setSearchParams] = useSearchParams();
  const actor = NextEditorActorContext.useActorRef();
  const nextEditor = useNextEditorActions();
  const workspace = useWorkspaceActions();
  const { store: runtimePanelStore } = useRuntimePanelStore();
  const { store: slidesStore } = useSlidesStore();
  const { store: whiteboardStore } = useWhiteboardStore();
  const nodeRuntimeActions = useNodeRuntimeActions();
  const nodeRuntimeMetadata = useNodeRuntimeMetadata();
  const getNodeRuntimeSnapshot = useNodeRuntimeSnapshotGetter();
  const previewPanel = usePreviewPanel();
  const previewHandle = usePreviewAdapterHandle();
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const { capabilities: studioCapabilities, isLoading: studioCapabilitiesLoading } =
    useStudioCapabilities(userId);
  const queryClient = useQueryClient();
  const nodeRuntimeActionsRef = useRef(nodeRuntimeActions);
  const nodeRuntimeMetadataRef = useRef(nodeRuntimeMetadata);

  useLayoutEffect(() => {
    nodeRuntimeActionsRef.current = nodeRuntimeActions;
    nodeRuntimeMetadataRef.current = nodeRuntimeMetadata;
  }, [nodeRuntimeActions, nodeRuntimeMetadata]);

  // The lesson a visit without `?plan=` opens on: one the stored voice can
  // speak, so a first visit (English voice) does not start on a script Start
  // render refuses. Fixed at mount: choosing another voice later must not swap
  // the lesson under the user.
  const [defaultPlanSlug] = useState(() =>
    defaultStudioPlanSlugFor(narrationLanguageOf(readStoredNarrationProvider())),
  );
  const planSlug = searchParams.get("plan") ?? defaultPlanSlug;
  // Parse both documented values (fixture | live) explicitly; an unrecognized
  // value is surfaced below rather than silently coerced to the plan default,
  // which could otherwise force a live-default plan onto the real service even
  // when the caller asked for fixture (STUDIO-05).
  const runtimeModeParam = parseRuntimeModeParam(searchParams.get("runtime"));
  const requestedMode = runtimeModeParam.mode;
  // `?speed=` wins over the checkbox, so a harness's URL says what it renders at.
  const speedParam = parseRenderSpeedParam(searchParams.get("speed"));
  const [fullSpeed, setFullSpeed] = useState(() => readStoredPreference(FULL_SPEED_KEY) === "true");
  const checkboxSpeed: RenderSpeed = fullSpeed ? "full" : "real";
  const requestedSpeed: RenderSpeed = speedParam.speed ?? checkboxSpeed;
  const automated = typeof navigator !== "undefined" && navigator.webdriver === true;
  const autostart = shouldAutostartRender(searchParams.get("autostart"), automated);

  const [phase, setPhase] = useState<string>("idle");
  const [running, setRunning] = useState(false);
  const waitingForVisibleTab = running && phase === WAITING_FOR_VISIBLE_TAB_PHASE;
  // The phase a failed render was in, for the workflow's issue report: the
  // state above has moved on to "failed" by the time the render returns.
  const phaseRef = useRef("idle");
  const reportPhase = (next: string) => {
    phaseRef.current = next;
    setPhase(next);
    // A harness watches it change to tell a long step from a stalled render.
    patchStudioWindowHandle({ phase: next });
  };
  const [receipts, setReceipts] = useState<ActionReceipt[]>([]);
  const [latest, setLatest] = useState<StudioRunEntry | null>(runHistory.at(-1) ?? null);
  const [comparison, setComparison] = useState<StudioCheckResult[] | null>(null);
  const [baselineNote, setBaselineNote] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [buildWarnings, setBuildWarnings] = useState<string[]>([]);
  const [criticNotes, setCriticNotes] = useState<CritiqueNote[]>([]);
  const [importedScripts, setImportedScripts] = useState<Record<string, string>>(() =>
    readImportedScripts(),
  );
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [provider, setProvider] = useState<StudioNarrationProvider>(readStoredNarrationProvider);
  // Reported by <AthanLabPanel>: the voice every dialog is synthesized with,
  // whether a render can start (key connected, voice chosen, balance left),
  // and whether the key and the voice alone are set up (`configured`).
  const [athanLabVoice, setAthanLabVoice] = useState<{ id: string; name: string } | null>(null);
  const [athanLabReadiness, setAthanLabReadiness] = useState<{
    ready: boolean;
    reason: string | null;
    configured: boolean;
  }>(ATHANLAB_NOT_REPORTED);
  // Reported by <HowardPanel>: whether the Howard server on this computer
  // answers, and the model it runs, which keys Howard narration.
  const [howardServer, setHowardServer] = useState<HowardServerReport>(HOWARD_SERVER_NOT_REPORTED);
  // Reported by <VoxCpm2LocalPanel>: on-device VoxCPM2 server status & model.
  const [voxCpm2LocalServer, setVoxCpm2LocalServer] = useState<LocalVoxCpm2ServerReport>(
    VOXCPM2_LOCAL_SERVER_NOT_REPORTED,
  );
  // Persisted VoxCPM2 options (v1 classic / v2 controllable / ultimate / hq / denoise / LoRA).
  const [voxCpm2Options, setVoxCpm2Options] =
    useState<VoxCpm2SynthesisOptions>(readStoredVoxCpm2Options);
  // Optional audio checks, using the same settings as Narration Edit.
  const [audioVerification, setAudioVerification] = useState<AudioVerificationState>(
    initialAudioVerificationState,
  );
  const runningRef = useRef(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  // The draft modal replaces the whole console (see the early return below), so
  // its "Create draft…" trigger unmounts while it is open. Closing it puts focus
  // back on the re-mounted trigger instead of leaving it on <body>.
  const draftButtonRef = useRef<HTMLButtonElement | null>(null);
  const restoreDraftFocusRef = useRef(false);
  useEffect(() => {
    if (!showDraftModal && restoreDraftFocusRef.current) {
      restoreDraftFocusRef.current = false;
      draftButtonRef.current?.focus();
    }
  }, [showDraftModal]);

  // Opt-in screen recording: capture the performance to a standalone local video
  // (narration muxed in via tab audio) alongside the .ne bundle. Reuses the shared
  // recording-settings toggle and the same capture path as the manual record button.
  const { screenRecordingEnabled } = useRecordingSettings();
  const [isScreenSupported, setIsScreenSupported] = useState(false);
  useEffect(() => {
    setIsScreenSupported(isScreenCaptureSupported());
  }, []);

  // Reported by <NarratorVoicePanel>: the browser-local voice dialogs are
  // synthesized with (null for the script default) once its library has been
  // read, and the voice task it is running, which holds Start render.
  const [narratorVoice, setNarratorVoice] = useState<SavedCustomVoice | null>(null);
  const [narratorVoiceReported, setNarratorVoiceReported] = useState(false);
  const [voiceTask, setVoiceTask] = useState<NarratorVoiceTask>(NO_VOICE_TASK);

  const chooseProvider = (next: StudioNarrationProvider) => {
    if (next === provider) return;
    setProvider(next);
    storeNarrationProvider(next);
    // A remounting panel reports afresh; never start from its previous answer.
    if (next === "athanlab") setAthanLabReadiness(ATHANLAB_NOT_REPORTED);
    if (next === "howard") setHowardServer(HOWARD_SERVER_NOT_REPORTED);
    if (next === "voxcpm2-local") setVoxCpm2LocalServer(VOXCPM2_LOCAL_SERVER_NOT_REPORTED);
    // A completed bundle belongs to the provider that synthesized it — also
    // across the two Burmese providers. Do not leave that artifact exposed
    // after the provider selection changes.
    setLatest(null);
    setComparison(null);
    setBaselineNote(null);
    setReceipts([]);
    setFatal(null);
  };

  // VoxCPM2 is enabled per user; fall back to English when it is not (once the
  // session is known — signed-out-while-loading would otherwise reset it on
  // every page load). The stored choice is left alone so it returns when the
  // flag does. AthanLab is never reset here: its panel explains what is missing.
  useEffect(() => {
    if (
      !authLoading &&
      !studioCapabilitiesLoading &&
      !studioCapabilities.burmeseVoxCpm2 &&
      provider === "voxcpm2"
    ) {
      setProvider("pocket");
      setLatest(null);
      setComparison(null);
    }
  }, [authLoading, provider, studioCapabilities.burmeseVoxCpm2, studioCapabilitiesLoading]);

  const reportAthanLabVoice = (voiceId: string | null, voiceName: string | null) => {
    setAthanLabVoice((current) => {
      if (voiceId === null) return null;
      if (current?.id === voiceId && current.name === voiceName) return current;
      return { id: voiceId, name: voiceName ?? voiceId };
    });
  };

  const reportAthanLabReadiness = (ready: boolean, reason: string | null, configured: boolean) => {
    setAthanLabReadiness((current) =>
      current.ready === ready && current.reason === reason && current.configured === configured
        ? current
        : { ready, reason, configured },
    );
  };

  const reportHowardServer = (report: HowardServerReport) => {
    setHowardServer((current) =>
      current.modelId === report.modelId &&
      current.reachable === report.reachable &&
      current.reason === report.reason
        ? current
        : report,
    );
  };

  const reportVoxCpm2LocalServer = (report: LocalVoxCpm2ServerReport) => {
    setVoxCpm2LocalServer((current) =>
      current.modelId === report.modelId &&
      current.reachable === report.reachable &&
      current.reason === report.reason
        ? current
        : report,
    );
  };

  const reportVoxCpm2Options = (next: VoxCpm2SynthesisOptions) => {
    setVoxCpm2Options((current) => (equalVoxCpm2Options(current, next) ? current : next));
  };

  const reportAudioVerification = (next: AudioVerificationState) => {
    setAudioVerification((current) =>
      equalAudioVerificationStates(current, next) ? current : next,
    );
  };

  const reportNarratorVoice = (voice: SavedCustomVoice | null) => {
    setNarratorVoice(voice);
    setNarratorVoiceReported(true);
  };

  const reportVoiceTask = (task: NarratorVoiceTask) => {
    setVoiceTask((current) =>
      current.busy === task.busy && current.recording === task.recording ? current : task,
    );
  };

  const selectedVoiceIsBurmeseReady =
    narratorVoice !== null && isVoxCpm2ReferenceReady(narratorVoice);
  const selectedVoiceHasTranscript = Boolean(narratorVoice?.transcript?.trim());
  const selectedVoiceIsHowardReady =
    narratorVoice !== null && isHowardReferenceReady(narratorVoice, MAX_SAMPLE_SECONDS);
  const isVoxCpm2Provider = provider === "voxcpm2" || provider === "voxcpm2-local";
  const voxCpm2TranscriptNeeded =
    isVoxCpm2Provider &&
    selectedVoiceIsBurmeseReady &&
    voxCpm2Options.mode === "ultimate" &&
    !selectedVoiceHasTranscript
      ? "Ultimate Cloning requires a transcript for the selected narrator reference voice — add one or click Transcribe."
      : null;
  // Howard keys narration by the model its server named. With no model known,
  // nothing can be narrated or looked up; with one known and no server
  // answering, lessons narrated earlier still render from the dialog cache.
  const howardModelNeeded =
    provider === "howard" && howardServer.modelId === null
      ? (howardServer.reason ?? HOWARD_SERVER_NOT_REPORTED.reason)
      : null;
  const howardServerNeeded =
    provider === "howard" && !howardServer.reachable
      ? (howardServer.reason ?? HOWARD_SERVER_NOT_REPORTED.reason)
      : null;
  const voxCpm2LocalModelNeeded =
    provider === "voxcpm2-local" && voxCpm2LocalServer.modelId === null
      ? (voxCpm2LocalServer.reason ?? VOXCPM2_LOCAL_SERVER_NOT_REPORTED.reason)
      : null;
  const voxCpm2LocalServerNeeded =
    provider === "voxcpm2-local" && !voxCpm2LocalServer.reachable
      ? (voxCpm2LocalServer.reason ?? VOXCPM2_LOCAL_SERVER_NOT_REPORTED.reason)
      : null;
  const verification = verificationReadiness(audioVerification);
  const narrationImportRunning = useSelector(offlineNarrationStore, (snapshot) =>
    selectNarrationImportRunning(snapshot.context),
  );

  const lessons = useStudioLessons(importedScripts);
  const sources = lessons.sources;

  /**
   * Select a lesson. With `launch`, the URL's runtime mode and speed become
   * the ones it names, and one it leaves out is taken off the URL, so a later
   * render does not inherit it.
   */
  const selectLesson = (
    slug: string,
    launch?: { runtimeMode?: StudioRuntimeMode; speed?: RenderSpeed },
  ) => {
    if (slug !== planSlug) {
      // Moving to a different lesson: drop the previous run's transient verdicts
      // so nothing stale lingers beside the new selection (STUDIO-02). The
      // completed run stays in history; its bundle/report reappear on reselect.
      setComparison(null);
      setBaselineNote(null);
      setReceipts([]);
      setFatal(null);
    }
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("plan", slug);
        if (launch) {
          if (launch.runtimeMode) next.set("runtime", launch.runtimeMode);
          else next.delete("runtime");
          if (launch.speed) next.set("speed", launch.speed);
          else next.delete("speed");
        }
        return next;
      },
      { replace: true },
    );
  };

  const handleImportFile = async (file: File) => {
    setFatal(null);
    setCriticNotes([]);
    try {
      const yamlText = await file.text();
      // Same validation the render path runs — fail here with the schema
      // message rather than at render time.
      const script = parseLessonScriptYaml(yamlText);
      const extracted = extractScriptNarration(script);
      const critique = critiqueScript(script, extracted);
      setCriticNotes(critique.notes);

      const slug = script.lesson.slug;
      storeImportedScript(slug, yamlText);
      setImportedScripts((current) => ({ ...current, [slug]: yamlText }));
      selectLesson(slug);
    } catch (error) {
      setFatal(`Import failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  // The product tour would overlay the editor mid-render in a fresh profile.
  useEffect(() => {
    markTourSeen();
  }, []);

  /**
   * The voice this console narrates a lesson with now, for a render and for
   * the workflow's narration pass alike, so both ask the Director for the
   * same takes. Synchronous, from what the lesson list already says: a render
   * runs it before the screen picker opens. Throws what can be checked
   * without loading the script: an unknown lesson, one that is known not to
   * parse, a locale the provider cannot speak, and the provider's own
   * requirements.
   */
  const renderSetupOf = (slug: string, noAudio = false) => {
    const usable = lessonUsabilityOf(lessons, slug, noAudio ? null : provider);
    if ("error" in usable) throw new Error(usable.error);
    const { source } = usable;
    let voiceProfile: VoiceProfile | undefined;
    let voiceName: string | null = null;
    let voiceKind: StudioRunEntry["voiceKind"] = null;
    if (noAudio) return { source, voiceProfile, voiceName, voiceKind };
    if (provider === "voxcpm2") {
      if (!studioCapabilities.burmeseVoxCpm2) {
        throw new Error("Burmese · VoxCPM2 (Modal) is not enabled for this user");
      }
      if (!narratorVoice || !isVoxCpm2ReferenceReady(narratorVoice)) {
        throw new Error(
          `VoxCPM2 narration requires a ${MIN_VOXCPM2_REFERENCE_SECONDS}–${MAX_SAMPLE_SECONDS}s narrator reference. Record or upload one first.`,
        );
      }
      voiceProfile = modalVoxCpm2BurmeseProfileOf(narratorVoice, voxCpm2Options);
      voiceName = narratorVoice.name;
      voiceKind = "reference";
    } else if (provider === "voxcpm2-local") {
      voiceProfile = localVoxCpm2NarrationProfileOf(
        narratorVoice,
        voxCpm2LocalServer,
        voxCpm2Options,
      );
      voiceName = narratorVoice?.name ?? null;
      voiceKind = "reference";
    } else if (provider === "athanlab") {
      if (!studioCapabilities.athanlab) {
        throw new Error("AthanLab narration is not available on this server yet");
      }
      // The key and the voice only, not the balance. A workflow that narrates
      // first can spend the balance to zero before any lesson renders; those
      // renders find their narration cached and buy nothing, so an empty
      // balance must not stop them. Narration that does have to be bought
      // fails at its first dialog with AthanLab's own refusal. Starting a
      // render or a new workflow on an empty balance stays blocked at the
      // buttons (startBlockedReason, workflowBlockedReason).
      if (!athanLabReadiness.configured || !athanLabVoice) {
        throw new Error(athanLabReadiness.reason ?? "Choose an AthanLab voice first");
      }
      voiceProfile = athanLabProfileOf(athanLabVoice.id);
      voiceName = athanLabVoice.name;
      voiceKind = "athanlab";
    } else if (provider === "howard") {
      voiceProfile = howardNarrationProfileOf(narratorVoice, howardServer);
      voiceName = narratorVoice?.name ?? null;
      voiceKind = "reference";
    } else if (narratorVoice) {
      voiceProfile = customVoiceProfileOf(narratorVoice);
      voiceName = narratorVoice.name;
      voiceKind = "cloned";
    }
    return { source, voiceProfile, voiceName, voiceKind };
  };

  /**
   * The lesson's script, loaded and parsed, with the id it was loaded from.
   * Its locale is checked again: the list's facts and the script agree unless
   * the lesson was published again since the list was read.
   */
  const loadLessonScript = async (
    source: StudioLessonSource,
    options?: StudioLessonLoadOptions,
  ) => {
    const loaded = await source.load(options);
    const setupError = narrationSetupErrorOf(loaded.script.lesson.locale, provider);
    if (setupError) throw new Error(setupError);
    return loaded;
  };

  /** A lesson's script and its voice, for the passes that may wait for the script first. */
  const narrationSetupOf = async (slug: string, options?: StudioLessonLoadOptions) => {
    const { source, voiceProfile } = renderSetupOf(slug);
    const { script } = await loadLessonScript(source, options);
    return { script, voiceProfile };
  };

  /**
   * Render one lesson. `screenStream` is the workflow's (a stream, or null for
   * none); left out, the Start render click asks for one when screen recording
   * is on. `options` overrides the console's runtime mode and speed; with
   * `ownLaunch`, one it leaves out is the lesson's default mode and the Full
   * speed checkbox, not the URL's. Never throws: a failure comes back as the
   * attempt's error.
   */
  const renderLesson = async (
    slug: string,
    screenStream?: MediaStream | null,
    options: {
      runtimeMode?: StudioRuntimeMode;
      speed?: RenderSpeed;
      ownLaunch?: boolean;
      noAudio?: boolean;
    } = {},
  ): Promise<LessonRenderAttempt> => {
    if (runningRef.current) {
      return {
        ok: false,
        error: "Another render is already running",
        phase: null,
        report: null,
        buildWarnings: [],
      };
    }
    runningRef.current = true;
    let warnings: string[] = [];
    // Captured once: the provider select is disabled while rendering, but the
    // finally below must refresh the account this render actually used.
    const noAudio = options.noAudio === true;
    const renderProvider = noAudio ? null : provider;
    // The report's wall time covers synthesis and compilation, not just the performance.
    const startedAt = { iso: new Date().toISOString(), performanceNowMs: performance.now() };
    setRunning(true);
    setFatal(null);
    setReceipts([]);
    setComparison(null);
    setBaselineNote(null);
    // Clear the previous run's bundle/report the moment a new render starts, so a
    // pre-render failure (e.g. a plan-build throw, which never reaches setLatest)
    // can't leave a stale passing artifact sitting beside the new error (STUDIO-02).
    setLatest(null);
    patchStudioWindowHandle({
      runs: handleRunsOf(runHistory),
      comparison: null,
      running: true,
      fatal: null,
    });
    reportPhase("preflight");

    // Hoisted so the catch can release the display stream if the render throws
    // before the recorder machine takes ownership of it (e.g. plan build fails).
    let acquiredScreenStream: MediaStream | undefined;

    try {
      // Everything checkable without a network round trip fails here, before
      // the screen picker below opens for a render that cannot run.
      const { source, voiceProfile, voiceName, voiceKind } = renderSetupOf(slug, noAudio);
      setBuildWarnings([]);

      // Opt-in screen capture must be acquired here — the FIRST await in the
      // click handler — while the Start-render click's transient user activation
      // is still valid (getDisplayMedia consumes it, and the plan build below is
      // slow). A dismissed picker or a non-gesture autostart run rejects here;
      // that is non-fatal — the .ne bundle is the primary artifact, so render on
      // without the video. The recorder machine owns the stream from here and
      // saves the video via onScreenRecordingReady (saveScreenRecordingLocally).
      if (screenStream !== undefined) {
        acquiredScreenStream = screenStream ?? undefined;
      } else if (!noAudio && screenRecordingEnabled && isScreenSupported) {
        try {
          acquiredScreenStream = await acquireDisplayStream(true);
        } catch (error) {
          console.warn("Studio screen capture not started; rendering without it:", error);
        }
      }

      // The script only now, after the picker: fetching it first would spend
      // the click's activation. The index is read again first, so a page left
      // open performs the script as it is published now. Its identity is the
      // one this render performs, whatever the lesson list names by the time
      // it ends.
      const { id: loadedId, script } = noAudio
        ? await source.load({ latest: true })
        : await loadLessonScript(source, { latest: true });
      const sourceRevision = sourceRevisionOf(slug, importedScripts, loadedId);

      // The in-page Director: per-dialog synthesis (cached; seeded where the
      // provider allows), joint scheduling, stitching, compilation.
      const built = noAudio
        ? await buildTestRender(script, { onPhase: reportPhase })
        : await buildPlanFromScript(script, {
            onPhase: reportPhase,
            voiceProfile,
            audioVerifier: audioVerifierOf(audioVerification, script.lesson.locale),
          });
      const plan = built.plan;
      const narrationProvider = renderProvider ? narrationProviderLabel(renderProvider) : null;
      warnings = built.warnings;
      setBuildWarnings(built.warnings);
      const mode: StudioRuntimeMode =
        options.runtimeMode ??
        (options.ownLaunch ? null : requestedMode) ??
        defaultRuntimeModeOf(plan.runtime);

      const result = await runStudioRender(
        plan,
        mode,
        {
          actor,
          nextEditor,
          getEditor: () => nextEditor.editorRef.current,
          workspace,
          runtimePanelStore,
          slidesStore,
          whiteboardStore,
          nodeRuntime: {
            getActions: () => nodeRuntimeActionsRef.current,
            getMetadata: () => nodeRuntimeMetadataRef.current,
            getSnapshot: getNodeRuntimeSnapshot,
          },
          preview: {
            open: (mode) => previewPanel.openPreview(mode),
            close: previewPanel.closePreview,
            getState: () => previewHandle.snapshotGetter.current?.() ?? null,
            executeCommand: (command, options) => {
              const executor = previewHandle.previewCommandExecutor.current;
              if (!executor) {
                return Promise.reject(new Error("The live preview command bridge is not mounted"));
              }
              return executor(command, options);
            },
            captureScreenshot: () => {
              const capture = previewHandle.previewScreenshotCapturer.current;
              if (!capture) {
                return Promise.reject(
                  new Error("The live preview screenshot bridge is not mounted"),
                );
              }
              return capture();
            },
          },
          onPhase: reportPhase,
          onProgress: (receipt) => setReceipts((current) => [...current, receipt]),
        },
        {
          startedAt,
          ...(built.narration === null
            ? { noAudio: true as const }
            : { narration: built.narration }),
          pdfSource: built.pdfSource,
          screenStream: acquiredScreenStream,
          speed: options.speed ?? (options.ownLaunch ? checkboxSpeed : requestedSpeed),
        },
      );

      const entry: StudioRunEntry = {
        index: runHistory.length + 1,
        mode,
        slug: plan.lesson.slug,
        sourceRevision,
        title: script.lesson.title,
        voiceName,
        voiceKind,
        narrationProvider,
        result,
      };
      appendCompletedRun(runHistory, entry);
      setLatest(entry);

      let nextComparison: StudioCheckResult[] | null = null;
      // A failed artifact may still have extractable diagnostics, but it is not
      // a repeatability baseline and must never overwrite the last passing one.
      if (result.semantics && result.report.outcome === "passed") {
        // Baseline selection and the same-plan rule (STUDIO-04) live in checkRepeatability.
        // Estimated timings have their own baseline. A rehearsal cannot replace a narrated take.
        const baselineKey = noAudio ? `test:${plan.lesson.slug}` : plan.lesson.slug;
        const repeatability = checkRepeatability(
          runHistory
            .slice(0, -1)
            .filter((run) => !!run.result.report.noAudio === noAudio)
            .map((run) => ({
              mode: run.mode,
              outcome: run.result.report.outcome,
              semantics: run.result.semantics,
            })),
          mode,
          result.semantics,
          readStoredSemantics(baselineKey, mode),
        );
        nextComparison = repeatability.comparison;
        setComparison(repeatability.comparison);
        setBaselineNote(repeatability.baselineNote);
        storeSemantics(baselineKey, mode, result.semantics);
      }
      patchStudioWindowHandle({
        runs: handleRunsOf(runHistory),
        comparison: nextComparison,
        running: false,
        phase: null,
      });
      setPhase(result.report.outcome === "passed" ? "done" : "failed");
      if (result.report.outcome === "passed" && result.artifacts) {
        return { ok: true, title: script.lesson.title, recording: result.artifacts.recording };
      }
      return {
        ok: false,
        error: renderFailureOf(result.report),
        // A failed action stopped the performance; the phases after it only
        // collected the evidence.
        phase: result.report.receipts.some((receipt) => receipt.status === "failed")
          ? "perform"
          : phaseRef.current,
        report: result.report,
        buildWarnings: warnings,
      };
    } catch (error) {
      // A throw before startRecording (e.g. plan-build failure) means the
      // recorder never took the display stream — release it so the browser's
      // capture indicator clears. After handoff the machine owns and stops it;
      // stopping already-ended tracks here is a harmless no-op.
      for (const track of acquiredScreenStream?.getTracks() ?? []) {
        track.stop();
      }
      const message = error instanceof Error ? error.message : String(error);
      setFatal(message);
      setPhase("failed");
      // A request that never became a run says why at once, not by a timeout.
      patchStudioWindowHandle({
        runs: handleRunsOf(runHistory),
        comparison: null,
        running: false,
        fatal: message,
        phase: null,
      });
      return {
        ok: false,
        error: message,
        phase: phaseRef.current,
        report: null,
        buildWarnings: warnings,
      };
    } finally {
      runningRef.current = false;
      setRunning(false);
      // The render spent AthanLab characters (refresh the balance), or AthanLab
      // refused the saved key — re-reading the key flips the panel to its
      // connect form.
      if (renderProvider === "athanlab" && userId !== null) {
        void invalidateAthanLabAccount(queryClient, userId);
      }
    }
  };

  /**
   * One lesson's narration into the dialog cache, for the workflow's narration
   * pass: the same script, voice and Director stage its render uses, so that
   * render finds every dialog cached. Never throws.
   */
  const narrateLesson: StudioWorkflowDeps["narrateLesson"] = async (slug, options) => {
    try {
      // As a render does: the script as it is published now.
      const { script, voiceProfile } = await narrationSetupOf(slug, { latest: true });
      const audioVerifier = audioVerifierOf(audioVerification, script.lesson.locale);
      return await synthesizeNarrationAhead(script, { ...options, voiceProfile, audioVerifier });
    } catch (error) {
      return { outcome: "failed", error: error instanceof Error ? error.message : String(error) };
    } finally {
      // As after a render: the pass spent AthanLab characters, or AthanLab
      // refused the saved key.
      if (provider === "athanlab" && userId !== null) {
        void invalidateAthanLabAccount(queryClient, userId);
      }
    }
  };

  // Narration made outside the studio (the Colab notebook): the requests are
  // the ones narrateLesson and the render make, from the same setup.
  // Only where the Burmese voice exists at all: without it no render looks
  // these takes up.
  /** These lessons as a render narrates them; throws naming the ones it cannot. */
  const narrationLessonsOf = async (
    slugs: readonly string[],
    cannotBe: string,
    signal?: AbortSignal,
  ) => {
    // All at once: the script fetches queue for their few slots themselves.
    const settled = await Promise.allSettled(
      slugs.map(async (slug) => ({ slug, ...(await narrationSetupOf(slug, { signal })) })),
    );
    signal?.throwIfAborted();
    const narrated = [];
    const failures: string[] = [];
    for (const [at, outcome] of settled.entries()) {
      if (outcome.status === "fulfilled") {
        narrated.push(outcome.value);
      } else {
        const error: unknown = outcome.reason;
        failures.push(`${slugs[at]}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (failures.length > 0) {
      const shown = failures.slice(0, 3).join("; ");
      throw new Error(
        failures.length > 3
          ? `${failures.length} lessons cannot be ${cannotBe}. ${shown}; …`
          : shown,
      );
    }
    return narrated;
  };
  const offlineNarration: OfflineNarrationApi | null =
    studioCapabilities.burmeseVoxCpm2 || provider === "voxcpm2-local"
      ? {
          exportBlockedReason:
            provider !== "voxcpm2" && provider !== "voxcpm2-local"
              ? "Choose VoxCPM2 in the Render tab to export requests."
              : !selectedVoiceIsBurmeseReady
                ? NARRATOR_REFERENCE_NEEDED
                : (voxCpm2TranscriptNeeded ?? voxCpm2LocalModelNeeded),
          exportRequests: async (slugs) =>
            buildNarrationRequestPack(await narrationLessonsOf(slugs, "exported")),
          importAudio: (files, onProgress) => importNarrationAudio(files, { onProgress }),
          coverageOf: async (slugs, signal) =>
            narrationCoverageOf(await narrationLessonsOf(slugs, "counted", signal), { signal }),
        }
      : null;

  useEffect(() => {
    patchStudioWindowHandle({
      runs: handleRunsOf(runHistory),
      comparison,
      running: runningRef.current,
    });
  }, [comparison, latest]);

  // One-shot per page load (module flag): StrictMode remounts and later
  // re-renders must not restart an unattended render. `autostart` is already
  // false outside an automation-controlled browser (shouldAutostartRender).
  // It waits for the state a clicked Start render would see: the session and
  // its capabilities (and the VoxCPM2 fallback they trigger), the saved
  // voices, and — for AthanLab, whose Start stays disabled until then — a
  // ready panel. Before that, renderLesson would read the mount-time defaults.
  // It also waits for the lesson list to be read or to fail, never for a
  // script: an unknown lesson or an unreadable list then fails at once.
  const readiness = {
    lessons: lessons.status,
    authLoading,
    capabilitiesLoading: studioCapabilitiesLoading,
    provider,
    voxCpm2Enabled: studioCapabilities.burmeseVoxCpm2,
    narratorVoiceReported,
    athanLabReported: athanLabReadiness !== ATHANLAB_NOT_REPORTED,
    howardServerReported: howardServer !== HOWARD_SERVER_NOT_REPORTED,
    voxCpm2LocalServerReported: voxCpm2LocalServer !== VOXCPM2_LOCAL_SERVER_NOT_REPORTED,
    rajVerificationWaiting: verification.waitingForRaj,
  };
  const waitingFor = studioWaitingFor(readiness);
  const noAudioWaitingFor = studioWaitingFor(readiness, true);
  // A render, unlike a resume, also needs AthanLab able to buy narration now:
  // its Start stays disabled until then. Howard's stays disabled until its
  // server has named a model, and Raj verification waits for its model too.
  const autostartReady =
    waitingFor === null &&
    (provider !== "athanlab" || athanLabReadiness.ready) &&
    howardModelNeeded === null &&
    voxCpm2LocalModelNeeded === null &&
    voxCpm2TranscriptNeeded === null &&
    verification.modelNeeded === null;
  useEffect(() => {
    patchStudioWindowHandle({ waitingFor });
  }, [waitingFor]);
  useEffect(() => {
    if (!autostart || !autostartReady || autostartFired) {
      return;
    }
    autostartFired = true;
    void renderLesson(planSlug);
  }, [autostart, autostartReady, renderLesson, planSlug]);

  const source = sources[planSlug];
  const localBookDigest = useSyncExternalStore(subscribeToBook, bookDigest);
  // A completed run's bundle/report/draft are exposed only while the current
  // selection still matches the run that produced them and nothing is rendering.
  // This is what stops a run of lesson A being downloaded or drafted under the
  // metadata of a since-selected lesson B (STUDIO-02).
  const latestMatchesSelection = runExposedForSelection(
    latest,
    planSlug,
    sourceRevisionOf(planSlug, importedScripts, source?.id ?? null),
    running,
  );
  const activeRun = latestMatchesSelection ? latest : null;
  const report = activeRun?.result.report ?? null;
  const artifacts = activeRun?.result.artifacts ?? null;
  const effectiveModeLabel = requestedMode ?? source?.runtimeMode ?? "?";
  // Disables Start render with its reason, so a locale/provider mismatch or a
  // lesson that is not there is caught before the screen picker opens
  // (renderLesson checks again).
  // From the lesson list, never from the script: Start render stays enabled
  // for a published script that will not parse, and the click reports why.
  // An imported one that does not parse is known not to, and says so here.
  const lessonErrorOf = (slug: string, noAudio = false): string | null => {
    const usable = lessonUsabilityOf(lessons, slug, noAudio ? null : provider);
    if ("error" in usable) return usable.error;
    return usable.source.localPdf && usable.source.localPdf !== localBookDigest
      ? "Choose the original PDF in the Render tab."
      : null;
  };
  const startBlockedReasonOf = (slug: string) => {
    return (
      lessonErrorOf(slug) ??
      (narrationImportRunning ? NARRATION_IMPORT_RUNNING : null) ??
      (provider === "athanlab" && !athanLabReadiness.ready
        ? (athanLabReadiness.reason ?? ATHANLAB_NOT_REPORTED.reason)
        : null) ??
      howardModelNeeded ??
      voxCpm2LocalModelNeeded ??
      voxCpm2TranscriptNeeded ??
      verification.modelNeeded
    );
  };
  const startBlockedReason = startBlockedReasonOf(planSlug);
  const testBlockedReasonOf = (slug: string) =>
    lessonErrorOf(slug, true) ??
    (voiceTask.recording ? "Finish recording the narrator voice first." : null);
  const testBlockedReason = testBlockedReasonOf(planSlug);
  // What also keeps Start render disabled, without a line of its own under it:
  // the narrator voice panel says these itself.
  const voiceBlockedReason =
    voiceTask.busy !== null || voiceTask.recording
      ? "Finish the narrator voice task first."
      : (isVoxCpm2Provider && !selectedVoiceIsBurmeseReady) ||
          (provider === "howard" && !selectedVoiceIsHowardReady)
        ? NARRATOR_REFERENCE_NEEDED
        : null;

  // The workflow renders with whatever narration this console is set to, so
  // it takes the same settings Start render does, lesson after lesson.
  const workflow = useStudioWorkflow({
    renderLesson: (slug, screenStream, { speed }) => {
      selectLesson(slug);
      return renderLesson(slug, screenStream, { speed });
    },
    narrateLesson,
    narration: {
      provider: narrationProviderLabel(provider),
      voice:
        provider === "athanlab" ? (athanLabVoice?.name ?? null) : (narratorVoice?.name ?? null),
      runtimeMode: requestedMode,
    },
    isImported: (slug) => importedScripts[slug] !== undefined,
    publishedIdOf: (slug) => sources[slug]?.id ?? null,
    screenRecording: screenRecordingEnabled && isScreenSupported,
  });
  const busy = running || workflow.active;
  // What stops a workflow that already ran from resuming: the studio is busy,
  // or the narration is not set up.
  const workflowResumeBlockedReason =
    running && !workflow.active
      ? "A render is running."
      : narrationImportRunning
        ? NARRATION_IMPORT_RUNNING
        : (voiceBlockedReason ??
          (provider === "athanlab" && !athanLabReadiness.configured
            ? (athanLabReadiness.reason ?? ATHANLAB_NOT_REPORTED.reason)
            : null) ??
          howardModelNeeded ??
          voxCpm2LocalModelNeeded ??
          voxCpm2TranscriptNeeded ??
          verification.modelNeeded);
  // A new workflow has all of its narration still to buy, so an empty AthanLab
  // balance stops it too. One that already ran may have every lesson narrated
  // (its own narration pass can be what emptied the balance): resuming it buys
  // nothing for those, and narration it does still need fails at its first
  // dialog with AthanLab's own refusal (renderSetupOf). Likewise a new
  // workflow needs the Howard server (and Raj when selected)
  // answering, where a resumed one may find its narration kept.
  const workflowBlockedReason =
    workflowResumeBlockedReason ??
    (provider === "athanlab" && !athanLabReadiness.ready
      ? (athanLabReadiness.reason ?? ATHANLAB_NOT_REPORTED.reason)
      : null) ??
    howardServerNeeded ??
    voxCpm2LocalServerNeeded ??
    verification.serverNeeded;
  // A lesson the workflow cannot narrate fails before the workflow starts, not
  // hours in: it must be listed, and its locale suit the chosen narration.
  // From the lesson list alone: a published script that does not parse fails
  // at its own narration or render.
  const workflowLessonOf = (slug: string): { title: string } | { error: string } => {
    const usable = lessonUsabilityOf(lessons, slug, provider);
    return "error" in usable ? usable : { title: usable.source.title };
  };

  // The studio's controls for a harness (automation.ts): one object for the
  // page's life, reading through this ref what the console shows now.
  const [authorPlaylists, setAuthorPlaylists] = useState<readonly OwnedPlaylist[] | null>(null);
  const automationDepsRef = useRef<StudioAutomationDeps | null>(null);
  useLayoutEffect(() => {
    automationDepsRef.current = {
      waitingFor,
      noAudioWaitingFor,
      // Read when asked: a render or a workflow started a moment ago has not
      // re-rendered yet.
      get busy() {
        return runningRef.current || workflow.isRunning();
      },
      renderBlockedReason: startBlockedReason ?? voiceBlockedReason,
      renderBlockedReasonOf: (slug, noAudio) =>
        noAudio ? testBlockedReasonOf(slug) : (startBlockedReasonOf(slug) ?? voiceBlockedReason),
      workflowBlockedReason,
      workflowResumeBlockedReason,
      signedIn: userId !== null,
      provider,
      voice:
        provider === "athanlab" ? (athanLabVoice?.name ?? null) : (narratorVoice?.name ?? null),
      screenRecording: screenRecordingEnabled && isScreenSupported,
      lessons: {
        status: lessons.status,
        source: lessons.source,
        count: Object.keys(sources).length,
        error: lessons.error,
      },
      lessonOf: workflowLessonOf,
      titleOf: (slug) => sources[slug]?.title ?? null,
      // Each call says its own launch: what it leaves out is the lesson's
      // default mode and the checkbox's speed, not what an earlier call put
      // in the URL.
      render: ({ slug, runtimeMode, speed, noAudio }) => {
        selectLesson(slug, { runtimeMode, speed });
        // Null: nobody is at the page to answer the screen picker.
        void renderLesson(slug, null, { runtimeMode, speed, ownLaunch: true, noAudio });
      },
      latestRun: () => {
        const entry = runHistory.at(-1);
        if (!entry) return null;
        return {
          slug: entry.slug,
          title: entry.title,
          current:
            entry.sourceRevision ===
            sourceRevisionOf(entry.slug, importedScripts, sources[entry.slug]?.id ?? null),
          report: entry.result.report,
          manifest: entry.result.manifest,
          artifacts: entry.result.artifacts,
        };
      },
      narrationCoverage: async (slugs) =>
        narrationCoverageOf(await narrationLessonsOf(slugs, "counted")),
      playlists: authorPlaylists,
      workflow: {
        current: workflow.workflow,
        active: workflow.active,
        start: workflow.start,
        requestStop: workflow.requestStop,
      },
      findPublishedLesson,
      listOwnLessons,
      // The lesson's lists refetch after a replacement.
      replacePublishedLesson: (input) => replacePublishedLesson({ ...input, queryClient }),
    };
  });
  const [automation] = useState(() => createStudioAutomation(() => automationDepsRef.current!));
  useEffect(() => installStudioAutomation(automation), [automation]);

  const [consoleTab, setConsoleTab] = useState<"render" | "workflow">(() =>
    workflow.workflow ? "workflow" : "render",
  );
  const workflowProgress =
    workflow.active && workflow.workflow ? workflowProgressOf(workflow.workflow) : null;
  // This view owns the studio's title (StudioRoute passes null) because the
  // tab strip is the only surface Chan can see while the render holds for a
  // background tab — or while the console is off the screen for the recording.
  useDocumentTitle(
    waitingForVisibleTab
      ? "Waiting for you · Studio | Next Editor"
      : workflowProgress
        ? `Workflow ${workflowProgress.done}/${workflowProgress.total} · Studio | Next Editor`
        : "Studio | Next Editor",
  );
  const recordingOnScreen = running && RECORDING_PHASES.has(phase);

  const downloadBundle = () => {
    if (!activeRun || !artifacts) {
      return;
    }
    for (const file of runBundleFilesOf({ ...activeRun.result, artifacts })) {
      downloadBlob(file.blob, file.name);
    }
  };

  const downloadReport = () => {
    if (!activeRun) {
      return;
    }
    downloadBlob(
      new Blob([JSON.stringify(activeRun.result.report, null, 2)], { type: "application/json" }),
      "render-report.json",
    );
  };

  // One surface at a time: while the draft upload is open, the render console
  // steps aside entirely instead of stacking a modal on top of a panel.
  const canUpload = !!artifacts && !report?.noAudio;
  if (showDraftModal && canUpload && activeRun) {
    // The standard authenticated upload flow: R2 media + a D1 draft row.
    // Publishing remains a separate owner action in the lessons UI
    // (docs/agent-lesson-production.md §10). The description pre-fills only
    // public-safe text (title + AI-narration disclosure): it becomes the
    // published page's meta description, so the build provenance and review
    // reminder stay on the "Create draft…" button instead. Every field
    // is read off the completed run entry — never the live selection — so the
    // recording, title, and voice always describe the same render (STUDIO-02).
    return (
      <UploadLessonModal
        recording={artifacts.recording}
        onClose={() => {
          restoreDraftFocusRef.current = true;
          setShowDraftModal(false);
        }}
        initialTitle={activeRun.title}
        initialDescription={describeDraftDescription(activeRun)}
        initialTags="studio, ai-produced"
      />
    );
  }

  // Collapsing keeps the header (status badge + toggle) right-anchored where it
  // was, so the toggle stays under the pointer and the preview behind the
  // panel is uncovered mid-render. The body stays mounted, only hidden. While
  // the recorder runs the whole console is invisible (still mounted): it
  // would cover the stage, and sit in every frame of a screen recording. The
  // tab title carries the progress meanwhile.
  return (
    <div
      className={`fixed right-3 top-14 z-70 rounded-xl border border-slate-700 bg-[#0d1117]/95 text-slate-200 shadow-2xl backdrop-blur text-[13px] leading-5 ${
        collapsed
          ? "py-2 pl-3 pr-2"
          : `${consoleTab === "workflow" ? "w-[30rem]" : "w-96"} max-w-[calc(100vw-1.5rem)] max-h-[75vh] overflow-y-auto p-4`
      } ${recordingOnScreen ? "invisible" : ""}`}
    >
      {automated && userId !== null ? <AuthorPlaylists onChange={setAuthorPlaylists} /> : null}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-white">Studio render</h2>
        <div className="flex items-center gap-1.5">
          {/* The status region lives in the header, outside the hidden body, so
              a render's progress and outcome are announced while collapsed. */}
          <span
            role="status"
            className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
              phase === "done"
                ? "bg-emerald-500/15 text-emerald-300"
                : phase === "failed"
                  ? "bg-rose-500/15 text-rose-300"
                  : running
                    ? "bg-amber-500/15 text-amber-300"
                    : "bg-slate-500/15 text-slate-300"
            }`}
          >
            <span className="sr-only">Render status: </span>
            {running ? phase : phase === "idle" ? "ready" : phase}
          </span>
          <button
            type="button"
            // Keep focus where it is: the performer drives a focused editor, and
            // a toggle click mid-render must not blur it on screen.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setCollapsed((current) => !current)}
            // A constant name: aria-expanded carries the state, the title the action.
            aria-expanded={!collapsed}
            aria-label="Studio render console"
            title={collapsed ? "Show the render console" : "Hide the render console"}
            className="flex size-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-[#222d3b] hover:text-slate-100"
          >
            {collapsed ? (
              <ChevronDown aria-hidden="true" className="size-4" />
            ) : (
              <ChevronUp aria-hidden="true" className="size-4" />
            )}
            <HoverRing />
          </button>
        </div>
      </div>

      {/* Outside the collapsible body: the render is held until this tab is in
          front, so the instruction must show however the console is left. */}
      {waitingForVisibleTab ? (
        <p className="mt-2 max-w-80 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[12px] text-amber-200">
          Bring this tab to the front to start the performance. Chrome pauses the preview and the
          recorder in a background tab.
        </p>
      ) : null}

      <div hidden={collapsed}>
        <div
          role="tablist"
          aria-label="Studio mode"
          className="mt-2 flex gap-1 rounded-lg bg-[#151a22] p-0.5"
        >
          {(["render", "workflow"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`studio-tab-${tab}`}
              aria-selected={consoleTab === tab}
              aria-controls={`studio-tabpanel-${tab}`}
              // Same as the collapse toggle: a click mid-render must not blur the editor.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setConsoleTab(tab)}
              className={`flex-1 rounded-md px-2 py-1 text-[12px] font-semibold transition-colors ${
                consoleTab === tab
                  ? "bg-[#222d3b] text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab === "render" ? "Render" : "Workflow"}
              {tab === "workflow" && workflowProgress
                ? ` · ${workflowProgress.done}/${workflowProgress.total}`
                : ""}
            </button>
          ))}
        </div>

        {consoleTab === "workflow" ? (
          <div role="tabpanel" id="studio-tabpanel-workflow" aria-labelledby="studio-tab-workflow">
            <StudioWorkflowPanel
              api={workflow}
              slugs={Object.keys(sources)}
              lessonOf={workflowLessonOf}
              blockedReason={workflowBlockedReason}
              resumeBlockedReason={workflowResumeBlockedReason}
              phase={phase}
              offlineNarration={offlineNarration}
              signedIn={userId !== null}
            />
          </div>
        ) : null}

        {/* Kept mounted on the Workflow tab: the voice and AthanLab panels
            report the narration the workflow renders with. */}
        <div
          role="tabpanel"
          id="studio-tabpanel-render"
          aria-labelledby="studio-tab-render"
          hidden={consoleTab !== "render"}
        >
          <StudioIntro />
          <div className="mt-2 flex items-center gap-2">
            <select
              value={planSlug}
              disabled={busy}
              onChange={(event) => selectLesson(event.target.value)}
              aria-label="Lesson to render"
              className="min-w-0 flex-1 rounded-md border border-slate-500 bg-[#151a22] px-2 py-1.5 font-mono text-[12px] text-slate-200 disabled:opacity-50"
            >
              {/* The lesson asked for, when the list does not have it: the
                  select then shows what Start refers to, and every listed
                  lesson stays one change away. */}
              {source ? null : (
                <option value={planSlug} disabled>
                  {planSlug} (not available)
                </option>
              )}
              {Object.keys(sources)
                .sort()
                .map((slug) => (
                  <option key={slug} value={slug}>
                    {slug}
                    {importedScripts[slug] ? " (imported)" : ""}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => importInputRef.current?.click()}
              className="shrink-0 rounded-md bg-[#222d3b] px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
              title="Import a LessonScript YAML (validated and critiqued here in the page)"
            >
              Import…
              <HoverRing />
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".yaml,.yml"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) {
                  void handleImportFile(file);
                }
              }}
            />
          </div>

          {(source?.localPdf || source?.sharedPdf) && (
            <LocalBookPanel
              key={planSlug}
              source={source}
              ready={!source.localPdf || source.localPdf === localBookDigest}
              disabled={busy}
            />
          )}
          <div className="mt-3 flex items-center gap-3 border-b border-slate-700 pb-3">
            <button
              type="button"
              onClick={() => void renderLesson(planSlug, null, { noAudio: true })}
              disabled={busy || !!testBlockedReason}
              aria-describedby="studio-test-description"
              className="shrink-0 rounded-md bg-[#222d3b] px-3 py-1.5 text-[12px] font-semibold text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Test without audio
            </button>
            <p id="studio-test-description" className="text-[12px] leading-4 text-slate-400">
              {testBlockedReason ?? "Uses estimated timing. Skips narration and screen capture."}
            </p>
          </div>
          <div className="mt-2">
            <select
              value={provider}
              disabled={
                busy || studioCapabilitiesLoading || voiceTask.busy !== null || voiceTask.recording
              }
              onChange={(event) => {
                if (isStudioNarrationProvider(event.target.value)) {
                  chooseProvider(event.target.value);
                }
              }}
              aria-label="Narration language and provider"
              className="w-full rounded-md border border-slate-500 bg-[#151a22] px-2 py-1.5 font-mono text-[12px] text-slate-200 disabled:opacity-50"
            >
              <option value="pocket">English · Pocket-TTS</option>
              <option value="athanlab">မြန်မာ · AthanLab (your API key)</option>
              <option value="howard">မြန်မာ · Howard (on-device)</option>
              <option value="voxcpm2-local">မြန်မာ / 30 langs · VoxCPM2 (on-device)</option>
              {studioCapabilities.burmeseVoxCpm2 ? (
                <option value="voxcpm2">မြန်မာ · VoxCPM2 (Modal)</option>
              ) : null}
            </select>
          </div>

          {provider === "athanlab" ? (
            <AthanLabPanel
              userId={userId}
              capabilityAvailable={studioCapabilities.athanlab}
              capabilitiesLoading={authLoading || studioCapabilitiesLoading}
              disabled={busy || voiceTask.busy !== null}
              onVoiceChange={reportAthanLabVoice}
              onReadyChange={reportAthanLabReadiness}
            />
          ) : null}

          {provider === "howard" ? (
            <HowardPanel
              disabled={busy || voiceTask.busy !== null}
              onServerChange={reportHowardServer}
            />
          ) : null}

          {provider === "voxcpm2-local" ? (
            <VoxCpm2LocalPanel
              disabled={busy || voiceTask.busy !== null}
              onServerChange={reportVoxCpm2LocalServer}
            />
          ) : null}

          {isVoxCpm2Provider ? (
            <VoxCpm2Panel
              options={voxCpm2Options}
              disabled={busy || voiceTask.busy !== null}
              selectedVoiceHasTranscript={selectedVoiceHasTranscript}
              onChange={reportVoxCpm2Options}
            />
          ) : null}

          <NarratorVoicePanel
            provider={provider}
            disabled={busy}
            voxCpm2Options={voxCpm2Options}
            voxCpm2LocalModelId={voxCpm2LocalServer.modelId}
            onSelectedVoiceChange={reportNarratorVoice}
            onTaskChange={reportVoiceTask}
            onError={setFatal}
          />

          <AudioVerificationPanel
            value={audioVerification}
            disabled={busy || voiceTask.busy !== null}
            onChange={reportAudioVerification}
          />

          <label
            className={`mt-2 flex items-center gap-2 text-[12px] ${
              isScreenSupported ? "text-slate-300" : "text-slate-500"
            }`}
            title={
              isScreenSupported
                ? 'Also capture this render as a screen recording — a video downloaded alongside the bundle (saved locally, never uploaded). You\'ll pick a screen or tab when the render starts. Narration is captured only when you share a browser tab with "share tab audio" on; sharing a screen or window records a silent video (saved as "…-silent").'
                : "Screen recording needs a desktop browser with screen capture (getDisplayMedia)."
            }
          >
            <input
              type="checkbox"
              checked={screenRecordingEnabled && isScreenSupported}
              disabled={busy || !isScreenSupported}
              onChange={(event) =>
                recordingSettingsStore.trigger.setScreenRecordingEnabled({
                  enabled: event.target.checked,
                })
              }
              className="size-3.5 accent-sky-500 disabled:opacity-50"
            />
            Screen recording
            <span className="text-slate-400">
              {isScreenSupported ? "— saved locally as video" : "— unavailable on this browser"}
            </span>
          </label>

          <label
            className="mt-2 flex items-center gap-2 text-[12px] text-slate-300"
            title="A lesson with no live preview and no real runtime then renders as fast as this computer runs, and its recording is the same. Other lessons, and a render that records the screen, stay in real time."
          >
            {/* The URL's speed wins, so the box shows it and cannot be changed. */}
            <input
              type="checkbox"
              checked={requestedSpeed === "full"}
              disabled={busy || speedParam.speed !== null}
              aria-describedby={speedParam.speed !== null ? "studio-speed-from-url" : undefined}
              onChange={(event) => {
                setFullSpeed(event.target.checked);
                writeStoredPreference(FULL_SPEED_KEY, event.target.checked ? "true" : null);
              }}
              className="size-3.5 accent-sky-500 disabled:opacity-50"
            />
            Full speed
            <span className="text-slate-400">— where the lesson allows it</span>
          </label>
          {speedParam.speed !== null ? (
            <p id="studio-speed-from-url" className="mt-1 text-[12px] text-slate-400">
              The URL sets the speed (<span className="font-mono">speed={speedParam.speed}</span>
              ); remove it to use this setting.
            </p>
          ) : null}

          <p className="mt-1 text-slate-400">
            runtime <span className="font-mono text-slate-300">{effectiveModeLabel}</span>
            {" · run #"}
            {runHistory.length + (running ? 1 : 0) || 1}
          </p>

          {runtimeModeParam.invalid ? (
            <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[12px] text-amber-200">
              Ignoring <span className="font-mono">runtime={runtimeModeParam.raw}</span> — expected{" "}
              <span className="font-mono">fixture</span> or <span className="font-mono">live</span>.
              Using the plan default (<span className="font-mono">{effectiveModeLabel}</span>).
            </p>
          ) : null}

          {speedParam.invalid ? (
            <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[12px] text-amber-200">
              Ignoring <span className="font-mono">speed={speedParam.raw}</span> — expected{" "}
              <span className="font-mono">full</span> or <span className="font-mono">real</span>.
              Using the Full speed setting (<span className="font-mono">{requestedSpeed}</span>).
            </p>
          ) : null}

          {report?.noAudio && (
            <p className="mt-3 text-[12px] text-sky-200">
              Test render without audio. Render with narration to check spoken timing or create a
              draft.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void renderLesson(planSlug);
              }}
              disabled={busy || voiceBlockedReason !== null || startBlockedReason !== null}
              aria-describedby={
                startBlockedReason && !running ? "studio-start-blocked-reason" : undefined
              }
              className="rounded-md bg-[#173925] px-3 py-1.5 font-bold uppercase tracking-[0.04em] text-[#58d88d] transition-colors hover:bg-[#1f4a31] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {runHistory.length === 0 || report?.noAudio ? "Start render" : "Render again"}
            </button>
            <button
              type="button"
              onClick={downloadBundle}
              disabled={!artifacts}
              className="rounded-md bg-[#222d3b] px-3 py-1.5 font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {report?.noAudio ? "Download test bundle" : "Download bundle"}
            </button>
            {canUpload && activeRun ? (
              <ReplacePublishedLesson title={activeRun.title} artifacts={artifacts} />
            ) : null}
            {report && !artifacts ? (
              <button
                type="button"
                onClick={downloadReport}
                className="rounded-md bg-[#3b2a22] px-3 py-1.5 font-bold uppercase tracking-[0.04em] text-[#efb28d] transition-colors hover:bg-[#4d382a]"
              >
                Download report
              </button>
            ) : null}
            {canUpload ? (
              <button
                ref={draftButtonRef}
                type="button"
                onClick={() => setShowDraftModal(true)}
                className="rounded-md bg-[#2b2340] px-3 py-1.5 font-bold uppercase tracking-[0.04em] text-[#c4b0f5] transition-colors hover:bg-[#382e52]"
                title={`Upload through the standard lesson flow — creates a draft only; publishing stays a separate human action.${
                  activeRun ? ` ${describeDraftProvenance(activeRun)}` : ""
                }`}
              >
                Create draft…
              </button>
            ) : null}
          </div>

          {/* Describes the disabled Start button. Not a live region: for AthanLab
            it repeats the panel's own message, which would be announced twice. */}
          {startBlockedReason && !running ? (
            <p id="studio-start-blocked-reason" className="mt-2 text-[12px] text-amber-300">
              {startBlockedReason}
            </p>
          ) : null}

          {fatal ? (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-200"
            >
              {fatal}
            </p>
          ) : null}

          {buildWarnings.length > 0 ? (
            <ul className="mt-3 space-y-0.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[12px] text-amber-200">
              {buildWarnings.map((warning) => (
                <li key={warning} className="flex items-start gap-1.5">
                  <TriangleAlert aria-hidden="true" className="mt-0.75 size-3.5 shrink-0" />
                  <span className="min-w-0">{warning}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {criticNotes.length > 0 ? (
            <div className="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/10 p-2 text-[12px] text-sky-200">
              <p className="font-semibold">Critic notes (advisory)</p>
              <ul className="mt-1 space-y-0.5">
                {criticNotes.map((note) => (
                  <li
                    key={`${note.id}-${note.sceneId ?? ""}-${note.message}`}
                    className="flex items-start gap-1.5"
                  >
                    <Info aria-hidden="true" className="mt-0.75 size-3.5 shrink-0" />
                    <span className="min-w-0">{note.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {receipts.length > 0 ? <ReceiptList receipts={receipts} /> : null}

          {report ? <CheckList report={report} /> : null}

          {baselineNote ? <p className="mt-3 text-[12px] text-amber-300">{baselineNote}</p> : null}

          {comparison ? <RepeatabilityVerdict checks={comparison} /> : null}
        </div>
      </div>
    </div>
  );
}
