// Rebuild the series with bun docs/fintech-engineering-thumbnails/render.ts.
// Pass lesson numbers, "course" or "--check" to select cards or verify the set.
import { renderLessonSeries } from "../illustrated-thumbnails/lessonSeries";
import { drawCover } from "../fintech-engineering-art/drawCover";
import { titles } from "../fintech-engineering-art/titles";

await renderLessonSeries({
  course: "fintech-engineering",
  prefix: "fintech",
  titles,
  columns: 4,
  drawCover,
});
