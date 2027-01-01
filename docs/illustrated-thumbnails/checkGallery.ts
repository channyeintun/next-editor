import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { parse } from "yaml";
import { lessonScriptPath } from "../../scripts/lessonScriptsDir";

interface Diagram {
  slug: string;
  number?: number;
  code?: string;
  module?: number;
  part?: number;
  real?: string;
  lines: string[];
}

interface Gallery extends Window {
  LESSONS: Diagram[];
  PARTS: { name: string }[];
  thumbReady: Promise<void>;
  setThumb(opts: { lesson: number | string }): void;
  cardProblems(): string[];
  cardLabels?(): string[];
}

const plain = (value: string) =>
  value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replace(/\\"/g, '"')
    .replace(/\s+/g, " ")
    .toLowerCase();

function strings(node: unknown): string[] {
  if (typeof node === "string") return [node];
  return node && typeof node === "object" ? Object.values(node).flatMap(strings) : [];
}

function lessonCode(card: Diagram) {
  return card.number === undefined ? card.code! : String(card.number).padStart(2, "0");
}

function lessonHeading(card: Diagram) {
  const code = lessonCode(card);
  if (card.module === 0) return "Module 0 · Lesson " + code;
  if (card.module !== undefined) return "Algorithm Design " + code;
  if (card.slug.startsWith("architect-")) return "Architect Path " + code;
  if (card.slug.startsWith("a11y-course-")) return "Accessibility course " + card.number;
  if (card.slug.startsWith("fintech-")) return "Fintech Engineering " + code;
  return "Life Mastery " + code;
}

// The diagrams still show the full localized title, a formula or example, and
// labels taken directly from each lesson. Keep checking those against the YAML.
function checkSources(card: Diagram, labels: string[], problems: string[]) {
  const source = readFileSync(lessonScriptPath(card.slug), "utf8");
  const script = parse(source);
  const title = script.lesson.title;
  const expected = `${lessonHeading(card)}: ${card.lines.join(" ")}`;
  if (title !== expected) problems.push("title differs from " + title);
  if (!card.real && !labels.length) return;
  const text = plain(source + "\n" + strings(script).join("\n"));
  const parts = !card.real
    ? []
    : card.slug.startsWith("fintech-")
      ? [card.real]
      : card.real.split(/\s+·\s+|\s+vs\.\s+/);
  for (const label of new Set([...parts, ...labels]))
    if (!text.includes(plain(label))) problems.push("missing in the lesson: " + label);
}

function checkGuide(base: string, cards: Diagram[], parts: { name: string }[]) {
  const sections = readFileSync(base + "-course.md", "utf8")
    .split(/^### (?:Part|Module) /m)
    .slice(1);
  if (sections.length !== parts.length) throw new Error("Guide section count differs from gallery");
  for (const [i, section] of sections.entries()) {
    const [, number, name] = /^(\d+) · (.+)$/m.exec(section) ?? [];
    if (cards[0].part !== undefined && parts[i].name !== name)
      throw new Error("Check guide part " + name);
    for (const [, slug] of section
      .split(/^## /m)[0]
      .matchAll(/`([a-z]+-\d\d[a-z]?-[a-z0-9-]+)`/g)) {
      const card = cards.find((c) => c.slug === slug);
      if (card && (card.module ?? card.part) !== Number(number))
        throw new Error("Wrong section for " + slug);
    }
  }
}

export async function checkGallery(
  course: string,
  slugs: string[],
  names: string[],
  selected: Set<string>,
) {
  const base = join(import.meta.dirname, "..", course);
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
    await page.goto(pathToFileURL(base + "-thumbnail.html").href);
    const { cards, parts } = await page.evaluate(async () => {
      const gallery = window as unknown as Gallery;
      await gallery.thumbReady;
      return { cards: gallery.LESSONS, parts: gallery.PARTS };
    });
    if (cards.length !== slugs.length || cards.some((c, i) => c.slug !== slugs[i]))
      throw new Error("Gallery order differs from lesson scripts for " + course);
    if (course !== "life-mastery" && course !== "a11y-course") checkGuide(base, cards, parts);
    const failures: string[] = [];
    for (const [index, card] of cards.entries()) {
      const code = lessonCode(card);
      if (selected.size && !selected.has(code)) continue;
      const { problems, labels } = await page.evaluate(
        async ({ lesson, file }) => {
          const gallery = window as unknown as Gallery;
          gallery.setThumb({ lesson });
          await document.fonts.ready;
          gallery.setThumb({ lesson });
          const image = document.querySelector<HTMLImageElement>("#thumb > img")!;
          await image.decode();
          const problems = gallery.cardProblems();
          if (!image.src.endsWith("/" + file)) problems.push("wrong thumbnail for " + file);
          if (image.naturalWidth !== 1280 || image.naturalHeight !== 720)
            problems.push("incorrect dimensions");
          return { problems, labels: gallery.cardLabels?.() ?? [] };
        },
        { lesson: card.number ?? card.code!, file: names[index] },
      );
      checkSources(card, labels, problems);
      for (const problem of problems) failures.push(card.slug + ": " + problem);
    }
    if (failures.length) throw new Error(failures.join("\n"));
  } finally {
    await browser.close();
  }
}
