// Renders every Life & Career Mastery course thumbnail from ../life-mastery-thumbnail.html.
// Per-lesson data (title lines, real line, diagram) lives only in that page.
//
//   bun docs/life-mastery-thumbnails/render.ts          # all 19
//   bun docs/life-mastery-thumbnails/render.ts 1 5      # just lessons 1 and 5
//   bun docs/life-mastery-thumbnails/render.ts --check  # check every card, write nothing
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { parse } from "yaml";
import { matchThumbnail } from "../../src/studio/workflow/workflowLessons";
import { lessonScriptPath, lessonScriptSlugs } from "../../scripts/lessonScriptsDir";

const outDir = import.meta.dir;
const template = resolve(outDir, "../life-mastery-thumbnail.html");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const only = new Set(args.filter((arg) => arg !== "--check").map(Number));

const SLUG_PREFIX = "life-mastery-";

interface Card {
  number: number;
  slug: string;
  part: number;
  lines: string[];
  real: string;
}

const fileOf = (slug: string) => `${slug.slice(SLUG_PREFIX.length)}.png`;

const plain = (text: string) =>
  text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\\"/g, '"')
    .replace(/\s+/g, " ")
    .toLowerCase();

function strings(node: unknown, out: string[]): string[] {
  if (typeof node === "string") out.push(node);
  else if (Array.isArray(node)) for (const item of node) strings(item, out);
  else if (node && typeof node === "object")
    for (const value of Object.values(node)) strings(value, out);
  return out;
}

// Verify each card's title, real line parts, and diagram labels against the lesson YAML.
function lessonProblems(card: Card, labels: string[]): string[] {
  const source = readFileSync(lessonScriptPath(card.slug), "utf8");
  const script = parse(source);
  const problems: string[] = [];

  const expected = `Life Mastery ${String(card.number).padStart(2, "0")}: ${card.lines.join(" ")}`;
  if (script.lesson.title !== expected)
    problems.push(`the card says "${expected}", the lesson is "${script.lesson.title}"`);

  const text = plain(`${source}\n${strings(script, []).join("\n")}`);
  for (const part of card.real.split(/\s+·\s+|\s+vs\.\s+/)) {
    if (!text.includes(plain(part)))
      problems.push(`the real line part "${part}" is not in the lesson`);
  }
  for (const label of new Set(labels))
    if (!text.includes(plain(label)))
      problems.push(`the diagram's label "${label}" is not in the lesson`);
  return problems;
}

const failures: string[] = [];
const browser = await chromium.launch({ channel: "chrome" });
let checked = 0;
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 1000 },
    deviceScaleFactor: 1,
  });
  await page.goto(pathToFileURL(template).href);
  await page.evaluate(() => (window as any).thumbReady);

  const cards: Card[] = await page.evaluate(() =>
    (window as any).LESSONS.map((l: any) => ({
      number: l.number,
      slug: l.slug,
      part: l.part,
      lines: l.lines,
      real: l.real,
    })),
  );

  const slugs = lessonScriptSlugs().filter((slug) => /^life-mastery-\d\d-/.test(slug));
  const names = cards.map((card) => fileOf(card.slug));
  for (const slug of slugs)
    if (matchThumbnail(slug, names) !== fileOf(slug)) failures.push(`${slug} has no thumbnail`);
  for (const card of cards)
    if (!slugs.includes(card.slug)) failures.push(`${card.slug} is not a lesson`);

  for (const card of cards) {
    if (only.size > 0 && !only.has(card.number)) continue;
    const { problems, labels }: { problems: string[]; labels: string[] } = await page.evaluate(
      async (n) => {
        const w = window as any;
        w.setThumb({ lesson: n });
        await document.fonts.ready;
        w.setThumb({ lesson: n });
        return { problems: w.cardProblems(), labels: w.cardLabels() };
      },
      card.number,
    );
    if (slugs.includes(card.slug)) problems.push(...lessonProblems(card, labels));
    for (const problem of problems) failures.push(`lesson ${card.number}: ${problem}`);
    checked += 1;

    if (checkOnly) continue;
    const file = join(outDir, fileOf(card.slug));
    await page.locator("#thumb").screenshot({ path: file });
    console.log(file);
  }

  if (only.size === 0) {
    const onDisk = readdirSync(outDir).filter((name) => name.endsWith(".png"));
    for (const name of names) if (!onDisk.includes(name)) failures.push(`${name} is not rendered`);
    for (const name of onDisk) if (!names.includes(name)) failures.push(`${name} has no card`);
  }
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
if (checkOnly) console.log(`${checked} cards checked`);
