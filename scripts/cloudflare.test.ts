// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import config from "../infra/cloudflare.config.ts";
import { d1Migrations, deleteObject, destinationOf, getObject, putObject } from "./cloudflare.ts";
import { scripts } from "../package.json";

describe("Cloudflare resource commands", () => {
  it("requires a specific destination before selecting production", () => {
    expect(() => destinationOf([], "upload")).toThrow("exactly one");
    expect(() => destinationOf(["--local", "--remote"], "publish")).toThrow("exactly one");
    expect(destinationOf(["--local", "--dry-run"], "clean")).toBe("local");
    expect(destinationOf(["--remote"], "upload")).toBe("remote");
  });

  it("shares the dev Worker's local resources and keeps the bucket out of the key", () => {
    const key = "studio-scripts/index.json";
    const local = ["--local", "--persist-to", "infra/.wrangler/state"];
    const r2 = ["bunx", "--no-install", "cf", "r2", "objects"];
    const target = [key, "--bucket-name", config.worker.env.BUCKET.name, ...local];
    expect(scripts["dev:worker"]).toContain("cd infra && cf dev");
    expect(scripts["dev:worker"]).toContain("--persist-to .wrangler/state");
    expect(getObject("local", key)).toEqual([...r2, "get", ...target]);
    expect(putObject("local", key, "a file", "application/json")).toEqual([
      ...r2,
      "put",
      ...target,
      "--file",
      "a file",
      "--content-type",
      "application/json",
    ]);
    expect(deleteObject("local", key)).toEqual([...r2, "delete", ...target, "--force"]);
  });

  it("targets the configured production resources without local-only flags", () => {
    expect(d1Migrations("remote")).toEqual([
      "bunx",
      "--no-install",
      "cf",
      "d1",
      "migrations",
      "apply",
      config.worker.env.DB.id,
      "--dir",
      "infra/db/migrations",
    ]);
    expect(getObject("remote", "a/b")).toEqual([
      "bunx",
      "--no-install",
      "cf",
      "r2",
      "objects",
      "get",
      "a/b",
      "--bucket-name",
      config.worker.env.BUCKET.name,
    ]);
  });
});
