// @vitest-environment node
import { expect, it, vi } from "vitest";
import { manifestHash } from "../../src/core/webnode/process/programs/npm/install";
import { DEPENDENCY_PLANS } from "../../src/core/webnode/process/programs/npm/plans.generated";
import { DEFAULT_REGISTRY } from "../../src/core/webnode/process/programs/npm/registry";
import { runtimeLessons } from "./workspaces";

// The landing demo ships as a recording and must be covered even without the studio scripts.
vi.mock("../lessonScriptsDir", () => ({ lessonScriptSlugs: () => [] }));

it("includes the bundled introduction workspace and a prepared install for its manifest", async () => {
  const demo = runtimeLessons().get("introduction");
  expect(demo?.runtime).toMatchObject({
    initCommand: "pnpm install",
    runCommand: "pnpm dev",
    expectedPort: 4173,
  });
  const manifest = JSON.parse(demo!.lesson.workspace.files["package.json"]);
  const hash = await manifestHash(manifest, DEFAULT_REGISTRY);
  expect(DEPENDENCY_PLANS[hash], "bun scripts/webnode-deps.ts build introduction").toBeDefined();
});
