import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lessonScriptSlugs } from "../../scripts/lessonScriptsDir";
import { placeArtwork, type Artwork, type Cover } from "./placeArtwork";

export interface Design {
  course: string;
  titles: string[];
  preserveCase?: boolean;
  format: "png" | "jpg";
  columns: number;
  // A standalone cover is sheet zero. Otherwise its tile comes after the last lesson.
  separateCover: boolean;
  drawCover: (cover: Cover) => Artwork;
}

interface Series extends Design {
  firstLesson?: 0 | 1;
  includeCoursePrefix?: boolean;
}

interface CoverOutput {
  folio: string;
  paths: string[];
}

export async function render({
  course,
  titles,
  firstLesson = 1,
  includeCoursePrefix = true,
  ...design
}: Series) {
  const output = join(import.meta.dirname, "..", course + "-thumbnails");
  const slugs = ["course", ...lessonScriptSlugs().filter((slug) => slug.startsWith(course + "-"))];
  // Index zero is reserved for the course cover. A series can also have a lesson 000.
  const selected = process.argv.slice(2).map((arg) => {
    if (arg === "course") return 0;
    const index = Number(arg) + 1 - firstLesson;
    if (!/^\d+$/.test(arg) || !slugs[index]) throw new Error("Unknown cover number: " + arg);
    return index;
  });
  const outputs = slugs.map((slug, index) => {
    const folio = String(index ? index - 1 + firstLesson : 0).padStart(3, "0");
    if (index && !slug.startsWith(course + "-" + folio + "-"))
      throw new Error("Unexpected lesson order at " + slug);
    const stem = index && !includeCoursePrefix ? slug.slice(course.length + 1) : slug;
    const path = join(output, stem + "." + design.format);
    return { folio, paths: selected.length && !selected.includes(index) ? [] : [path] };
  });
  await renderCovers({ course, titles, ...design }, outputs);
}

// Each design is encoded once, even when several editions use different filenames.
export async function renderCovers(
  { course, titles, format, columns, separateCover, drawCover, preserveCase }: Design,
  outputs: CoverOutput[],
  { checkOnly = false } = {},
) {
  if (outputs.length !== titles.length) throw new Error("Check the cover titles for " + course);
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--disable-accelerated-2d-canvas"],
  });
  try {
    const page = await browser.newPage({ offline: true });
    await page.setContent('<canvas width="1280" height="720"></canvas>');
    const loaded = new Set<number>();
    for (const [index, { folio, paths }] of outputs.entries()) {
      if (!paths.length) continue;
      const title = titles[index];
      const lines = (preserveCase ? title : title.toUpperCase()).split("|");
      if (
        !(lines.length === 2 || (!index && lines.length === 3)) ||
        !lines.every((line) => /^[\p{Script=Latin}0-9& .:?’-]+$/u.test(line))
      )
        throw new Error("Check title for " + paths[0]);

      const position = index || (separateCover ? 0 : titles.length);
      const sheet = Math.ceil(position / (columns * columns));
      const tile = position ? (position - 1) % (columns * columns) : 0;
      if (!loaded.has(sheet)) {
        const path = join(import.meta.dirname, "..", course + "-art", "sheets", sheet + ".webp");
        const url = "data:image/webp;base64," + readFileSync(path, "base64");
        await page.evaluate(
          async ({ url, sheet }) => {
            const art = new Image();
            art.src = url;
            art.id = "art" + sheet;
            await art.decode();
            document.body.append(art);
          },
          { url, sheet },
        );
        loaded.add(sheet);
      }
      await page.evaluate(() => document.querySelector("canvas")!.getContext("2d")!.reset());
      const artwork = await page.evaluate(drawCover, { index, folio, lines });
      const data = await page.evaluate(placeArtwork, {
        index,
        sheet,
        columns: sheet ? columns : 1,
        tile,
        format,
        ...artwork,
      });
      let buffer: Buffer = Buffer.from(data, "base64");
      if (format === "png") {
        const { default: sharp } = await import("sharp");
        buffer = await sharp(buffer)
          .png({ palette: true, colours: 224, dither: 0.1, effort: 2 })
          .toBuffer();
      }
      for (const path of paths) {
        if (!checkOnly) writeFileSync(path, buffer);
        else if (!readFileSync(path).equals(buffer))
          throw new Error("Rebuild the thumbnail at " + path);
      }
    }
  } finally {
    await browser.close();
  }
}
