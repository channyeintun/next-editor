// Provision one registered edition outside the public lesson publisher.
//   bun scripts/studio-book.ts --local <pdf>            (studio-render login --local)
//   bun scripts/studio-book.ts --remote <pdf> <user-id> (production)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { sha256Hex } from "../src/shared/sha256Hex.ts";
import { PRIVATE_BOOKS, privateBookKey } from "../src/studio/plans/privateBooks.ts";
import { destinationOf, getObject, putObject } from "./cloudflare.ts";
import { LOCAL_STUDIO_USER } from "./studio-driver/localSession.ts";

const args = process.argv.slice(2);
const destination = destinationOf(args, "studio-book");
const [mode, file, owner] = args;
const userId = destination === "local" ? LOCAL_STUDIO_USER.id : owner;
if (
  mode !== `--${destination}` ||
  args.length !== (destination === "local" ? 2 : 3) ||
  !userId ||
  !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(userId)
)
  throw new Error("Usage: studio-book.ts --local <pdf> | --remote <pdf> <user-id>");

const digest = await sha256Hex(readFileSync(file));
const book = Object.values(PRIVATE_BOOKS).find((b) => b.sha256 === digest);
if (!book) throw new Error("This PDF does not match a private Studio edition.");
const key = privateBookKey(userId, digest);
const [put, ...upload] = putObject(destination, key, file, "application/pdf");
execFileSync(put, upload);
const [get, ...download] = getObject(destination, key);
const stored = execFileSync(get, download, { maxBuffer: 64 * 1024 * 1024 });
if ((await sha256Hex(stored)) !== digest) throw new Error("Stored PDF digest mismatch.");
console.log(`Verified ${book.asset} in ${destination} private storage.`);
