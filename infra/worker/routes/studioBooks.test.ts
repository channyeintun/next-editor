import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  PRIVATE_BOOKS,
  PRIVATE_BOOKS_PATH,
  privateBookKey,
  privateBookPath,
} from "../../../src/studio/plans/privateBooks";
import { insertSignedInUser, openSqliteD1, type SqliteD1 } from "../../db/testing";
import { studioBooksRoute } from "./studioBooks";

const owner = "4f0c2a5e-8c1b-4d0e-9a57-0b1f9d3e2c71";
const other = "9b2d7c1e-3a4f-4e5b-8c6d-7e8f9a0b1c2d";
const digest = PRIVATE_BOOKS.modernErp.sha256;
const etag = '"book-version"';
const app = new Hono();
app.route(PRIVATE_BOOKS_PATH, studioBooksRoute);
app.all("*", (c) => c.html("<!doctype html>"));

let database: SqliteD1;
beforeEach(() => {
  database = openSqliteD1();
  insertSignedInUser(database.sqlite, owner, "owner-session");
  insertSignedInUser(database.sqlite, other, "other-session");
});
afterEach(() => database.sqlite.close());

function library() {
  const books = new Set(
    Object.values(PRIVATE_BOOKS).map((book) => privateBookKey(owner, book.sha256)),
  );
  const head = vi.fn<(key: string) => Promise<unknown>>(async (key) =>
    books.has(key) ? { httpEtag: etag } : null,
  );
  const get = vi.fn<(key: string) => Promise<unknown>>(async (key) =>
    books.has(key) ? { httpEtag: etag, body: new Response("%PDF-1.7").body } : null,
  );
  const request = async (id: string, session: string | null, previous?: string) => {
    const headers = new Headers();
    if (session) headers.set("Cookie", `__Host-ne_session=${session}`);
    if (previous) headers.set("If-None-Match", previous);
    const response = await app.request(
      `https://nexteditor.dev${privateBookPath(id)}`,
      { headers },
      { DB: database.db, BUCKET: { head, get } },
    );
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    return response;
  };
  return { request, head, get };
}

describe("private Studio books", () => {
  it.each(Object.values(PRIVATE_BOOKS))("serves the owner's $asset", async ({ sha256 }) => {
    const { request, get } = library();
    const response = await request(sha256, "owner-session");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("ETag")).toBe(etag);
    expect(await response.text()).toBe("%PDF-1.7");
    expect(get).toHaveBeenCalledWith(privateBookKey(owner, sha256));
  });

  it("rechecks ownership before accepting a matching ETag and sends bytes on a mismatch", async () => {
    const { request, head, get } = library();
    const current = await request(digest, "owner-session", etag);
    expect(head).toHaveBeenCalledWith(privateBookKey(owner, digest));
    expect(current.status).toBe(304);
    expect(current.headers.get("ETag")).toBe(etag);
    expect(await current.text()).toBe("");
    expect(get).not.toHaveBeenCalled();
    const stale = await request(digest, "owner-session", '"older"');
    expect(stale.status).toBe(200);
    expect(await stale.text()).toBe("%PDF-1.7");
  });

  it("keeps the previous user's book private after an account switch", async () => {
    const { request, head, get } = library();
    const url = `${digest}?userId=${owner}`;
    expect((await request(url, "other-session")).status).toBe(404);
    expect(get).toHaveBeenCalledWith(privateBookKey(other, digest));
    const response = await request(url, "other-session", etag);
    expect(response.status).toBe(404);
    expect(response.headers.has("ETag")).toBe(false);
    expect(head).toHaveBeenCalledWith(privateBookKey(other, digest));
  });

  it("requires a live session even when the caller knows the ETag", async () => {
    const { request, head, get } = library();
    expect((await request(digest, null, etag)).status).toBe(401);
    expect((await request(digest, "expired-session")).status).toBe(401);
    expect(head).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it("refuses unknown digests and malformed paths before reading R2", async () => {
    const { request, head, get } = library();
    for (const id of ["a".repeat(64), `${digest}.pdf`, `${owner}/${digest}`, ""]) {
      expect((await request(id, "owner-session", etag)).status).toBe(404);
    }
    expect(head).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });
});
