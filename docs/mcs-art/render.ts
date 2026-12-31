// Run bun docs/mcs-art/render.ts on macOS with Chrome. Pass "course" for the cover
// or lesson numbers such as 000 001 124 to rebuild individual thumbnails.
import { render } from "../illustrated-thumbnails/render";
import { drawCover } from "./drawCover";
import { titles } from "./titles";

await render({
  course: "mcs",
  titles,
  drawCover,
  format: "png",
  columns: 4,
  separateCover: false,
  firstLesson: 0,
  includeCoursePrefix: false,
});
