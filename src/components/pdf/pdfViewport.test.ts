import { expect, it } from "vite-plus/test";
import { framedPan, pageScale } from "./pdfViewport";

it("keeps both columns and the entire authored reading range in frame", () => {
  for (const page of [
    { width: 595, height: 842 },
    { width: 612, height: 792 },
  ]) {
    for (const box of [
      { width: 1223, height: 618 },
      { width: 660, height: 690 },
      { width: 341, height: 530 },
      { width: 710, height: 244 },
    ]) {
      for (const requested of [1, 1.85, 2.12, 2.38, 2.5, 4]) {
        const { scale, zoom } = pageScale(page, box, requested, true);
        expect(page.width * scale).toBeLessThanOrEqual(box.width + 0.001);
        const height = page.height * scale;
        for (const y of [0, 0.19, 0.5, 0.79, 1]) {
          const start = (1 - 1 / requested) * y;
          const pan = framedPan(y, requested, zoom);
          const top = (Math.max(0, height - box.height) * pan) / height;
          expect(top).toBeLessThanOrEqual(start + 0.001);
          expect(top + box.height / height).toBeGreaterThanOrEqual(start + 1 / requested - 0.001);
        }
      }
    }
  }
});

it("leaves ordinary PDFs and landscape presentations at the requested zoom and pan", () => {
  const box = { width: 800, height: 600 };
  expect(pageScale({ width: 400, height: 600 }, box, 3, false)).toEqual({ scale: 3, zoom: 3 });
  expect(pageScale({ width: 1600, height: 900 }, box, 3, true)).toEqual({ scale: 1.5, zoom: 3 });
  expect(framedPan(0.19, 3, 3)).toBe(0.19);
});
