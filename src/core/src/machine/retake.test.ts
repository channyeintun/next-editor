import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createActor } from "xstate";
import type {
  AudioPlaybackEmit,
  AudioPlaybackEvent,
  AudioPlaybackInput,
  AudioRecordingEmit,
  AudioRecordingEvent,
  AudioRecordingInput,
  NarrationLoadEmitted,
} from "./audioActor";
import { fromTypedCallback } from "./fromTypedCallback";
import { pinClocks, RecordingEditor, startTake, takeMachine } from "./testing/takeFixtures";
import type { PreviewState } from "../preview";
import { getRecordingTimestamp } from "./recordingSession";
import {
  selectNextEditorMetadata,
  selectRecordingClock,
  selectRecordingSafePoints,
} from "../useNextEditor";
import { reconstructFrameAtIndex } from "../utils/frameDelta";
import type { WorkspaceRecordingSnapshot } from "../workspace";
import type { RuntimeRecordingSnapshot } from "../runtime";
import type { ChatCheckpoint } from "../chat";

const audioEdit = vi.hoisted(() => ({
  editRecordedAudio:
    vi.fn<(blob: Blob, edit: unknown) => Promise<{ blob: Blob; durationMs: number }>>(),
}));
vi.mock("../utils/audioEdit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/audioEdit")>()),
  editRecordedAudio: audioEdit.editRecordedAudio,
}));
const audioDuration = vi.hoisted(() => ({
  measureAudioDurationSeconds: vi.fn<(blob: Blob) => Promise<number>>(async () => 1),
}));
vi.mock("../utils/audioDuration", () => ({
  measureAudioDurationSeconds: audioDuration.measureAudioDurationSeconds,
}));

const sessionOf = (actor: ReturnType<typeof startTake>) => actor.getSnapshot().context.session!;

afterEach(() => {
  vi.restoreAllMocks();
  audioEdit.editRecordedAudio.mockReset();
  audioDuration.measureAudioDurationSeconds.mockClear();
});

/** A workspace of text files, `activeFilePath` open. */
function textWorkspace(
  activeFilePath: string,
  contents: Record<string, string>,
): WorkspaceRecordingSnapshot {
  return {
    activeFilePath,
    project: {
      id: "p",
      name: "P",
      lessonType: "typescript",
      entryFilePath: Object.keys(contents)[0],
      folders: [],
      files: Object.fromEntries(
        Object.entries(contents).map(([path, content]) => [
          path,
          { path, name: path, language: "typescript", content },
        ]),
      ),
    },
  };
}

function textOf(snapshot: WorkspaceRecordingSnapshot, path: string): unknown {
  return snapshot.project.files[path]?.content;
}

/**
 * The app's workspace store as a take sees it, kept in step with `editor` the way the
 * app keeps the store and Monaco in step: typing changes the open file's text (and is
 * no workspace event), switching files shows the other file, and applying a snapshot
 * loads it and shows its open file.
 */
function liveWorkspace(
  editor: RecordingEditor,
  activeFilePath: string,
  contents: Record<string, string>,
) {
  let live = textWorkspace(activeFilePath, contents);
  editor.setContent(String(textOf(live, activeFilePath)));
  const show = (snapshot: WorkspaceRecordingSnapshot) => {
    live = snapshot;
    editor.setContent(String(textOf(snapshot, snapshot.activeFilePath)));
  };
  const applyWorkspaceSnapshot = vi.fn<(snapshot: WorkspaceRecordingSnapshot) => void>(show);
  return {
    applyWorkspaceSnapshot,
    input: { getWorkspaceSnapshot: () => live, applyWorkspaceSnapshot },
    type(text: string) {
      editor.setContent(text);
      const file = live.project.files[live.activeFilePath];
      live = {
        ...live,
        project: {
          ...live.project,
          files: {
            ...live.project.files,
            [live.activeFilePath]: {
              path: file.path,
              name: file.name,
              language: file.language,
              content: text,
            },
          },
        },
      };
    },
    open(path: string) {
      show({ ...live, activeFilePath: path });
    },
  };
}

describe("retaking", () => {
  // A retake from `paused` lands in `paused` again, which changes no state. React's
  // useSelector reuses its last result while the snapshot object is the same, so the
  // retake must publish a new one for the rewound clock and safe points.
  it("publishes a new snapshot on a retake from paused, so the take's selectors see it", () => {
    const { advance } = pinClocks();
    const actor = startTake();

    advance(1_000);
    actor.send({ type: "PAUSE_RECORDING" });
    actor.send({ type: "RESUME_RECORDING" });
    advance(1_000);
    actor.send({ type: "PAUSE_RECORDING" });
    const before = actor.getSnapshot();
    const safePointsBefore = selectRecordingSafePoints(before);
    const clockBefore = selectRecordingClock(before)?.clock;

    actor.send({ type: "RETAKE_RECORDING" });

    const after = actor.getSnapshot();
    expect(after.matches({ recording: "paused" })).toBe(true);
    expect(after).not.toBe(before);
    expect(selectRecordingSafePoints(after)).not.toBe(safePointsBefore);
    expect(selectRecordingClock(after)?.clock).not.toBe(clockBefore);
    expect(getRecordingTimestamp(sessionOf(actor))).toBe(1_000);
    actor.stop();
  });

  it("rewinds a running take to its start and holds it paused there", () => {
    const { advance } = pinClocks();
    const editor = new RecordingEditor();
    const actor = startTake(editor);

    advance(1_000);
    editor.setContent("const a = 1; // oops");
    actor.send({ type: "CAPTURE_FRAME" });
    advance(1_000);
    actor.send({ type: "RETAKE_RECORDING" });

    const session = sessionOf(actor);
    expect(actor.getSnapshot().matches("recording")).toBe(true);
    expect(selectNextEditorMetadata(actor.getSnapshot()).isRecordingPaused).toBe(true);
    expect(getRecordingTimestamp(session)).toBe(0);
    expect(session.frames).toHaveLength(1);
    expect(session.mediaCuts).toEqual([{ start: 0, end: 2_000 }]);
    expect(session.safePoints.map((point) => point.recordingTime)).toEqual([0]);
    actor.stop();
  });

  it("carries on from the safe point, diffing the next frame against it", () => {
    const { advance } = pinClocks();
    const editor = new RecordingEditor();
    const workspace = liveWorkspace(editor, "main.ts", { "main.ts": "const a = 1;" });
    const actor = startTake(editor, workspace.input);

    advance(1_000);
    workspace.type("const a = 1; // oops");
    actor.send({ type: "CAPTURE_FRAME" });
    actor.send({ type: "RETAKE_RECORDING" });
    expect(editor.getValue()).toBe("const a = 1;");
    actor.send({ type: "RESUME_RECORDING" });

    advance(500);
    editor.setContent("const a = 2;");
    actor.send({ type: "CAPTURE_FRAME" });

    const { frames } = sessionOf(actor);
    expect(frames.at(-1)?.timestamp).toBe(500);
    expect(reconstructFrameAtIndex(frames, frames.length - 1)?.state.content).toBe("const a = 2;");
    actor.stop();
  });

  it("rewinds to the last resume, and one safe point further on each retake", () => {
    const { advance } = pinClocks();
    const editor = new RecordingEditor();
    const actor = startTake(editor);

    advance(1_000);
    actor.send({ type: "PAUSE_RECORDING" });
    advance(500);
    actor.send({ type: "RESUME_RECORDING" });
    advance(1_000);
    editor.setContent("changed");
    actor.send({ type: "CAPTURE_FRAME" });

    actor.send({ type: "RETAKE_RECORDING" });
    expect(getRecordingTimestamp(sessionOf(actor))).toBe(1_000);
    expect(sessionOf(actor).mediaCuts).toEqual([{ start: 1_000, end: 2_000 }]);

    actor.send({ type: "RETAKE_RECORDING" });
    expect(getRecordingTimestamp(sessionOf(actor))).toBe(0);
    expect(sessionOf(actor).mediaCuts).toEqual([{ start: 0, end: 2_000 }]);
    expect(sessionOf(actor).safePoints.map((point) => point.recordingTime)).toEqual([0]);
    actor.stop();
  });

  it("has nothing to rewind to at the very start", () => {
    pinClocks();
    const actor = startTake();
    const session = sessionOf(actor);
    const frames = session.frames;
    actor.send({ type: "RETAKE_RECORDING" });
    expect(sessionOf(actor).frames).toBe(frames);
    expect(sessionOf(actor).mediaCuts).toEqual([]);
    actor.stop();
  });

  const project = (content: string): WorkspaceRecordingSnapshot => ({
    activeFilePath: "index.html",
    project: {
      id: "p",
      name: "P",
      lessonType: "html-css",
      entryFilePath: "index.html",
      folders: [],
      files: {
        "index.html": { path: "index.html", name: "index.html", language: "html", content },
      },
    },
  });

  // The editor shows the open file's text, as in the app, so the safe-point frame and the
  // workspace agree on it.
  const editorShowing = (content: string) => {
    const editor = new RecordingEditor();
    editor.setContent(content);
    return editor;
  };

  it("puts the workspace back, undoing the panel moves it discards", () => {
    const { advance } = pinClocks();
    let live = project("<p>kept</p>");
    const applyWorkspaceSnapshot = vi.fn<(snapshot: WorkspaceRecordingSnapshot) => void>();
    const actor = startTake(editorShowing("<p>kept</p>"), {
      getWorkspaceSnapshot: () => live,
      applyWorkspaceSnapshot,
    });

    advance(1_000);
    live = project("<p>discarded</p>");
    actor.send({ type: "WORKSPACE_EVENT", sidebarWidthDelta: 40 });
    advance(1_000);
    actor.send({ type: "RETAKE_RECORDING" });

    expect(applyWorkspaceSnapshot).toHaveBeenCalledTimes(1);
    const restored = applyWorkspaceSnapshot.mock.calls[0][0];
    expect(restored.project.files["index.html"].content).toBe("<p>kept</p>");
    expect(restored.sidebarWidthDelta).toBe(-40);
    expect(sessionOf(actor).workspaceEvents).toHaveLength(1);
    actor.stop();
  });

  it("undoes every panel move it discards, summed", () => {
    const { advance } = pinClocks();
    let live = project("<p>kept</p>");
    const applyWorkspaceSnapshot = vi.fn<(snapshot: WorkspaceRecordingSnapshot) => void>();
    const actor = startTake(editorShowing("<p>kept</p>"), {
      getWorkspaceSnapshot: () => live,
      applyWorkspaceSnapshot,
    });

    advance(1_000);
    live = project("<p>discarded</p>");
    actor.send({ type: "WORKSPACE_EVENT", sidebarWidthDelta: 40 });
    advance(500);
    actor.send({ type: "WORKSPACE_EVENT", sidebarWidthDelta: 25, previewDockWidthDelta: -10 });
    advance(500);
    actor.send({ type: "RETAKE_RECORDING" });

    expect(applyWorkspaceSnapshot).toHaveBeenCalledTimes(1);
    const restored = applyWorkspaceSnapshot.mock.calls[0][0];
    expect(restored.project.files["index.html"].content).toBe("<p>kept</p>");
    expect(restored.sidebarWidthDelta).toBe(-65);
    expect(restored.previewDockWidthDelta).toBe(10);
    actor.stop();
  });

  // The host applies a width delta only when it is finite and non-zero, so moves that
  // cancel out leave the panels where they are.
  it("leaves the panels alone when the moves it discards cancel out", () => {
    const { advance } = pinClocks();
    let live = project("<p>kept</p>");
    const applyWorkspaceSnapshot = vi.fn<(snapshot: WorkspaceRecordingSnapshot) => void>();
    const actor = startTake(editorShowing("<p>kept</p>"), {
      getWorkspaceSnapshot: () => live,
      applyWorkspaceSnapshot,
    });

    advance(1_000);
    live = project("<p>discarded</p>");
    actor.send({ type: "WORKSPACE_EVENT", sidebarWidthDelta: 40 });
    advance(500);
    actor.send({ type: "WORKSPACE_EVENT", sidebarWidthDelta: -40 });
    advance(500);
    actor.send({ type: "RETAKE_RECORDING" });

    expect(applyWorkspaceSnapshot).toHaveBeenCalledTimes(1);
    const restored = applyWorkspaceSnapshot.mock.calls[0][0];
    expect(restored.project.files["index.html"].content).toBe("<p>kept</p>");
    expect(restored.sidebarWidthDelta ?? 0).toBe(0);
    expect(restored.previewDockWidthDelta ?? 0).toBe(0);
    actor.stop();
  });

  describe("the editor's text", () => {
    // Typing is no workspace event, so a stretch of discarded typing cuts nothing off the
    // workspace track: only the frames say what the text was at the safe point.
    it("puts the text back when the stretch it discards only typed", () => {
      const { advance } = pinClocks();
      const editor = new RecordingEditor();
      const workspace = liveWorkspace(editor, "main.ts", { "main.ts": "const a = 1;" });
      const actor = startTake(editor, workspace.input);

      advance(1_000);
      workspace.type("const a = 1; // oops");
      actor.send({ type: "CAPTURE_FRAME" });
      actor.send({ type: "RETAKE_RECORDING" });

      expect(workspace.applyWorkspaceSnapshot).toHaveBeenCalledTimes(1);
      const restored = workspace.applyWorkspaceSnapshot.mock.calls[0][0];
      expect(restored.activeFilePath).toBe("main.ts");
      expect(textOf(restored, "main.ts")).toBe("const a = 1;");
      actor.stop();
    });

    // The workspace event the safe point keeps was recorded before the typing that
    // followed it, so its project holds that file's text from before the typing.
    it("keeps the text typed after the last kept workspace event", () => {
      const { advance } = pinClocks();
      const editor = new RecordingEditor();
      const workspace = liveWorkspace(editor, "a.ts", { "a.ts": "a", "b.ts": "b" });
      const actor = startTake(editor, workspace.input);

      advance(1_000);
      workspace.open("b.ts");
      actor.send({ type: "WORKSPACE_EVENT" });
      actor.send({ type: "CAPTURE_FRAME" });
      advance(500);
      workspace.type("b typed");
      actor.send({ type: "CAPTURE_FRAME" });
      actor.send({ type: "PAUSE_RECORDING" });
      actor.send({ type: "RESUME_RECORDING" });
      advance(1_000);
      workspace.open("a.ts");
      actor.send({ type: "WORKSPACE_EVENT" });
      workspace.type("a oops");
      actor.send({ type: "CAPTURE_FRAME" });
      advance(500);
      actor.send({ type: "RETAKE_RECORDING" });

      expect(getRecordingTimestamp(sessionOf(actor))).toBe(1_500);
      expect(workspace.applyWorkspaceSnapshot).toHaveBeenCalledTimes(1);
      const restored = workspace.applyWorkspaceSnapshot.mock.calls[0][0];
      expect(restored.activeFilePath).toBe("b.ts");
      expect(textOf(restored, "b.ts")).toBe("b typed");
      expect(textOf(restored, "a.ts")).toBe("a");
      expect(editor.getValue()).toBe("b typed");
      actor.stop();
    });

    // Frames carry no file path: a frame is the text of the file the last workspace event
    // at or before it had open, the rule replay reads them by.
    it("writes a frame from before the last kept file switch into the file it was typed in", () => {
      const { advance } = pinClocks();
      const editor = new RecordingEditor();
      const workspace = liveWorkspace(editor, "a.ts", { "a.ts": "a", "b.ts": "b" });
      const actor = startTake(editor, workspace.input);

      advance(500);
      workspace.type("a typed");
      actor.send({ type: "CAPTURE_FRAME" });
      advance(500);
      workspace.open("b.ts");
      actor.send({ type: "WORKSPACE_EVENT" });
      actor.send({ type: "PAUSE_RECORDING" });
      actor.send({ type: "RESUME_RECORDING" });
      advance(1_000);
      workspace.open("a.ts");
      actor.send({ type: "WORKSPACE_EVENT" });
      workspace.type("a typed oops");
      actor.send({ type: "CAPTURE_FRAME" });
      advance(500);
      actor.send({ type: "RETAKE_RECORDING" });

      expect(getRecordingTimestamp(sessionOf(actor))).toBe(1_000);
      expect(workspace.applyWorkspaceSnapshot).toHaveBeenCalledTimes(1);
      const restored = workspace.applyWorkspaceSnapshot.mock.calls[0][0];
      expect(restored.activeFilePath).toBe("b.ts");
      expect(textOf(restored, "a.ts")).toBe("a typed");
      expect(textOf(restored, "b.ts")).toBe("b");
      actor.stop();
    });

    // Applying a workspace re-saves it to a started runtime, which re-runs a finished
    // run-on-save runner whose files changed: nothing to put back, nothing to apply.
    it("applies nothing when the text and the workspace are as they were", () => {
      const { advance } = pinClocks();
      const editor = new RecordingEditor();
      const workspace = liveWorkspace(editor, "main.ts", { "main.ts": "const a = 1;" });
      const actor = startTake(editor, workspace.input);

      advance(1_000);
      actor.send({ type: "CAPTURE_FRAME" });
      actor.send({ type: "RETAKE_RECORDING" });

      expect(getRecordingTimestamp(sessionOf(actor))).toBe(0);
      expect(workspace.applyWorkspaceSnapshot).not.toHaveBeenCalled();
      actor.stop();
    });
  });

  it("records the live terminal whole at the safe point", () => {
    const { advance } = pinClocks();
    let live: RuntimeRecordingSnapshot = {
      mode: "webcontainer",
      status: "ready",
      terminalSessions: [{ id: "t", title: "t", output: "$ npm start\n" }],
    } as RuntimeRecordingSnapshot;
    const actor = startTake(new RecordingEditor(), { getRuntimeSnapshot: () => live });

    advance(1_000);
    live = {
      ...live,
      terminalSessions: [{ id: "t", title: "t", output: "$ npm start\nserver up\n" }],
    } as RuntimeRecordingSnapshot;
    actor.send({ type: "RUNTIME_EVENT" });
    advance(1_000);
    actor.send({ type: "RETAKE_RECORDING" });

    const { runtimeEvents } = sessionOf(actor);
    expect(runtimeEvents).toHaveLength(2);
    expect(runtimeEvents[1]).toMatchObject({ timestamp: 0, snapshot: live });
    actor.stop();
  });

  it("records the agent conversation whole at the safe point", () => {
    const { advance } = pinClocks();
    const live: ChatCheckpoint = {
      items: [{ kind: "message", id: "m1", role: "user", text: "add a button" }],
      status: "done",
      draft: "",
    };
    const actor = startTake(new RecordingEditor(), { getChatCheckpoint: () => live });

    advance(1_000);
    actor.send({ type: "CHAT_EVENT", event: { k: "draft", text: "now style it" } });
    advance(1_000);
    actor.send({ type: "RETAKE_RECORDING" });

    expect(sessionOf(actor).chatEvents).toEqual([
      { timestamp: 0, event: { k: "checkpoint", state: live } },
    ]);
    actor.stop();
  });

  // The rebuilt safe-point frame used to keep the preview open: closing it went out as a
  // delta with no previewState, which reads as unchanged.
  it("leaves a preview closed before the safe point closed", () => {
    const { advance } = pinClocks();
    let preview: PreviewState | null = { size: "medium", isOpen: true, content: "<p>hi</p>" };
    const applyPreviewState = vi.fn<(previewState: PreviewState) => void>();
    const editor = new RecordingEditor();
    const actor = startTake(editor, { getPreviewState: () => preview, applyPreviewState });

    advance(1_000);
    preview = null;
    actor.send({ type: "CAPTURE_FRAME" });
    actor.send({ type: "PAUSE_RECORDING" });
    actor.send({ type: "RESUME_RECORDING" });
    advance(1_000);
    editor.setContent("const a = 2;");
    actor.send({ type: "CAPTURE_FRAME" });
    actor.send({ type: "RETAKE_RECORDING" });

    expect(getRecordingTimestamp(sessionOf(actor))).toBe(1_000);
    // The rebuilt safe-point frame, which the next capture is diffed against.
    expect(sessionOf(actor).encoder.lastStoredFrame?.state.previewState).toBeUndefined();
    expect(applyPreviewState).not.toHaveBeenCalled();
    actor.stop();
  });

  describe("the live preview stream", () => {
    const document = (timestamp: number) => ({
      version: 2,
      time: 0,
      documentId: "doc",
      events: [
        { type: 4, data: {}, timestamp },
        { type: 2, data: {}, timestamp },
      ],
    });
    const batch = (...timestamps: number[]) => ({
      version: 2,
      time: 0,
      source: "runtime-preview" as const,
      documentId: "doc",
      events: timestamps.map((timestamp) => ({ type: 3, data: {}, timestamp })),
    });

    it("drops patches until the preview answers with a fresh snapshot, and older ones after", () => {
      const { advance } = pinClocks();
      const requestPreviewCheckpoint = vi.fn<() => void>();
      const actor = startTake(new RecordingEditor(), { requestPreviewCheckpoint });
      actor.send({ type: "PREVIEW_INITIAL_DOCUMENT", document: document(50_000) });
      advance(1_000);
      actor.send({ type: "PREVIEW_PATCH_BATCH", batch: batch(51_000) });

      actor.send({ type: "RETAKE_RECORDING" });
      expect(requestPreviewCheckpoint).toHaveBeenCalledTimes(1);
      expect(sessionOf(actor).previewPatchBatches).toEqual([]);

      advance(100); // wall 51_100
      actor.send({ type: "PREVIEW_PATCH_BATCH", batch: batch(51_050) });
      expect(sessionOf(actor).previewPatchBatches).toEqual([]);

      actor.send({ type: "PREVIEW_INITIAL_DOCUMENT", document: document(51_080) });
      actor.send({ type: "PREVIEW_PATCH_BATCH", batch: batch(51_070, 51_090) });

      const { previewInitialDocuments, previewPatchBatches } = sessionOf(actor);
      expect(previewInitialDocuments).toHaveLength(2);
      expect(previewPatchBatches).toHaveLength(1);
      expect(previewPatchBatches[0].events).toHaveLength(1);
      actor.stop();
    });

    // The frames of a take whose preview shows `page`, and what they store of it.
    function startPreviewTake() {
      const editor = new RecordingEditor();
      const preview = { page: "<p>start</p>" };
      const actor = startTake(editor, {
        getPreviewState: () => ({ size: "medium", isOpen: true, content: preview.page }),
        requestPreviewCheckpoint: vi.fn<() => void>(),
      });
      const capture = (page: string) => {
        preview.page = page;
        editor.setContent(`// ${page}`);
        actor.send({ type: "CAPTURE_FRAME" });
      };
      const storedPages = () => {
        const { frames } = sessionOf(actor);
        return frames.map(
          (_, index) => reconstructFrameAtIndex(frames, index)?.state.previewState?.content,
        );
      };
      return { actor, capture, storedPages };
    }

    it("stops storing the HTML fallback in frames once the take has an rrweb seed", () => {
      const { advance } = pinClocks();
      const { actor, capture, storedPages } = startPreviewTake();

      advance(100);
      capture("<p>one</p>");
      // A document without events is no seed: replay could not rebuild from it.
      actor.send({
        type: "PREVIEW_INITIAL_DOCUMENT",
        document: { ...document(50_100), events: [] },
      });
      advance(100);
      capture("<p>two</p>");
      actor.send({ type: "PREVIEW_INITIAL_DOCUMENT", document: document(50_200) });
      advance(100);
      capture("<p>three</p>");

      expect(storedPages()).toEqual(["<p>start</p>", "<p>one</p>", "<p>two</p>", undefined]);
      actor.stop();
    });

    it("stores the HTML fallback again once a retake discards the seed", () => {
      const { advance } = pinClocks();
      const { actor, capture, storedPages } = startPreviewTake();

      advance(100);
      actor.send({ type: "PREVIEW_INITIAL_DOCUMENT", document: document(50_100) });
      capture("<p>discarded</p>");
      actor.send({ type: "RETAKE_RECORDING" });
      actor.send({ type: "RESUME_RECORDING" });
      advance(100);
      capture("<p>kept</p>");

      expect(sessionOf(actor).previewInitialDocuments).toEqual([]);
      expect(storedPages()).toEqual(["<p>start</p>", "<p>kept</p>"]);
      actor.stop();
    });
  });
});

describe("retaking with recorders", () => {
  it("pauses the microphone, and cuts the discarded narration when the take loads", async () => {
    const { advance } = pinClocks();
    const received: AudioRecordingEvent["type"][] = [];
    const edited = new Blob(["edited"], { type: "audio/ogg" });
    audioEdit.editRecordedAudio.mockResolvedValue({ blob: edited, durationMs: 1_250 });
    const machine = takeMachine.provide({
      actors: {
        audioRecording: fromTypedCallback<
          AudioRecordingEvent,
          AudioRecordingInput,
          AudioRecordingEmit
        >(({ receive, sendBack }) => {
          receive((event) => {
            received.push(event.type);
            if (event.type === "START") {
              sendBack({
                type: "AUDIO_RECORDING_STARTED",
                mediaRecorder: {} as MediaRecorder,
                mimeType: "audio/webm",
                startedAtMs: Date.now(),
                startedAtPerf: performance.now(),
              });
            }
            if (event.type === "STOP") {
              sendBack({
                type: "AUDIO_RECORDING_STOPPED",
                blob: new Blob(["raw"], { type: "audio/webm" }),
              });
            }
          });
        }),
      },
    });
    const actor = startTake(new RecordingEditor(), { enableAudioRecording: true }, machine);

    advance(2_000);
    actor.send({ type: "RETAKE_RECORDING" });
    expect(received).toEqual(["START", "PAUSE"]);
    actor.send({ type: "STOP_RECORDING" });

    await vi.waitFor(() => expect(actor.getSnapshot().matches("playback")).toBe(true));
    const recording = actor.getSnapshot().context.recording!;
    expect(audioEdit.editRecordedAudio).toHaveBeenCalledWith(
      expect.any(Blob),
      { cuts: [{ start: 0, end: 2_000 }] },
      expect.any(AbortSignal),
    );
    expect(recording.audioBlob).toBe(edited);
    expect(recording.pendingAudioEdit).toBeUndefined();
    expect(recording.tracks?.find((track) => track.kind === "audio")?.mimeType).toBe("audio/ogg");
    // The edit's own length is the take's: the file it just encoded is not decoded again.
    expect(recording.duration).toBe(1_250);
    expect(audioDuration.measureAudioDurationSeconds).not.toHaveBeenCalled();
    actor.stop();
  });

  it("rewinds a selected narration file to the safe point instead of cutting it", () => {
    const { advance } = pinClocks();
    const received: AudioPlaybackEvent[] = [];
    const machine = takeMachine.provide({
      actors: {
        audioPlayback: fromTypedCallback<
          AudioPlaybackEvent,
          AudioPlaybackInput,
          AudioPlaybackEmit,
          NarrationLoadEmitted
        >(({ receive }) => {
          receive((event) => received.push(event));
        }),
      },
    });
    const actor = createActor(machine, { input: { editorRef: { current: null } } }).start();
    actor.send({ type: "START_RECORDING", audioBlob: new Blob(["narration"]) });

    advance(1_000);
    actor.send({ type: "PAUSE_RECORDING" });
    actor.send({ type: "RESUME_RECORDING" });
    advance(3_000);
    actor.send({ type: "RETAKE_RECORDING" });

    expect(received.slice(-2)).toEqual([{ type: "PAUSE" }, { type: "SEEK", timeMs: 1_000 }]);
    actor.stop();
  });
});
