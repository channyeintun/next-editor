import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { expect, it } from "vite-plus/test";

import { replayTypedFile } from "./crashCourseTestUtils";
import { experiment, trialProgram } from "../../docs/workbooks/reader/experiment";
import { prediction } from "../../docs/workbooks/reader/predict";
import { compileWithEstimatedNarration, estimateByTokens } from "./script/estimatedCompile";
import { parseLessonScriptYaml } from "./script/parseYaml";

const read = (file: string) => readFileSync(resolve(__dirname, file), "utf8");
const readings = read("../../docs/algorithm-design-reference.md");
const files = readdirSync(resolve(__dirname, "scripts")).filter((name) =>
  /^algo-.*\.yaml$/.test(name),
);
const sheet = "algorithm-design-festival.pdf";
const digest = createHash("sha256")
  .update(readFileSync(resolve(__dirname, "scripts", sheet)))
  .digest("hex");
const pages: Record<string, number> = { 13: 1, 16: 1, 18: 2, 21: 3, 22: 3, 24: 4, 28: 3 };

// An independent answer for the last edit the narrator leaves to the learner.
// Studio's own checkpoint supplies the answer for the first run.
const changes: Record<string, [number | number[] | boolean | string, string]> = {
  "00a": [true, "ALLOW"],
  "00b": [29, "-1"],
  "00c": [27, "3 / 3"],
  "00d": [1, "4"],
  "00e": [5, "7"],
  "00f": [5, "10 / 32"],
  "00g": [2, "0 / 1"],
  "00h": [-6, "-6 / -1 / 4"],
  "00i": [[4, 4], "20 over"],
  "00j": [60, "-1, 0"],
  "00k": [10, "∅ / {0, 1, 2, 3}"],
  "00l": [[10, 22, 91, 73, 100], "12  69  -18  27 = 90"],
  "00m": [16, "80 / 5"],
  "00n": [9, "4"],
  "01": [[2, 4, 4], "Sorted / FAIL"],
  "02": [[5, -8, 6], "6"],
  "03": [19, "646 / 5"],
  "04": [8, "0 1 2 2 / 15"],
  "05": [[5, 5, 5, 5, 5], "10 / 4"],
  "06": [4, "12 min"],
  "07": [8, "8 then 7"],
  "08": [24, "0 / 3"],
  "09": [65, "192 ops"],
  "10": [8, "4 / 3"],
  "11": [15, "4 pages"],
  "12": [3, "3 then 5"],
  "13": [3, "B F"],
  "14": [[4, 3, 3], "16 bits"],
  "15": ["ABCBA", "4 / 4"],
  "16": [5, "6 / B D"],
  "17": ["ACT", "2"],
  "18": [49, "180"],
  "19": [30, "36 / 43"],
  "20": [true, "1"],
  "21": [1, "2 / 3"],
  "22": [1, "7 / 7"],
  "23": [7, "10"],
  "24": [false, "1"],
  "25": ["ABABC", "0"],
  "26": [[2, 1, 0, 0], "11"],
  "27": [[0, 3, 7], "no / no"],
  "28": [false, "4"],
};

interface Card {
  id: string;
  links: string[];
  key: number;
  choices: [string, string][];
  hint: string;
  extra: string;
  solution: string;
}

it("connects every primary lesson and maths detour to its offline practice", () => {
  const guide = read("../../docs/algorithm-design-course.md");
  const html = read("../../docs/algorithm-design-review.html");
  const data = html.match(/<script type="application\/json" id="course">([\s\S]*?)<\/script>/);
  if (!data) throw new Error("Missing algorithm course data");
  const { cards }: { cards: Card[] } = JSON.parse(data[1]);
  const ids = files.map((name) => name.split("-")[1]).sort();
  expect(ids).toEqual(Object.keys(changes).sort());
  expect(cards.map((c) => c.id).sort()).toEqual(ids);
  expect(cards[0].id).toBe("01");
  for (const file of files) expect(guide).toContain(`../src/studio/scripts/${file}`);
  for (const card of cards) {
    expect(guide).toContain(`algorithm-design-review.html#${card.id})`);
    expect(new Set(card.choices.map(([name]) => name)).size).toBe(3);
    expect(card.choices[card.key]).toBeDefined();
    for (const text of [
      card.hint,
      card.extra,
      card.solution,
      ...card.choices.map(([, feedback]) => feedback),
    ]) {
      expect(text).toMatch(/[\u1000-\u109f]/u);
    }
    for (const id of card.links) {
      const other = cards.find((c) => c.id === id);
      expect(other?.links).toContain(card.id);
      expect(id.startsWith("00")).not.toBe(card.id.startsWith("00"));
    }
  }
});

it.each(Object.entries(pages))(
  "points from the highlighted premise in book fair lesson %s",
  (id, page) => {
    const file = files.find((name) => name.startsWith(`algo-${id}-`));
    if (!file) throw new Error("Missing book fair lesson");
    const { lesson, scenes } = parseLessonScriptYaml(read(`scripts/${file}`));
    expect(lesson.pdf).toEqual({ asset: sheet, sha256: digest, pages: [page, page] });
    const actions = scenes.flatMap((scene) => scene.actions);
    const view = actions.findIndex((a) => a.type === "pdf.show" && a.page === 1);
    const mark = actions.findIndex((a) => a.type === "pdf.highlight");
    const close = actions.findIndex((a) => a.type === "pdf.close");
    expect(view).toBeGreaterThanOrEqual(0);
    expect(mark).toBeGreaterThan(view);
    expect(close).toBeGreaterThan(mark);
    expect(actions.slice(mark + 1, close).some((a) => a.type === "pdf.point")).toBe(true);
  },
);

function check(program: string, trial: string) {
  return runInNewContext(trialProgram(program, trial), {}, { timeout: 1000 });
}

it.each(files)("leaves a runnable, pointed experiment in %s", (file) => {
  const script = parseLessonScriptYaml(read(`scripts/${file}`));
  const { lesson } = script;
  const id = file.split("-")[1];
  expect(file).toBe(lesson.slug + ".yaml");
  expect(lesson.locale).toBe("my-MM");
  const actions = script.scenes.flatMap((s) => s.actions);
  const { files: content } = lesson.workspace;
  expect(content["study-notes.md"]).toMatch(/[\u1000-\u109f]/u);
  const row = readings.split("\n").find((line) => line.includes(`#${id})`));
  if (!row) throw Error("Missing reading question for " + id);
  expect(row).toMatch(/[\u1000-\u109f]/u);
  const links = new Set<string>();
  for (const scene of script.scenes) {
    expect(scene.sources.length).toBeGreaterThan(0);
    for (const { url } of scene.sources) links.add(url);
  }
  for (const url of links) expect(content["study-notes.md"]).toContain(`(${url})`);
  for (const [, url] of row.matchAll(/\((https:\/\/[^)]+)\)/g)) expect(links.has(url)).toBe(true);
  // The Preview verifier also tries shorter, token-based pauses. Leave
  // enough quiet time that its derived pointer clicks survive that pass.
  expect(compileWithEstimatedNarration(script, estimateByTokens).warnings).toEqual([]);
  const { program, trial, start, input, focus } = experiment(script);
  expect(program).toBe(replayTypedFile(script, "algorithm.js"));
  expect(focus).toBeGreaterThanOrEqual(0);
  expect(focus).toBeLessThan(input.length);
  const [value, expected] = changes[id];
  const initial = actions.find(
    (a) => a.type === "expect.preview" && a.target?.value === "try-result",
  );
  if (initial?.type !== "expect.preview") throw new Error("Missing initial result");
  expect(check(program, trial)).toBe(initial.textContains);
  expect(JSON.parse(prediction(id, input, input))).toEqual(JSON.parse(input));
  const literal = prediction(id, input, JSON.stringify(value));
  const edited = trial.slice(0, start) + literal + trial.slice(start + input.length);
  expect(check(program, edited)).toBe(expected);
  expect(expected).not.toBe(initial.textContains);
});

it("reads Myanmar digits as numbers without changing quoted strings", () => {
  expect(prediction("02", "[5,-3,6]", "[၅၊ −၈၊ ၆]")).toBe("[5,-8,6]");
  expect(prediction("25", '"ABABA"', '"၁၂၃"')).toBe('"၁၂၃"');
  expect(prediction("00k", "6", "၁၀")).toBe("10");
  expect(() => prediction("06", "3", "၆")).toThrow(/အဆင့်/u);
  expect(() => prediction("23", "-2", "-10")).toThrow(/0 → 2 → 1 → 3 → 0/u);
  expect(() => prediction("03", "12", "2+1")).toThrow(/ပထမ နမူနာ/u);
  expect(() => prediction("01", "[2,4,5]", "[1,2,1e999]")).toThrow(/စာရင်းထဲမှာ/u);
});

it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])("runs the worked JavaScript in workbook 0%i", (i) => {
  const file = `module-0${i}.md`;
  const text = read(`../../docs/workbooks/${file}`);
  const problems = text.split(/^## Problem /m).slice(1);
  expect(problems).toHaveLength(5);
  let checks = 0;
  for (const problem of problems) {
    for (const [, program] of problem.matchAll(/^```js\n([\s\S]*?)\n```$/gm)) {
      const filename = `${file} problem ${problem[0]}`;
      const assert = (ok: unknown, ...info: unknown[]) => {
        checks++;
        if (!ok) throw new Error(`${filename} failed ${info.join(" ")}`);
      };
      runInNewContext(program, { console: { assert, log() {} } }, { filename, timeout: 2000 });
    }
  }
  expect(checks).toBeGreaterThan(0);
});
