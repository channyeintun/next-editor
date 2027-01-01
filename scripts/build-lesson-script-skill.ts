/**
 * Optional standalone export of the repository skill for website authors.
 * Read the same skill, docs and examples on each build. No generated copy in
 * the checkout. Run with --check to verify a previously exported archive.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { unzipSync, zipSync } from "fflate";
import YAML from "yaml";
import { lessonScriptPath } from "./lessonScriptsDir.ts";

const ROOT = resolve(__dirname, "..");
export const SKILL_DIR = ".agents/skills/lesson-script";
export const ZIP_PATH = "studio-out/lesson-script.zip";
const ZIP_ROOT = "lesson-script";
/** Pinned so the archive is byte-reproducible across machines and runs. */
const ZIP_MTIME = new Date("2020-01-01T00:00:00Z");

function replaceOnce(text: string, marker: string, replacement: string): string {
  const index = text.indexOf(marker);
  if (index === -1) {
    throw new Error(
      `build-lesson-script-skill: anchor not found (update the generator):\n${marker.slice(0, 160)}…`,
    );
  }
  if (text.indexOf(marker, index + marker.length) !== -1) {
    throw new Error(
      `build-lesson-script-skill: anchor is not unique (update the generator):\n${marker.slice(0, 160)}…`,
    );
  }
  return text.slice(0, index) + replacement + text.slice(index + marker.length);
}

/** Join lines with "\n" so code-fence blocks avoid backtick-escaping headaches. */
const lines = (...parts: string[]): string => parts.join("\n");

export function buildReference(canonical: string): string {
  let out = canonical;

  // T1 — intro: website framing, drop the in-repo runbook link.
  out = replaceOnce(
    out,
    lines(
      "Written for **agents** (Claude Code, Codex, or any coding agent) as much as for",
      "humans: following this document end-to-end produces a lesson that compiles,",
      "renders unattended, and passes every mechanical gate — without reading the",
      "studio's source code. The editorial rules live in",
      "[studio-persona.md](./studio-persona.md); the operational runbook in",
      "[studio-m0-runbook.md](./studio-m0-runbook.md).",
    ),
    lines(
      "Written for any agent (Claude, Codex, Cursor, …) as much as for humans:",
      "following this document end-to-end produces a lesson that compiles, renders",
      "unattended, and passes every mechanical gate. The editorial rules live in",
      "[studio-persona.md](./studio-persona.md). No repository or CLI is needed —",
      "https://nexteditor.dev/studio is the whole toolchain.",
    ),
  );

  // T2 — "What you are producing": the file reaches the studio by website import.
  out = replaceOnce(
    out,
    lines(
      "browser at render time. Two ways it reaches the studio:",
      "",
      "- **Checked in** at `src/studio/scripts/<slug>.yaml` (the file name is its",
      "  `lesson.slug`), with its Director sidecar. Commit and push the two as one",
      "  commit. Under `bun run dev` the studio reads the folder itself: reload",
      "  `/studio` to see the lesson. `bun scripts/lesson-scripts.ts publish --remote`",
      "  puts committed lessons on nexteditor.dev with no build and no deploy; it",
      "  writes to production, so a person runs it, or an agent on their word. A",
      "  lesson with a new dependency set also needs `webnode-deps` build and upload",
      "  and a deploy. A change to the script schema or the Director is deployed",
      "  before a lesson that needs it is published. Nothing registers a lesson in",
      "  code: never touch `src/studio/plans/index.ts`.",
      "- **Imported at runtime** — any user pastes the file into `/studio` on the",
      "  website via **Import…**; it is validated and critiqued in the page.",
    ),
    lines(
      "browser at render time: open https://nexteditor.dev/studio, click",
      "**Import…**, and pick the file — it is validated and critiqued in the page.",
    ),
  );

  // T3 — voiceProfile comment: no in-repo source path.
  out = replaceOnce(
    out,
    "  voiceProfile: pocket-alba-v1 # see src/studio/tts/profiles.ts for ids",
    "  voiceProfile: pocket-alba-v1 # the built-in narrator voice",
  );

  // The website workflow precedes the repo runbook in the canonical guide.
  const start = out.indexOf("**Agents working in this repo**");
  const end = out.indexOf("## Schema reference");
  if (start < 0 || end <= start) throw new Error("Cannot locate the repository workflow");
  out = out.slice(0, start) + out.slice(end);

  // T5 — Google decks resolve during the render build; frame that truth around
  // website import instead of the optional in-repo Director CLI.
  out = replaceOnce(
    out,
    lines(
      "SVG into the plan. Deck page ids resolve during that render build (a mismatch",
      "lists the valid ids); the Director CLI also fetches each deck as a",
      "best-effort early check (an unreachable deck is only a warning):",
    ),
    lines(
      "SVG into the plan. Deck page ids resolve during the render build in the",
      "page (a mismatch lists the valid ids); Import… validates the YAML, while",
      "the deck is fetched only when the render starts:",
    ),
  );

  // T6 — "A complete example": point at the bundled example, not repo paths.
  out = replaceOnce(
    out,
    lines(
      "`src/studio/scripts/rust-borrow.yaml` is the canonical example: eleven scenes,",
      "published-deck slides, keystroke and line-by-line typing, run + gates. Its narration",
      "is Burmese (it is lesson 7 of the Burmese Rust from zero course): copy its structure,",
      "and write English narration by studio-persona.md. Smaller historical",
      "pilots (Go, incl. whiteboard + retry-fixture usage) live as test fixtures",
      "under `src/studio/script/__fixtures__/`.",
      "",
      "JavaScript/TypeScript regression fixtures live beside those pilots:",
      "[`javascript-minimal.yaml`](../src/studio/script/__fixtures__/javascript-minimal.yaml)",
      "checks the required JavaScript contract, while",
      "[`typescript-vite-preview.yaml`](../src/studio/script/__fixtures__/typescript-vite-preview.yaml)",
      "is the preview qualification case. Import the latter into `/studio` for its",
      "two clean real-Chrome renders. Compilation or headless CI alone does not lift",
      "the release-candidate gate; record both repeatability passes and complete the",
      "human replay review first.",
    ),
    lines(
      "`examples/rust-borrow.yaml` (bundled beside this document) is the canonical",
      "example: eleven scenes, published-deck slides, keystroke and line-by-line",
      "typing, run + gates. Its narration is Burmese: copy its structure, and write",
      "English narration by the persona guide.",
    ),
  );

  return out;
}

export function buildPersona(canonical: string): string {
  // T1 — intro: remove in-repo pointers.
  let out = replaceOnce(
    canonical,
    lines(
      "The versioned editorial contract for studio-produced lessons",
      "([agent-lesson-production.md](./agent-lesson-production.md) §8). Scripts are the",
      "highest-leverage artifact; this guide is what the advisory critic",
      "(`src/studio/script/critic.ts`) lints against and what human reviewers judge",
      "drafts by. The two carry separate versions: the critic's notes cite this guide's",
      "version (`PERSONA_GUIDE_VERSION`, currently 3), while the critic's own output",
      "carries `CRITIC_VERSION` (currently 3), bumped whenever a rule is added, removed,",
      "or changes what it reports. A change to this guide bumps the version here and",
      "`PERSONA_GUIDE_VERSION` together.",
    ),
    lines(
      "The versioned editorial contract for studio-produced lessons. Scripts are",
      "the highest-leverage artifact; this guide is what the studio's advisory",
      "critic lints against (on import at nexteditor.dev/studio) and what human",
      "reviewers judge drafts by.",
    ),
  );

  // T2 — review metrics: retain the requirement without a broken repo path.
  out = replaceOnce(
    out,
    "verdicts per docs/studio-m0-runbook.md's metrics table.",
    "verdicts alongside the lesson's production metrics.",
  );

  return out;
}

// Both hall examples use the first page of our small public handout. A
// standalone import cannot fetch a repository asset. Include this specific
// handout inline and fail if the lesson ever needs a different excerpt.
function hallExample(slug: string): string {
  const path = lessonScriptPath(slug);
  const doc = YAML.parseDocument(readFileSync(path, "utf8"));
  const name = "algorithm-design-festival.pdf";
  const pdf = doc.toJS().lesson.pdf;
  const bytes = readFileSync(resolve(dirname(path), name));
  if (
    pdf?.asset !== name ||
    pdf.pages?.[0] !== 1 ||
    pdf.pages[1] !== 1 ||
    pdf.sha256 !== createHash("sha256").update(bytes).digest("hex")
  ) {
    throw new Error(`Check the hall example and handout for ${slug}`);
  }
  doc.setIn(["lesson", "pdf"], { name, base64: bytes.toString("base64") });
  return doc.toString({ lineWidth: 0 });
}

/** Keys are relative to the skill in the archive. */
export function buildBundle(): Record<string, string> {
  const read = (path: string) => readFileSync(resolve(ROOT, path), "utf8");
  const entry = read(`${SKILL_DIR}/SKILL.md`)
    .replaceAll("../../../docs/", "references/")
    .replaceAll("../../../src/studio/scripts/", "examples/");
  return {
    "SKILL.md": entry,
    "agents/openai.yaml": read(`${SKILL_DIR}/agents/openai.yaml`),
    "references/lesson-script-authoring.md": buildReference(
      read("docs/lesson-script-authoring.md"),
    ),
    "references/studio-persona.md": buildPersona(read("docs/studio-persona.md")),
    "references/teaching-with-pointers.md": read("docs/teaching-with-pointers.md"),
    "examples/algo-01-algorithms-loop-invariants.yaml": readFileSync(
      lessonScriptPath("algo-01-algorithms-loop-invariants"),
      "utf8",
    ),
    "examples/algo-13-greedy-stays-ahead-exchange.yaml": hallExample(
      "algo-13-greedy-stays-ahead-exchange",
    ),
    "examples/algo-16-dp-foundations-dag.yaml": hallExample("algo-16-dp-foundations-dag"),
    "examples/rust-borrow.yaml": readFileSync(lessonScriptPath("rust-borrow"), "utf8"),
    "examples/follow-the-count.yaml": read(`${SKILL_DIR}/examples/follow-the-count.yaml`),
    "examples/which-quotes.yaml": read(`${SKILL_DIR}/examples/which-quotes.yaml`),
    "examples/point-and-highlight.yaml": read(`${SKILL_DIR}/examples/point-and-highlight.yaml`),
  };
}

export function buildZip(): Uint8Array {
  const encoder = new TextEncoder();
  const entries: Record<string, [Uint8Array, { mtime: Date }]> = {};
  for (const [path, content] of Object.entries(buildBundle())) {
    entries[`${ZIP_ROOT}/${path}`] = [encoder.encode(content), { mtime: ZIP_MTIME }];
  }
  return zipSync(entries, { level: 9 });
}

export function zipDrift(): string[] {
  const absolute = resolve(ROOT, ZIP_PATH);
  if (!existsSync(absolute)) return [];
  const current = unzipSync(new Uint8Array(readFileSync(absolute)));
  const expected = unzipSync(buildZip());
  const paths = new Set([...Object.keys(current), ...Object.keys(expected)]);
  const decoder = new TextDecoder();
  return [...paths].filter(
    (path) =>
      !current[path] ||
      !expected[path] ||
      decoder.decode(current[path]) !== decoder.decode(expected[path]),
  );
}

if (import.meta.main) {
  const absolute = resolve(ROOT, ZIP_PATH);
  if (process.argv.includes("--check")) {
    if (!existsSync(absolute)) throw new Error(`Build ${ZIP_PATH} before checking it`);
    const stale = zipDrift();
    if (stale.length) throw new Error(`Rebuild ${ZIP_PATH}. Changed entries: ${stale.join(", ")}`);
    console.log(`${ZIP_PATH} is current`);
  } else {
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, buildZip());
    console.log(`Wrote ${ZIP_PATH}`);
  }
}
