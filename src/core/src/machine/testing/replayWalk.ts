import type * as monaco from "monaco-editor";
import { createActor, type ActorScope } from "xstate";
import type { Recording, RecordingStreamDelta } from "../../types";
import { editorMachine } from "../editorMachine";
import { RECORDING_TRACK_NAMES, type RecordingTracks } from "../recordingAssembly";
import { STREAM_DELTA_KEY } from "../replayActions";
import type { EditorMachineContext, EditorMachineEvent, EditorMachineHostHooks } from "../types";
import { recordingLoaded } from "./recordingLoaded";
import type { EditorActorRef, EditorMachineSnapshot } from "../../useNextEditor";

// Replay tests and scripts/recordings-check.ts drive the machine synchronously.
// XState chooses branches and runs assignments, raised events and host actions
// in their original order. Media, the clock and workspace persistence stay idle.

const noopAction = () => {};

/** Built-in XState actor lifecycle actions skipped by the actorless playback walk. */
const SKIPPED_BUILTIN_ACTION_TYPES: ReadonlySet<string> = new Set([
  "xstate.spawnChild",
  "xstate.stopChild",
  "xstate.sendTo",
]);

const playbackWalkMachine = editorMachine.provide({
  actions: {
    spawnPlaybackAudio: noopAction,
    startPlaybackActors: noopAction,
    pausePlaybackActors: noopAction,
    seekPlaybackActors: noopAction,
    syncPlaybackAudioToTimeline: noopAction,
    syncPlaybackActorsSpeed: noopAction,
    syncPlaybackAudioVolume: noopAction,
    holdPlaybackForNarration: noopAction,
    releasePlaybackHold: noopAction,
    syncStreamedRecordingGrowth: noopAction,
    preserveLearnerWorkspace: noopAction,
    stopAudioPlayer: noopAction,
    stopAudioRecorder: noopAction,
  },
});

type WalkScope = ActorScope<EditorMachineSnapshot, EditorMachineEvent>;

function createWalkScope(self: EditorActorRef): WalkScope {
  return {
    self,
    id: self.id,
    sessionId: self.sessionId,
    logger: noopAction,
    defer: noopAction,
    emit: noopAction,
    system: self.system,
    stopChild: noopAction,
    actionExecutor: (action) => {
      if (SKIPPED_BUILTIN_ACTION_TYPES.has(action.type)) return;
      action.exec?.(action.info, action.params);
    },
  };
}

/** The playback substates a walk can be in. */
export type PlaybackState = "ready" | "playing" | "paused" | "ended";

/** The editor machine during playback, as far as a walk takes it. */
export interface PlaybackMachine {
  context: EditorMachineContext;
  state: PlaybackState;
  snapshot: EditorMachineSnapshot;
  readonly scope: WalkScope;
}

function playbackStateOf(snapshot: EditorMachineSnapshot): PlaybackState {
  if (snapshot.matches({ playback: "ready" })) return "ready";
  if (snapshot.matches({ playback: "playing" })) return "playing";
  if (snapshot.matches({ playback: "paused" })) return "paused";
  if (snapshot.matches({ playback: "ended" })) return "ended";
  throw new Error(
    `The walk only moves between playback's substates, not to ${JSON.stringify(snapshot.value)}`,
  );
}

/**
 * Sends `event` to the machine in its playback substate through XState's real
 * `StateMachine.transition` engine. An event no branch matches (even an empty
 * swallowing branch like `paused.on.TICK: {}` counts as matched) stops the walk.
 */
export function send(machine: PlaybackMachine, event: EditorMachineEvent): void {
  if (playbackWalkMachine.getTransitionData(machine.snapshot, event).length === 0) {
    throw new Error(`No branch takes ${event.type} in ${machine.state}`);
  }
  const nextSnapshot = playbackWalkMachine.transition(machine.snapshot, event, machine.scope);
  machine.state = playbackStateOf(nextSnapshot);
  machine.snapshot = nextSnapshot;
  machine.context = nextSnapshot.context;
}

/**
 * What `load` needs. Every field but `onError` is required: a replay test states what
 * it loads.
 */
export interface WalkLoad {
  recording: Recording;
  hooks: EditorMachineHostHooks;
  /** The timeline's length, as the loadRecording actor reports it. */
  duration: number;
  /** The editor the host has when the recording loads, or null for none. */
  editor: monaco.editor.IStandaloneCodeEditor | null;
  /**
   * Where a replay action reports a damaged track, from the load's own apply on. A
   * test's tracks are whole, so by default the report is thrown; a check of real
   * recordings counts it instead.
   */
  onError?: (error: Error) => void;
}

const throwReport = (error: Error) => {
  throw error;
};

/** Drives `idle` -> `loading` -> `loading.onDone` -> `playback.ready` synchronously. */
export function load({
  recording,
  hooks,
  duration,
  editor,
  onError = throwReport,
}: WalkLoad): PlaybackMachine {
  // One unstarted root per walk supplies an isolated system for its children.
  const root = createActor(playbackWalkMachine, {
    input: { editorRef: { current: editor }, ...hooks, onError },
  });
  const scope = createWalkScope(root);
  const loading = playbackWalkMachine.transition(
    root.getSnapshot(),
    { type: "LOAD_RECORDING", recording },
    scope,
  );
  const ready = playbackWalkMachine.transition(
    loading,
    recordingLoaded({ recording, duration }),
    scope,
  );

  return {
    scope,
    snapshot: ready,
    context: ready.context,
    state: playbackStateOf(ready),
  };
}

/**
 * Streams `records` in: pushed into the loaded arrays in place (APPEND_RECORDING_DELTA),
 * or as a longer copy of the recording (`extend`, EXTEND_RECORDING). The delta puts each
 * track's records where the machine reads them (STREAM_DELTA_KEY).
 */
export function grow(
  machine: PlaybackMachine,
  records: Partial<RecordingTracks>,
  extend: boolean,
): void {
  const recording = machine.context.recording!;
  if (extend) {
    const longer: Recording = { ...recording };
    const tracks = longer as Partial<Record<keyof RecordingTracks, unknown[]>>;
    for (const name of RECORDING_TRACK_NAMES) {
      const added = records[name];
      if (added?.length) tracks[name] = [...(recording[name] ?? []), ...added];
    }
    send(machine, { type: "EXTEND_RECORDING", recording: longer });
    return;
  }
  const delta = {
    cursor: machine.context.recordingStreamCursor + 1,
    recordingId: recording.id,
    duration: recording.duration,
    streamFinalized: false,
  } as RecordingStreamDelta;
  const fields = delta as unknown as Record<string, unknown[]>;
  for (const name of RECORDING_TRACK_NAMES) {
    fields[STREAM_DELTA_KEY[name]] = records[name] ?? [];
  }
  send(machine, { type: "APPEND_RECORDING_DELTA", delta });
}
