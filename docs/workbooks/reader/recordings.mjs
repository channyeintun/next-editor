import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const hash = (value) => createHash("sha256").update(value).digest("hex");

function readRender(dir, slug, sourceSha256) {
  const read = (name) => JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
  const source = read("script");
  if (source?.slug !== slug || source.id !== sourceSha256) return;
  const report = read("render-report");
  if (
    report?.planSlug !== slug ||
    report.outcome !== "passed" ||
    report.noAudio !== true ||
    !Array.isArray(report.errors) ||
    report.errors.length ||
    !Array.isArray(report.receipts) ||
    !report.receipts.length ||
    !report.receipts.every((r) => r?.status === "ok" && typeof r.actionType === "string") ||
    !Number.isFinite(report.recordingDurationMs) ||
    report.recordingDurationMs <= 0
  )
    return;
  const manifest = read("build-manifest");
  if (manifest?.planSlug !== slug || manifest.noAudio !== true || !manifest.artifact) return;
  const name = `test-${slug}.ne`;
  const bytes = readFileSync(join(dir, name));
  const recordingSha256 = hash(bytes);
  const { neBytes, neHash, recordingDurationMs } = manifest.artifact;
  if (
    !bytes.length ||
    bytes.length !== neBytes ||
    neHash !== recordingSha256 ||
    recordingDurationMs !== report.recordingDurationMs
  )
    return;
  return {
    bytes,
    entry: {
      slug,
      file: `recordings/${name}`,
      sourceSha256,
      recordingSha256,
      noAudio: true,
      clock: report.clock,
      runtime: report.runtimeMode,
      durationMs: Math.round(recordingDurationMs),
      actions: report.receipts.length,
      points: report.receipts.filter((r) => r.actionType.endsWith(".point")).length,
    },
  };
}

// A previous draft can have the same slug. Only ship a passed silent
// recording of this exact lesson. Leave the local Studio profiles behind.
export function addRecording(root, out, slug, yaml) {
  const candidates = readdirSync(root, { withFileTypes: true })
    .filter((item) => item.isDirectory() && item.name.startsWith(`${slug}-`))
    .map((item) => item.name)
    .sort()
    .reverse();
  const sourceSha256 = hash(yaml);
  for (const folder of candidates) {
    let match;
    try {
      match = readRender(join(root, folder), slug, sourceSha256);
    } catch (error) {
      // A newer take may have been interrupted before it finished writing.
      if (error.code === "ENOENT" || error instanceof SyntaxError) continue;
      throw error;
    }
    if (!match) continue;
    mkdirSync(join(out, "recordings"), { recursive: true });
    writeFileSync(join(out, match.entry.file), match.bytes);
    return match.entry;
  }
  throw new Error(`Missing a passed silent recording for ${slug} (${sourceSha256})`);
}
