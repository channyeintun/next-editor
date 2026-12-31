// Rebuild the set with bun docs/modern-erp-art/render.ts on macOS with Chrome.
// Pass numbers to limit the render, e.g. 0 for the cover or 001 059 for two lessons.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lessonScriptSlugs } from "../../scripts/lessonScriptsDir";
import { drawCover } from "./drawCover";
import { titles } from "./titles";

const output = join(import.meta.dirname, "../modern-erp-thumbnails");
const slugs = ["course", ...lessonScriptSlugs().filter((slug) => slug.startsWith("modern-erp-"))];
if (slugs.length !== titles.length) throw new Error("Check the Modern ERP cover titles.");
const selected = process.argv.slice(2).map(Number);
for (const index of selected) {
  if (!Number.isInteger(index) || !slugs[index]) throw new Error("Unknown cover number: " + index);
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const loaded = new Set<number>();
  for (const [index, slug] of slugs.entries()) {
    if (selected.length && !selected.includes(index)) continue;
    const folio = String(index).padStart(3, "0");
    const lines = titles[index].toUpperCase().split("|");
    if (index && !slug.startsWith(`modern-erp-${folio}-`))
      throw new Error("Unexpected lesson order at " + slug);
    if (lines.length !== 2 || !lines.every((line) => /^[A-Z0-9& .?-]+$/.test(line)))
      throw new Error("Check title for " + slug);

    // The course has its own artwork. The other sheets hold nine lessons in reading order.
    const sheet = Math.ceil(index / 9);
    if (!loaded.has(sheet)) {
      const url =
        "data:image/webp;base64," +
        readFileSync(join(import.meta.dirname, "sheets", sheet + ".webp"), "base64");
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
    const jpg = await page.evaluate(drawCover, { index, folio, sheet, lines });
    writeFileSync(join(output, slug + ".jpg"), Buffer.from(jpg, "base64"));
  }
} finally {
  await browser.close();
}
