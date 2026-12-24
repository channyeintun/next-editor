// Renders the Codex Desktop Complete Guide thumbnail from ../codex-desktop-thumbnail.html
// and verifies the lesson slug, thumbnail filename matching, and featured config line
// against src/studio/scripts/codex-desktop-complete-guide-mm.yaml.
//
//   bun docs/codex-desktop-thumbnails/render.ts
//   bun docs/codex-desktop-thumbnails/render.ts --check
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { parse } from "yaml";
import { lessonScriptPath } from "../../scripts/lessonScriptsDir";
import { matchThumbnail } from "../../src/studio/workflow/workflowLessons";

const outDir = import.meta.dir;
const template = resolve(outDir, "../codex-desktop-thumbnail.html");
const checkOnly = process.argv.includes("--check");

interface LessonMeta {
  slug: string;
  file: string;
  line: string;
  model: string;
}

function verifyAgainstLesson(meta: LessonMeta): string[] {
  const source = readFileSync(lessonScriptPath(meta.slug), "utf8");
  const script = parse(source);
  const problems: string[] = [];

  const fileName = `${meta.slug}.png`;
  if (matchThumbnail(meta.slug, [fileName]) !== fileName) {
    problems.push(`matchThumbnail failed for ${meta.slug} -> ${fileName}`);
  }

  if (script.lesson?.workspace?.files?.[meta.file] === undefined) {
    problems.push(`${meta.file} was not found in ${meta.slug}`);
  }
  if (!source.includes(meta.model)) {
    problems.push(`"${meta.model}" was not referenced in ${meta.slug}`);
  }
  return problems;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 1000 },
    deviceScaleFactor: 1,
  });
  await page.goto(pathToFileURL(template).href, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => (window as any).thumbReady);
  await page.waitForTimeout(200);

  const meta: LessonMeta = await page.evaluate(() => (window as any).LESSON);
  const problems = verifyAgainstLesson(meta);
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }

  if (checkOnly) {
    console.log(`${meta.slug} checked`);
  } else {
    const file = join(outDir, `${meta.slug}.png`);
    await page.locator("#thumb").screenshot({ path: file });
    console.log(file);
  }
} finally {
  await browser.close();
}
