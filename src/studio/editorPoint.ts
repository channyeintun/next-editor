import { resolveAnchorOffset } from "./async";
import { chunkPlacements } from "./cadence";
import type { EditorPointTarget, StudioPlanAction } from "./plan";

/** Keep indentation and surrounding context in the match, then aim at actual code. */
export function resolveEditorPoint(content: string, { file, text, occurrence }: EditorPointTarget) {
  const end = resolveAnchorOffset(content, { after: text, occurrence });
  const first = text.search(/\S/);
  if (end === null || first < 0)
    return {
      error: `Cannot point at occurrence ${occurrence} of ${JSON.stringify(text)} in "${file}"`,
    };
  return { offset: end - text.length + first };
}

/** Check against the text at the cue, including insertions that precede it in plan order. */
export function editorPointIssues(
  files: Record<string, string>,
  actions: readonly StudioPlanAction[],
) {
  const targets = new Map<string, { text: string; lastPointId: string }>();
  for (const action of actions) {
    if (action.type === "editor.point" && Object.hasOwn(files, action.target.file)) {
      targets.set(action.target.file, { text: files[action.target.file], lastPointId: action.id });
    }
  }
  const issues: string[] = [];
  for (const action of actions) {
    if (!targets.size) break;
    if (action.type === "editor.type") {
      const file = targets.get(action.path);
      if (!file) continue;
      const at = resolveAnchorOffset(file.text, action.anchor);
      if (at === null) {
        issues.push(
          `editor.type "${action.id}" cannot find its anchor in "${action.path}" before pointing`,
        );
        targets.delete(action.path);
        continue;
      }
      const { expectedText } = chunkPlacements(action.chunks);
      file.text = file.text.slice(0, at) + expectedText + file.text.slice(at);
    } else if (action.type === "editor.point") {
      const file = targets.get(action.target.file);
      if (!file) continue;
      const { error } = resolveEditorPoint(file.text, action.target);
      if (error) issues.push(`editor.point "${action.id}" — ${error}`);
      if (file.lastPointId === action.id) targets.delete(action.target.file);
    }
  }
  return issues;
}
