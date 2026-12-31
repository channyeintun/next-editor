import { isPdfDocument } from "../../core/src/pdf";
import { sha256Hex } from "../../shared/sha256Hex";
import { sharedPdfByteLimit, type SharedPdf } from "../pdf";
import { pdfObjectId } from "./publishedScripts";
import { PRIVATE_BOOKS } from "./privateBooks";

/** Dev reads the working tree. Publishing uses HEAD. Both collect one object per digest. */
export function collectSharedPdfs(
  objects: Map<string, Uint8Array>,
  read: (name: string) => Uint8Array | undefined,
) {
  const digests = new Map<string, string>();
  return async (pin: SharedPdf) => {
    const { asset: name, sha256 } = pin;
    const book = Object.values(PRIVATE_BOOKS).find((b) => b.asset === name || b.sha256 === sha256);
    if (book) {
      if (book.asset !== name || book.sha256 !== sha256 || !pin.pages)
        throw new Error(`Invalid private book pin or missing page range for ${name}`);
      // Only a signed-in reader can resolve this pin. No public object.
      return;
    }
    const known = digests.get(name);
    if (known && known !== sha256) throw new Error(`Conflicting PDF pins for ${name}`);
    // Even if an earlier lesson used a range, a whole-book pin must fit a recording.
    const bytes = known ? objects.get(pdfObjectId(known)) : read(name);
    if (!bytes || !isPdfDocument({ name, bytes }, sharedPdfByteLimit(pin)))
      throw new Error(`Missing, invalid or oversized PDF: ${name}`);
    if (known) return;
    const actual = await sha256Hex(bytes);
    if (actual !== sha256) throw new Error(`PDF hash mismatch for ${name}, got ${actual}`);
    digests.set(name, actual);
    objects.set(pdfObjectId(actual), bytes);
  };
}
