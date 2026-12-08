// Renders every Life & Career Mastery course thumbnail from ../life-mastery-thumbnail.html.
//
//   bun docs/life-mastery-thumbnails/render.ts          # all 16
//   bun docs/life-mastery-thumbnails/render.ts 1 5      # just lessons 1 and 5
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const outDir = import.meta.dir;
const template = resolve(outDir, "../life-mastery-thumbnail.html");
const args = process.argv.slice(2);
const only = new Set(args.map(Number).filter((n) => !Number.isNaN(n)));

const SLUG_PREFIX = "life-mastery-";
const fileOf = (slug: string) => `${slug.slice(SLUG_PREFIX.length)}.png`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 1000 },
    deviceScaleFactor: 1,
  });
  await page.goto(pathToFileURL(template).href);
  await page.evaluate(() => (window as any).thumbReady);

  const cards: Array<{ number: number; slug: string }> = await page.evaluate(() =>
    (window as any).LESSONS.map((l: any) => ({
      number: l.number,
      slug: l.slug,
    })),
  );

  for (const card of cards) {
    if (only.size > 0 && !only.has(card.number)) continue;
    await page.evaluate((num) => (window as any).showLesson(num), card.number);
    const outPath = join(outDir, fileOf(card.slug));
    await page.locator("#thumb").screenshot({ path: outPath });
    console.log(`rendered ${fileOf(card.slug)}`);
  }
} finally {
  await browser.close();
}
