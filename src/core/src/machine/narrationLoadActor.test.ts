import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createActor, waitFor } from "xstate";
import { EDITOR_SYSTEM_IDS, getEditorSystemActor } from "./actorSystem";
import { warmNarration, type NarrationLoadFacts } from "./audioActor";
import { editorMachine } from "./editorMachine";
import { narrationLoadActor } from "./narrationLoadActor";
import { createRecording } from "./testing/takeFixtures";

describe("narrationLoadActor (fromTransition)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("starts at null, transitions on NARRATION_LOAD, deduplicates identical facts, and resets", () => {
    const actor = createActor(narrationLoadActor).start();
    expect(actor.getSnapshot().context).toBeNull();

    const warming: NarrationLoadFacts = {
      stage: "warming",
      readyState: 1,
      bufferedAheadSeconds: 1.5,
      dataArrivals: 2,
    };
    actor.send({ type: "NARRATION_LOAD", ...warming });
    const firstSnapshot = actor.getSnapshot().context;
    expect(firstSnapshot).toEqual(warming);

    // Repeating identical facts preserves object identity so selectors do not churn.
    actor.send({ type: "NARRATION_LOAD", ...warming });
    expect(actor.getSnapshot().context).toBe(firstSnapshot);

    actor.send({ type: "RESET" });
    expect(actor.getSnapshot().context).toBeNull();
    actor.stop();
    expect(actor.getSnapshot().context).toBeNull();
  });

  it("receives sibling updates from audioPlayer via system.get('narrationLoad') and resets per recording", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const actor = createActor(editorMachine, {
      systemId: EDITOR_SYSTEM_IDS.editor,
      input: { editorRef: { current: null } },
    }).start();

    expect(getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.editor)).toBe(actor);

    const firstRecording = {
      ...createRecording(),
      id: "rec-1",
      audioUrl: "https://cdn.example.com/lesson-1.ogg",
    };
    actor.send({ type: "LOAD_RECORDING", recording: firstRecording });
    await waitFor(actor, (s) => s.matches({ playback: "ready" }));

    expect(getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.timeline)).toBeDefined();
    expect(getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.audioPlayer)).toBeDefined();
    const loadActor = getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.narrationLoad);
    expect(loadActor).toBeDefined();
    expect(loadActor?.getSnapshot().context).toBeNull();

    const player = actor.getSnapshot().children.audioPlayer!;
    const seen: string[] = [];
    player.on("NARRATION_LOAD", ({ stage }) => {
      // The snapshot is current before direct listeners see the event.
      expect(loadActor?.getSnapshot().context?.stage).toBe(stage);
      seen.push(stage);
    });
    const onEditorUpdate = vi.fn<() => void>();
    const subscription = actor.subscribe(onEditorUpdate);
    warmNarration(player);
    expect(seen).toEqual(["warming"]);
    expect(loadActor?.getSnapshot().context?.stage).toBe("warming");
    expect(onEditorUpdate).not.toHaveBeenCalled();
    subscription.unsubscribe();

    // Loading a new recording re-invokes playback's narrationLoad actor cleanly at null.
    const secondRecording = {
      ...createRecording(),
      id: "rec-2",
    };
    actor.send({ type: "LOAD_RECORDING", recording: secondRecording });
    await waitFor(
      actor,
      (s) => s.matches({ playback: "ready" }) && s.context.recording?.id === "rec-2",
    );
    const nextLoad = getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.narrationLoad);
    expect(nextLoad).not.toBe(loadActor);
    expect(nextLoad?.getSnapshot().context).toBeNull();
    expect(actor.getSnapshot().children.audioPlayer).toBeUndefined();

    // The stream can discover narration after playback has already started.
    actor.send({
      type: "EXTEND_RECORDING",
      recording: { ...secondRecording, audioUrl: "https://cdn.example.com/lesson-2.ogg" },
    });
    const nextPlayer = actor.getSnapshot().children.audioPlayer!;
    expect(getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.audioPlayer)).toBe(nextPlayer);
    warmNarration(nextPlayer);
    expect(nextLoad?.getSnapshot().context?.stage).toBe("warming");

    // Unloading tears down playback's invoked and spawned system actors.
    actor.send({ type: "UNLOAD" });
    expect(getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.timeline)).toBeUndefined();
    expect(getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.narrationLoad)).toBeUndefined();
    expect(getEditorSystemActor(actor, EDITOR_SYSTEM_IDS.audioPlayer)).toBeUndefined();
    actor.stop();
  });
});
