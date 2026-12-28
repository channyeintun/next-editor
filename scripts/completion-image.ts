// Regenerate the Open Graph card with local Chrome: bun scripts/completion-image.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CompletionCard from "../tube/src/progress/CompletionCard";

const root = resolve(import.meta.dirname, "..");
const font = readFileSync(resolve(root, "public/fonts/space-grotesk-latin.woff2"), "base64");
const css = readFileSync(resolve(root, "tube/src/progress/completionCard.css"), "utf8");
// Keep the public link's real foil mark and paper texture, but leave learner
// details to the dynamic title and description that accompany this image.
const card = renderToStaticMarkup(
  createElement(CompletionCard, { title: "next-editor", lessonCount: 0 }),
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: "reduce",
  });
  await page.setContent(`<style>
    @font-face {
      font-family: "Space Grotesk";
      font-weight: 300 700;
      src: url(data:font/woff2;base64,${font}) format("woff2");
    }
    ${css}
    * { margin: 0; box-sizing: border-box; }
    body { font-family: "Space Grotesk"; }
    .completion-print-face {
      border: 0; border-radius: 0; min-height: 100vh; justify-content: center;
      padding: 0 0 0 72px; box-shadow: none;
    }
    .completion-mark { width: 49.5%; right: 2.5%; }
    .completion-print-signature, .completion-print-foot { display: none; }
    .completion-print-main p { font-size: 59px; font-weight: 450; letter-spacing: -.04em; line-height: 1.2; }
    .completion-print-title { font-size: 94px; font-weight: 650; letter-spacing: -.055em; margin-top: 3px; }
  </style>${card}`);
  await page.locator(".completion-print-main p").evaluate((el) => {
    el.textContent = "Completed on";
  });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(root, "public/completion.png") });
} finally {
  await browser.close();
}
