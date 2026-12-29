import { sha256Hex } from "../shared/sha256Hex";
import type { LocalPdf } from "./pdf";

// One explicit choice per tab, reused across a course. Never store the book in
// a script, browser storage, or the public script object store.
let book: { digest: string; bytes: Uint8Array } | undefined;
const listeners = new Set<() => void>();

export function subscribeToBook(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function bookDigest() {
  return book?.digest;
}

export async function chooseBook(file: Blob, digest: string) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if ((await sha256Hex(bytes)) !== digest)
    throw new Error("This file does not match the PDF edition used by the lesson.");
  book = { digest, bytes };
  listeners.forEach((listener) => listener());
}

export function forgetBook() {
  book = undefined;
  listeners.forEach((listener) => listener());
}

export function selectedBook(pin: LocalPdf) {
  if (!book || book.digest !== pin.sha256)
    throw new Error(`Choose the matching local PDF (${pin.local}) in Studio first.`);
  return { name: pin.local, bytes: book.bytes };
}
