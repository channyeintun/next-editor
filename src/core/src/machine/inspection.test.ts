import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createActor, createMachine, waitFor, type InspectionEvent } from "xstate";
import { EDITOR_SYSTEM_IDS } from "./actorSystem";
import { warmNarration } from "./audioActor";
import { editorMachine } from "./editorMachine";
import { createActorSystemInspector } from "./inspection";
import { createRecording } from "./testing/takeFixtures";

describe("createActorSystemInspector", () => {
  afterEach(() => vi.restoreAllMocks());

  it("tracks root, invoked, spawned, callback, and transition actors while filtering 60fps noise", async () => {
    const forwarded: InspectionEvent[] = [];
    const inspector = createActorSystemInspector({
      forward: (event) => forwarded.push(event),
    });

    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const actor = createActor(editorMachine, {
      systemId: EDITOR_SYSTEM_IDS.editor,
      inspect: inspector.inspect,
      input: { editorRef: { current: null } },
    }).start();

    // Pointer-move CAPTURE_FRAME events are filtered out by default, while non-pointer captures stay.
    actor.send({ type: "START_RECORDING" });
    actor.send({
      type: "CAPTURE_FRAME",
      isMouseMovement: true,
      mousePosition: { x: 10, y: 20, visible: true },
    });
    actor.send({ type: "CAPTURE_FRAME" });
    actor.send({ type: "STOP_RECORDING" });
    await waitFor(actor, (s) => s.matches({ playback: "ready" }));

    const recording = {
      ...createRecording(),
      id: "inspected-rec",
      audioUrl: "https://cdn.example.com/narration.ogg",
    };
    actor.send({ type: "LOAD_RECORDING", recording });
    await waitFor(
      actor,
      (s) => s.matches({ playback: "ready" }) && s.context.recording?.id === "inspected-rec",
    );

    // High-frequency TICK events are filtered out by default.
    actor.send({ type: "TICK", currentTime: 250 });
    warmNarration(actor.getSnapshot().children.audioPlayer!);

    const entries = inspector.getEntries();
    const eventTypes = entries
      .filter((entry): entry is Extract<typeof entry, { kind: "event" }> => entry.kind === "event")
      .map((entry) => entry.eventType);

    expect(eventTypes).toContain("START_RECORDING");
    expect(eventTypes).toContain("CAPTURE_FRAME");
    expect(eventTypes).toContain("NARRATION_LOAD");
    expect(eventTypes).not.toContain("TICK");
    // Only the non-pointer CAPTURE_FRAME was recorded.
    expect(eventTypes.filter((type) => type === "CAPTURE_FRAME")).toHaveLength(1);
    expect(forwarded.some((e) => e.type === "@xstate.event" && e.event.type === "TICK")).toBe(
      false,
    );

    // Every registered systemId in the hierarchy was observed.
    const observedSystemIds = new Set(
      [...inspector.getActors().values()]
        .map((summary) => summary.systemId)
        .filter((id): id is string => typeof id === "string"),
    );
    expect(observedSystemIds).toContain(EDITOR_SYSTEM_IDS.editor);
    expect(observedSystemIds).toContain(EDITOR_SYSTEM_IDS.mouseTracker);
    expect(observedSystemIds).toContain(EDITOR_SYSTEM_IDS.recordingLoader);
    expect(observedSystemIds).toContain(EDITOR_SYSTEM_IDS.timeline);
    expect(observedSystemIds).toContain(EDITOR_SYSTEM_IDS.narrationLoad);
    expect(observedSystemIds).toContain(EDITOR_SYSTEM_IDS.audioPlayer);

    actor.stop();
  });

  it("attaches and detaches dynamically via actor.system.inspect and bounds ring-buffer growth", () => {
    const machine = createMachine({
      initial: "ready",
      states: { ready: { on: { CHECK: { actions: () => {} } } } },
    });
    const actor = createActor(machine, { systemId: "probe" }).start();
    const inspector = createActorSystemInspector({ maxEntries: 4, includeActions: true });
    const sub = inspector.attach(actor.system);
    actor.send({ type: "FIRST" });
    actor.send({ type: "CHECK" });
    const retained = inspector.getEntries();
    expect(retained).toHaveLength(4);
    expect(retained.at(-1)).toMatchObject({
      kind: "snapshot",
      actor: { systemId: "probe" },
      eventType: "CHECK",
      stateValue: "ready",
    });
    expect(retained.some((entry) => entry.kind === "action")).toBe(true);
    sub.unsubscribe();
    inspector.clear();
    actor.send({ type: "CHECK" });
    expect(inspector.getEntries()).toEqual([]);
    expect(inspector.getActors().size).toBe(0);
    actor.stop();
  });

  it("bounds actor summaries as new sessions replace old ones", () => {
    const inspector = createActorSystemInspector({ maxEntries: 2 });
    const logic = createMachine({});
    for (const id of ["old", "new", "latest"]) {
      createActor(logic, { id, inspect: inspector.inspect }).start().stop();
    }
    expect([...inspector.getActors().values()].map((actor) => actor.id)).toEqual(["new", "latest"]);
  });
});
