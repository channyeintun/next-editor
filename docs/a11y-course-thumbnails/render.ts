// bun docs/a11y-course-thumbnails/render.ts [--check] [course | 3 18 ...]
import { renderLessonSeries } from "../illustrated-thumbnails/lessonSeries";
import { drawCover } from "../a11y-course-art/drawCover";
import { titles } from "../a11y-course-art/titles";

await renderLessonSeries({
  course: "a11y-course",
  prefix: "a11y-course",
  preserveCase: true,
  columns: 3,
  titles,
  drawCover,
});
