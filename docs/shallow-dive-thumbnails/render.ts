// Rebuild all editions with bun docs/shallow-dive-thumbnails/render.ts on macOS with Chrome.
// An optional my, th or vi argument writes only that edition.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { lessonScriptSlugs } from "../../scripts/lessonScriptsDir";
import { renderCovers } from "../illustrated-thumbnails/render";
import { drawCover } from "../shallow-dive-art/drawCover";
import { titles } from "../shallow-dive-art/titles";

const course = "shallow-dive";
const editions = { my: course, th: course + "-th", vi: course + "-vi" };
const args = process.argv.slice(2);
const selected = Object.entries(editions).filter(([locale]) => !args.length || locale === args[0]);
if (!selected.length || args.length > 1)
  throw new Error("Usage: bun docs/shallow-dive-thumbnails/render.ts [my|vi|th]");

const scripts = new Set(lessonScriptSlugs());
const lessons = [...scripts]
  .filter((slug) => /^shallow-dive-\d\d-/.test(slug))
  .map((slug) => slug.slice(course.length + 1));
const folders = selected.map(([locale, prefix]) => {
  const dir = join(import.meta.dirname, "..", prefix + "-thumbnails");
  mkdirSync(dir, { recursive: true });
  return { locale, prefix, dir };
});
const outputs = ["course", "00-thanks", ...lessons].map((stem, index) => {
  const folio = String(Math.max(0, index - 1)).padStart(2, "0");
  if (index && !stem.startsWith(folio + "-")) throw new Error("Unexpected lesson order at " + stem);
  const paths: string[] = [];
  for (const { locale, prefix, dir } of folders) {
    // The introductory thank-you is recorded separately for the Burmese edition.
    if (index === 1 && locale !== "my") continue;
    const slug = prefix + "-" + stem;
    if (index > 1 && !scripts.has(slug)) throw new Error("Missing counterpart: " + slug);
    const name = index === 0 || locale === "my" ? stem : slug;
    paths.push(join(dir, name + ".png"));
  }
  return { folio, paths };
});

await renderCovers(
  { course, titles, drawCover, columns: 3, format: "png", separateCover: false },
  outputs,
);
