import { Hono } from "hono";
import { isPrivateBook, privateBookKey } from "../../../src/studio/plans/privateBooks";
import { requireUser } from "../auth/requireUser";
import type { Env } from "../env";

export const studioBooksRoute = new Hono<{ Bindings: Env }>();

studioBooksRoute.use("*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  c.header("Cross-Origin-Resource-Policy", "same-origin");
  c.header("X-Content-Type-Options", "nosniff");
  await next();
});

studioBooksRoute.get("/:sha256", requireUser, async (c) => {
  const digest = c.req.param("sha256");
  if (!isPrivateBook(digest)) return c.json({ error: "not found" }, 404);

  // The digest is public in each lesson. Only a copy under the current
  // account's key grants access, even to a book already open in this tab.
  const key = privateBookKey(c.get("user").id, digest);
  const previous = c.req.header("If-None-Match");
  if (previous) {
    const stored = await c.env.BUCKET.head(key);
    if (!stored) return c.json({ error: "not found" }, 404);
    if (stored.httpEtag === previous) return c.body(null, 304, { ETag: stored.httpEtag });
  }

  const book = await c.env.BUCKET.get(key);
  if (!book) return c.json({ error: "not found" }, 404);
  return c.body(book.body, 200, {
    "Content-Type": "application/pdf",
    "Content-Disposition": "attachment",
    ETag: book.httpEtag,
  });
});

// Keep malformed requests out of the SPA fallback.
studioBooksRoute.all("*", (c) => c.json({ error: "not found" }, 404));
