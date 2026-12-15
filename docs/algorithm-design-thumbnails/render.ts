// Renders every Algorithm Analysis & Design course thumbnail from ../algorithm-design-thumbnail.html.
// Per-lesson data (title lines, real line, diagram) lives only in that page.
//
//   bun docs/algorithm-design-thumbnails/render.ts            # all 32
//   bun docs/algorithm-design-thumbnails/render.ts 00a 01 28  # just lessons 00a, 01 and 28
//   bun docs/algorithm-design-thumbnails/render.ts --check    # check every card, write nothing
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { parse } from "yaml";
import { matchThumbnail } from "../../src/studio/workflow/workflowLessons";
import { lessonScriptPath, lessonScriptSlugs } from "../../scripts/lessonScriptsDir";

const outDir = import.meta.dir;
const template = resolve(outDir, "../algorithm-design-thumbnail.html");
const guide = resolve(outDir, "../algorithm-design-course.md");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const only = new Set(
  args
    .filter((arg) => arg !== "--check")
    .map((arg) => (/^\d+$/.test(arg) ? arg.padStart(2, "0") : arg.toLowerCase())),
);

const SLUG_PREFIX = "algo-";

interface Card {
  code: string;
  slug: string;
  module: number;
  lines: string[];
  real: string;
}

// The studio workflow pairs a lesson with the PNG named after the end of its slug.
const fileOf = (slug: string) => `${slug.slice(SLUG_PREFIX.length)}.png`;

// Text as a reader sees it: entities and YAML escapes undone, runs of space collapsed, no case.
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

function expectedTitle(card: Card): string {
  const joined = card.lines.join(" ");
  return card.module === 0
    ? `Module 0 · Lesson ${card.code}: ${joined}`
    : `Algorithm Design ${card.code}: ${joined}`;
}

// Verify each card's title, real line parts, and diagram labels against its lesson YAML.
function lessonProblems(card: Card, labels: string[]): string[] {
  const source = readFileSync(lessonScriptPath(card.slug), "utf8");
  const script = parse(source);
  const problems: string[] = [];

  const expected = expectedTitle(card);
  if (script.lesson.title !== expected)
    problems.push(`the card says "${expected}", the lesson is "${script.lesson.title}"`);

  const text = plain(`${source}\n${strings(script, []).join("\n")}`);
  for (const part of card.real.split(/\s+·\s+/)) {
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
      code: l.code,
      slug: l.slug,
      module: l.module,
      lines: l.lines,
      real: l.real,
    })),
  );

  // One card for each lesson of the course, named so the studio workflow finds it.
  const slugs = lessonScriptSlugs().filter((slug) => slug.startsWith('algo-'));
  const names = cards.map((card) => fileOf(card.slug));
  for (const slug of slugs)
    if (matchThumbnail(slug, names) !== fileOf(slug)) failures.push(`${slug} has no thumbnail`);
  for (const card of cards)
    if (!slugs.includes(card.slug)) failures.push(`${card.slug} is not a lesson`);

  // Each lesson's module matches docs/algorithm-design-course.md.
  const guideModules = readFileSync(guide, "utf8")
    .split(/^### Module /m)
    .slice(1);
  const partCount: number = await page.evaluate(() => (window as any).PARTS.length);
  if (guideModules.length !== partCount)
    failures.push(`the guide has ${guideModules.length} modules, the page ${partCount}`);
  guideModules.forEach((section) => {
    const modNum = Number(/^(\d+) · /m.exec(section)?.[1]);
    for (const [, slug] of section.split(/^## /m)[0].matchAll(/`(algo-[a-z0-9-]+)`/g)) {
      const card = cards.find((entry) => entry.slug === slug);
      if (card && card.module !== modNum)
        failures.push(
          `${slug} is in module ${card.module} on the page, module ${modNum} in the guide`,
        );
    }
  });

  for (const card of cards) {
    if (only.size > 0 && !only.has(card.code.toLowerCase())) continue;
    const { problems, labels }: { problems: string[]; labels: string[] } = await page.evaluate(
      async (code) => {
        const w = window as any;
        w.setThumb({ lesson: code });
        await document.fonts.ready;
        w.setThumb({ lesson: code });
        return { problems: w.cardProblems(), labels: w.cardLabels() };
      },
      card.code,
    );
    if (slugs.includes(card.slug)) problems.push(...lessonProblems(card, labels));
    for (const problem of problems) failures.push(`lesson ${card.code}: ${problem}`);
    checked += 1;

    if (checkOnly) continue;
    const file = join(outDir, fileOf(card.slug));
    await page.locator("#thumb").screenshot({ path: file });
    console.log(file);
  }

  if (only.size === 0 && !checkOnly) {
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
