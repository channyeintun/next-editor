// Smoke-test the actual file:// edition. No server, account or network.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const root = resolve(process.argv[2] ?? "studio-out/algorithm-design");
const url = (file) => pathToFileURL(join(root, file)).href;
const digest = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");

function recordings(lessons) {
  if (!lessons.some((l) => l.recording)) return 0;
  const rows = JSON.parse(readFileSync(join(root, "recordings.json"), "utf8"));
  assert.equal(rows.length, lessons.length);
  for (const { id, recording } of lessons) {
    const row = rows.find((r) => r.file === recording);
    assert(row?.noAudio && row.slug.startsWith("algo-" + id + "-"), id);
    assert.equal(digest(join(root, recording)), row.recordingSha256, id);
    assert.equal(digest("src/studio/scripts/" + row.slug + ".yaml"), row.sourceSha256, id);
  }
  return rows.length;
}

async function exercises(page) {
  await page.setViewportSize({ width: 360, height: 668 });
  await page.goto(url("index.html"));
  assert(
    await page.evaluate(async () => {
      const loaded = await document.fonts.load('16px "Noto Sans Myanmar Variable"', "စာ");
      return loaded.some((font) => font.status === "loaded");
    }),
    "Offline Myanmar font",
  );
  const lessons = await page.evaluate(() => {
    const data = JSON.parse(document.querySelector("#material").textContent);
    return data.lessons.map(({ id, walk, recording }) => ({ id, walk, recording }));
  });
  const files = new Set();
  for (const { id, walk, recording } of lessons) {
    await page.evaluate((id) => {
      location.hash = id;
    }, id);
    await page.waitForFunction(
      (id) =>
        document
          .querySelector("article .eyebrow")
          ?.textContent.trim()
          .startsWith(id + " "),
      id,
    );
    const run = page.locator(".experiment .run");
    assert(
      await page.locator("#value").evaluate((field) => field.scrollWidth <= field.clientWidth + 1),
      id + " clipped input",
    );
    await run.click();
    await page.waitForFunction(() => !document.querySelector(".experiment .run").disabled);
    const result = page.locator(".experiment output");
    assert(
      (await result.isVisible()) &&
        !(await result.evaluate((e) => e.classList.contains("failure"))),
      id,
    );
    const links = await page
      .locator("article a")
      .evaluateAll((nodes) => nodes.map((el) => el.getAttribute("href")));
    for (const file of [walk, recording]) if (file) assert(links.includes(file), id + " " + file);
    if (walk) assert(links.includes(walk + "#point-first"), id + " missing question");
    for (const href of links) if (!/^(?:#|https?:)/.test(href)) files.add(href.split("#")[0]);
    if (id === "01") {
      await page.fill("#value", "[၂၊ ၄၊ ၄]");
      assert(await page.locator(".previous").isVisible());
      await page.press("#value", "Enter");
      await page.waitForSelector("output mark");
      assert.equal(await result.textContent(), "Sorted / FAIL");
      await page.locator(".experiment .reset").click();
      assert((await result.isHidden()) && (await page.locator(".previous").isHidden()));
    }
  }
  for (const file of files) assert(statSync(join(root, file)).size > 0, file);
  return lessons;
}

async function walk(page, file) {
  await page.goto(url(file) + "#point-first");
  const result = await page.evaluate(async () => {
    const { steps, pictures, practice } = JSON.parse(document.querySelector("#steps").textContent);
    const get = (id) => document.getElementById(id);
    const seek = get("seek");
    await document.fonts.ready;
    const activity = get("practice");
    const frame = get("visual").querySelector(".figure");
    const hasAnswer = () => frame.querySelector(".spot,.target,.highlight");
    if (!frame || activity.hidden || hasAnswer())
      throw Error(location.pathname + " revealed answer");
    const img = frame.querySelector("img");
    await img.decode();
    for (const choice of [1 - practice.answer, practice.answer]) {
      const { bounds, feedback } = practice.choices[choice];
      // Check both ends of sloped lines, including where two routes meet.
      for (const t of bounds.diagonal ? [0.18, 0.82] : [0.5]) {
        const rect = frame.getBoundingClientRect();
        img.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            clientX: rect.left + (bounds.x + t * bounds.width) * rect.width,
            clientY: rect.top + (bounds.y + (1 - t) * bounds.height) * rect.height,
          }),
        );
        const expected = choice === practice.answer ? "match" : "retry";
        if (
          !hasAnswer() ||
          activity.dataset.result !== expected ||
          !get("reason").textContent.includes(feedback)
        )
          throw Error(location.pathname + " " + expected + " feedback");
      }
    }
    get("explain").click();
    const name = steps[practice.choices[practice.answer].index].name;
    if (!activity.hidden || location.hash !== "#" + name)
      throw Error(location.pathname + " explanation");
    for (const p of pictures) {
      const img = new Image();
      img.src = p.src;
      await img.decode();
    }
    for (const [i, s] of steps.entries()) {
      seek.value = String(i + 1);
      seek.dispatchEvent(new Event("input"));
      const root = get("visual");
      const problem = (message) => {
        throw Error(location.pathname + "#" + s.name + " · " + message);
      };
      if (get("line").textContent !== s.text) problem("caption");
      if (!root.firstElementChild || root.scrollWidth > root.clientWidth + 1) problem("visual");
      if (s.highlight && !root.querySelector(".highlight")) problem("highlight");
      if (s.read && !root.querySelector(".read,.sweep")) problem("reading gesture");
      const aimed =
        s.target || s.spot || s.rows?.some((r) => r[1]) || s.pairs?.some((p) => p.focus >= 0);
      if (!aimed) continue;
      const target = root
        .querySelector(".target,.spot,.code mark,.board .focus")
        ?.getBoundingClientRect();
      const area = root.getBoundingClientRect();
      if (
        !target?.width ||
        !target.height ||
        target.left < area.left - 4 ||
        target.right > area.right + 4 ||
        target.top < area.top - 4 ||
        target.bottom > area.bottom + 4
      )
        problem("cue");
    }
    return steps.length;
  });
  return result;
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("request", (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url());
  });
  page.setDefaultTimeout(7500);
  const lessons = await exercises(page);
  const n = recordings(lessons);
  console.log(lessons.length + " experiments, " + n + " checked recordings");
  if (lessons.some((l) => l.walk)) {
    for (const [width, height] of [
      [320, 668],
      [844, 390],
      [1280, 810],
    ]) {
      await page.setViewportSize({ width, height });
      let total = 0;
      for (const lesson of lessons) total += await walk(page, lesson.walk);
      console.log(`${width} × ${height} · ${total} illustrated steps`);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
