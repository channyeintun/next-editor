// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { warmPrepareScript, warmProcessScript } from "./workerScripts";

const build = vi.hoisted(() => ({ id: "" }));
vi.mock("../buildId", async (importOriginal) => {
  const { versionedPath } = await importOriginal<typeof import("../buildId")>();
  return {
    get BUILD_ID() {
      return build.id;
    },
    versionedPath: (path: string) => versionedPath(path, build.id),
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  build.id = "";
});

const manifest = (contents: string, path = "/project/package.json") => ({
  path,
  data: new TextEncoder().encode(contents),
});

describe("warming worker scripts", () => {
  it("skips unversioned builds and leaves small programs with just the process script", () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetch);
    warmProcessScript();
    warmPrepareScript("/project", [manifest('{"devDependencies":{"vite":"5"}}')]);
    expect(fetch).not.toHaveBeenCalled();
    build.id = "b2";
    warmProcessScript();
    warmPrepareScript("/project", [manifest("invalid")]);
    warmPrepareScript("/project", [
      manifest('{"scripts":{"dev":"node main.js"}}'),
      manifest('{"dependencies":{"vite":"8"}}', "/project/nested/package.json"),
    ]);
    expect(fetch.mock.calls).toEqual([["/__webnode__/process.js?v=b2"]]);
  });

  it.each([
    ["dependencies", "vite"],
    ["devDependencies", "vite"],
    ["devDependencies", "vitest"],
  ])("warms the rewriter for %s.%s", (field, pkg) => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response("worker script"));
    vi.stubGlobal("fetch", fetch);
    build.id = "b2";
    warmPrepareScript("/project", [manifest(JSON.stringify({ [field]: { [pkg]: "5" } }))]);
    expect(fetch.mock.calls).toEqual([["/__webnode__/prepare.js?v=b2"]]);
  });
});
