// The workspaces webnode is asked to install and run: every runtime lesson's
// (studio scripts and bundled recordings) and every starter's. The
// measurements (measure.ts) and the prepared installs (scripts/webnode-deps.ts)
// both start from this one listing.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { DEFAULT_RUNNER_CONFIG, resolveRuntimeRunCommand } from "../../src/runtime/node/commands";
import { parseHeader } from "../../src/storage/streamingRecordingCodec/format";
import type { ScriptAction } from "../../src/studio/script/schema";
import { isWorkspaceTextFile, type WorkspaceProject } from "../../src/types/workspace";
import { lessons } from "../../tube/data/lessons.json";
import { lessonScriptPath, lessonScriptSlugs } from "../lessonScriptsDir";
import { STARTERS, STARTERS_ROOT } from "./starters";
import type { Shows } from "./starters";

/** The parts of a studio lesson script the scenarios read. */
export interface LessonScript {
  lesson: { workspace: { files: Record<string, string> } };
  runtime?: {
    kind?: string;
    initCommand?: string;
    runCommand?: string;
    expectedPort?: number;
    environment?: Record<string, string>;
  };
  scenes?: { actions?: ScriptAction[] }[];
}

function textFiles(project: WorkspaceProject): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [path, file] of Object.entries(project.files)) {
    if (isWorkspaceTextFile(file)) files[path] = file.content;
  }
  return files;
}

/** Every runtime lesson by slug, studio scripts first and then the gallery's bundled recordings. */
export function runtimeLessons(): Map<string, LessonScript> {
  const scripts = new Map<string, LessonScript>();
  for (const slug of lessonScriptSlugs()) {
    const script = parse(readFileSync(lessonScriptPath(slug), "utf8")) as LessonScript;
    if (script.runtime?.kind !== "webcontainer") {
      continue;
    }
    scripts.set(slug, script);
  }
  // A .ne has no studio script. Its header holds the workspace the runner mounts at startup.
  const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../public");
  for (const { slug, ne } of lessons) {
    const { meta } = parseHeader(readFileSync(resolve(publicDir, ne)));
    const project = meta.workspaceSnapshot?.project;
    if (!project || meta.runtimeSnapshot?.mode !== "webcontainer") continue;
    if (scripts.has(slug)) throw new Error(`Duplicate runtime lesson: ${slug}`);
    scripts.set(slug, {
      lesson: { workspace: { files: textFiles(project) } },
      runtime: {
        kind: meta.runtimeSnapshot.mode,
        initCommand: DEFAULT_RUNNER_CONFIG.initCommand,
        runCommand: resolveRuntimeRunCommand(project, DEFAULT_RUNNER_CONFIG.runCommand),
        expectedPort: meta.runtimeSnapshot.previewPort ?? undefined,
      },
    });
  }
  return scripts;
}

/** A starter's workspace: its text files, and what `pnpm dev` leads to. */
export interface StarterWorkspace {
  name: string;
  files: Record<string, string>;
  shows: Shows;
}

/** Every starter's workspace, in the order STARTERS lists them. */
export async function starterWorkspaces(): Promise<StarterWorkspace[]> {
  const workspaces: StarterWorkspace[] = [];
  for (const [name, starter] of Object.entries(STARTERS)) {
    const project = (await import(STARTERS_ROOT + starter.file))[starter.factory]();
    workspaces.push({ name, files: textFiles(project), shows: starter.shows });
  }
  return workspaces;
}
