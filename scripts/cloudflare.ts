import { bucketName, databaseId } from "../infra/cloudflare.config.ts";

export type Destination = "local" | "remote";

// cf defaults to production. Require an explicit choice at each script's
// boundary, and keep local commands on the existing dev:worker state.
export function destinationOf(args: string[], command: string): Destination {
  const local = args.includes("--local");
  const remote = args.includes("--remote");
  if (local === remote) {
    throw new Error(`${command} needs exactly one of --remote (production) or --local (cf dev)`);
  }
  return local ? "local" : "remote";
}

function resourceCommand(destination: Destination, ...args: string[]): string[] {
  const command = ["bunx", "--no-install", "cf", ...args];
  if (destination !== "remote") command.push("--local", "--persist-to", "infra/.wrangler/state");
  return command;
}

export function d1Migrations(destination: Destination): string[] {
  return resourceCommand(
    destination,
    "d1",
    "migrations",
    "apply",
    databaseId,
    "--dir",
    "infra/db/migrations",
  );
}

export function localD1Sql(sql: string): string[] {
  return [...resourceCommand("local", "d1", "raw", databaseId), "--sql", sql];
}

function r2Object(
  destination: Destination,
  action: "get" | "put" | "delete",
  key: string,
): string[] {
  return resourceCommand(destination, "r2", "objects", action, key, "--bucket-name", bucketName);
}

export function getObject(destination: Destination, key: string): string[] {
  return r2Object(destination, "get", key);
}

export function putObject(
  destination: Destination,
  key: string,
  file: string,
  contentType: string,
): string[] {
  return [...r2Object(destination, "put", key), "--file", file, "--content-type", contentType];
}

export function deleteObject(destination: Destination, key: string): string[] {
  // Without --force cf can abort a noninteractive delete with exit code zero.
  return [...r2Object(destination, "delete", key), "--force"];
}
