import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_WHITEBOARD_VIEW } from "../core/src/whiteboard";
import { planWhiteboardCanvasView } from "../stores/whiteboardStore";
import { fitTeachingBoard, teachingBoardBounds } from "./useWhiteboardTeachingView";
import { WHITEBOARD_CANVAS_TARGET_ID, whiteboardSceneCell } from "./whiteboardSceneAnchor";

const point = { x: 455, y: 388 };
const cue = {
  timestamp: 1000,
  visible: true,
  pointing: "rest" as const,
  ...point,
  target: {
    id: WHITEBOARD_CANVAS_TARGET_ID,
    rect: { left: 0, top: 0, width: 1296, height: 778 },
    cell: whiteboardSceneCell(point),
    ...point,
  },
};
const box = {
  id: "first",
  version: 1,
  versionNonce: 1,
  isDeleted: false,
  x: 265,
  y: 320,
  width: 380,
  height: 68,
};
const whiteboardEvents = [
  { timestamp: 500, upserts: [box] },
  { timestamp: 1300, upserts: [{ ...box, id: "other", x: 675, width: 407 }] },
];
const tracks = { cursorEvents: [cue], whiteboardEvents };

describe("following a demonstration on a smaller whiteboard", () => {
  it("keeps both sides of a comparison in a single frame throughout drawing and pointing", () => {
    const bounds = teachingBoardBounds(tracks);
    expect(bounds).toEqual({ left: 265, top: 320, right: 1082, bottom: 388 });
    const { scrollX, scrollY, zoom } = fitTeachingBoard(
      bounds,
      { width: 410, height: 598 },
      DEFAULT_WHITEBOARD_VIEW,
    );
    expect((265 + scrollX) * zoom).toBeCloseTo(16);
    expect((1082 + scrollX) * zoom).toBeCloseTo(394);
    expect((point.x + scrollX) * zoom).toBeCloseTo(104, 0);
    expect((point.y + scrollY) * zoom).toBeLessThan(598);
  });

  it("respects the recorded framing, and the learner who chooses a closer view", () => {
    const bounds = teachingBoardBounds(tracks);
    const large = { width: 1296, height: 778 };
    expect(fitTeachingBoard(bounds, large, DEFAULT_WHITEBOARD_VIEW)).toBe(DEFAULT_WHITEBOARD_VIEW);
    const small = { width: 410, height: 598 };
    const fit = fitTeachingBoard(bounds, small, DEFAULT_WHITEBOARD_VIEW);
    const ownView = { scrollX: 12, scrollY: 34, zoom: 2 };
    expect(planWhiteboardCanvasView(fit, ownView, true)).toEqual({
      view: ownView,
      applyView: false,
    });
    expect(fitTeachingBoard(bounds, small, ownView)).toBe(ownView);
    expect(
      teachingBoardBounds({
        ...tracks,
        whiteboardEvents: [...whiteboardEvents, { timestamp: 1500, view: ownView }],
      }),
    ).toBeUndefined();
  });

  it("leaves ordinary activity and cues outside the board alone", () => {
    expect(teachingBoardBounds({ whiteboardEvents })).toBeUndefined();
    expect(
      teachingBoardBounds({
        whiteboardEvents,
        cursorEvents: [{ ...cue, pointing: undefined }],
      }),
    ).toBeUndefined();
    expect(
      teachingBoardBounds({
        whiteboardEvents,
        cursorEvents: [{ ...cue, target: { ...cue.target, id: "code-editor" } }],
      }),
    ).toBeUndefined();
  });
});
