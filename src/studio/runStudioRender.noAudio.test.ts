import { expect, it, vi } from "vite-plus/test";
import { createActor } from "xstate";
import { RecordingEditor, takeMachine } from "../core/src/machine/testing/takeFixtures";
import { attachCompanionAudio, decodeRecordingFile } from "../storage/recordingImport";
import { createRuntimePanelStore } from "../stores/runtimePanelStore";
import { createSlidesStore } from "../stores/slidesStore";
import { createWhiteboardStore } from "../stores/whiteboardStore";
import type { WorkspaceProject } from "../types/workspace";
import { compareRenderSemantics } from "./compare";
import { parseStudioPlan } from "./plan";
import { runStudioRender, type StudioRunDeps } from "./runStudioRender";
import { encodeWavToOggOpus } from "./tts/opus";

vi.mock("../monaco", () => ({ monaco: {}, workspacePathFromMonacoModelUri: () => "main.py" }));
vi.mock("./tts/opus", () => ({ encodeWavToOggOpus: vi.fn<typeof encodeWavToOggOpus>() }));

const pdfSource = { name: "test.pdf", bytes: new Uint8Array(new TextEncoder().encode("%PDF-1.7")) };
const plan = parseStudioPlan({
  schemaVersion: 1,
  lesson: { slug: "silent-test", title: "Test", locale: "en-US" },
  seed: 42,
  workspace: {
    lessonType: "python",
    name: "Test",
    entryFilePath: "main.py",
    files: { "main.py": "print(42)" },
  },
  narration: {
    audioPath: "studio-test://estimate",
    mimeType: "none",
    expectedDurationMs: 150,
    captions: { id: "en", language: "en", cues: [{ start: 10, end: 100, text: "Print 42." }] },
  },
  chapters: [{ time: 0, title: "Start" }],
  pdf: { name: pdfSource.name, base64: btoa("%PDF-1.7") },
  runtime: {
    kind: "python-playground",
    defaultMode: "fixture",
    fixture: { latencyMs: 10, result: { status: "success", output: "42\n" } },
  },
  actions: [
    { id: "show", type: "pdf.show", at: 10, page: 1 },
    {
      id: "ink",
      type: "pdf.highlight",
      at: 20,
      target: { x: 0.1, y: 0.5, width: 0.5, height: 0.1 },
    },
    { id: "aim", type: "pdf.point", at: 40, durationMs: 20, target: { x: 0.2, y: 0.4 } },
    { id: "close", type: "pdf.close", at: 70 },
    { id: "check", type: "expect.file", at: 80, path: "main.py", contains: "42" },
  ],
  gates: { timingP95MaxMs: 300 },
});

it("refuses and releases a screen stream before starting a silent take", async () => {
  const stop = vi.fn<() => void>();
  const screenStream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
  const result = await runStudioRender(plan, "fixture", {} as StudioRunDeps, {
    noAudio: true,
    screenStream,
  });
  expect(stop).toHaveBeenCalledOnce();
  expect(result.report).toMatchObject({ noAudio: true, outcome: "failed", clock: null });
  expect(result.manifest).toMatchObject({
    noAudio: true,
    narrationAudioHash: null,
    artifact: null,
  });
  expect(result.artifacts).toBeNull();
});

it.each(["full", "real"] as const)(
  "records a %s silent take and imports the single .ne",
  async (speed) => {
    const editor = Object.assign(new RecordingEditor(), { hasTextFocus: () => true });
    const getEditor = () =>
      editor as unknown as NonNullable<ReturnType<StudioRunDeps["getEditor"]>>;
    let project: WorkspaceProject;
    const actor = createActor(takeMachine, {
      input: {
        editorRef: { current: getEditor() },
        enableAudioRecording: true,
        enableCameraRecording: true,
        getWorkspaceSnapshot: () => ({ project, activeFilePath: "main.py" }),
        getRuntimeSnapshot: () => ({ mode: "single-file", status: "idle" }),
      },
    }).start();
    const deps: StudioRunDeps = {
      actor,
      getEditor,
      nextEditor: {
        clearRecording: () => actor.send({ type: "UNLOAD" }),
        startRecording: (opts) => actor.send({ ...opts, type: "START_RECORDING" }),
        stopRecording: () => actor.send({ type: "STOP_RECORDING" }),
        addCaptionTrack: (recordingId, track) =>
          actor.send({ type: "ADD_CAPTION_TRACK", recordingId, track }),
        setChapters: (recordingId, chapters) =>
          actor.send({ type: "SET_CHAPTERS", recordingId, chapters }),
      } as StudioRunDeps["nextEditor"],
      workspace: {
        loadProject(next) {
          project = next;
          editor.setContent(plan.workspace.files["main.py"]);
        },
        getProject: () => project,
        getFile: (path) => project.files[path],
        startSidebarCollapsed: () => {},
        setActiveFilePath: () => {},
      },
      runtimePanelStore: createRuntimePanelStore(),
      slidesStore: createSlidesStore(),
      whiteboardStore: createWhiteboardStore(),
      nodeRuntime: {} as StudioRunDeps["nodeRuntime"],
      preview: { close: () => {}, getState: () => null } as StudioRunDeps["preview"],
    };
    const sheet = document.createElement("div");
    Object.assign(sheet.dataset, {
      pdfSheet: "",
      pdfViewport: "",
      pdfPage: "1",
      pdfZoom: "1",
      pdfPan: "0.5,0.5",
    });
    sheet.getBoundingClientRect = () => new DOMRect(0, 0, 600, 800);
    sheet.append(document.createElement("canvas"));
    document.body.append(sheet);
    try {
      const result = await runStudioRender(plan, "fixture", deps, {
        noAudio: true,
        speed,
        pdfSource,
      });
      expect(result.report.checks.filter((check) => !check.ok && !check.advisory)).toEqual([]);
      expect(result.report.errors).toEqual([]);
      expect(result.report).toMatchObject({
        noAudio: true,
        outcome: "passed",
        clock: speed === "full" ? "virtual" : "real",
      });
      expect(result.report.checks.filter((check) => check.ok).map((check) => check.id)).toEqual(
        expect.arrayContaining([
          "audio.silent",
          "pdf.views",
          "checkpoint.file.check",
          "captions.attached",
          "timing.p95",
        ]),
      );
      expect(result.manifest).toMatchObject({
        noAudio: true,
        narrationAudioHash: null,
        narrationMimeType: null,
        artifact: { audioFileName: null, audioMimeType: null },
      });
      expect(result.semantics?.audioSha256).toBeNull();
      expect(
        compareRenderSemantics(result.semantics!, result.semantics!).every((check) => check.ok),
      ).toBe(true);
      expect(encodeWavToOggOpus).not.toHaveBeenCalled();
      expect(result.artifacts?.audioBlob).toBeUndefined();
      expect(result.artifacts?.audioFileName).toBeUndefined();
      const file = new File([result.artifacts!.neBlob], "test.ne");
      const decoded = await decodeRecordingFile(file);
      expect(decoded.duration).toBeGreaterThanOrEqual(140);
      expect(decoded.duration).toBe(
        speed === "full" ? plan.narration.expectedDurationMs : result.report.recordingDurationMs,
      );
      expect(decoded.captions).toEqual([plan.narration.captions]);
      expect(decoded.chapters).toEqual(plan.chapters);
      expect(decoded.pdfEvents?.[2].point).toEqual({ x: 0.2, y: 0.4 });
      expect(attachCompanionAudio(decoded, [new File(["unrelated"], "test.ogg")], file.name)).toBe(
        decoded,
      );
      expect(
        decoded.tracks?.some((track) => track.kind === "audio" || track.kind === "camera"),
      ).toBe(false);
    } finally {
      sheet.remove();
      actor.stop();
    }
  },
);
