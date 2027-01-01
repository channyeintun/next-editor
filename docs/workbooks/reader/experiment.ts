import { resolveAnchorOffset } from "../../../src/studio/async";
import { resolveEditorPoint } from "../../../src/studio/editorPoint";
import type { LessonScript, ScriptAction } from "../../../src/studio/script/schema";

// These exercises have one pure module and one named import. Local-file
// browsers can block module imports in workers. Keep each module in its own
// function scope and run the pair as a single classic worker script.
export function trialProgram(program: string, trial: string) {
  const [imports] = trial.split("\n");
  const names = /^import (\{ [\w, ]+ \}) from "\.\/algorithm\.js";$/.exec(imports)?.[1];
  if (!names) throw new Error("Expected a named import from algorithm.js");
  const local = (source: string) => source.replace(/^export /gm, "");
  return `(() => {
    "use strict";
    const ${names} = (() => {
      ${local(program)}
      return ${names};
    })();
    ${local(trial.slice(imports.length))}
    return String(check());
  })()`;
}

export function insertEdit(
  program: string,
  action: Extract<ScriptAction, { type: "editor.type" }>,
) {
  if (action.target.file !== "algorithm.js") throw new Error("Unexpected edit " + action.id);
  const at = resolveAnchorOffset(program, action.target);
  if (at === null) throw new Error("Unresolved edit " + action.id);
  return { at, program: program.slice(0, at) + action.text + program.slice(at) };
}

export function experiment(script: LessonScript) {
  const files = script.lesson.workspace.files;
  const actions = script.scenes.flatMap((scene) => scene.actions);
  let program = files["algorithm.js"];
  for (const action of actions) {
    if (action.type !== "editor.type") continue;
    program = insertEdit(program, action).program;
  }
  const trial = files["try.js"];
  const cue = actions.at(-1);
  if (cue?.type !== "editor.point" || cue.target.file !== "try.js")
    throw new Error("Missing final cue");
  const { offset } = resolveEditorPoint(trial, cue.target);
  const declaration = /^export const (\w+) = (.+);$/m.exec(trial);
  if (!declaration || offset === undefined) throw new Error("Missing prediction input");
  const [, variable, input] = declaration;
  const start = declaration.index + declaration[0].indexOf("= ") + 2;
  const focus = offset - start;
  if (focus < 0 || focus >= input.length) throw new Error("Cue misses " + variable);
  return { variable, input, focus, start, program, trial };
}
