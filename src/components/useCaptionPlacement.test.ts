import { describe, expect, it } from "vite-plus/test";
import { captionShift, pdfCaptionShift } from "./useCaptionPlacement";

describe("caption placement around teaching cues", () => {
  const surface = { top: 0, bottom: 630 };
  const caption = { top: 416, bottom: 502 };

  it("keeps the usual position when the pointer is on the code above the caption", () => {
    expect(captionShift(surface, caption, { top: 73, bottom: 95 })).toBe(0);
  });

  it("moves below an output row even if the pointer itself is beside the words", () => {
    const shift = captionShift(surface, caption, { top: 473, bottom: 473 });
    expect(caption.top + shift).toBeGreaterThan(473);
    expect(caption.bottom + shift).toBeLessThan(surface.bottom);
  });

  it("uses space below a small PDF or between the page and controls before overlaying ink", () => {
    const sheet = { top: 100, bottom: 452 };
    expect(pdfCaptionShift(surface, caption, sheet, { top: 465, bottom: 500 })).toBe(116);
    expect(pdfCaptionShift(surface, caption, sheet, { top: 552, bottom: 590 })).toBe(43);
    expect(
      pdfCaptionShift(surface, caption, { ...sheet, bottom: 540 }, { top: 552, bottom: 590 }),
    ).toBeNull();
  });

  it("goes above a PDF passage when there is no room below it", () => {
    const focus = { top: 470, bottom: 604 };
    const shift = captionShift(surface, caption, focus);
    expect(caption.bottom + shift).toBeLessThan(focus.top);
    expect(caption.top + shift).toBeGreaterThan(surface.top);
  });
});
