/**
 * Check a Studio render's teaching cues in the real paused player.
 * bun scripts/studio-check-points.ts <render-directory>... [--url=http://localhost:5173]
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium, type Page } from "playwright-core";
import type { StudioBuildManifest, StudioRenderReport } from "../src/studio/report";
import { decodeRecordingStream } from "../src/storage/streamingRecordingCodec/decode";
import { DEFAULT_URL } from "./studio-driver/args";
import { isLoopbackUrl } from "./studio-driver/site";
import {
  pointChecks,
  pointProblem,
  type PointCheck,
  type PointFrame,
} from "./studio-driver/pointChecks";

const { positionals, values } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    url: { type: "string", default: DEFAULT_URL },
    screenshots: { type: "string", default: "studio-out/point-checks" },
    help: { type: "boolean" },
  },
});

function openBundle(directory: string) {
  const dir = resolve(directory);
  const read = (name: string) => JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
  const report: StudioRenderReport = read("render-report");
  const manifest: StudioBuildManifest = read("build-manifest");
  const files = readdirSync(dir).filter((file) => file.endsWith(".ne"));
  if (
    files.length !== 1 ||
    report.outcome !== "passed" ||
    !manifest.artifact ||
    report.planSlug !== manifest.planSlug
  )
    throw new Error(`Expected a passed Studio bundle with one .ne in ${dir}`);
  const bytes = readFileSync(join(dir, files[0]));
  if (
    createHash("sha256").update(bytes).digest("hex") !== manifest.artifact.neHash ||
    report.recordingDurationMs !== manifest.artifact.recordingDurationMs
  )
    throw new Error(`Recording and report do not match the manifest in ${dir}`);
  const recording = decodeRecordingStream(bytes);
  return {
    bytes,
    slug: report.planSlug,
    duration: recording.duration,
    checks: pointChecks(report, recording),
  };
}

function measure(page: Page, check: PointCheck): Promise<PointFrame> {
  return page.evaluate(({ target, pdf }) => {
    const box = (node?: Element | null) => {
      const r = node?.getBoundingClientRect();
      if (!r) return;
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    };
    const surface = pdf
      ? document.querySelector("[data-pdf-sheet]")
      : document.querySelector(`[data-cursor-replay-target="${CSS.escape(target?.id ?? "")}"]`);
    const marks = surface?.querySelectorAll(".pdf-highlight");
    const cue = document.querySelector(
      '[data-pointing]:not([data-pointing=""]):not([data-pointing="moving"])',
    );
    // The triangle is drawn just outside the letters. Its paused parent
    // sits on the actual anchor, independent of the glyph's CSS offset.
    const tip = pdf
      ? pdf.point
        ? surface?.querySelector(".pdf-point")
        : marks?.[marks.length - 1]
      : cue?.querySelector(".teaching-mark")?.checkVisibility({ checkOpacity: true })
        ? cue
        : null;
    return {
      tip: box(tip),
      emphasis: pdf ? undefined : box(cue?.querySelector(".teaching-text")),
      surface: box(surface),
      caption: box(document.querySelector("[data-lesson-caption]")),
      width: innerWidth,
      height: innerHeight,
      reading: cue?.getAttribute("data-pointing") === "reading",
      page: Number(surface?.getAttribute("data-pdf-page")),
      highlights: Array.from(marks ?? [], (mark) => box(mark)!),
    };
  }, check);
}

async function inspect(page: Page, origin: string, bundle: ReturnType<typeof openBundle>) {
  const { bytes, slug, duration, checks } = bundle;
  let failures = 0;
  const file = "/demo/teaching-check.ne";
  // The learner opens the normal player. Supply just this local file to its
  // loader, never upload the recording or use the author's login profile.
  await page.route(origin + file, (route) =>
    route.fulfill({ body: bytes, contentType: "application/octet-stream" }),
  );
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto(origin + "/code?url=" + file, { waitUntil: "domcontentloaded" });
  await button("Play recording").waitFor();
  const close = page.locator(".driver-popover-close-btn").first();
  await close.waitFor({ timeout: 1500 }).catch(() => {});
  if (await close.isVisible()) await close.click();
  await button("Play recording").click();
  const captions = button("Captions");
  if ((await captions.isVisible()) && (await captions.getAttribute("aria-pressed")) === "false")
    await captions.click();
  await button("Pause").click();
  const slider = page.getByRole("slider", { name: "Playback progress" });
  for (const check of checks) {
    // On a phone a whole pixel can skip a word. Keep the player's real
    // click handler but retain the exact subpixel position of this cue.
    await slider.evaluate((element, fraction) => {
      const rect = element.getBoundingClientRect();
      const event = new MouseEvent("click", { bubbles: true, cancelable: true, view: window });
      Object.defineProperty(event, "clientX", { value: rect.left + rect.width * fraction });
      element.dispatchEvent(event);
    }, check.ms / duration);
    // Allow async sheet painting, editor layout and Preview mounting.
    let problem;
    for (const wait of [150, 250, 500, 1000, 2000]) {
      await page.waitForTimeout(wait);
      problem = pointProblem(check, await measure(page, check));
      if (!problem) break;
    }
    if (!problem) continue;
    failures++;
    const name = [slug, page.viewportSize()?.width, check.id]
      .join("-")
      .replace(/[^a-zA-Z0-9_-]/g, "_");
    mkdirSync(values.screenshots, { recursive: true });
    const path = join(values.screenshots, name + ".png");
    await page.screenshot({ path });
    console.error(`${check.id} at ${Math.round(check.ms)} ms — ${problem} (${path})`);
  }
  console.log(
    `${slug} · ${page.viewportSize()?.width}px · ${checks.length - failures}/${checks.length} cues`,
  );
  return failures;
}

async function run() {
  if (values.help || !positionals.length) {
    console.log(
      "bun scripts/studio-check-points.ts <render-directory>... [--url=http://localhost:5173] [--screenshots=DIR]",
    );
    return values.help ? 0 : 2;
  }
  const origin = new URL(values.url).origin;
  if (!isLoopbackUrl(origin)) throw new Error("Use your local editor for replay checks.");
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--mute-audio"],
  });
  let failures = 0;
  try {
    for (const dir of positionals) {
      const bundle = openBundle(dir);
      if (!bundle.checks.length) {
        console.log(`${bundle.slug} · no pointing actions`);
        continue;
      }
      for (const viewport of [
        { width: 412, height: 830 },
        { width: 1280, height: 810 },
      ]) {
        const page = await browser.newPage({ viewport });
        page.on("pageerror", (e) => {
          failures++;
          console.error(bundle.slug, e.message);
        });
        try {
          failures += await inspect(page, origin, bundle);
        } finally {
          await page.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
  return failures ? 1 : 0;
}

process.exitCode = await run().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  return 1;
});
