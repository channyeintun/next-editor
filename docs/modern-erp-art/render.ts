// Rebuild the set with bun docs/modern-erp-art/render.ts on macOS with Chrome.
// Pass numbers to limit the render, e.g. 0 for the cover or 001 059 for two lessons.
import { render } from "../illustrated-thumbnails/render";
import { drawCover } from "./drawCover";
import { titles } from "./titles";

await render({
  course: "modern-erp",
  titles,
  drawCover,
  format: "jpg",
  columns: 3,
  separateCover: true,
});
