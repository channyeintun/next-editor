import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lessonScriptSlugs } from "../../scripts/lessonScriptsDir";
import { placeArtwork, type Artwork, type Cover } from "./placeArtwork";

interface Series {
  course: string;
  titles: string[];
  format: "png" | "jpg";
  columns: number;
  // A standalone cover is sheet zero. Otherwise its tile comes after the last lesson.
  separateCover: boolean;
  drawCover: (cover: Cover) => Artwork;
}

export async function render({
  course,
  titles,
  format,
  columns,
  separateCover,
  drawCover,
}: Series) {
  const output = join(import.meta.dirname, "..", course + "-thumbnails");
  const slugs = ["course", ...lessonScriptSlugs().filter((slug) => slug.startsWith(course + "-"))];
  if (slugs.length !== titles.length) throw new Error("Check the cover titles for " + course);
  const selected = process.argv.slice(2).map(Number);
  for (const index of selected) {
    if (!Number.isInteger(index) || !slugs[index])
      throw new Error("Unknown cover number: " + index);
  }
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--disable-accelerated-2d-canvas"],
  });
  try {
    const page = await browser.newPage({ offline: true });
    await page.setContent('<canvas width="1280" height="720"></canvas>');
    const loaded = new Set<number>();
    for (const [index, slug] of slugs.entries()) {
      if (selected.length && !selected.includes(index)) continue;
      const folio = String(index).padStart(3, "0");
      const lines = titles[index].toUpperCase().split("|");
      if (index && !slug.startsWith(course + "-" + folio + "-"))
        throw new Error("Unexpected lesson order at " + slug);
      if (
        !(lines.length === 2 || (!index && lines.length === 3)) ||
        !lines.every((line) => /^[A-Z0-9& .?-]+$/.test(line))
      )
        throw new Error("Check title for " + slug);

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
      const path = join(output, slug + "." + format);
      const buffer = Buffer.from(data, "base64");
      if (format === "png") {
        const { default: sharp } = await import("sharp");
        await sharp(buffer)
          .png({ palette: true, colours: 224, dither: 0.1, effort: 2 })
          .toFile(path);
      } else writeFileSync(path, buffer);
    }
  } finally {
    await browser.close();
  }
}
