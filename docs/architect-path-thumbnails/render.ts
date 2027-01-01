// bun docs/architect-path-thumbnails/render.ts [--check] [course | 3 18 ...]
import { renderLessonSeries } from "../illustrated-thumbnails/lessonSeries";
import { drawCover } from "../architect-path-art/drawCover";
import { titles } from "../architect-path-art/titles";

await renderLessonSeries({
  course: "architect-path",
  prefix: "architect",
  includeCoursePrefix: true,
  columns: 4,
  titles,
  drawCover,
});
