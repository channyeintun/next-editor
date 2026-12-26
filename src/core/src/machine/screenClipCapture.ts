import type { ScreenClip } from "../screenClips";
import type { EditorActionArgs, EditorContextUpdate, EditorMachineContext } from "./types";
import type { ScreenRecordingInput } from "./screenActor";
import type { RecorderControlEvent } from "./recorderControl";
import { getRecordingTimestamp, mediaTimeAt } from "./recordingSession";

// A separate child from the opt-in local recording. Only this child may
// contribute footage to a lesson, and only one clip can be open at a time.
export const SCREEN_CLIP_RECORDER = "screenClipRecorder";

export type ScreenClipControlEvent =
  | { type: "START_SCREEN_CLIP"; stream: MediaStream }
  | { type: "STOP_SCREEN_CLIP" };

export interface ScreenClipCapture {
  stream: MediaStream;
  stopping: boolean;
}

export interface ScreenClipSession {
  screenClip?: ScreenClipCapture;
  screenClips?: ScreenClip[];
  screenClipError?: string;
}

interface ClipEnqueue {
  spawnChild: (
    src: "screenRecording",
    options: { id: string; input: ScreenRecordingInput },
  ) => void;
  sendTo: (actor: string, event: RecorderControlEvent) => void;
  assign: (updater: Partial<EditorMachineContext>) => void;
}

export function releaseScreenClipStream({ context, event }: EditorActionArgs): void {
  if (event.type !== "START_SCREEN_CLIP") return;
  if (event.stream === context.session?.screenClip?.stream || event.stream === context.screenStream)
    return;
  for (const track of event.stream.getTracks()) track.stop();
}

export function startScreenClip({
  context,
  event,
  enqueue,
}: EditorActionArgs & { enqueue: ClipEnqueue }) {
  if (event.type !== "START_SCREEN_CLIP") return;
  const { session } = context;
  if (!session || session.screenClip || event.stream === context.screenStream) {
    releaseScreenClipStream({ context, event });
    return;
  }

  session.screenClip = { stream: event.stream, stopping: false };
  session.screenClipError = undefined;
  enqueue.assign({ session });
  enqueue.spawnChild("screenRecording", {
    id: SCREEN_CLIP_RECORDER,
    input: {
      stream: event.stream,
      sessionStartedAtPerf: session.startedAtPerf,
      // Pauses leave no gap. Retakes are applied at assembly, like camera cuts.
      clipClock: () => mediaTimeAt(session, getRecordingTimestamp(session)),
    },
  });
  enqueue.sendTo(SCREEN_CLIP_RECORDER, { type: "START" });
}

export function stopScreenClip({ context, enqueue }: EditorActionArgs & { enqueue: ClipEnqueue }) {
  const { session } = context;
  if (!session?.screenClip || session.screenClip.stopping) return;
  session.screenClip = { ...session.screenClip, stopping: true };
  enqueue.assign({ session });
  enqueue.sendTo(SCREEN_CLIP_RECORDER, { type: "STOP" });
}

export function finishScreenClip({ context, event }: EditorActionArgs): EditorContextUpdate {
  const { session } = context;
  if (!session?.screenClip || event.type !== "SCREEN_CLIP_FINISHED") return {};
  session.screenClip = undefined;
  if (event.clip) {
    (session.screenClips ??= []).push(event.clip);
  } else {
    session.screenClipError = event.error;
  }
  return { session };
}
