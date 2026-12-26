import {
  isMachineSnapshot,
  toObserver,
  type ActorRefLike,
  type AnyActorRef,
  type InspectionEvent,
  type Observer,
  type SnapshotStatus,
  type StateValue,
} from "xstate";

type ActorSystem = AnyActorRef["system"];

interface ActorIdentity {
  sessionId: string;
  id: string;
  systemId?: string;
}

interface ActorSummary extends ActorIdentity {
  rootId: string;
  status: SnapshotStatus | "unknown";
  stateValue?: StateValue;
}

// Retain only identifiers and finite state. A single full snapshot could keep
// the entire recording, its media and the host editor alive after UNLOAD.
export type RecordedInspectionEntry = { rootId: string } & (
  | { kind: "actor"; actor: ActorIdentity }
  | { kind: "event"; source?: ActorIdentity; target: ActorIdentity; eventType: string }
  | { kind: "action"; actor: ActorIdentity; actionType: string }
  | ({ actor: ActorIdentity; eventType: string; stateValue?: StateValue } & (
      | { kind: "microstep"; transitionCount: number }
      | { kind: "snapshot" | "transition"; status: SnapshotStatus }
    ))
);

export interface ActorSystemInspectorOptions {
  /** Limit on both retained entries and recent actor summaries. */
  maxEntries?: number;
  includeHighFrequency?: boolean;
  includeActions?: boolean;
  excludeEventTypes?: Iterable<string>;
  /** Receives the original inspection event, including its payload, after filtering. */
  forward?: Observer<InspectionEvent> | ((event: InspectionEvent) => void);
}

function identify(ref: ActorRefLike): ActorIdentity {
  // The inspection protocol guarantees sessionId. Local actors also supply
  // id and (after registration) systemId.
  const { sessionId } = ref;
  const id = "id" in ref && typeof ref.id === "string" ? ref.id : sessionId;
  return "systemId" in ref && typeof ref.systemId === "string"
    ? { sessionId, id, systemId: ref.systemId }
    : { sessionId, id };
}

function summarize(event: InspectionEvent): RecordedInspectionEntry {
  const { rootId } = event;
  const actor = identify(event.actorRef);
  switch (event.type) {
    case "@xstate.actor":
      return { kind: "actor", rootId, actor };
    case "@xstate.event":
      return {
        kind: "event",
        rootId,
        target: actor,
        eventType: event.event.type,
        source: event.sourceRef && identify(event.sourceRef),
      };
    case "@xstate.action":
      return { kind: "action", rootId, actor, actionType: event.action.type };
    default: {
      const stateValue = isMachineSnapshot(event.snapshot) ? event.snapshot.value : undefined;
      const base = { rootId, actor, eventType: event.event.type, stateValue };
      if (event.type === "@xstate.microstep") {
        return { ...base, kind: "microstep", transitionCount: event._transitions.length };
      }
      return {
        ...base,
        kind: event.type === "@xstate.snapshot" ? "snapshot" : "transition",
        status: event.snapshot.status,
      };
    }
  }
}

/** Pass inspect at actor creation or attach to a running system and unsubscribe when done. */
export function createActorSystemInspector(options: ActorSystemInspectorOptions = {}) {
  const { maxEntries = 256, forward, includeActions, includeHighFrequency } = options;
  if (!Number.isSafeInteger(maxEntries) || maxEntries < 1) {
    throw new RangeError("maxEntries must be a positive integer");
  }
  const excluded = new Set(options.excludeEventTypes);
  if (!includeHighFrequency) {
    for (const type of ["PULSE", "TICK", "SYNC"]) excluded.add(type);
  }
  const downstream = forward && toObserver(forward);
  const ring: RecordedInspectionEntry[] = [];
  let cursor = 0;
  const actors = new Map<string, ActorSummary>();

  function inspect(event: InspectionEvent) {
    if (event.type === "@xstate.action" && !includeActions) return;
    if ("event" in event) {
      const trigger = event.event;
      if (excluded.has(trigger.type)) return;
      if (
        !includeHighFrequency &&
        trigger.type === "CAPTURE_FRAME" &&
        trigger.isMouseMovement === true
      )
        return;
    }

    const entry = summarize(event);
    ring[cursor] = entry;
    cursor = (cursor + 1) % maxEntries;

    if (entry.kind === "actor" || entry.kind === "snapshot") {
      const { actor, rootId } = entry;
      // Registration precedes initialization. The first snapshot provides
      // the status and the systemId without reading an uninitialized actor.
      actors.delete(actor.sessionId);
      actors.set(actor.sessionId, {
        ...actor,
        rootId,
        status: entry.kind === "snapshot" ? entry.status : "unknown",
        stateValue: entry.kind === "snapshot" ? entry.stateValue : undefined,
      });
      if (actors.size > maxEntries) actors.delete(actors.keys().next().value!);
    }
    downstream?.next?.(event);
  }

  return {
    inspect,
    attach(target: ActorSystem | { readonly system: ActorSystem }) {
      return ("system" in target ? target.system : target).inspect(inspect);
    },
    getEntries: () => [...ring.slice(cursor), ...ring.slice(0, cursor)],
    getActors: (): ReadonlyMap<string, ActorSummary> => new Map(actors),
    clear() {
      ring.length = 0;
      cursor = 0;
      actors.clear();
    },
  };
}
