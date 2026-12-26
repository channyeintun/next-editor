import { readFileSync } from "node:fs";
import type { Frame } from "playwright-core";
import { afterEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { lessonScriptPath } from "../lessonScriptsDir";
import { finalPreviewChecks, finalPreviewMismatch } from "./finalPreview";
import type { LessonScript } from "./workspaces";

// Execute the same document inspection Playwright sends to the preview.
const frame = {
  evaluate: async (read: (ids: string[]) => unknown, ids: string[]) => read(ids),
} as unknown as Frame;

afterEach(() => document.body.replaceChildren());

describe("final lesson preview", () => {
  it("rejects a stale result and an incomplete rerun of the first Vitest lesson", async () => {
    const path = lessonScriptPath("testing-course-02-first-vitest-test");
    const checks = finalPreviewChecks(parse(readFileSync(path, "utf8")));
    document.body.innerHTML = `
      <div data-testid="vt-status" data-state="fail">Vitest FAIL</div>
      <div data-testid="vt-summary" data-tests-passed="0"></div>`;
    expect(await finalPreviewMismatch(frame, checks)).toContain("vt-status");
    document.querySelector("[data-testid=vt-status]")!.setAttribute("data-state", "pass");
    expect(await finalPreviewMismatch(frame, checks)).toContain("vt-summary");
    document.querySelector("[data-testid=vt-summary]")!.setAttribute("data-tests-passed", "2");
    expect(await finalPreviewMismatch(frame, checks)).toBeNull();
  });

  it("keeps an intended test failure across a documentation edit and skips click results", async () => {
    const script = parse(`
      scenes:
        - actions:
            - { type: preview.click, target: { value: add } }
            - { type: expect.preview, target: { value: count }, textContains: "1" }
            - type: expect.preview
              target: { value: vt-status }
              attribute: { name: data-state, value: fail }
            - { type: editor.type, target: { file: README.md } }
    `) as LessonScript;
    const checks = finalPreviewChecks(script);
    expect(checks.map((check) => check.testId)).toEqual(["vt-status"]);
    document.body.innerHTML = '<div data-testid="vt-status" data-state="fail"></div>';
    expect(await finalPreviewMismatch(frame, checks)).toBeNull();
  });

  it("collects preview checks for a runtime lesson with no file edits", async () => {
    const path = lessonScriptPath("ai-course-01-blueprint");
    const checks = finalPreviewChecks(parse(readFileSync(path, "utf8")));
    expect(checks.length).toBeGreaterThan(0);
    document.body.innerHTML = '<div data-testid="ai-status" data-state="running"></div>';
    expect(await finalPreviewMismatch(frame, checks)).toContain("ai-status");
  });
});
