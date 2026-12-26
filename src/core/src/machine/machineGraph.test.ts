import { describe, expect, it } from "vite-plus/test";
import { fromTransition, initialTransition, transition, type SnapshotFrom } from "xstate";
import {
  adjacencyMapToArray,
  getAdjacencyMap,
  getShortestPaths,
  getSimplePaths,
} from "xstate/graph";
import { EDITOR_SYSTEM_IDS } from "./actorSystem";
import { editorMachine } from "./editorMachine";
import { summarizeMachineGraph } from "./testing/machineGraph";
import { recordingLoaded } from "./testing/recordingLoaded";
import { narrationLoadActor, type NarrationLoadEvent } from "./narrationLoadActor";
import { createRecording } from "./testing/takeFixtures";
import { timelineMachine } from "./timelineMachine";
import type { EditorMachineEvent } from "./types";

describe("machineGraph (xstate/graph)", () => {
  it("checks editor child registrations and reaches every editor leaf", () => {
    const summary = summarizeMachineGraph(editorMachine);

    expect(summary.deadEndLeafStateIds).toEqual([]);
    expect(summary.compoundStateIds).toEqual([
      "editor.recording",
      "editor.playback",
      "editor.playback.playing",
    ]);
    expect(summary.leafStateIds).toEqual([
      "editor.idle",
      "editor.startingRecording",
      "editor.recording.running",
      "editor.recording.paused",
      "editor.stoppingRecording",
      "editor.loading",
      "editor.playback.ready",
      "editor.playback.playing.running",
      "editor.playback.playing.buffering",
      "editor.playback.paused",
      "editor.playback.ended",
    ]);
    expect(summary.invocations).toEqual([
      {
        stateId: "editor.recording",
        id: "mouseTracker",
        src: "mouseTracking",
        systemId: EDITOR_SYSTEM_IDS.mouseTracker,
      },
      {
        stateId: "editor.loading",
        id: "recordingLoader",
        src: "loadRecording",
        systemId: EDITOR_SYSTEM_IDS.recordingLoader,
      },
      {
        stateId: "editor.playback",
        id: "timelineActor",
        src: "timeline",
        systemId: EDITOR_SYSTEM_IDS.timeline,
      },
      {
        stateId: "editor.playback",
        id: "narrationLoadActor",
        src: "narrationLoad",
        systemId: EDITOR_SYSTEM_IDS.narrationLoad,
      },
    ]);

    const recording = createRecording();
    const events: EditorMachineEvent[] = [
      { type: "START_RECORDING" },
      {
        type: "AUDIO_RECORDING_STARTED",
        mediaRecorder: {} as MediaRecorder,
        mimeType: "audio/webm",
        startedAtMs: 0,
        startedAtPerf: 0,
      },
      { type: "PAUSE_RECORDING" },
      { type: "RESUME_RECORDING" },
      { type: "STOP_RECORDING" },
      { type: "AUDIO_RECORDING_STOPPED", blob: new Blob(["audio"], { type: "audio/webm" }) },
      { type: "LOAD_RECORDING", recording },
      recordingLoaded({ recording, duration: recording.duration }),
      { type: "PLAY" },
      { type: "AUDIO_PLAYBACK_STALLED" },
      { type: "AUDIO_PLAYBACK_RESUMED" },
      { type: "PAUSE" },
      { type: "FINISHED" },
      { type: "STOP" },
      { type: "UNLOAD" },
    ];

    // Graph traversal shares one mock system across branches. Pure transitions
    // give each step a fresh system, so two paths invoking the same child never
    // compete for a systemId. Use the real guards and no live media actors.
    const [initial] = initialTransition(editorMachine, {
      editorRef: { current: null },
      enableAudioRecording: true,
    });
    const model = fromTransition(
      (snapshot: typeof initial, event: EditorMachineEvent) =>
        transition(editorMachine, snapshot, event)[0],
      initial,
    );
    const paths = getShortestPaths(model, {
      events,
      limit: 2000,
      serializeState: ({ context: snapshot }) =>
        JSON.stringify([
          snapshot.value,
          snapshot.context.audio.isRecording,
          !!snapshot.context.recording,
        ]),
    });
    const snapshots = paths.map(({ state }) => state.context);
    expect(summary.unreachableLeaves(snapshots.map((s) => s.value))).toEqual([]);
    for (const snapshot of snapshots) {
      expect(snapshot.hasTag("takeInProgress")).toBe(
        snapshot.matches("startingRecording") ||
          snapshot.matches("recording") ||
          snapshot.matches("stoppingRecording"),
      );
      expect(snapshot.hasTag("replayOwnsWorkspace")).toBe(
        snapshot.matches("loading") || snapshot.matches("playback"),
      );
    }
  });

  it("verifies timelineMachine reachability and clock invariants across all simple paths", () => {
    const summary = summarizeMachineGraph(timelineMachine);
    expect(summary.deadEndLeafStateIds).toEqual([]);
    expect(summary.leafStateIds).toEqual([
      "timeline.stopped",
      "timeline.running",
      "timeline.paused",
    ]);

    const traversalOptions = {
      input: { duration: 1000, speed: 1, startPosition: 0 },
      events: [
        { type: "START" as const },
        { type: "PAUSE" as const },
        { type: "STOP" as const },
        { type: "SEEK" as const, time: 400 },
        { type: "SET_SPEED" as const, speed: 2 },
      ],
      serializeState: (snapshot: SnapshotFrom<typeof timelineMachine>) =>
        JSON.stringify({
          value: snapshot.value,
          currentTime: snapshot.context.currentTime,
          speed: snapshot.context.speed,
        }),
    };

    const simplePaths = getSimplePaths(timelineMachine, traversalOptions);
    expect(summary.unreachableLeaves(simplePaths.map(({ state }) => state.value))).toEqual([]);
    for (const path of simplePaths) {
      expect(path.state.context.currentTime).toBeGreaterThanOrEqual(0);
      expect(path.state.context.currentTime).toBeLessThanOrEqual(path.state.context.duration);
      expect(path.state.context.speed).toBeGreaterThan(0);
    }

    // Pure `initialTransition` and `transition` work cleanly without spawning the rAF ticker.
    const [initial] = initialTransition(timelineMachine, {
      duration: 1000,
      speed: 1,
      startPosition: 100,
    });
    expect(initial.value).toBe("stopped");
    const [running] = transition(timelineMachine, initial, { type: "START" });
    expect(running.value).toBe("running");
    const [seeked] = transition(timelineMachine, running, { type: "SEEK", time: 750 });
    expect(seeked.context.currentTime).toBe(750);
  });

  it("traverses narrationLoadActor (fromTransition) via xstate/graph", () => {
    const events: NarrationLoadEvent[] = [
      {
        type: "NARRATION_LOAD",
        stage: "warming",
        readyState: 1,
        bufferedAheadSeconds: 0.5,
        dataArrivals: 1,
      },
      {
        type: "NARRATION_LOAD",
        stage: "warmed",
        readyState: 4,
        bufferedAheadSeconds: 2,
        dataArrivals: 3,
      },
      { type: "RESET" },
    ];
    const adjacency = getAdjacencyMap(narrationLoadActor, { events });
    const triples = adjacencyMapToArray(adjacency);
    const stages = new Set(triples.map((triple) => triple.nextState.context?.stage ?? "null"));
    expect(stages).toEqual(new Set(["null", "warming", "warmed"]));
  });
});
