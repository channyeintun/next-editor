// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import type { ActionReceipt } from "../../src/studio/report";
import { PDF_FIT } from "../../src/core/src/pdf";
import { pointChecks, pointProblem, type PointFrame } from "./pointChecks";

const rect = { left: 50, top: 20, width: 200, height: 100 };
const target = {
  id: "slide-content",
  rect,
  x: 100,
  y: 50,
  focusArea: { left: 0.25, top: 0.2, width: 0.5, height: 0.3 },
};
const action: ActionReceipt = {
  actionId: "finding",
  actionType: "slide.point",
  status: "ok",
  plannedAtMs: 50,
  startedAtMs: 50,
  endedAtMs: 150,
};
const event = { x: 150, y: 70, timestamp: 150, pointing: "rest", visible: true, target } as const;
const check = { id: "finding", ms: 200, target };
const frame: PointFrame = {
  tip: { left: 150, top: 70, width: 0, height: 0 },
  emphasis: { left: 100, top: 40, width: 100, height: 30 },
  surface: rect,
  width: 300,
  height: 200,
  highlights: [],
  reading: false,
};

describe("Studio replay checks", () => {
  it("samples a short hold before a click and reports a missing recorded point", () => {
    const receipts = [
      action,
      { ...action, actionId: "next", actionType: "workspace.openFile" as const, startedAtMs: 200 },
    ];
    const data = {
      duration: 500,
      cursorEvents: [event, { ...event, timestamp: 200, visible: false }],
    };
    expect(pointChecks({ receipts }, data)).toEqual([{ ...check, ms: 170 }]);
    expect(() => pointChecks({ receipts }, { duration: 500 })).toThrow("finding");
  });
  it("seeks inside the read, where the advancing edge is not the end of the line", () => {
    const reading = { ...target, reading: { progress: 0.25 } };
    const [cue] = pointChecks(
      { receipts: [action] },
      {
        duration: 1000,
        cursorEvents: [
          { ...event, timestamp: 85, target: reading },
          { ...event, timestamp: 150, visible: false },
        ],
      },
    );
    expect(cue.ms).toBeGreaterThan(85);
    expect(cue.ms).toBeLessThan(150);
    expect(pointProblem(cue, frame)).toMatch(/reading/);
    expect(
      pointProblem(cue, {
        ...frame,
        reading: true,
        tip: { ...frame.tip!, left: 125 },
        emphasis: { ...frame.emphasis!, width: 25 },
      }),
    ).toBeNull();
  });
  it("checks the recorded region, caption over the word, missing emphasis and cropped targets", () => {
    expect(pointProblem(check, frame)).toBeNull();
    expect(pointProblem(check, { ...frame, tip: { ...frame.tip!, left: 160 } })).toMatch(
      /recorded target/,
    );
    expect(
      pointProblem(check, { ...frame, caption: { left: 100, top: 35, width: 30, height: 10 } }),
    ).toMatch(/caption/);
    expect(pointProblem(check, { ...frame, emphasis: undefined })).toMatch(/emphasis/);
    expect(pointProblem(check, { ...frame, width: 180 })).toMatch(/clipped/);
    expect(pointProblem(check, { ...frame, tip: undefined })).toMatch(/missing/);
  });
  it("resolves shared highlights for a PDF point and ignores marks on a different page", () => {
    const view = { ...PDF_FIT, isOpen: true, page: 2, sourceIndex: 0 };
    const point = { x: 0.5, y: 0.5 };
    const checks = pointChecks(
      {
        receipts: [
          { ...action, actionId: "ink", actionType: "pdf.highlight" },
          {
            ...action,
            actionId: "look",
            actionType: "pdf.point",
            startedAtMs: 500,
            endedAtMs: 750,
          },
        ],
      },
      {
        duration: 1500,
        pdfEvents: [
          {
            ...view,
            timestamp: 100,
            document: { name: "hall.pdf", bytes: new TextEncoder().encode("%PDF-1.7") },
            highlights: [1, 2].map((page) => ({ page, x: 0.1, y: 0.1, width: 0.2, height: 0.2 })),
          },
          { ...view, timestamp: 720, point, highlightsIndex: 0 },
        ],
      },
    );
    const highlights = [{ page: 2, x: 0.1, y: 0.1, width: 0.2, height: 0.2 }];
    expect(checks[0].pdf).toEqual({ highlights, page: 2, point: undefined });
    expect(checks[1].pdf).toEqual({ highlights, page: 2, point });
    const ink = { left: 70, top: 30, width: 40, height: 20 };
    const sheet = { ...frame, highlights: [ink], page: 2, emphasis: undefined };
    expect(pointProblem(checks[0], { ...sheet, tip: ink })).toBeNull();
    expect(pointProblem(checks[1], sheet)).toBeNull();
    expect(pointProblem(checks[1], { ...sheet, highlights: [] })).toMatch(/highlight count/);
    for (const change of [{ top: 50 }, { width: 20 }])
      expect(pointProblem(checks[1], { ...sheet, highlights: [{ ...ink, ...change }] })).toMatch(
        /recorded passage/,
      );
  });
});
