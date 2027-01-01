import { describe, expect, it } from "vite-plus/test";
import type { Recording } from "../core/src";
import { encodeRecordingToStream } from "../storage/recordingCodec";
import { parseStudioPlan, type StudioPlan } from "./plan";
import { pointingChecks } from "./qaPointing";
import { runArtifactChecks } from "./qa";

const DURATION_MS = 5_000;

function makePlan(): StudioPlan {
  return parseStudioPlan({
    schemaVersion: 1,
    lesson: { slug: "qa-test", title: "QA test", locale: "en-US" },
    seed: 1,
    workspace: {
      lessonType: "go",
      name: "T",
      entryFilePath: "main.go",
      files: { "main.go": "package main\n" },
    },
    narration: {
      audioPath: "/x.m4a",
      mimeType: "audio/mp4",
      expectedDurationMs: DURATION_MS,
      captions: {
        id: "studio-narration",
        language: "en",
        cues: [
          { start: 0, end: 1_500, text: "hello" },
          { start: 1_500, end: 4_500, text: "world" },
        ],
      },
    },
    runtime: {
      kind: "go-playground",
      defaultMode: "fixture",
      fixture: { latencyMs: 10, result: { status: "success", output: "ok\n", exitCode: 0 } },
    },
    actions: [
      { id: "open", type: "workspace.openFile", at: 10, timeoutMs: 1_000, path: "main.go" },
      { id: "out", type: "expect.output", at: 20, timeoutMs: 1_000, contains: "3 cubed is 27" },
      {
        id: "file",
        type: "expect.file",
        at: 20,
        timeoutMs: 1_000,
        path: "main.go",
        contains: "cube",
      },
    ],
  });
}

function makeRecording(plan: StudioPlan): Recording {
  const selection = {
    startLineNumber: 1,
    startColumn: 1,
    endLineNumber: 1,
    endColumn: 1,
    selectionStartLineNumber: 1,
    selectionStartColumn: 1,
    positionLineNumber: 1,
    positionColumn: 1,
  };
  const runtimeSnapshot = {
    mode: "single-file" as const,
    status: "idle" as const,
    activeTab: "runner" as const,
    isCollapsed: false,
    isFullHeight: false,
    isSettingsOpen: false,
    consoleLines: ["[go-run] go run main.go", "3 cubed is 27", "[go-run] Program exited"],
    terminalScrollLines: {},
  };
  const project = {
    id: "studio-qa-test",
    name: "T",
    lessonType: "go" as const,
    entryFilePath: "main.go",
    folders: [],
    files: {
      "main.go": {
        path: "main.go",
        name: "main.go",
        language: "go",
        content: "package main\n// cube\n",
      },
    },
  };

  return {
    version: 4,
    id: "qa-test-recording",
    name: "QA test recording",
    createdAt: Date.now(),
    duration: DURATION_MS,
    keyframeInterval: 120,
    frames: [
      {
        timestamp: 0,
        isKeyframe: true,
        state: {
          content: "package main\n",
          selection,
          position: { lineNumber: 1, column: 1 },
          viewState: null,
        },
      },
      {
        timestamp: 1_000,
        isKeyframe: false,
      },
    ],
    cursorEvents: [
      { timestamp: 0, x: 0, y: 0, visible: false },
      { timestamp: 900, x: 10, y: 10, visible: true },
    ],
    workspaceEvents: [{ timestamp: 0, snapshot: { project, activeFilePath: "main.go" } }],
    runtimeEvents: [{ timestamp: 1_200, snapshot: runtimeSnapshot }],
    tracks: [
      { id: "editor-1", kind: "editor" },
      { id: "audio-1", kind: "audio", source: "external" },
      { id: "workspace-1", kind: "workspace" },
      { id: "runtime-1", kind: "runtime" },
      { id: "cursor-1", kind: "cursor" },
    ],
    captions: [plan.narration.captions],
    audioSource: "external",
    audioFile: "lesson-qa-test.m4a",
    audioStartOffsetMs: 0,
    streamFinalized: true,
    workspaceSnapshot: { project, activeFilePath: "main.go" },
    runtimeSnapshot,
  };
}

function makePreviewPlan(): StudioPlan {
  return parseStudioPlan({
    schemaVersion: 1,
    lesson: { slug: "preview-qa-test", title: "Preview QA test", locale: "en-US" },
    seed: 2,
    workspace: {
      lessonType: "typescript",
      name: "Preview",
      entryFilePath: "src/main.ts",
      files: {
        "package.json": '{"scripts":{"dev":"vite --host 0.0.0.0"}}',
        "pnpm-lock.yaml": "lockfileVersion: '9.0'\n",
        "src/main.ts": "document.body.textContent = 'Ready';\n",
      },
    },
    narration: {
      audioPath: "/preview.m4a",
      mimeType: "audio/mp4",
      expectedDurationMs: DURATION_MS,
      captions: {
        id: "studio-narration",
        language: "en",
        cues: [{ start: 0, end: 4_500, text: "preview" }],
      },
    },
    runtime: {
      kind: "webcontainer",
      adapterVersion: 1,
      defaultMode: "live",
      initCommand: "pnpm install --frozen-lockfile",
      runCommand: "pnpm dev",
      expectedPort: 5173,
      lockfilePath: "pnpm-lock.yaml",
      environment: {},
    },
    actions: [
      {
        id: "start",
        type: "runtime.start",
        at: 10,
        timeoutMs: 1_000,
        retry: { maxAttempts: 1, delayMs: 0 },
      },
      {
        id: "ready",
        type: "runtime.waitForReady",
        at: 20,
        timeoutMs: 1_000,
        retry: { maxAttempts: 2, delayMs: 10 },
      },
      {
        id: "open-preview",
        type: "preview.open",
        at: 30,
        timeoutMs: 1_000,
        mode: "docked",
        retry: { maxAttempts: 2, delayMs: 10 },
      },
      {
        id: "submit",
        type: "preview.click",
        at: 40,
        timeoutMs: 1_000,
        target: { by: "testId", value: "submit" },
        retry: { maxAttempts: 1, delayMs: 0 },
      },
      {
        id: "assert-result",
        type: "expect.preview",
        at: 50,
        timeoutMs: 1_000,
        target: { by: "testId", value: "result" },
        textContains: "Saved",
        route: "/done",
        retry: { maxAttempts: 2, delayMs: 10 },
      },
    ],
  });
}

function makePreviewRecording(plan: StudioPlan): Recording {
  const recording = makeRecording(plan);
  recording.tracks = [...(recording.tracks ?? []), { id: "preview-1", kind: "preview" }];
  recording.previewEvents = [
    {
      type: "preview_open",
      timestamp: 30,
      isOpen: true,
      mode: "docked",
      size: "small",
    },
    {
      type: "preview_interaction",
      timestamp: 40,
      interaction: {
        type: "click",
        timestamp: 40,
        target: { tagName: "button", testId: "submit", xpath: "/html/body/button" },
      },
    },
    { type: "preview_route_change", timestamp: 45, route: "/done" },
    {
      type: "preview_checkpoint",
      timestamp: 50,
      checkpoint: {
        actionId: "assert-result",
        route: "/done",
        target: {
          attributes: { "data-testid": "result" },
          tagName: "output",
          testId: "result",
          text: "Saved",
          value: null,
        },
      },
    },
  ];
  recording.previewInitialDocuments = [
    {
      version: 2,
      time: 35,
      documentId: "document-1",
      route: "/",
      events: [
        { type: 4, data: {}, timestamp: 1_000 },
        { type: 2, data: {}, timestamp: 1_001 },
      ],
    },
  ];
  recording.previewPatchBatches = [
    {
      version: 2,
      time: 40,
      source: "runtime-preview",
      documentId: "document-1",
      route: "/done",
      events: [{ type: 3, data: {}, timestamp: 1_010 }],
    },
  ];
  return recording;
}

async function checksFor(recording: Recording, plan: StudioPlan) {
  const neBytes = await encodeRecordingToStream(recording);
  return (await runArtifactChecks({ recording, neBytes, plan })).checks;
}

/**
 * The heart of STUDIO-01: the gates must inspect the *decoded* artifact, never
 * the in-memory recording. `goodInMemory` is well-formed; `encodedFrom` is the
 * (possibly defective) recording actually encoded into the `.ne`. Every gate is
 * expected to reflect `encodedFrom`, not `goodInMemory`.
 */
async function checksForMismatch(
  goodInMemory: Recording,
  encodedFrom: Recording,
  plan: StudioPlan,
) {
  const neBytes = await encodeRecordingToStream(encodedFrom);
  return (await runArtifactChecks({ recording: goodInMemory, neBytes, plan })).checks;
}

function failedIds(checks: { id: string; ok: boolean }[]): string[] {
  return checks.filter((check) => !check.ok).map((check) => check.id);
}

describe("runArtifactChecks", () => {
  it("passes a well-formed artifact", async () => {
    const plan = makePlan();
    const checks = await checksFor(makeRecording(plan), plan);
    expect(failedIds(checks)).toEqual([]);
  });

  it("requires silence only on test renders and still fails missing caption or runtime data", async () => {
    const plan = makePlan();
    const narrated = makeRecording(plan);
    const silent = {
      ...narrated,
      tracks: narrated.tracks!.filter((track) => track.kind !== "audio"),
      audioSource: undefined,
      audioFile: undefined,
      audioStartOffsetMs: undefined,
    };
    const silentFailures = async (recording: Recording) => {
      const neBytes = await encodeRecordingToStream(recording);
      return failedIds(
        (await runArtifactChecks({ recording: silent, neBytes, plan, noAudio: true })).checks,
      );
    };
    expect(await silentFailures(silent)).toEqual([]);
    expect(await silentFailures(narrated)).toEqual(["audio.silent"]);
    expect(await silentFailures({ ...silent, audioFile: "stray.ogg" })).toEqual(["audio.silent"]);
    expect(await silentFailures({ ...silent, captions: [], runtimeEvents: [] })).toEqual(
      expect.arrayContaining(["captions.attached", "runtime.monotonic"]),
    );
    expect(failedIds(await checksFor(silent, plan))).toEqual(["tracks.required", "audio.external"]);
  });

  it("ignores defects present only in the in-memory recording (reads the decoded artifact)", async () => {
    // Every one of these mutations is on the in-memory object the caller passes,
    // while the encoded bytes come from a well-formed recording. A gate that
    // (wrongly) read the in-memory object would trip; reading the decoded
    // artifact, all gates stay green.
    const plan = makePlan();
    const badInMemory = makeRecording(plan);
    badInMemory.duration = Number.NaN;
    badInMemory.captions = [];
    badInMemory.cursorEvents = [
      { timestamp: 900, x: 1, y: 1, visible: true },
      { timestamp: 100, x: 2, y: 2, visible: true },
    ];
    badInMemory.tracks = (badInMemory.tracks ?? []).filter((track) => track.kind !== "runtime");
    badInMemory.audioSource = undefined;
    badInMemory.audioFile = undefined;
    badInMemory.workspaceSnapshot!.project.files["main.go"] = {
      path: "main.go",
      name: "main.go",
      language: "go",
      content: "package main\n",
    };
    const { checks } = await runArtifactChecks({
      recording: badInMemory,
      neBytes: await encodeRecordingToStream(makeRecording(plan)),
      plan,
    });
    expect(failedIds(checks)).toEqual([]);
  });

  it("fails duration.finite when the encoded artifact has a zero-length duration", async () => {
    const plan = makePlan();
    const good = makeRecording(plan);
    const zeroDuration = makeRecording(plan);
    // Collapse every timestamped record to 0 so the decoder's
    // max(meta.duration, maxSegmentTime) resolves to a zero-length recording.
    zeroDuration.duration = 0;
    zeroDuration.frames = [zeroDuration.frames[0]];
    zeroDuration.cursorEvents = [{ timestamp: 0, x: 0, y: 0, visible: false }];
    zeroDuration.runtimeEvents = [{ timestamp: 0, snapshot: zeroDuration.runtimeSnapshot! }];
    zeroDuration.captions = [{ ...plan.narration.captions, cues: [] }];
    expect(failedIds(await checksForMismatch(good, zeroDuration, plan))).toContain(
      "duration.finite",
    );
  });

  it("fails when required tracks are missing", async () => {
    const plan = makePlan();
    const recording = makeRecording(plan);
    recording.tracks = recording.tracks!.filter((track) => track.kind !== "runtime");
    const checks = await checksFor(recording, plan);
    expect(failedIds(checks)).toContain("tracks.required");
  });

  it("reports every gate in one fixed order", async () => {
    const plan = makePlan();
    expect((await checksFor(makeRecording(plan), plan)).map((check) => check.id)).toEqual([
      "recording.decodes",
      "duration.finite",
      "frames.monotonic",
      "cursor.monotonic",
      "workspace.monotonic",
      "runtime.monotonic",
      "preview.events.monotonic",
      "preview.documents.monotonic",
      "preview.patches.monotonic",
      "tracks.required",
      "audio.external",
      "captions.attached",
      "preview.records.required",
      "preview.replayData",
      "preview.roundTrip",
      "preview.interactions.authored",
      "preview.noErrors",
      "runtime.noErrors",
      "checkpoint.output.out",
      "checkpoint.file.file",
    ]);
    const previewPlan = makePreviewPlan();
    const previewIds = (await checksFor(makePreviewRecording(previewPlan), previewPlan)).map(
      (check) => check.id,
    );
    expect(previewIds.slice(previewIds.indexOf("preview.records.required"))).toEqual([
      "preview.records.required",
      "preview.replayData",
      "preview.roundTrip",
      "preview.interactions.authored",
      "checkpoint.preview.assert-result",
      "preview.noErrors",
      "runtime.noErrors",
    ]);
  });

  it("fails when the recorded console carries an error line", async () => {
    const plan = makePlan();
    const recording = makeRecording(plan);
    recording.runtimeSnapshot!.consoleLines = [
      "[go-run] go run main.go",
      "[go-run error] Build failed",
    ];
    const checks = await checksFor(recording, plan);
    expect(failedIds(checks)).toContain("runtime.noErrors");
    expect(failedIds(checks)).toContain("checkpoint.output.out");
  });

  it("exempts only the error lines of a run the fixture pins to fail", async () => {
    const base = makePlan();
    const plan = parseStudioPlan({
      ...base,
      runtime: {
        kind: "go-playground",
        defaultMode: "fixture",
        fixture: {
          latencyMs: 10,
          results: {
            "run-1": { status: "success", output: "3 cubed is 27\n", exitCode: 0 },
            "run-2": {
              status: "compile-error",
              output: "",
              compileErrors: "./main.go:4:2: undefined: cube\n",
            },
          },
        },
      },
      actions: [
        base.actions[0],
        { id: "run-1", type: "runtime.run", at: 15, timeoutMs: 1_000 },
        ...base.actions.slice(1),
        { id: "run-2", type: "runtime.run", at: 30, timeoutMs: 1_000 },
      ],
    });
    const recording = makeRecording(plan);
    recording.runtimeSnapshot!.consoleLines = [
      "[go-run] go run main.go",
      "3 cubed is 27",
      "[go-run] Program exited",
      "[go-run] go run main.go",
      "[go-run error] Build failed",
      "./main.go:4:2: undefined: cube",
    ];
    expect(failedIds(await checksFor(recording, plan))).not.toContain("runtime.noErrors");

    // A failure the fixture does not pin is still a broken render.
    recording.runtimeSnapshot!.consoleLines.push(
      "[go-run error] The program took too long to compile and run",
    );
    expect(failedIds(await checksFor(recording, plan))).toContain("runtime.noErrors");
  });

  it("does not mistake program output that prints 'error]' for a runner error", async () => {
    const plan = makePlan();
    const recording = makeRecording(plan);
    // fmt.Println of an []error prints its elements in square brackets.
    recording.runtimeSnapshot!.consoleLines = [
      "[go-run] go run main.go",
      "[not found error]",
      "retry gave [timeout error] twice",
      "3 cubed is 27",
      "[go-run] Program exited",
    ];
    const checks = await checksFor(recording, plan);
    expect(failedIds(checks)).not.toContain("runtime.noErrors");
  });

  it("fails on every runner, formatter and preview error tag", async () => {
    const plan = makePlan();
    const missed: string[] = [];
    for (const line of [
      "[rust-run error] Build failed",
      "[zig-fmt error] zig fmt failed",
      "[gofmt error] Files changed while formatting",
      "[kitefmt error] The formatter stopped",
      "[preview:error] Uncaught TypeError",
    ]) {
      const recording = makeRecording(plan);
      recording.runtimeSnapshot!.consoleLines = ["3 cubed is 27", line];
      if (!failedIds(await checksFor(recording, plan)).includes("runtime.noErrors")) {
        missed.push(line);
      }
    }
    expect(missed).toEqual([]);
  });

  it("matches a preview error tag in any case, at both gates, and runner tags only as written", async () => {
    const plan = makePlan();
    const previewError = makeRecording(plan);
    previewError.runtimeSnapshot!.consoleLines = ["3 cubed is 27", "[Preview:Error] / boom"];
    const failed = failedIds(await checksFor(previewError, plan));
    expect(failed).toContain("preview.noErrors");
    expect(failed).toContain("runtime.noErrors");

    // The runners write their tags lowercase; a program printing the same
    // words in another case is program output.
    const programOutput = makeRecording(plan);
    programOutput.runtimeSnapshot!.consoleLines = ["3 cubed is 27", "[Go-Run Error] not ours"];
    expect(failedIds(await checksFor(programOutput, plan))).not.toContain("runtime.noErrors");
  });

  it("fails when a semantic file checkpoint is missing", async () => {
    const plan = makePlan();
    const recording = makeRecording(plan);
    recording.workspaceSnapshot!.project.files["main.go"] = {
      path: "main.go",
      name: "main.go",
      language: "go",
      content: "package main\n",
    };
    const checks = await checksFor(recording, plan);
    expect(failedIds(checks)).toContain("checkpoint.file.file");
  });

  it("fails when the caption track is missing", async () => {
    const plan = makePlan();
    const recording = makeRecording(plan);
    recording.captions = [];
    const checks = await checksFor(recording, plan);
    expect(failedIds(checks)).toContain("captions.attached");
  });

  it("passes preview records, replay data, interactions, and DOM checkpoints", async () => {
    const plan = makePreviewPlan();
    expect(failedIds(await checksFor(makePreviewRecording(plan), plan))).toEqual([]);
  });

  it("fails a corrupt preview checkpoint with a diagnostic screenshot", async () => {
    const plan = makePreviewPlan();
    const recording = makePreviewRecording(plan);
    recording.previewEvents!.at(-1)!.checkpoint!.target!.text = "Not saved";
    const { checks } = await runArtifactChecks({
      recording,
      neBytes: await encodeRecordingToStream(recording),
      plan,
      capturePreviewScreenshot: async () => ({
        dataUrl: "data:image/png;base64,cHJldmlldw==",
        height: 480,
        width: 640,
      }),
    });
    const checkpoint = checks.find((check) => check.id === "checkpoint.preview.assert-result");
    expect(checkpoint?.ok).toBe(false);
    expect(checkpoint?.diagnostic?.previewScreenshot).toMatchObject({ width: 640, height: 480 });
  });

  it("fails when preview replay data or preview error state is missing", async () => {
    const plan = makePreviewPlan();
    const recording = makePreviewRecording(plan);
    recording.previewPatchBatches = [];
    recording.runtimeSnapshot!.latestPreviewMessage = {
      id: 1,
      kind: "uncaught-exception",
      text: "boom",
      port: 5173,
      pathname: "/",
    };
    const checks = await checksFor(recording, plan);
    const failed = failedIds(checks);
    expect(failed).toContain("preview.records.required");
    expect(failed).toContain("preview.replayData");
    expect(failed).toContain("preview.noErrors");
  });
});

describe("preview.scroll authored commands", () => {
  function scrollPlan(top: number, target?: { by: "testId"; value: string }): StudioPlan {
    const base = makePreviewPlan();
    return parseStudioPlan({
      ...base,
      actions: [
        ...base.actions.slice(0, 3),
        {
          id: "scroll",
          type: "preview.scroll",
          at: 40,
          timeoutMs: 1_000,
          top,
          ...(target ? { target } : {}),
          retry: { maxAttempts: 1, delayMs: 0 },
        },
      ],
    });
  }

  function scrollRecording(plan: StudioPlan, scrolls: NonNullable<Recording["previewEvents"]>) {
    const recording = makePreviewRecording(plan);
    recording.previewEvents = [recording.previewEvents![0], ...scrolls];
    return recording;
  }

  async function interactionCheck(plan: StudioPlan, recording: Recording) {
    const checks = await checksFor(recording, plan);
    return checks.find((check) => check.id === "preview.interactions.authored")!;
  }

  const pageScroll = (scrollTop: number, maxScrollTop?: number) => ({
    type: "preview_scroll" as const,
    timestamp: 40,
    scrollTop,
    scrollLeft: 0,
    ...(maxScrollTop === undefined ? {} : { maxScrollTop, maxScrollLeft: 0 }),
  });

  it("matches a scroll recorded at the authored position", async () => {
    const plan = scrollPlan(300);
    expect((await interactionCheck(plan, scrollRecording(plan, [pageScroll(300, 423)]))).ok).toBe(
      true,
    );
  });

  it("matches a scroll to a position past the end when the page stopped at its end", async () => {
    // The footer is asked for with 5000; a taller preview leaves less to scroll,
    // so the page ends at whatever its own size allows.
    const plan = scrollPlan(5_000);
    for (const end of [291, 423, 523]) {
      expect((await interactionCheck(plan, scrollRecording(plan, [pageScroll(end, end)]))).ok).toBe(
        true,
      );
    }
  });

  it("fails a scroll that fell short of the authored position without reaching the end", async () => {
    const plan = scrollPlan(5_000);
    const check = await interactionCheck(plan, scrollRecording(plan, [pageScroll(300, 423)]));
    expect(check.ok).toBe(false);
    expect(check.detail).toContain("scroll (preview.scroll)");
  });

  it("fails a scroll recorded past the authored position", async () => {
    const plan = scrollPlan(300);
    expect((await interactionCheck(plan, scrollRecording(plan, [pageScroll(400, 423)]))).ok).toBe(
      false,
    );
  });

  it("does not take a page that cannot scroll as having scrolled to the end", async () => {
    // A layout change can leave an event at 0 with nothing to scroll; it is no
    // evidence that the authored scroll to the end happened.
    const plan = scrollPlan(5_000);
    expect((await interactionCheck(plan, scrollRecording(plan, [pageScroll(0, 0)]))).ok).toBe(
      false,
    );
  });

  it("matches a clamped scroll only when the recording carries the page's maximum", async () => {
    const plan = scrollPlan(5_000);
    expect((await interactionCheck(plan, scrollRecording(plan, [pageScroll(423)]))).ok).toBe(false);
  });

  it("matches an element scroll that stopped at the end of the scroller", async () => {
    const plan = scrollPlan(400, { by: "testId", value: "reviews" });
    const elementScroll = (scrollTop: number, maxScrollTop: number) => ({
      type: "preview_interaction" as const,
      timestamp: 40,
      interaction: {
        type: "scroll" as const,
        timestamp: 40,
        target: { tagName: "div", testId: "reviews" },
        data: { scrollTop, scrollLeft: 0, maxScrollTop, maxScrollLeft: 0, isDocument: false },
      },
    });
    expect(
      (await interactionCheck(plan, scrollRecording(plan, [elementScroll(127, 127)]))).ok,
    ).toBe(true);
    expect((await interactionCheck(plan, scrollRecording(plan, [elementScroll(64, 127)]))).ok).toBe(
      false,
    );
  });
});

describe("runArtifactChecks decoded-artifact authority (STUDIO-01)", () => {
  it("fails checkpoint.file when the encoded artifact lacks the file content, even with a good in-memory recording", async () => {
    const plan = makePlan();
    const good = makeRecording(plan);
    const missingFile = makeRecording(plan);
    missingFile.workspaceSnapshot!.project.files["main.go"] = {
      path: "main.go",
      name: "main.go",
      language: "go",
      content: "package main\n",
    };
    expect(failedIds(await checksForMismatch(good, missingFile, plan))).toContain(
      "checkpoint.file.file",
    );
  });

  it("fails captions.attached when the encoded artifact dropped the caption track", async () => {
    const plan = makePlan();
    const good = makeRecording(plan);
    const noCaptions = makeRecording(plan);
    noCaptions.captions = [];
    expect(failedIds(await checksForMismatch(good, noCaptions, plan))).toContain(
      "captions.attached",
    );
  });

  it("fails tracks.required when the encoded artifact is missing each required track", async () => {
    const plan = makePlan();
    const good = makeRecording(plan);
    for (const kind of ["editor", "audio", "workspace", "runtime", "cursor"] as const) {
      const missingTrack = makeRecording(plan);
      missingTrack.tracks = (missingTrack.tracks ?? []).filter((track) => track.kind !== kind);
      // Each removed required track must trip tracks.required on the decoded
      // artifact even though the in-memory recording still has every track.
      expect({
        kind,
        failed: failedIds(await checksForMismatch(good, missingTrack, plan)),
      }).toEqual({ kind, failed: expect.arrayContaining(["tracks.required"]) });
    }
  });

  it.each([
    {
      gate: "frames.monotonic",
      drop: (recording: Recording) => {
        recording.frames = [];
      },
    },
    {
      gate: "cursor.monotonic",
      drop: (recording: Recording) => {
        recording.cursorEvents = [];
      },
    },
    {
      gate: "workspace.monotonic",
      drop: (recording: Recording) => {
        recording.workspaceEvents = [];
      },
    },
    {
      gate: "runtime.monotonic",
      drop: (recording: Recording) => {
        recording.runtimeEvents = [];
      },
    },
  ])(
    "fails $gate when the encoded artifact drops that required event stream but preserves its track metadata",
    async ({ gate, drop }) => {
      const plan = makePlan();
      const good = makeRecording(plan);
      const missingEvents = makeRecording(plan);
      drop(missingEvents);

      expect(failedIds(await checksForMismatch(good, missingEvents, plan))).toContain(gate);
    },
  );

  it("fails runtime.noErrors when the encoded artifact carries an error console line", async () => {
    const plan = makePlan();
    const good = makeRecording(plan);
    const erroredConsole = makeRecording(plan);
    erroredConsole.runtimeSnapshot!.consoleLines = [
      "[go-run] go run main.go",
      "[go-run error] Build failed",
    ];
    erroredConsole.runtimeEvents = [
      { timestamp: 1_200, snapshot: erroredConsole.runtimeSnapshot! },
    ];
    const failed = failedIds(await checksForMismatch(good, erroredConsole, plan));
    expect(failed).toContain("runtime.noErrors");
    expect(failed).toContain("checkpoint.output.out");
  });
});

describe("recorded teaching cues", () => {
  function point({
    landing = 1480,
    release = 3000,
    show = true,
    pdf = false,
    offset = 0,
    priorRest = false,
    travelMs,
  }: {
    landing?: number;
    release?: number;
    show?: boolean;
    pdf?: boolean;
    offset?: number;
    priorRest?: boolean;
    travelMs?: number;
  } = {}) {
    const plan = makePlan();
    const timing = { id: "answer", at: 1020, arriveByMs: 1500, durationMs: 800, timeoutMs: 1000 };
    const action = pdf
      ? { ...timing, type: "pdf.point" as const, target: { x: 0.5, y: 0.25 } }
      : {
          ...timing,
          type: "editor.point" as const,
          target: { file: "main.go", text: "main", occurrence: 1 },
        };
    plan.actions = [action];
    plan.narration.captions.cues[1].words = [{ start: 1500, end: 2000, text: "world" }];
    const recording = makeRecording(plan);
    recording.audioStartOffsetMs = offset;
    if (pdf) {
      const page = { sourceIndex: 0, isOpen: true, page: 1, zoom: 1, x: 0.5, y: 0.5 };
      recording.pdfEvents = [
        { ...page, timestamp: 1020, point: { x: 0.45, y: 0.25 } },
        { ...page, timestamp: landing, point: { x: show ? 0.5 : 0.4, y: 0.25 } },
        { ...page, timestamp: release },
      ];
    } else {
      const pos = { visible: true, x: 12, y: 43 };
      recording.cursorEvents = [
        { ...pos, timestamp: 1020, pointing: "moving" },
        { ...pos, timestamp: landing, pointing: show ? "rest" : undefined },
        { ...pos, timestamp: release, pointing: "moving" },
      ];
      if (priorRest) {
        recording.cursorEvents.splice(0, 2, { ...pos, timestamp: 600, pointing: "rest" });
      }
    }
    return pointingChecks(plan, recording, [
      {
        actionId: "answer",
        actionType: action.type,
        status: "ok",
        plannedAtMs: 1020,
        startedAtMs: 1020,
        endedAtMs: landing + 10,
        detail: { travelMs },
      },
    ])[0];
  }

  it("keeps the end of a reading when the next move starts on the same tick", () => {
    const plan = makePlan();
    plan.actions = [
      {
        id: "label",
        type: "surface.point",
        target: { id: "preview-browser-tab" },
        at: 1000,
        durationMs: 800,
        timeoutMs: 3000,
        arriveByMs: 1500,
        reading: [{ startMs: 1500, endMs: 2400, edge: 1 }],
      },
    ];
    const target = {
      id: "preview-browser-tab",
      x: 0,
      y: 20,
      rect: { left: 0, top: 0, width: 80, height: 20 },
      focusArea: { left: 0, top: 0, width: 1, height: 1 },
    };
    const pos = { visible: true, x: 0, y: 20 };
    const recording = makeRecording(plan);
    const check = (progress: number, id = target.id) => {
      recording.cursorEvents = [
        {
          ...pos,
          timestamp: 1480,
          pointing: "rest",
          target: { ...target, id, reading: { progress: 0 } },
        },
        {
          ...pos,
          timestamp: 2010,
          pointing: "rest",
          target: { ...target, id, reading: { progress: 0.6 } },
        },
        {
          ...pos,
          timestamp: 2400,
          pointing: "rest",
          target: { ...target, id, reading: { progress } },
        },
        { ...pos, timestamp: 2400.5, pointing: "moving" },
      ];
      return pointingChecks(plan, recording, [
        {
          actionId: "label",
          actionType: "surface.point",
          status: "ok",
          plannedAtMs: 1000,
          startedAtMs: 1000,
          endedAtMs: 2400.3,
          detail: { travelMs: 480 },
        },
      ])[0];
    };
    expect(check(1).ok).toBe(true);
    expect(check(0.95)).toMatchObject({
      ok: false,
      detail: expect.stringContaining("complete phrase"),
    });
    expect(check(1, "other").ok).toBe(false);
  });

  it("does not pass a lost gesture on the strength of a previous rest", () => {
    expect(point({ priorRest: true, travelMs: 460 })).toMatchObject({
      ok: false,
      detail: expect.stringContaining("no recorded rest"),
    });
    expect(point({ priorRest: true, travelMs: 0 }).ok).toBe(true);
  });

  it.each([false, true])("checks the rest in the decoded track (PDF %s)", (pdf) => {
    expect(point({ pdf, landing: 1680, offset: 200 }).ok).toBe(true);
    expect(point({ pdf, release: 2050, offset: 200 }).ok).toBe(false);
    expect(point({ pdf })).toMatchObject({
      id: "pointing.arrival",
      ok: true,
      advisory: true,
      detail: expect.stringContaining("1520 ms"),
    });
    expect(point({ pdf, show: false })).toMatchObject({
      ok: false,
      detail: expect.stringContaining("no recorded rest"),
    });
    expect(point({ pdf, landing: 2100 })).toMatchObject({
      ok: false,
      detail: expect.stringContaining("600 ms late"),
    });
    expect(point({ pdf, release: 1750 })).toMatchObject({
      ok: false,
      detail: expect.stringContaining("left before"),
    });
  });
});
