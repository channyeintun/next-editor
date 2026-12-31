// Only the pins are public. Use the digest for access decisions so even a
// renamed copy cannot enter the public publish or download path.
export const PRIVATE_BOOKS = {
  ddia: {
    asset: "Designing-data-intensive-applications.pdf",
    sha256: "3480da3ae9a353067c574924e296bee55b63adfb4af43cbb852a98fdd91e0394",
  },
  modernErp: {
    asset: "modern-erp-third-edition.pdf",
    sha256: "059f5317f8d40dead1299a54d2cd161c7b58be9ccefb5abff0c7ed97672a2ff9",
  },
} as const;

export const PRIVATE_BOOKS_PATH = "/api/studio/books";

export function isPrivateBook(sha256: string): boolean {
  return Object.values(PRIVATE_BOOKS).some((book) => book.sha256 === sha256);
}

export function privateBookPath(sha256: string): string {
  return `${PRIVATE_BOOKS_PATH}/${sha256}`;
}

// userId comes solely from the signed-in session or the provisioning CLI.
export function privateBookKey(userId: string, sha256: string): string {
  return `studio-private-books/${userId}/${sha256}.pdf`;
}
