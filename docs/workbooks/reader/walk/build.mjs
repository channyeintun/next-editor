import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { embedMyanmar } from "../myanmar.mjs";
import { frames } from "./frames.mjs";
import { questionFor } from "./questions.mjs";

async function loadHandout(root, asset) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loader = getDocument({
    data: new Uint8Array(readFileSync(join(root, asset))),
    useSystemFonts: true,
  });
  const doc = await loader.promise;
  try {
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1.5 });
      const { width, height } = viewport;
      const surface = doc.canvasFactory.create(width, height);
      await page.render({ canvas: surface.canvas, canvasContext: surface.context, viewport })
        .promise;
      pages[n] = { width, height, src: surface.canvas.toDataURL("image/png") };
      doc.canvasFactory.destroy(surface);
    }
    return pages;
  } finally {
    await loader.destroy();
  }
}

export async function makeWalks(entries, root, out) {
  const dir = fileURLToPath(new URL(".", import.meta.url));
  const read = (name) => readFileSync(join(dir, name), "utf8");
  const player = await Bun.build({
    entrypoints: [join(dir, "walk.js")],
    target: "browser",
    format: "iife",
    write: false,
  });
  if (!player.success) throw new AggregateError(player.logs, "Illustrated lesson player");
  const js = await player.outputs[0].text();
  const template = embedMyanmar(read("walk.html"))
    .replace("%%CSS%%", () => read("walk.css"))
    .replace("%%JS%%", () => js);
  mkdirSync(join(out, "walk"), { recursive: true });
  const sheets = await loadHandout(root, "algorithm-design-festival.pdf");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const { script, lesson } of entries) {
      const { id, topic, page } = lesson;
      const { steps, pictures } = await frames(browser, script, sheets[page]);
      const practice = questionFor(id, steps);
      const data = JSON.stringify({ id, topic, steps, pictures, practice }).replaceAll(
        "<",
        "\\u003c",
      );
      lesson.walk = `walk/${id}.html`;
      writeFileSync(
        join(out, lesson.walk),
        template.replace("%%STEPS%%", () => data),
      );
      console.log(id, steps.length, "steps", pictures.length, "figures");
    }
  } finally {
    await browser.close();
  }
}
