// The runtime origin serves these scripts immutably only for a named build.
// Warm the browser cache without starting another worker or waiting for it.
import { BUILD_ID, versionedPath } from "../buildId";
import type { MountEntry } from "../protocol";

export const PROCESS_SCRIPT_PATH = "/__webnode__/process.js";
export const PREPARE_SCRIPT_PATH = "/__webnode__/prepare.js";
/** The host marks the frame only when it serves this build's workers immutably. */
export const WORKER_CACHE_META = "webnode-immutable-workers";

function warm(path: string): void {
  void fetch(versionedPath(path))
    .then((response) => response.blob())
    .catch(() => {
      // The actual Worker request still handles errors, including a stale build.
    });
}

export function warmProcessScript(): void {
  if (BUILD_ID) warm(PROCESS_SCRIPT_PATH);
}

const PREPARE_PACKAGES = ["vite", "vitest"];

function hasPreparePackage(dependencies: unknown): boolean {
  return (
    dependencies !== null &&
    typeof dependencies === "object" &&
    PREPARE_PACKAGES.some((name) => Object.hasOwn(dependencies, name))
  );
}

/** Vite and Vitest load large ES modules at startup. Small programs need no rewriter. */
export function warmPrepareScript(workdir: string, entries: MountEntry[]): void {
  if (!BUILD_ID) return;
  const path = `${workdir}/package.json`;
  const manifest = entries.find((entry) => entry.path === path);
  if (!manifest || !("data" in manifest)) return;
  try {
    const project = JSON.parse(new TextDecoder().decode(manifest.data));
    if (hasPreparePackage(project?.dependencies) || hasPreparePackage(project?.devDependencies)) {
      warm(PREPARE_SCRIPT_PATH);
    }
  } catch {
    // Invalid package.json is for the installer to report, never a mount error.
  }
}
