import type { SlideEvent, SlidePreviewState } from "../../core/src/slides";
import {
  applyWhiteboardEvent,
  type WhiteboardEvent,
  type WhiteboardSceneState,
} from "../../core/src/whiteboard";
import { flushPendingWhiteboardChange } from "../../hooks/useWhiteboardController";
import {
  DEFAULT_PREVIEW_STATE,
  openedSlidePreviewState,
  selectPreviewState,
} from "../../stores/slidesStore";
import { StudioActionError, waitUntil } from "../async";
import { createStepSeries } from "../renderClock";
import type { StudioWhiteboardAsset } from "../plan";
import { resolveSlideSurface } from "../targets";
import {
  WHITEBOARD_DRAW_FRAME_MS,
  buildWhiteboardElement,
  planWhiteboardDrawFrames,
} from "../whiteboardAssets";
import { penDrawProgress, penDrawsApply } from "../whiteboardPen";
import type { StudioDriver, StudioDriverDeps } from "./index";
import { areaAim, isCoveredAt, pointAndRest, roundPoint, type StudioPointer } from "./pointer";
import { RECORDER_ASSIGNS_TIMESTAMP } from "./recorderTimestamp";
import { createWhiteboardPen, resolveBoardSurface } from "./whiteboardPen";
import { measureLineWithCanvas } from "../../utils/whiteboardTextFit";
import { whiteboardReadingExtent } from "../whiteboardPen";
import { focusArea } from "../focusArea";

/**
 * The stage over the editor: showing and closing a slide, drawing on the
 * whiteboard, and pointing at either. A slide or a board that opens covers
 * what the pointer rested on, so it hides it; one that closes takes the
 * pointer resting on it along.
 */

const hasSize = (element: Element | null): element is Element => {
  const rect = element?.getBoundingClientRect();
  return !!rect && rect.width > 0 && rect.height > 0;
};

/** Every slide and whiteboard event the stage handed the recorder, in the order it did. */
export interface StageSends {
  slideEvents: readonly SlideEvent[];
  whiteboardEvents: readonly WhiteboardEvent[];
}

type StageNotifyDeps = Pick<StudioDriverDeps, "notifySlideEvent" | "notifyWhiteboardEvent">;

/**
 * Wraps the stage's two recorder sends so each event is also kept, as it was
 * when sent. A check after the take compares these with what the recording
 * holds. Each is a copy: the recorder keeps the event's own element objects,
 * so a later write to them would change the record and an uncopied log alike
 * and hide that write.
 */
export function logStageSends<Deps extends StageNotifyDeps>(
  deps: Deps,
): { deps: Deps; sends: StageSends } {
  const slideEvents: SlideEvent[] = [];
  const whiteboardEvents: WhiteboardEvent[] = [];
  return {
    deps: {
      ...deps,
      notifySlideEvent: (event) => {
        slideEvents.push(structuredClone(event));
        deps.notifySlideEvent(event);
      },
      notifyWhiteboardEvent: (event) => {
        whiteboardEvents.push(structuredClone(event));
        deps.notifyWhiteboardEvent(event);
      },
    },
    sends: { slideEvents, whiteboardEvents },
  };
}

/** The slide panel's state as the slides store holds it. Synchronous and read-only. */
export function readSlidePanel(deps: Pick<StudioDriverDeps, "slidesStore">): SlidePreviewState {
  return selectPreviewState(deps.slidesStore.getSnapshot().context);
}

/**
 * The whiteboard scene as the whiteboard store holds it. Synchronous and
 * read-only: unlike the virtual clock's settle step, it flushes nothing, so
 * reading it cannot move a pending report to another time.
 */
export function readWhiteboardScene(
  deps: Pick<StudioDriverDeps, "whiteboardStore">,
): WhiteboardSceneState {
  return deps.whiteboardStore.getSnapshot().context.scene;
}

export function stageCommands(
  deps: Pick<
    StudioDriverDeps,
    | "slidesStore"
    | "whiteboardStore"
    | "notifySlideEvent"
    | "notifyWhiteboardEvent"
    | "whiteboardAssets"
    | "planSeed"
    | "signal"
    | "clock"
  >,
  pointer: StudioPointer,
): Pick<
  StudioDriver,
  "showSlide" | "closeSlide" | "pointSlide" | "applyWhiteboard" | "pointWhiteboard"
> {
  const { signal, clock } = deps;
  const pen = createWhiteboardPen(deps, pointer);

  // Excalidraw reports what its canvas shows through the whiteboard
  // controller's real 100 ms throttle, and the recorder stamps that report when
  // the throttle fires. In real time that is within 100 ms of its cause; on a
  // virtual clock it could land seconds of lesson later. So, on a virtual clock
  // only, let the page settle after each step (the canvas takes the new scene
  // and reports it) and save the report at once, at the step's own time.
  const settleWhiteboardOnVirtualClock = async () => {
    if (clock.kind !== "virtual") return;
    await clock.sleep(0, signal);
    flushPendingWhiteboardChange(deps.whiteboardStore);
  };

  const requireAsset = (assetId: string): StudioWhiteboardAsset => {
    const asset = deps.whiteboardAssets.find((candidate) => candidate.id === assetId);
    if (!asset) {
      throw new StudioActionError(`Whiteboard asset "${assetId}" is not pinned in the plan`);
    }
    return asset;
  };

  return {
    async showSlide({ slideId, maximized }) {
      const slides = deps.slidesStore.getSnapshot().context.slides;
      if (!slides.some((slide) => slide.id === slideId)) {
        throw new StudioActionError(`Slide "${slideId}" is not loaded in the slides store`);
      }
      // The slide takes the stage; the pointer's resting spot under it is stale.
      pointer.hide();

      // Same pair the slides controller performs: record the event, then move
      // the store so the panel renders it (no collaboration in studio renders).
      deps.notifySlideEvent({
        type: "slide_open",
        timestamp: RECORDER_ASSIGNS_TIMESTAMP,
        slideId,
        isMaximized: maximized,
        indexv: 0,
      });
      deps.slidesStore.trigger.setPreviewState({
        previewState: openedSlidePreviewState(slideId, { isMaximized: maximized }),
      });

      await waitUntil(
        () => {
          const previewState = selectPreviewState(deps.slidesStore.getSnapshot().context);
          return previewState.isOpen && previewState.currentSlideId === slideId;
        },
        { timeoutMs: 2_000, signal, description: `slide "${slideId}" to open` },
      );
      return { slideId, maximized };
    },

    async closeSlide() {
      const previewState = selectPreviewState(deps.slidesStore.getSnapshot().context);
      // A pointer resting on the slide leaves with it.
      pointer.hideOver(resolveSlideSurface());
      // Unlike the slides controller's closePresentation, this records
      // slide_close even when no slide is open — a known difference, kept on
      // purpose.
      deps.notifySlideEvent({
        type: "slide_close",
        timestamp: RECORDER_ASSIGNS_TIMESTAMP,
        slideId: previewState.currentSlideId ?? undefined,
      });
      deps.slidesStore.trigger.setPreviewState({
        previewState: { ...DEFAULT_PREVIEW_STATE },
      });

      await waitUntil(() => !selectPreviewState(deps.slidesStore.getSnapshot().context).isOpen, {
        timeoutMs: 2_000,
        signal,
        description: "the slide panel to close",
      });
      return {};
    },

    async pointSlide({ target, reading, durationMs, timeoutMs }) {
      // The slide's box is on screen a frame or two after slide.show returns.
      await waitUntil(
        () =>
          selectPreviewState(deps.slidesStore.getSnapshot().context).isOpen &&
          hasSize(resolveSlideSurface()),
        { timeoutMs, signal, description: "a slide on screen to point at" },
      );
      const surface = resolveSlideSurface();
      if (!hasSize(surface)) {
        throw new StudioActionError("No slide is on screen to point at");
      }
      // A deck page is scaled to fill this box, so a fraction of the box is the
      // same spot on the page at any size — here, and on the viewer's screen.
      const area = "width" in target ? focusArea(target) : undefined;
      const aim = area
        ? areaAim(surface, area, "The slide")
        : () => {
            const rect = surface.getBoundingClientRect();
            return {
              x: rect.left + Math.min(rect.width - 1, target.x * rect.width),
              y: rect.top + Math.min(rect.height - 1, target.y * rect.height),
            };
          };
      if (!area && isCoveredAt(roundPoint(aim()), surface)) {
        throw new StudioActionError(
          `The slide is covered at (${target.x}, ${target.y}) — is the whiteboard open over it?`,
        );
      }
      const { travelMs } = await pointAndRest(pointer, {
        reading,
        aim,
        surface,
        durationMs,
        signal,
        clock,
        exact: true,
        area,
      });
      return { x: target.x, y: target.y, travelMs };
    },

    async pointWhiteboard({ target, reading, durationMs, timeoutMs }) {
      const asset = requireAsset(target.assetId);
      await waitUntil(
        () => {
          const scene = deps.whiteboardStore.getSnapshot().context.scene;
          return (
            scene.isOpen &&
            scene.elements.some((element) => element.id === asset.id && !element.isDeleted) &&
            hasSize(resolveBoardSurface())
          );
        },
        {
          timeoutMs,
          signal,
          description: `whiteboard asset "${asset.id}" on the open board`,
        },
      );
      const surface = resolveBoardSurface();
      if (!hasSize(surface)) {
        throw new StudioActionError("The whiteboard is not on screen to point at");
      }
      const extent = reading ? whiteboardReadingExtent(asset, measureLineWithCanvas) : undefined;
      if (reading && !extent)
        throw new StudioActionError(
          `A reading needs a single line of whiteboard text. Check "${asset.id}".`,
        );
      const aim = () => pen.pointAim(surface, asset);
      if (isCoveredAt(roundPoint(aim()), surface)) {
        throw new StudioActionError(`Whiteboard asset "${asset.id}" is covered on screen`);
      }
      const { travelMs } = await pointAndRest(pointer, {
        reading,
        extent,
        aim,
        surface,
        durationMs,
        signal,
        clock,
        exact: true,
      });
      return { assetId: asset.id, travelMs };
    },

    async applyWhiteboard({ open, maximized, upsertIds, drawMs = 0, clear = false }) {
      const assets = upsertIds.map(requireAsset);

      // Same pair the whiteboard controller's flush performs: record the delta,
      // then publish the updated scene for the mounted panel — through the same
      // fold replay uses, so the live board and the recording can never disagree
      // about element order. Rebuilding the array by hand appended a re-upserted
      // element at the end while the replay fold kept its original slot, and
      // authored assets carry no `index`, so array order is all Excalidraw has.
      let scene = deps.whiteboardStore.getSnapshot().context.scene;
      const openedAt = scene.isOpen;
      const frames = planWhiteboardDrawFrames(assets.length, drawMs);
      const stepsPerAsset = assets.length > 0 ? frames.length / assets.length : 0;
      // Only a board that is being drawn slowly enough to follow gets the pen.
      const penDraws = (open ?? scene.isOpen) && penDrawsApply(stepsPerAsset);

      if ((open ?? scene.isOpen) !== scene.isOpen) {
        // The board takes the stage, and the pointer's resting spot under it is
        // stale — or it leaves the stage, and takes a pointer resting on it along.
        pointer.hide();
      } else if (scene.isOpen && !penDraws) {
        // The board changes without the pen: a pointer still resting on what
        // was drawn or pointed at before would be parked on old news.
        pointer.hideOver(resolveBoardSurface());
      }
      const publish = (event: WhiteboardEvent) => {
        deps.notifyWhiteboardEvent(event);
        scene = applyWhiteboardEvent(scene, event);
        deps.whiteboardStore.trigger.setScene({ scene });
      };
      const panelFlags = (): Partial<WhiteboardEvent> => ({
        ...(open === undefined || open === scene.isOpen ? {} : { isOpen: open }),
        ...(maximized === undefined || maximized === scene.isMaximized
          ? {}
          : { isMaximized: maximized }),
      });

      // Wiping the board removes everything except what this action is about
      // to draw: applyWhiteboardEvent removes *after* it upserts, so an id in
      // both lists would be deleted instead of redrawn.
      const drawnIds = new Set(upsertIds);
      const wipedIds = clear
        ? scene.elements.map((element) => element.id).filter((id) => !drawnIds.has(id))
        : [];
      // Consumed once, by the first event — the board is empty before the pen
      // moves, and later frames of the same draw must not re-remove anything.
      let pendingWipe = wipedIds;
      const wipe = (): Partial<WhiteboardEvent> => {
        if (pendingWipe.length === 0) return {};
        const removedIds = pendingWipe;
        pendingWipe = [];
        return { removedIds };
      };

      if (frames.length === 0) {
        const upserts = assets.map((asset) => buildWhiteboardElement(asset, deps.planSeed));
        publish({
          timestamp: RECORDER_ASSIGNS_TIMESTAMP,
          ...(upserts.length > 0 ? { upserts } : {}),
          ...wipe(),
          ...panelFlags(),
        });
        await settleWhiteboardOnVirtualClock();
      } else {
        // A drawn apply is the same delta track at a finer grain: one event per
        // step, each carrying only the element being drawn right then. Replay
        // interpolates between those steps (replayState/whiteboard.ts), so the
        // recorded ~20Hz frames come back as a continuous stroke, and the panel
        // opens on the first frame rather than after the drawing.
        let leadSteps = 0;
        // Frames are due at fixed times from the first, so late timers and the
        // work of drawing each frame do not stretch the drawing.
        const drawingFrames = createStepSeries(clock);
        for (const frame of frames) {
          const asset = assets[frame.assetIndex];
          // `version` counts an asset's steps from 1.
          const step = frame.version;
          if (step === 1) {
            leadSteps = penDraws ? pen.leadSteps() : 0;
          }
          const progress = penDraws
            ? penDrawProgress(asset, step, stepsPerAsset, leadSteps)
            : frame.progress;
          if (progress === null) {
            // The pen is on its way to this asset. Nothing of it is drawn yet,
            // but a wipe or the board opening must not wait for the pen.
            const flags = { ...wipe(), ...panelFlags() };
            if (Object.keys(flags).length > 0) {
              publish({ timestamp: RECORDER_ASSIGNS_TIMESTAMP, ...flags });
            }
          } else {
            publish({
              timestamp: RECORDER_ASSIGNS_TIMESTAMP,
              upserts: [
                buildWhiteboardElement(asset, deps.planSeed, { progress, version: frame.version }),
              ],
              ...wipe(),
              ...panelFlags(),
            });
            if (penDraws) {
              pen.draw(asset, progress, { ends: progress >= 1 });
            }
          }
          await settleWhiteboardOnVirtualClock();
          await drawingFrames.next(WHITEBOARD_DRAW_FRAME_MS, signal);
        }
      }

      await waitUntil(
        () => {
          const applied = deps.whiteboardStore.getSnapshot().context.scene;
          return (
            (open === undefined || applied.isOpen === open) &&
            assets.every((asset) =>
              applied.elements.some((candidate) => candidate.id === asset.id),
            ) &&
            wipedIds.every((id) => !applied.elements.some((candidate) => candidate.id === id))
          );
        },
        { timeoutMs: 2_000, signal, description: "the whiteboard scene to apply" },
      );
      return {
        upserted: assets.length,
        open: open ?? openedAt,
        frames: frames.length,
        wiped: wipedIds.length,
        ...(penDraws ? { pen: true } : {}),
      };
    },
  };
}
