export interface PdfSize {
  width: number;
  height: number;
}

export const clampPan = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Portrait lesson excerpts are read as horizontal bands. Keep the whole line
 * visible, including both columns, and show a little context above and below
 * the narrated passage. Manual zoom and landscape pages keep their exact scale.
 */
export function pageScale(page: PdfSize, box: PdfSize, zoom: number, lesson: boolean) {
  const widthScale = box.width / page.width;
  const fit = Math.min(widthScale, box.height / page.height);
  if (!lesson || page.width >= page.height) return { scale: fit * zoom, zoom };

  const context = 0.04; // fraction of page height on each side
  const visibleHeight = Math.min(1, 1 / zoom + 2 * context);
  const scale = Math.min(widthScale, fit / visibleHeight);
  return { scale, zoom: scale / fit };
}

/** Preserve the center of the authored band when more of the page is visible. */
export function framedPan(y: number, requestedZoom: number, zoom: number) {
  if (requestedZoom === zoom) return y;
  if (zoom <= 1) return 0.5;
  const center = (y * (requestedZoom - 1) + 0.5) / requestedZoom;
  return clampPan((center * zoom - 0.5) / (zoom - 1));
}
