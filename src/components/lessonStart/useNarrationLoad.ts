import { useSyncExternalStore } from "react";
import { useSelector } from "@xstate/react";
import type { ActorRefFrom } from "xstate";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { EDITOR_SYSTEM_IDS, getEditorSystemActor } from "../../core/src/machine/actorSystem";
import type { audioPlaybackActor, NarrationLoadFacts } from "../../core/src/machine/audioActor";

/** A lesson's narration player: the actor that plays it and says how its loading goes. */
export type NarrationPlayer = ActorRefFrom<typeof audioPlaybackActor>;

/**
 * The loaded lesson's narration player, while it has one. Another lesson gets another
 * player, so what was said about the last one is not carried over.
 */
export const useNarrationPlayer = (): NarrationPlayer | undefined =>
  NextEditorActorContext.useSelector((state) => state.children.audioPlayer);

/** Fallback store only for an isolated `audioPlaybackActor` running outside `editorMachine`. */
const standaloneFacts = new WeakMap<NarrationPlayer, NarrationLoadFacts>();

/**
 * How the loading of the lesson's narration is going, as its player reports it; null
 * until it has said anything. In the editor system, reads the invoked `narrationLoad`
 * `fromTransition` sibling actor through `@xstate/react`'s `useSelector`, so facts
 * reported before this hook subscribed are preserved in the actor's snapshot context
 * and update synchronously before the machine ends a hold.
 */
export function useNarrationLoad(player: NarrationPlayer | undefined): NarrationLoadFacts | null {
  const loadActor = player
    ? getEditorSystemActor(player, EDITOR_SYSTEM_IDS.narrationLoad)
    : undefined;
  const systemFacts = useSelector(loadActor, (snapshot) => snapshot?.context ?? null);

  const subscribeStandalone = (onChange: () => void) => {
    if (!player || loadActor) return () => {};
    const subscription = player.on("NARRATION_LOAD", (facts) => {
      const { type: _type, ...next } = facts;
      standaloneFacts.set(player, next);
      onChange();
    });
    return () => subscription.unsubscribe();
  };
  const isolatedFacts = useSyncExternalStore(
    subscribeStandalone,
    () => (player && !loadActor ? standaloneFacts.get(player) : null) ?? null,
  );

  if (!player) return null;
  return loadActor ? systemFacts : isolatedFacts;
}
