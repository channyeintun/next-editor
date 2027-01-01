import { readdirSync } from "node:fs";
import { join } from "node:path";
import { lessonScriptSlugs } from "../../scripts/lessonScriptsDir";
import { matchThumbnail } from "../../src/studio/workflow/workflowLessons";
import { renderCovers, type Design } from "./render";

interface LessonSeries extends Omit<Design, "format" | "separateCover"> {
  prefix: string;
  includeCoursePrefix?: boolean;
}

// Lesson numbers always follow the course prefix, even when the filename
// retains it. Filtering must never renumber the artwork.
export async function renderLessonSeries({ prefix, includeCoursePrefix, ...design }: LessonSeries) {
  const { course, titles } = design;
  const dir = join(import.meta.dirname, "..", course + "-thumbnails");
  const args = process.argv.slice(2);
  const checkOnly = args.includes("--check");
  const selected = new Set(
    args
      .filter((arg) => arg !== "--check")
      .map((arg) => (/^\d+$/.test(arg) ? arg.padStart(2, "0") : arg.toLowerCase())),
  );
  const slugs = lessonScriptSlugs().filter((slug) => slug.startsWith(prefix + "-"));
  const stems = ["course", ...slugs.map((slug) => slug.slice(prefix.length + 1))];
  const folios = stems.map((stem) => stem.split("-")[0]);
  if (new Set(folios).size !== stems.length)
    throw new Error("Duplicate lesson number in " + course);
  for (const code of selected)
    if (!folios.includes(code)) throw new Error("Unknown lesson " + code);
  const names = stems.map((stem, i) => (i && includeCoursePrefix ? slugs[i - 1] : stem) + ".png");
  for (const [i, slug] of slugs.entries()) {
    if (matchThumbnail(slug, names) !== names[i + 1])
      throw new Error("No matching thumbnail for " + slug);
  }
  for (const name of readdirSync(dir)) {
    if (name.endsWith(".png") && !names.includes(name))
      throw new Error("Unexpected thumbnail " + name);
  }
  if (new Set(titles).size !== titles.length) throw new Error("Duplicate title in " + course);
  const outputs = folios.map((folio, index) => ({
    folio,
    paths: !selected.size || selected.has(folio) ? [join(dir, names[index])] : [],
  }));
  await renderCovers({ ...design, format: "png", separateCover: false }, outputs, { checkOnly });
  if (checkOnly) {
    const { checkGallery } = await import("./checkGallery");
    await checkGallery(course, slugs, names.slice(1), selected);
  }
  console.log(
    course,
    outputs.filter((o) => o.paths.length).length,
    checkOnly ? "verified" : "rendered",
  );
}
