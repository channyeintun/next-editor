import type { DoneActorEvent, OutputFrom } from "xstate";
import { EDITOR_SYSTEM_IDS } from "../actorSystem";
import type { loadRecordingActor } from "../loadRecordingActor";
import type { EditorMachineEvent } from "../types";

// A synchronous walk never starts the promise actor. Supply the completion
// XState would send, keeping internal events out of the editor's public API.
export function recordingLoaded(output: OutputFrom<typeof loadRecordingActor>): EditorMachineEvent {
  const actorId = EDITOR_SYSTEM_IDS.recordingLoader;
  const event: DoneActorEvent<typeof output, typeof actorId> = {
    type: `xstate.done.actor.${actorId}`,
    actorId,
    output,
  };
  return event as unknown as EditorMachineEvent;
}
