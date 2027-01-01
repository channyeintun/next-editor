import { unzipSync } from "fflate";
import { compileWithEstimatedNarration, estimateByTokens } from "./script/estimatedCompile";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import YAML from "yaml";
import { describe, expect, it } from "vite-plus/test";
import { buildBundle, buildZip, SKILL_DIR } from "../../scripts/build-lesson-script-skill";
import { CRITIC_VERSION, PERSONA_GUIDE_VERSION } from "./script/critic";
import { parseLessonScript } from "./script/schema";
import { studioPlanActionSchema, type StudioLessonType, type StudioRuntimeKind } from "./plan";
import { RUNTIME_KIND_FOR_LESSON } from "./runtimeContract";

const ROOT = resolve(__dirname, "../..");
const bundle = buildBundle();
const reference = bundle["references/lesson-script-authoring.md"];
const persona = bundle["references/studio-persona.md"];
const inRepoSkill = readFileSync(resolve(ROOT, SKILL_DIR, "SKILL.md"), "utf8");
const canonicalReference = readFileSync(resolve(ROOT, "docs/lesson-script-authoring.md"), "utf8");
const canonicalPersona = readFileSync(resolve(ROOT, "docs/studio-persona.md"), "utf8");

/** The action types agents author. The compiler derives cursor.moveTo and runtime.expandDock. */
const schemaActionTypes = studioPlanActionSchema.options.map(
  (option) => option.shape.type.value as string,
);
const derivedActionTypes = new Set(["cursor.moveTo", "runtime.expandDock"]);
const authoredActionTypes = schemaActionTypes
  .filter((type) => !derivedActionTypes.has(type))
  .sort();

/**
 * Every lesson must perform at least one action — narration alone never touches
 * the editor — and opening the entry file is the smallest action valid for every
 * lesson type.
 */
function withOpeningScene<T extends { lesson: { workspace: { entryFilePath: string } } }>(
  script: T,
) {
  return {
    ...script,
    scenes: [
      {
        id: "s",
        narration: "Here is one small idea worth knowing.",
        actions: [
          {
            id: "open",
            type: "workspace.openFile",
            at: { scene: "start" },
            path: script.lesson.workspace.entryFilePath,
          },
        ],
      },
    ],
  };
}

/** A minimal, schema-valid script for each advertised lesson type. */
function minimalScript(lessonType: StudioLessonType): unknown {
  return withOpeningScene(minimalScriptShell(lessonType));
}

function minimalScriptShell(lessonType: StudioLessonType) {
  const base = {
    schemaVersion: 1 as const,
    build: { voiceProfile: "pocket-alba-v1", seed: 1 },
    // The one QA threshold a script owns, and it is required.
    checks: [{ type: "timing.p95Ms", max: 300 }],
  };
  const workspace = (files: Record<string, string>, entryFilePath: string) => ({
    lessonType,
    name: "T",
    entryFilePath,
    files,
  });

  switch (lessonType) {
    case "go":
      return {
        ...base,
        lesson: {
          slug: "t-go",
          title: "T",
          locale: "en-US",
          workspace: workspace({ "main.go": "package main\nfunc main() {}\n" }, "main.go"),
        },
        runtime: {
          kind: "go-playground",
          defaultMode: "fixture",
          fixture: { latencyMs: 10, result: { status: "success", output: "", exitCode: 0 } },
        },
      };
    case "kotlin":
      return {
        ...base,
        lesson: {
          slug: "t-kotlin",
          title: "T",
          locale: "en-US",
          workspace: workspace({ "Main.kt": "fun main() {}\n" }, "Main.kt"),
        },
        runtime: {
          kind: "kotlin-playground",
          defaultMode: "fixture",
          fixture: { latencyMs: 10, result: { status: "success", output: "" } },
        },
      };
    case "rust":
      return {
        ...base,
        lesson: {
          slug: "t-rust",
          title: "T",
          locale: "en-US",
          workspace: workspace({ "main.rs": "fn main() {}\n" }, "main.rs"),
        },
        runtime: {
          kind: "rust-playground",
          defaultMode: "fixture",
          fixture: { latencyMs: 10, result: { status: "success", stdout: "", stderr: "" } },
        },
      };
    case "zig":
      return {
        ...base,
        lesson: {
          slug: "t-zig",
          title: "T",
          locale: "en-US",
          workspace: workspace({ "main.zig": "pub fn main() void {}\n" }, "main.zig"),
        },
        runtime: {
          kind: "zig-playground",
          defaultMode: "fixture",
          // One merged stream, not stdout/stderr — see zigRunFixtureSchema.
          fixture: { latencyMs: 10, result: { status: "success", output: "" } },
        },
      };
    case "haskell":
      return {
        ...base,
        lesson: {
          slug: "t-haskell",
          title: "T",
          locale: "en-US",
          workspace: workspace({ "Main.hs": "main :: IO ()\nmain = return ()\n" }, "Main.hs"),
        },
        runtime: {
          kind: "haskell-playground",
          defaultMode: "fixture",
          // GHC's diagnostics are a third channel, so `warnings` sits beside
          // stdout/stderr rather than inside them — this program has none.
          fixture: { latencyMs: 10, result: { status: "success", stdout: "", stderr: "" } },
        },
      };
    case "kite":
      return {
        ...base,
        lesson: {
          slug: "t-kite",
          title: "T",
          locale: "en-US",
          workspace: workspace({ "main.kite": "fn main() {\n}\n" }, "main.kite"),
        },
        runtime: {
          kind: "kite-playground",
          defaultMode: "fixture",
          fixture: { latencyMs: 10, result: { status: "success", stdout: "", stderr: "" } },
        },
      };
    case "asm":
      return {
        ...base,
        lesson: {
          slug: "t-asm",
          title: "T",
          locale: "en-US",
          workspace: workspace(
            { "main.asm": "section .text\nglobal _start\n_start:\n    ret\n" },
            "main.asm",
          ),
        },
        runtime: {
          kind: "asm-playground",
          defaultMode: "fixture",
          fixture: { latencyMs: 10, result: { status: "success", stdout: "", stderr: "" } },
        },
      };
    case "python":
      return {
        ...base,
        lesson: {
          slug: "t-python",
          title: "T",
          locale: "en-US",
          workspace: workspace({ "main.py": 'print("hi")\n' }, "main.py"),
        },
        runtime: {
          kind: "python-playground",
          defaultMode: "fixture",
          // One merged stream, as a terminal shows it — see pythonRunFixtureSchema.
          fixture: { latencyMs: 10, result: { status: "success", output: "hi\n" } },
        },
      };
    case "javascript":
      return {
        ...base,
        lesson: {
          slug: "t-js",
          title: "T",
          locale: "en-US",
          workspace: workspace(
            { "package.json": "{}", "package-lock.json": "{}", "index.js": "console.log(1);\n" },
            "index.js",
          ),
        },
        runtime: {
          kind: "webcontainer",
          adapterVersion: 1,
          defaultMode: "live",
          initCommand: "npm ci",
          runCommand: "npm start",
          lockfilePath: "package-lock.json",
          environment: {},
        },
      };
    case "typescript":
      return {
        ...base,
        lesson: {
          slug: "t-ts",
          title: "T",
          locale: "en-US",
          workspace: workspace(
            { "package.json": "{}", "package-lock.json": "{}", "src/main.ts": "export {};\n" },
            "src/main.ts",
          ),
        },
        runtime: {
          kind: "webcontainer",
          adapterVersion: 1,
          defaultMode: "live",
          initCommand: "npm ci",
          runCommand: "npm run dev",
          lockfilePath: "package-lock.json",
          environment: {},
        },
      };
  }
}

/** Parse the "Lesson types and runtime kinds" markdown table into lessonType → kind. */
function parseRuntimeMatrix(markdown: string): Record<string, string> {
  const heading = "### Lesson types and runtime kinds";
  const start = markdown.indexOf(heading);
  const section = markdown.slice(start, markdown.indexOf("\n### ", start + heading.length));
  const matrix: Record<string, string> = {};
  for (const line of section.split("\n")) {
    const row = line.match(/^\|\s*(.+?)\s*\|\s*`([^`]+)`\s*\|/);
    if (!row || row[1].includes("lessonType") || row[1].includes("---")) continue;
    for (const cell of row[1].split(",")) {
      const type = cell.trim().replace(/`/g, "");
      if (type) matrix[type] = row[2];
    }
  }
  return matrix;
}

/** Action type names (`x.y`) documented in the "Action catalog" table's first column. */
function parseActionCatalog(markdown: string): string[] {
  const heading = "Action catalog:";
  const start = markdown.indexOf(heading);
  const section = markdown.slice(start, markdown.indexOf("\n### ", start));
  const types = new Set<string>();
  for (const line of section.split("\n")) {
    const cell = line.match(/^\|\s*`([a-z]+\.[a-zA-Z]+)`\s*\|/);
    if (cell) types.add(cell[1]);
  }
  return [...types].sort();
}

describe("lesson-script skill bundle contract (SKILL-01)", () => {
  it("distinguishes a silent test from narrated review in the skill and the exported guide", () => {
    for (const guide of [inRepoSkill, bundle["SKILL.md"], canonicalReference, reference]) {
      expect(guide).toContain("Test without audio");
      expect(guide).toContain("Start render");
      expect(guide).toMatch(/estimat/i);
    }
    expect(inRepoSkill).toContain("--no-audio");
    expect(inRepoSkill).toContain("scripts/studio-check-points.ts");
    expect(canonicalReference).toContain("scripts/studio-check-points.ts");
    expect(reference).not.toContain("scripts/studio-check-points.ts");
  });

  it("parses one minimal example per advertised lesson type", () => {
    const lessonTypes = Object.keys(RUNTIME_KIND_FOR_LESSON) as StudioLessonType[];
    const failed = lessonTypes.filter((lessonType) => {
      try {
        parseLessonScript(minimalScript(lessonType));
        return false;
      } catch {
        return true;
      }
    });
    expect(failed).toEqual([]);
  });

  it("parses the bundled rust-borrow.yaml example", () => {
    const yaml = YAML.parse(bundle["examples/rust-borrow.yaml"]);
    expect(() => parseLessonScript(yaml)).not.toThrow();
  });

  it("documents a runtime matrix derived from the schema, not a fork", () => {
    const expected: Record<string, StudioRuntimeKind> = {};
    for (const [lessonType, kind] of Object.entries(RUNTIME_KIND_FOR_LESSON)) {
      expected[lessonType] = kind;
    }
    expect(parseRuntimeMatrix(reference)).toEqual(expected);
    // JS/TS run in the Node.js runtime; the fork's regression was labelling them `none`.
    expect(RUNTIME_KIND_FOR_LESSON.javascript).toBe("webcontainer");
    expect(RUNTIME_KIND_FOR_LESSON.typescript).toBe("webcontainer");
  });

  it("documents exactly the authored action types from the schema", () => {
    // Set equality both ways: every documented action is real, and every authored
    // action — including the Node.js runtime/preview ones the fork dropped — is documented.
    expect(parseActionCatalog(reference)).toEqual(authoredActionTypes);
    for (const required of [
      "runtime.start",
      "runtime.waitForReady",
      "preview.open",
      "expect.preview",
    ]) {
      expect(authoredActionTypes).toContain(required);
    }
  });

  it("does not claim import verifies Google deck page ids (it resolves at render)", () => {
    expect(reference).not.toMatch(/import step verifies the page ids/);
    expect(reference).toMatch(/resolve during (?:the|that) render build/);
    expect(canonicalReference).not.toMatch(/studio-director\.ts` verifies the page ids\s+early/);
  });

  it("documents expect.output as a Playground-only gate", () => {
    const expectOutputRow = reference
      .split("\n")
      .find((line) => line.startsWith("| `expect.output`"));
    expect(expectOutputRow).toMatch(/Playground runtimes/);
    expect(expectOutputRow).not.toMatch(/Python/);
  });

  it("states the persona-guide and critic versions critic.ts carries", () => {
    // The guide's prose quotes both constants and buildPersona's anchor quotes
    // that prose, so a bump on either side must move the other in the same change.
    expect(canonicalPersona).toMatch(
      new RegExp(`^# Studio Persona Guide — v${PERSONA_GUIDE_VERSION}$`, "m"),
    );
    const prose = canonicalPersona.replace(/\s+/g, " ");
    expect(prose).toContain(`(\`PERSONA_GUIDE_VERSION\`, currently ${PERSONA_GUIDE_VERSION})`);
    expect(prose).toContain(`\`CRITIC_VERSION\` (currently ${CRITIC_VERSION})`);
  });

  it("keeps every distributed reference self-contained", () => {
    expect(persona).not.toMatch(/\b(?:docs|src|scripts)\//);
  });

  it("resolves every local skill link in the checkout and the portable ZIP", () => {
    const files = unzipSync(buildZip());
    const links = (text: string) =>
      Array.from(text.matchAll(/\]\(([^)]+)\)/g), (match) => match[1]);
    for (const path of links(inRepoSkill)) {
      expect(readFileSync(resolve(ROOT, SKILL_DIR, path), "utf8").length).toBeGreaterThan(0);
    }
    const entry = new TextDecoder().decode(files["lesson-script/SKILL.md"]);
    expect(entry).toBe(bundle["SKILL.md"]);
    for (const path of links(entry)) expect(files[`lesson-script/${path}`]).toBeDefined();
  });

  it.each([
    "algo-01-algorithms-loop-invariants",
    "algo-13-greedy-stays-ahead-exchange",
    "algo-16-dp-foundations-dag",
  ])("keeps %s runnable on standalone import", (slug) => {
    const file = slug + ".yaml";
    const folder = resolve(ROOT, "src/studio/scripts");
    const original = YAML.parse(readFileSync(resolve(folder, file), "utf8"));
    const example = parseLessonScript(YAML.parse(bundle["examples/" + file]));
    if (original.lesson.pdf) {
      const name = "algorithm-design-festival.pdf";
      original.lesson.pdf = { name, base64: readFileSync(resolve(folder, name), "base64") };
    }
    expect(example).toEqual(parseLessonScript(original));
    expect(compileWithEstimatedNarration(example, estimateByTokens).warnings).toEqual([]);
  });

  it("guides attention from a slide to a workspace control, app state, code and back", () => {
    const script = parseLessonScript(YAML.parse(bundle["examples/follow-the-count.yaml"]));
    const { plan } = compileWithEstimatedNarration(script, estimateByTokens);
    const gestures = plan.actions.filter((action) => "arriveByMs" in action);
    expect(gestures.map((action) => action.type)).toEqual([
      "slide.point",
      "slide.point",
      "slide.point",
      "surface.point",
      "preview.point",
      "preview.point",
      "preview.point",
      "preview.point",
      "editor.point",
      "editor.point",
      "preview.point",
    ]);
    const readings = gestures.filter((a) => "reading" in a && a.reading);
    expect(readings.map((a) => a.id)).toEqual(["read-heading", "button", "read-code"]);
    expect(gestures[1]).toMatchObject({ target: { width: 0.08, height: 0.166 } });
    expect(gestures[3]).toMatchObject({ target: { id: "preview-browser-tab" } });
    expect(
      gestures.every(
        (action) =>
          "arriveByMs" in action &&
          action.arriveByMs !== undefined &&
          action.at < action.arriveByMs,
      ),
    ).toBe(true);
    expect(plan.actions.filter((a) => a.type === "preview.click")).toHaveLength(1);
    expect(
      plan.actions.filter((a) => a.type === "expect.preview").map((a) => a.textContains),
    ).toEqual(["4", "5", "12"]);
  });

  it("follows the same phrase from the board into console output", () => {
    const script = parseLessonScript(YAML.parse(bundle["examples/which-quotes.yaml"]));
    const { plan } = compileWithEstimatedNarration(script, estimateByTokens);
    const readings = plan.actions.filter((action) => "reading" in action && action.reading);
    expect(readings.map((action) => action.type)).toEqual(["whiteboard.point", "console.point"]);
    expect(readings[0]).toMatchObject({ target: { assetId: "words" } });
    expect(readings[1]).toMatchObject({ target: { text: "One more guest" } });
    expect(plan.actions.at(-1)).toMatchObject({ type: "editor.point", target: { text: '")' } });
  });

  it("compiles the skill's walkthrough from a PDF to code and printed output", () => {
    const script = parseLessonScript(YAML.parse(bundle["examples/point-and-highlight.yaml"]));
    const { plan } = compileWithEstimatedNarration(script, estimateByTokens);
    const gestures = plan.actions.filter((a) => "arriveByMs" in a);
    expect(gestures.map((action) => action.id)).toEqual([
      "read-question",
      "first",
      "second",
      "list",
      "number",
      "answer",
      "hand-off",
    ]);
    expect(
      gestures.every(
        (action) =>
          "arriveByMs" in action &&
          action.arriveByMs !== undefined &&
          action.at < action.arriveByMs,
      ),
    ).toBe(true);
    expect(plan.actions.some((action) => action.type === "runtime.collapseDock")).toBe(false);
    const prediction = plan.narration.captions.cues.find((cue) => cue.text === "Make your guess.");
    const runClick = plan.actions.find((action) => action.id === "cursor-run");
    expect(runClick?.at).toBeGreaterThan(prediction!.end);
    expect(plan.actions.map((action) => action.type)).toEqual(
      expect.arrayContaining([
        "pdf.show",
        "pdf.point",
        "pdf.highlight",
        "pdf.clear",
        "pdf.close",
        "editor.point",
        "console.point",
      ]),
    );
  });

  it("documents Studio's recording buffers and distinguishes pointing from selection", () => {
    expect(inRepoSkill).toMatch(/two quiet seconds before the first dialog/);
    expect(inRepoSkill).toMatch(/after the final dialog\/action/);
    expect(inRepoSkill).toContain("`editor.point`");
    expect(inRepoSkill).toContain("`editor.select` drag-highlights");
    expect(inRepoSkill).toContain("matched byte-for-byte");
  });

  it("gives the long authoring reference a contents index", () => {
    expect(reference).toMatch(/^## Contents$/m);
  });
});
