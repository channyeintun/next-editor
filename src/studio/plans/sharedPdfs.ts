import { isPdfDocument } from "../../core/src/pdf";
import { sha256Hex } from "../../shared/sha256Hex";
import { pdfObjectId } from "./publishedScripts";

/** Dev reads the working tree. Publishing uses HEAD. Both collect one object per digest. */
export function collectSharedPdfs(
  objects: Map<string, Uint8Array>,
  read: (name: string) => Uint8Array | undefined,
) {
  const digests = new Map<string, string>();
  return async (name: string, digest: string) => {
    if (!digests.has(name)) {
      const bytes = read(name);
      if (!bytes || !isPdfDocument({ name, bytes }))
        throw new Error(`Missing, invalid or oversized PDF: ${name}`);
      const actual = await sha256Hex(bytes);
      if (actual !== digest) throw new Error(`PDF hash mismatch for ${name}, got ${actual}`);
      digests.set(name, actual);
      objects.set(pdfObjectId(actual), bytes);
    }
    if (digests.get(name) !== digest) throw new Error(`Conflicting PDF pins for ${name}`);
  };
}
