// bun docs/life-mastery-thumbnails/render.ts [--check] [course | 1 5 ...]
import { renderLessonSeries } from "../illustrated-thumbnails/lessonSeries";
import { drawCover } from "../life-mastery-art/drawCover";
import { titles } from "../life-mastery-art/titles";

await renderLessonSeries({
  course: "life-mastery",
  prefix: "life-mastery",
  titles,
  preserveCase: true,
  columns: 3,
  drawCover,
});
