// Rebuild the set with bun docs/ddia-art/render.ts on macOS with Chrome.
// Pass numbers to limit the render, e.g. 0 for the cover or 001 059 for two lessons.
import { render } from "../illustrated-thumbnails/render";
import { drawCover } from "./drawCover";
import { titles } from "./titles";

await render({
  course: "ddia",
  titles,
  drawCover,
  format: "png",
  columns: 4,
  separateCover: false,
});
