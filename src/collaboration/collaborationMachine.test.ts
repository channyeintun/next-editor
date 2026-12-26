import { createActor, transition } from "xstate";
import { getShortestPaths } from "xstate/graph";
import { describe, expect, it } from "vite-plus/test";
import { summarizeMachineGraph } from "../core/src/machine/testing/machineGraph";
import {
  COLLABORATION_SYSTEM_ID,
  collaborationConnectionState,
  collaborationMachine,
  type CollaborationMachineEvent,
} from "./collaborationMachine";

const SESSION_ID = "20000000-0000-4000-8000-000000000001";
const ATTEMPT_ID = "30000000-0000-4000-8000-000000000001";

describe("collaborationMachine", () => {
  it("moves through connect, sync, live, reconnect, and leave", () => {
    const actor = createActor(collaborationMachine).start();
    actor.send({ type: "CONNECT", sessionId: SESSION_ID, attemptId: ATTEMPT_ID });
    expect(actor.getSnapshot().value).toBe("connecting");
    actor.send({ type: "PROVIDER_OPEN", sessionId: SESSION_ID, attemptId: ATTEMPT_ID });
    expect(actor.getSnapshot().value).toBe("syncing");
    actor.send({ type: "SYNCED", sessionId: SESSION_ID, attemptId: ATTEMPT_ID });
    expect(actor.getSnapshot().value).toBe("live");
    actor.send({ type: "OFFLINE_CHANGES" });
    expect(actor.getSnapshot().context.hasOfflineChanges).toBe(true);
    actor.send({ type: "DISCONNECTED", sessionId: SESSION_ID, attemptId: ATTEMPT_ID });
    expect(actor.getSnapshot().value).toBe("reconnecting");
    actor.send({
      type: "RETRY",
      sessionId: SESSION_ID,
      attemptId: "30000000-0000-4000-8000-000000000002",
    });
    expect(actor.getSnapshot().value).toBe("connecting");
    actor.send({ type: "LEAVE" });
    expect(actor.getSnapshot()).toMatchObject({
      value: "disconnected",
      context: { sessionId: null },
    });
  });

  it("ignores late events from a replaced provider attempt", () => {
    const actor = createActor(collaborationMachine).start();
    actor.send({ type: "CONNECT", sessionId: SESSION_ID, attemptId: ATTEMPT_ID });
    actor.send({ type: "DISCONNECTED", sessionId: SESSION_ID, attemptId: ATTEMPT_ID });
    const nextAttempt = "30000000-0000-4000-8000-000000000002";
    actor.send({ type: "RETRY", sessionId: SESSION_ID, attemptId: nextAttempt });
    actor.send({ type: "PROVIDER_OPEN", sessionId: SESSION_ID, attemptId: ATTEMPT_ID });
    expect(actor.getSnapshot().value).toBe("connecting");
    actor.send({ type: "PROVIDER_OPEN", sessionId: SESSION_ID, attemptId: nextAttempt });
    expect(actor.getSnapshot().value).toBe("syncing");
  });

  it("reaches every state in the directed graph and returns to clean disconnected on LEAVE", () => {
    const graph = summarizeMachineGraph(collaborationMachine);
    expect(graph.deadEndLeafStateIds).toEqual([]);
    expect(graph.leafStateIds).toHaveLength(6);

    const nextAttempt = "30000000-0000-4000-8000-000000000002";
    const events: CollaborationMachineEvent[] = [
      { type: "CONNECT", sessionId: SESSION_ID, attemptId: ATTEMPT_ID },
      { type: "PROVIDER_OPEN", sessionId: SESSION_ID, attemptId: ATTEMPT_ID },
      { type: "SYNCED", sessionId: SESSION_ID, attemptId: ATTEMPT_ID },
      { type: "DISCONNECTED", sessionId: SESSION_ID, attemptId: ATTEMPT_ID, message: "lost" },
      { type: "FATAL_ERROR", sessionId: SESSION_ID, attemptId: ATTEMPT_ID, message: "fatal" },
      { type: "RETRY", sessionId: SESSION_ID, attemptId: nextAttempt },
      { type: "OFFLINE_CHANGES" },
      { type: "CHANGES_FLUSHED" },
    ];

    const paths = getShortestPaths(collaborationMachine, {
      events,
      serializeState: (s) => JSON.stringify(s.value),
    });
    expect(graph.unreachableLeaves(paths.map(({ state }) => state.value))).toEqual([]);

    for (const path of paths) {
      const [left] = transition(collaborationMachine, path.state, { type: "LEAVE" });
      expect(left.value).toBe("disconnected");
      expect(left.context).toEqual({
        sessionId: null,
        attemptId: null,
        hasOfflineChanges: false,
        error: null,
      });
    }

    const actor = createActor(collaborationMachine, { systemId: COLLABORATION_SYSTEM_ID }).start();
    expect(actor.system.get(COLLABORATION_SYSTEM_ID)).toBe(actor);
    actor.stop();
  });
});

describe("collaborationConnectionState", () => {
  it("maps every machine state to itself", () => {
    const states = Object.keys(collaborationMachine.root.states);
    expect(states).toHaveLength(6);
    for (const state of states) expect(collaborationConnectionState(state)).toBe(state);
  });

  it("reads anything else as disconnected", () => {
    for (const value of ["unknown", "constructor", "toString", "", null, undefined, 3, {}]) {
      expect(collaborationConnectionState(value)).toBe("disconnected");
    }
  });
});
