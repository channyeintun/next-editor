// bun docs/algorithm-design-thumbnails/render.ts [00a 01 28 course] [--check]
import { renderLessonSeries } from "../illustrated-thumbnails/lessonSeries";
import { drawCover } from "../algorithm-design-art/drawCover";
import { titles } from "../algorithm-design-art/titles";

await renderLessonSeries({
  course: "algorithm-design",
  prefix: "algo",
  columns: 4,
  titles,
  drawCover,
});
