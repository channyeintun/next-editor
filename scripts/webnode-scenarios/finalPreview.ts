// The benchmark applies file edits, but never plays the clicks or inputs of
// a recording. Only check outcomes those file edits alone can produce.
import type { Frame } from "playwright-core";
import { previewExpectationMismatches } from "../../src/studio/previewExpectation";
import type { PreviewExpectation } from "../../src/studio/previewExpectation";
import type { LessonScript } from "./workspaces";

export function finalPreviewChecks(script: LessonScript): PreviewExpectation[] {
  let checks: PreviewExpectation[] = [];
  let interacted = false;
  for (const scene of script.scenes ?? []) {
    for (const action of scene.actions ?? []) {
      switch (action.type) {
        case "editor.type":
          // A final edit to documentation or ignore rules leaves the test report alone.
          if (!/\.md$|(^|\/)\.gitignore$/.test(action.target.file)) {
            checks = [];
          }
          break;
        case "preview.click":
        case "preview.input":
        case "preview.route":
          interacted = true;
          break;
        case "expect.preview": {
          const testId = action.target?.value;
          // The Vitest panel is independent of interactions with the demo.
          if (!interacted || testId?.startsWith("vt-")) {
            const { attribute, textContains, value, route } = action;
            checks.push({ testId, attribute, textContains, value, route });
          }
          break;
        }
      }
    }
  }
  return checks;
}

/** Read all targets in one document snapshot, then use Studio's own comparison. */
export async function finalPreviewMismatch(
  frame: Frame | undefined,
  checks: PreviewExpectation[],
): Promise<string | null> {
  if (!checks.length) return null;
  const snapshot = await frame
    ?.evaluate(
      (ids) => {
        const elements = Array.from(document.querySelectorAll("[data-testid]"));
        return {
          route: location.pathname + location.search + location.hash,
          targets: ids.map((id) => {
            const element = elements.find((one) => one.getAttribute("data-testid") === id);
            if (!element || !id) return null;
            return {
              testId: id,
              text: element.textContent ?? "",
              value: "value" in element && typeof element.value === "string" ? element.value : null,
              attributes: Object.fromEntries(
                Array.from(element.attributes, (a) => [a.name, a.value]),
              ),
            };
          }),
        };
      },
      checks.map((check) => check.testId),
    )
    .catch(() => null);
  if (!snapshot) return "waiting for the preview document";
  for (const [i, check] of checks.entries()) {
    const mismatches = previewExpectationMismatches(check, {
      route: snapshot.route,
      target: snapshot.targets[i] ?? undefined,
    });
    if (mismatches.length) return `${check.testId ?? "preview"}: ${mismatches.join(", ")}`;
  }
  return null;
}
