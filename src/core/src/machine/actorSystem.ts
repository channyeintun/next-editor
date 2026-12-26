import type { ActorRefFrom, ActorSystem, AnyActorRef, SnapshotFrom } from "xstate";
import type { editorMachine } from "./editorMachine";

// These IDs are unique within one editor. Screen recorders can overlap as
// they finalize, so each uses its own capture ID instead.
export const EDITOR_SYSTEM_IDS = {
  editor: "editor",
  timeline: "timeline",
  narrationLoad: "narrationLoad",
  audioPlayer: "audioPlayer",
  recordingAudioPlayer: "recordingAudioPlayer",
  audioRecorder: "audioRecorder",
  cameraRecorder: "cameraRecorder",
  mouseTracker: "mouseTracker",
  recordingLoader: "recordingLoader",
} as const;

type Children = SnapshotFrom<typeof editorMachine>["children"];
type SystemId = (typeof EDITOR_SYSTEM_IDS)[keyof typeof EDITOR_SYSTEM_IDS];

// Use setup().types.children as the source of truth for the actor types.
// The timeline and progress actors have different local and system IDs.
type RegisteredActors = {
  [K in SystemId]: K extends "editor"
    ? ActorRefFrom<typeof editorMachine>
    : NonNullable<Children[K extends "timeline" | "narrationLoad" ? `${K}Actor` : K]>;
};

type System = AnyActorRef["system"];

export function getEditorSystemActor<K extends SystemId>(
  source: System | { readonly system: System },
  systemId: K,
): RegisteredActors[K] | undefined {
  const system: ActorSystem<{ actors: RegisteredActors }> =
    "system" in source ? source.system : source;
  return system.get(systemId);
}
