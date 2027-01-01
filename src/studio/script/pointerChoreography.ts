import {
  POINTER_AIM_MAX_MS,
  POINTER_PRESS_MS,
  POINTER_SETTLE_MS,
} from "../../core/src/utils/pointerMotion";
import { isPlaygroundRuntimeKind, runtimeDockStartsCollapsed, type StudioTargetRef } from "../plan";
import { STUDIO_DOCK_TOGGLE_TARGET_ID } from "../targets";
import { CompileError } from "./errors";
import type { LessonScript, ScriptAction } from "./schema";

/**
 * Pointer choreography (docs/agent-lesson-production.md §7). A derived move
 * ends in a click on the real control an action belongs to — a file row, the
 * Run button, the dock's chevron, a preview element — released just before the
 * action fires, the way a hand operates the UI. The compiler hands over the
 * authored actions at their resolved times and turns the moves and dock
 * openings returned here into plan actions. Authored points travel on their
 * own and leave the button up.
 */

/** How long before an action the click that performs it releases. */
const CURSOR_CLICK_LEAD_MS = 80;
// A click move's budget: the travel plus the rest on the control and the
// press. The travel budget is the longest human approach — the driver times
// the real move from its distance and starts later when it needs less, so the
// click still lands when planned — and shrinks to fit a tight timeline down to
// one quick stroke (a single recorded hand movement took ~150ms at any range).
const CURSOR_CLICK_MS = POINTER_SETTLE_MS + POINTER_PRESS_MS;
const CURSOR_TRAVEL_MAX_MS = POINTER_AIM_MAX_MS;
const CURSOR_TRAVEL_MIN_MS = 150;
/** Clear time an action needs before it for its click: lead, shortest travel, rest, press. */
const CURSOR_CLICK_NEEDS_MS = CURSOR_CLICK_LEAD_MS + CURSOR_TRAVEL_MIN_MS + CURSOR_CLICK_MS;
/** Window (before the run's click lead) for chevron click → dock opens → Run press. */
const CURSOR_OPEN_AND_RUN_NEEDS_MS =
  2 * (CURSOR_CLICK_MS + CURSOR_TRAVEL_MIN_MS) + CURSOR_CLICK_LEAD_MS;

/** An authored action at its resolved absolute time. */
export interface PlacedAction {
  action: ScriptAction;
  at: number;
}

export interface CursorMove {
  id: string;
  at: number;
  target: StudioTargetRef;
  durationMs: number;
}

/** A dock opening between a chevron click and the Run press after it. */
export interface DockOpening {
  id: string;
  at: number;
}

/** A dock closing at the instant of the editor gesture it clears the editor for. */
export interface DockClosing {
  id: string;
  at: number;
  beforeActionId: string;
}

export interface PointerChoreographyInput {
  script: LessonScript;
  /** Every authored action in plan order (sorted by time, ties in authored order). */
  authored: readonly PlacedAction[];
  /** Busy time by action id (actionTiming.ts's actionBusyMsById). */
  busyMs: ReadonlyMap<string, number>;
}

export interface PointerChoreography {
  cursorMoves: CursorMove[];
  dockOpenings: DockOpening[];
  dockClosings: DockClosing[];
  warnings: string[];
}

/** What is on screen for the pointer to click or point at, as the lesson's actions change it. */
interface PointerUiState {
  activeFile: string;
  dockOpen: boolean;
  slide: "maximized" | "docked" | null;
  boardOpen: boolean;
  /** Ids of the assets on the whiteboard (closing the board keeps them; `clear` removes them). */
  boardAssets: Set<string>;
  previewOpen: boolean;
}

/**
 * The control a hand clicks to perform an action, if it has one on screen.
 * Editing gets no pointer move: a select performs its own drag across the
 * range, and typing is a keyboard action (the pointer hides while it runs) —
 * a glide to the editor before either read as random mouse movement.
 */
function clickTargetForAction(
  action: ScriptAction,
  script: LessonScript,
  ui: PointerUiState,
): StudioTargetRef | null {
  switch (action.type) {
    case "workspace.openFile":
      // Nothing to click when the lesson opens with the file explorer shut —
      // the row is not rendered, and the render fails closed on a target it
      // cannot find — or when the file is already the one showing: a trip to
      // its row would click nothing. The action itself is unaffected either
      // way; it switches files through the workspace store, not the tree.
      return script.lesson.workspace.sidebarStartsCollapsed || action.path === ui.activeFile
        ? null
        : { kind: "file", path: action.path };
    case "runtime.run":
      // Schema validation guarantees run actions only exist for playground
      // kinds. The Run button is only rendered while the dock is open; a shut
      // dock is opened by its chevron, and the run opens it anyway.
      if (!isPlaygroundRuntimeKind(script.runtime.kind)) return null;
      return ui.dockOpen
        ? { kind: "run-button" }
        : { kind: "target-id", id: STUDIO_DOCK_TOGGLE_TARGET_ID };
    case "runtime.collapseDock":
      return isPlaygroundRuntimeKind(script.runtime.kind) && ui.dockOpen
        ? { kind: "target-id", id: STUDIO_DOCK_TOGGLE_TARGET_ID }
        : null;
    case "preview.click":
    case "preview.input":
      return { kind: "preview", testId: action.target.value };
    default:
      return null;
  }
}

function advancePointerUiState(action: ScriptAction, ui: PointerUiState): void {
  if (action.type === "workspace.openFile") {
    ui.activeFile = action.path;
  } else if (action.type === "runtime.run") {
    ui.dockOpen = true;
  } else if (action.type === "runtime.collapseDock") {
    ui.dockOpen = false;
  } else if (action.type === "slide.show") {
    ui.slide = action.maximized ? "maximized" : "docked";
  } else if (action.type === "slide.close") {
    ui.slide = null;
  } else if (action.type === "preview.open") {
    ui.previewOpen = true;
  } else if (action.type === "whiteboard.apply") {
    if (action.clear) ui.boardAssets.clear();
    for (const assetId of action.upsertIds) ui.boardAssets.add(assetId);
    ui.boardOpen = action.open ?? ui.boardOpen;
  }
}

/**
 * Why a point has nothing on screen to land on at its moment in the lesson, or
 * null when it has. A point at something the viewer cannot see teaches
 * nothing, and the render would only find out mid-recording.
 */
function pointTargetIssue(action: ScriptAction, ui: PointerUiState): string | null {
  switch (action.type) {
    case "editor.point":
      if (action.target.file !== ui.activeFile)
        return `editor.point "${action.id}" targets "${action.target.file}" while "${ui.activeFile}" is open — add a workspace.openFile of "${action.target.file}" before it`;
      if (ui.boardOpen || ui.slide === "maximized")
        return `editor.point "${action.id}" targets covered code — close the ${ui.boardOpen ? "whiteboard" : "maximized slide"} first`;
      return null;
    case "slide.point":
      if (!ui.slide) {
        return `slide.point "${action.id}" points at a slide while none is showing — put it after the slide.show and before the slide.close`;
      }
      return ui.boardOpen
        ? `slide.point "${action.id}" points at a slide while the whiteboard is open over it — close the board first (whiteboard.apply with open: false)`
        : null;
    case "whiteboard.point":
      if (!ui.boardOpen) {
        return `whiteboard.point "${action.id}" points at the whiteboard while it is closed — put it after the whiteboard.apply that opens the board and before the one that closes it`;
      }
      return ui.boardAssets.has(action.target.assetId)
        ? null
        : `whiteboard.point "${action.id}" points at "${action.target.assetId}", which is not on the board at that moment — draw it with a whiteboard.apply first (a clear: true since then wiped it)`;
    case "preview.point":
      return ui.previewOpen
        ? null
        : `preview.point "${action.id}" comes before the lesson's preview.open — there is no preview on screen to point at yet`;
    default:
      return null;
  }
}

/**
 * Derive the click before every action that has a control on screen, the dock
 * opening before a run whose dock is shut, and the dock closing before a
 * code point or selection while it is open. A click that has no room is
 * skipped with a warning; a point with nothing on screen to land on (a
 * `console.point` with no output or with the dock shut, a `slide.point` with no
 * slide showing, a `whiteboard.point` at an asset that is not on the open
 * board, a `preview.point` before the preview opens) is a CompileError, as is
 * an edit to a file that is not open or an `expect.output` before the first run.
 */
export function planPointerChoreography({
  script,
  authored,
  busyMs,
}: PointerChoreographyInput): PointerChoreography {
  const cursorMoves: CursorMove[] = [];
  const dockOpenings: DockOpening[] = [];
  const dockClosings: DockClosing[] = [];
  const warnings: string[] = [];
  const ui: PointerUiState = {
    activeFile: script.lesson.workspace.entryFilePath,
    // A lesson with no runtime renders no dock at all.
    dockOpen: script.runtime.kind !== "none" && !runtimeDockStartsCollapsed(script.runtime),
    slide: null,
    boardOpen: false,
    boardAssets: new Set(),
    previewOpen: false,
  };
  let lastBusyUntilMs = 0;
  let prevAuthoredAtMs = 0;
  // Whether a run has printed to the console yet: a point needs output to land on.
  const runActionType = isPlaygroundRuntimeKind(script.runtime.kind)
    ? "runtime.run"
    : "runtime.start";
  let hasRunOutput = false;

  /** The pointer move that clicks `target` just before the action `id` at `at`. */
  function planClick(id: string, at: number, target: StudioTargetRef, opensDockFirst = false) {
    // A move may not start while an earlier edit is still typing, and — the
    // Performer being strictly sequential — not before the preceding action's
    // planned start either, or it would push that action late.
    const floorMs = Math.max(lastBusyUntilMs, prevAuthoredAtMs);
    const releaseMs = at - CURSOR_CLICK_LEAD_MS;
    const windowMs = releaseMs - floorMs;
    if (opensDockFirst && windowMs >= CURSOR_OPEN_AND_RUN_NEEDS_MS) {
      const moveMs = Math.min(
        Math.floor((windowMs - CURSOR_CLICK_LEAD_MS) / 2),
        CURSOR_CLICK_MS + CURSOR_TRAVEL_MAX_MS,
      );
      const runMoveAt = releaseMs - moveMs;
      cursorMoves.push({
        id: `cursor-${id}-dock`,
        at: runMoveAt - CURSOR_CLICK_LEAD_MS - moveMs,
        target,
        durationMs: moveMs,
      });
      dockOpenings.push({ id: `open-dock-${id}`, at: runMoveAt });
      cursorMoves.push({
        id: `cursor-${id}`,
        at: runMoveAt,
        target: { kind: "run-button" },
        durationMs: moveMs,
      });
    } else if (windowMs >= CURSOR_CLICK_MS + CURSOR_TRAVEL_MIN_MS) {
      const durationMs = Math.min(windowMs, CURSOR_CLICK_MS + CURSOR_TRAVEL_MAX_MS);
      cursorMoves.push({ id: `cursor-${id}`, at: releaseMs - durationMs, target, durationMs });
      if (opensDockFirst) {
        warnings.push(
          `Only the dock's chevron is clicked before "${id}" — pressing Run after opening the dock needs ${CURSOR_OPEN_AND_RUN_NEEDS_MS + CURSOR_CLICK_LEAD_MS}ms clear before it`,
        );
      }
    } else {
      warnings.push(
        `Skipped the pointer click before "${id}" — only ${Math.max(0, Math.round(at - floorMs))}ms clear before it (a click needs ${CURSOR_CLICK_NEEDS_MS}ms after the previous action starts and any typing, select drag or whiteboard drawing ends)`,
      );
    }
  }

  for (const entry of authored) {
    // Only workspace.openFile changes the file on screen, and the driver
    // refuses to edit any other one — the render would fail here mid-recording.
    if (
      (entry.action.type === "editor.type" || entry.action.type === "editor.select") &&
      entry.action.target.file !== ui.activeFile
    ) {
      throw new CompileError(
        `${entry.action.type} "${entry.action.id}" edits "${entry.action.target.file}" while "${ui.activeFile}" is open — add a workspace.openFile of "${entry.action.target.file}" before it`,
      );
    }
    // With nothing run yet the console is empty, so the check would wait out
    // its whole timeout and fail the render.
    if (entry.action.type === "expect.output" && !hasRunOutput) {
      throw new CompileError(
        `expect.output "${entry.action.id}" comes before the lesson's first ${runActionType} — there is no output on the console to check yet`,
      );
    }
    if (entry.action.type === "console.point") {
      if (!hasRunOutput) {
        throw new CompileError(
          `console.point "${entry.action.id}" comes before the lesson's first ${runActionType} — there is no output on the console to point at yet`,
        );
      }
      if (!ui.dockOpen) {
        throw new CompileError(
          `console.point "${entry.action.id}" points at the console while the runner dock is shut — move it before the runtime.collapseDock or editor.select that shuts it, or run again first`,
        );
      }
    }
    const pointIssue = pointTargetIssue(entry.action, ui);
    if (pointIssue) {
      throw new CompileError(pointIssue);
    }
    if (entry.action.type === runActionType) {
      hasRunOutput = true;
    }
    // How many editor rows the open dock covers depends on the viewer's
    // screen, so code that is clear of it here can sit under it on a shorter
    // display, and the select would sweep and point at code nobody sees. The
    // hand shuts the dock first, as an authored runtime.collapseDock does.
    // A single editor.point reveals its cell in the remaining space instead.
    // Keep the output visible so a learner can follow it back to its source.
    if (entry.action.type === "editor.select" && ui.dockOpen) {
      const closing = {
        id: `collapse-dock-${entry.action.id}`,
        at: entry.at,
        beforeActionId: entry.action.id,
      };
      dockClosings.push(closing);
      if (isPlaygroundRuntimeKind(script.runtime.kind)) {
        planClick(closing.id, closing.at, { kind: "target-id", id: STUDIO_DOCK_TOGGLE_TARGET_ID });
      }
      ui.dockOpen = false;
    }
    const target = clickTargetForAction(entry.action, script, ui);
    const entryBusyMs = busyMs.get(entry.action.id) ?? 0;

    if (target) {
      planClick(
        entry.action.id,
        entry.at,
        target,
        // A shut dock shows no Run button. Clicking only its chevron would
        // read as the chevron running the program, so the pointer opens the
        // dock and then presses Run — the one control that runs code.
        entry.action.type === "runtime.run" && !ui.dockOpen,
      );
    }

    advancePointerUiState(entry.action, ui);
    prevAuthoredAtMs = entry.at;
    lastBusyUntilMs = Math.max(lastBusyUntilMs, entry.at + entryBusyMs);
  }

  return { cursorMoves, dockOpenings, dockClosings, warnings };
}
