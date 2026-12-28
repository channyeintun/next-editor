import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { insertSignedInUser, openSqliteD1, type SqliteD1 } from "../../db/testing";
import { MAX_COMPLETIONS_PER_REQUEST } from "../../lessons/progress";
import { countingRateLimiter } from "../testing/rateLimit";
import { completionsRoute, progressRoute } from "./progress";

let database: SqliteD1;
let budget: RateLimit;
const userId = "user-1";
const save = { userId, slugs: ["introduction"] };
const share = { userId, kind: "lesson", slug: "introduction" };

beforeEach(() => {
  database = openSqliteD1();
  budget = countingRateLimiter(Infinity);
  insertSignedInUser(database.sqlite, userId, "session-1");
  database.sqlite.exec("UPDATE users SET username = 'ada'");
});

afterEach(() => database.sqlite.close());

function request(path: string, body?: unknown, signedIn = true) {
  return progressRoute.request(
    `https://nexteditor.dev${path}`,
    {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...(signedIn ? { Cookie: "__Host-ne_session=session-1" } : {}),
      },
      body: JSON.stringify(body),
    },
    { DB: database.db, CONTENT_CREATE_RATE_LIMITER: budget },
  );
}

function openLink(id: string) {
  return completionsRoute.request(`https://nexteditor.dev/${id}`, {}, { DB: database.db });
}

describe("learner progress routes", () => {
  it("counts all 250 lessons across requests and refuses a link at 249", async () => {
    const slugs = Array.from({ length: 250 }, (_, index) => `part-${index + 1}`);
    database.sqlite.exec(`
      INSERT INTO playlists (id, slug, owner_id, title, created_at, updated_at)
      VALUES ('p', 'course', 'user-1', 'Full course', 0, 0);
    `);
    database.sqlite
      .prepare(`
      INSERT INTO lessons (id, slug, owner_id, title, ne, status, created_at, updated_at)
      SELECT value, value, 'user-1', value, value || '.ne', 'published', 0, 0 FROM json_each(?)
    `)
      .run(JSON.stringify(slugs));
    database.sqlite
      .prepare(`
      INSERT INTO playlist_lessons (playlist_id, lesson_id, position, added_at)
      SELECT 'p', value, key, 0 FROM json_each(?)
    `)
      .run(JSON.stringify(slugs));

    const target = { userId, kind: "playlist", slug: "course" };
    const first = slugs.slice(0, -1);
    for (let i = 0; i < first.length; i += MAX_COMPLETIONS_PER_REQUEST) {
      const batch = first.slice(i, i + MAX_COMPLETIONS_PER_REQUEST);
      expect((await request("/", { userId, slugs: batch })).status).toBe(200);
    }
    expect(await (await request("/")).json()).toMatchObject({ playlistCounts: { course: 249 } });
    expect((await request("/share", target)).status).toBe(409);

    const saved = await request("/", { userId, slugs: slugs.slice(-1) });
    expect(await saved.json()).toMatchObject({ playlistCounts: { course: 250 } });
    const { id } = await (await request("/share", target)).json<{ id: string }>();
    expect(await (await openLink(id)).json()).toMatchObject({ lessonCount: 250 });
  });

  it("keeps reads and writes private and rejects account changes in another tab", async () => {
    expect((await request("/", undefined, false)).status).toBe(401);
    expect((await request("/", save, false)).status).toBe(401);
    expect((await request("/share", share, false)).status).toBe(401);
    expect((await request("/", { ...save, userId: "other" })).status).toBe(403);
    expect((await request("/share", { ...share, userId: "other" })).status).toBe(403);
    const progress = await request("/");
    expect(progress.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await progress.json()).toEqual({ userId, completed: [], playlistCounts: {} });
  });

  it("bounds requests and charges both writes to the user", async () => {
    expect((await request("/", null)).status).toBe(400);
    expect((await request("/", { userId, slugs: [] })).status).toBe(400);
    expect((await request("/", { userId, slugs: ["start", 7] })).status).toBe(400);
    expect(
      (
        await request("/", {
          userId,
          slugs: Array<string>(MAX_COMPLETIONS_PER_REQUEST + 1).fill("x"),
        })
      ).status,
    ).toBe(400);
    expect((await request("/", { ...save, padding: "x".repeat(33 * 1024) })).status).toBe(413);
    expect((await request("/share", { ...share, kind: "unknown" })).status).toBe(400);

    const exhausted = countingRateLimiter(0);
    budget = exhausted;
    expect((await request("/", save)).status).toBe(429);
    expect((await request("/share", share)).status).toBe(429);
    expect(exhausted.keys).toEqual(["user:user-1", "user:user-1"]);
    expect((await request("/")).status).toBe(200);
  });

  it("only exposes explicitly shared results and uses the seed title and server timestamp", async () => {
    expect((await request("/share", share)).status).toBe(409);
    expect((await request("/share", { ...share, slug: "missing" })).status).toBe(404);
    expect((await openLink("introduction")).status).toBe(404);
    const startedAt = Date.now();
    const saved = await request("/", save);
    expect(await saved.json()).toEqual({ userId, completed: ["introduction"], playlistCounts: {} });

    const response = await request("/share", { ...share, completedAt: 0, title: "Forged" });
    const snapshot = await response.json<{ id: string }>();
    const { id } = snapshot;
    expect(id).toMatch(/^[a-f0-9-]{36}$/);
    const page = await openLink(id);
    const result = await page.json<{ completedAt: number }>();
    expect(result.completedAt).toBeGreaterThanOrEqual(startedAt);
    expect(snapshot).toEqual({
      id,
      title: "Introduction to NextEditor",
      lessonCount: 1,
      completedAt: result.completedAt,
    });
    expect(result).toEqual({
      id,
      kind: "lesson",
      slug: "introduction",
      username: "ada",
      title: "Introduction to NextEditor",
      completedAt: expect.any(Number),
      lessonCount: 1,
    });
    database.sqlite.exec("DELETE FROM users");
    expect((await openLink(id)).status).toBe(404);
  });
});
