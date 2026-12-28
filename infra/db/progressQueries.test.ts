// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { MAX_COMPLETIONS_PER_REQUEST } from "../lessons/progress";
import { insertSignedInUser, openSqliteD1, type SqliteD1 } from "./testing";
import { getSharedCompletion, learnerProgress, shareCompletion } from "./progressQueries";

let database: SqliteD1;
const learner = "learner-id";
const course = { kind: "playlist", slug: "basics" } as const;
const lesson = { kind: "lesson", slug: "start" } as const;

beforeEach(() => {
  database = openSqliteD1();
  const { sqlite } = database;
  insertSignedInUser(sqlite, "author", "author-session");
  insertSignedInUser(sqlite, learner, "learner-session");
  sqlite.exec(`
    UPDATE users SET name = 'Private name', username = 'ada' WHERE id = 'learner-id';
    INSERT INTO lessons (id, slug, owner_id, title, ne, status, created_at, updated_at) VALUES
      ('1', 'start', 'author', 'Getting started', '1.ne', 'published', 0, 0),
      ('2', 'end', 'author', 'Wrap up', '2.ne', 'published', 0, 0),
      ('3', 'extra', 'author', 'Bonus', '3.ne', 'draft', 0, 0);
    INSERT INTO playlists (id, slug, owner_id, title, created_at, updated_at) VALUES
      ('p1', 'basics', 'author', 'The basics', 0, 0),
      ('p2', 'constructor', 'author', 'Other list', 0, 0),
      ('p3', 'empty', 'author', 'Empty list', 0, 0);
    INSERT INTO playlist_lessons (playlist_id, lesson_id, position, added_at) VALUES
      ('p1', '1', 0, 0), ('p1', '2', 1, 0), ('p1', '3', 2, 0), ('p2', '1', 0, 0);
  `);
});

afterEach(() => {
  vi.restoreAllMocks();
  database.sqlite.close();
});

describe("learner progress", () => {
  it("imports a full batch once across playlists, skipping missing and unpublished lessons", async () => {
    const { db, sqlite } = database;
    const slugs = [
      "start",
      "start",
      "extra",
      "introduction",
      ...Array<string>(MAX_COMPLETIONS_PER_REQUEST - 4).fill("gone"),
    ];
    const saved = await learnerProgress(db, learner, slugs);
    expect(saved).toEqual({
      userId: learner,
      completed: ["introduction", "start"],
      playlistCounts: { basics: 1, constructor: 1 },
    });
    expect(await learnerProgress(db, learner, slugs)).toEqual(saved);
    expect(await learnerProgress(db, "author")).toEqual({
      userId: "author",
      completed: [],
      playlistCounts: {},
    });
    expect(sqlite.prepare("SELECT * FROM shared_completions").all()).toEqual([]);

    sqlite.exec("UPDATE lessons SET status = 'draft' WHERE id = '1'");
    expect(await learnerProgress(db, learner)).toEqual({
      userId: learner,
      completed: ["introduction"],
      playlistCounts: {},
    });
    sqlite.exec("UPDATE lessons SET status = 'published'");
    expect(await learnerProgress(db, learner)).toEqual(saved);
  });

  it("requires every published member, even on a repeat share, and preserves the old snapshot", async () => {
    const { db, sqlite } = database;
    const clock = vi.spyOn(Date, "now").mockReturnValue(100);
    await learnerProgress(db, learner, ["end"]);
    expect(await shareCompletion(db, learner, course)).toBe("incomplete");
    expect(await shareCompletion(db, learner, { ...course, slug: "empty" })).toBe("incomplete");
    expect(await shareCompletion(db, learner, { ...course, slug: "gone" })).toBe("not_found");

    clock.mockReturnValue(200);
    await learnerProgress(db, learner, ["start"]);
    clock.mockReturnValue(300);
    await learnerProgress(db, learner, ["end"]);
    const result = await shareCompletion(db, learner, course);
    if (typeof result === "string") throw new Error(result);
    const { id } = result;
    expect(await shareCompletion(db, learner, course)).toEqual(result);
    expect(await shareCompletion(db, "author", course)).toBe("incomplete");
    const snapshot = {
      id,
      ...course,
      title: "The basics",
      lessonCount: 2,
      completedAt: 200,
      username: "ada",
    };
    expect(await getSharedCompletion(db, id)).toEqual(snapshot);

    sqlite.exec(`
      UPDATE lessons SET status = 'published' WHERE id = '3';
      UPDATE playlists SET title = 'New basics' WHERE id = 'p1';
    `);
    expect(await shareCompletion(db, learner, course)).toBe("incomplete");
    await learnerProgress(db, learner, ["extra"]);
    const updated = await shareCompletion(db, learner, course);
    if (typeof updated === "string") throw new Error(updated);
    expect(updated.id).not.toBe(id);
    expect(await getSharedCompletion(db, updated.id)).toMatchObject({
      title: "New basics",
      lessonCount: 3,
      completedAt: 300,
    });
    expect(await getSharedCompletion(db, id)).toEqual(snapshot);
    sqlite.exec("DELETE FROM playlists WHERE id = 'p1'");
    expect(await getSharedCompletion(db, id)).toBeNull();
  });

  it("hides unavailable lessons and never credits a later upload at a reused slug", async () => {
    const { db, sqlite } = database;
    expect(await shareCompletion(db, learner, lesson)).toBe("incomplete");
    await learnerProgress(db, learner, ["start"]);
    const result = await shareCompletion(db, learner, lesson);
    if (typeof result === "string") throw new Error(result);
    expect(await getSharedCompletion(db, result.id)).toMatchObject({
      ...lesson,
      title: "Getting started",
      lessonCount: 1,
    });
    sqlite.exec("UPDATE lessons SET status = 'draft' WHERE id = '1'");
    expect(await shareCompletion(db, learner, lesson)).toBe("not_found");
    expect(await getSharedCompletion(db, result.id)).toBeNull();
    sqlite.exec(
      "DELETE FROM lessons WHERE id = '1'; UPDATE lessons SET slug = 'start' WHERE id = '2'",
    );
    expect(await getSharedCompletion(db, result.id)).toBeNull();
    expect((await learnerProgress(db, learner)).completed).toEqual([]);
    expect(await shareCompletion(db, learner, lesson)).toBe("incomplete");
  });
});
