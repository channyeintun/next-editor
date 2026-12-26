import { spawnSync } from "node:child_process";
import { d1Migrations, destinationOf } from "./cloudflare.ts";

const args = process.argv.slice(2);
if (args.some((arg) => !["--local", "--remote", "--dry-run"].includes(arg))) {
  throw new Error("usage: bun scripts/d1-migrate.ts --local|--remote [--dry-run]");
}
const [command, ...flags] = d1Migrations(destinationOf(args, "migrate"));
if (args.includes("--dry-run")) flags.push("--dry-run");
const result = spawnSync(command, flags, { cwd: new URL("..", import.meta.url), stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
