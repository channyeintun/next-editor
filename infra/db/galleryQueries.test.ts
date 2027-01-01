// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import { listGalleryCards } from "./galleryQueries";
import { openSqliteD1 } from "./testing";
import { galleryCardRowToItem } from "./types";

/**
 * The gallery's cards against real SQLite at the production schema, so which
 * lessons a playlist replaces, where the playlist stands and how the pages
 * divide all come from the SQL itself.
 */

interface LessonSeed {
  id: string;
  publishedAt: number;
  status?: "draft" | "published";
}

function createDb(lessons: LessonSeed[], playlists: Record<string, string[]> = {}): D1Database {
  const { db, sqlite } = openSqliteD1();
  sqlite.exec(`
    INSERT INTO users (id, google_sub, email, name, username, created_at)
      VALUES ('owner', 'google-owner', 'owner@example.com', 'Hla Hla', 'hla', 0);
  `);
  const insertLesson = sqlite.prepare(
    `INSERT INTO lessons
       (id, slug, owner_id, title, thumbnail, ne, status, published_at, created_at, updated_at)
     VALUES (?, ?, 'owner', ?, ?, ?, ?, ?, 0, 0)`,
  );
  for (const lesson of lessons) {
    const published = (lesson.status ?? "published") === "published";
    insertLesson.run(
      lesson.id,
      `slug-${lesson.id}`,
      `Lesson ${lesson.id}`,
      `media/lessons/${lesson.id}/thumb.webp`,
      `media/lessons/${lesson.id}/${lesson.id}.ne`,
      published ? "published" : "draft",
      published ? lesson.publishedAt : null,
    );
  }
  const insertPlaylist = sqlite.prepare(
    `INSERT INTO playlists (id, slug, owner_id, title, created_at, updated_at)
     VALUES (?, ?, 'owner', ?, 0, 0)`,
  );
  const insertMember = sqlite.prepare(
    "INSERT INTO playlist_lessons (playlist_id, lesson_id, position, added_at) VALUES (?, ?, ?, 0)",
  );
  for (const [id, members] of Object.entries(playlists)) {
    insertPlaylist.run(id, `list-${id}`, `Playlist ${id}`);
    members.forEach((lessonId, position) => insertMember.run(id, lessonId, position));
  }
  return db;
}

/** Each card as "playlist:<slug>" or "lesson:<slug>", in page order. */
async function cards(db: D1Database, page = 0, pageSize = 12): Promise<string[]> {
  const { rows } = await listGalleryCards(db, page, pageSize);
  return rows.map((row) => {
    const item = galleryCardRowToItem(row);
    return item.kind === "lesson" ? `lesson:${item.lesson.slug}` : `playlist:${item.playlist.slug}`;
  });
}

describe("listGalleryCards", () => {
  it("walks the card order index without sorting the catalog or scanning the members", async () => {
    const statements: string[] = [];
    const { db, sqlite } = openSqliteD1({ onStatement: (sql) => statements.push(sql) });
    await listGalleryCards(db, 0, 12);
    const plan = sqlite
      .prepare(`EXPLAIN QUERY PLAN ${statements[0]}`)
      .all()
      .map(({ detail }) => String(detail));
    expect(plan).toContainEqual(expect.stringContaining("idx_gallery_order"));
    expect(plan).toContainEqual(expect.stringContaining("idx_playlist_lessons_order"));
    expect(plan.join("\n")).not.toMatch(/TEMP B-TREE|SCAN (lessons|playlist_lessons)/);
  });

  it("shows a playlist in place of the lessons it holds, and the other lessons on their own", async () => {
    const db = createDb(
      [
        { id: "a", publishedAt: 50 },
        { id: "b", publishedAt: 40 },
        { id: "c", publishedAt: 30 },
        { id: "d", publishedAt: 20 },
      ],
      { rust: ["b", "d"] },
    );

    expect(await cards(db)).toEqual(["lesson:slug-a", "playlist:list-rust", "lesson:slug-c"]);
  });

  it("places a playlist where its newest published lesson would have been", async () => {
    const db = createDb(
      [
        { id: "old", publishedAt: 10 },
        { id: "new", publishedAt: 90 },
        { id: "alone", publishedAt: 50 },
        { id: "css-1", publishedAt: 30 },
      ],
      { rust: ["old", "new"], css: ["css-1"] },
    );

    expect(await cards(db)).toEqual([
      "playlist:list-rust",
      "lesson:slug-alone",
      "playlist:list-css",
    ]);
  });

  it("carries what each card shows", async () => {
    const db = createDb(
      [
        { id: "alone", publishedAt: 50 },
        { id: "first", publishedAt: 20 },
        { id: "second", publishedAt: 30 },
        { id: "draft", publishedAt: 0, status: "draft" },
      ],
      { rust: ["draft", "first", "second"] },
    );

    const { rows } = await listGalleryCards(db, 0, 12);

    expect(rows.map(galleryCardRowToItem)).toEqual([
      {
        kind: "lesson",
        lesson: expect.objectContaining({
          slug: "slug-alone",
          title: "Lesson alone",
          ne: "media/lessons/alone/alone.ne",
        }),
      },
      {
        kind: "playlist",
        playlist: {
          slug: "list-rust",
          title: "Playlist rust",
          description: "",
          // Published members only, and the first of them is the cover.
          lessonCount: 2,
          thumbnail: "media/lessons/first/thumb.webp",
          author: "Hla Hla",
          authorUrl: "/learn/@hla",
        },
      },
    ]);
  });

  it("leaves out a playlist with no published lesson, and keeps its drafts out too", async () => {
    const db = createDb(
      [
        { id: "alone", publishedAt: 50 },
        { id: "draft", publishedAt: 0, status: "draft" },
      ],
      { empty: [], drafts: ["draft"] },
    );

    expect(await cards(db)).toEqual(["lesson:slug-alone"]);
  });

  it("shows every playlist a lesson is in, and the lesson in neither's place", async () => {
    const db = createDb([{ id: "shared", publishedAt: 50 }], {
      rust: ["shared"],
      basics: ["shared"],
    });

    expect(await cards(db)).toEqual(["playlist:list-rust", "playlist:list-basics"]);
  });

  it("keeps a draft private even if a stale gallery key points at it", async () => {
    const db = createDb([{ id: "a", publishedAt: 0, status: "draft" }]);
    await db.prepare("INSERT INTO gallery_cards VALUES ('lesson', 'a', 10, 1)").run();
    expect(await cards(db)).toEqual([]);
  });

  it("updates every affected count and position on unpublish, republish and delete", async () => {
    const db = createDb(
      [
        { id: "shared", publishedAt: 30 },
        { id: "alone", publishedAt: 20 },
        { id: "older", publishedAt: 10 },
      ],
      { a: ["shared", "older"], b: ["shared"] },
    );
    await db.prepare("UPDATE lessons SET status = 'draft' WHERE id = 'shared'").run();
    expect(await cards(db)).toEqual(["lesson:slug-alone", "playlist:list-a"]);
    expect((await listGalleryCards(db, 0, 12)).rows[1]).toMatchObject({
      lesson_count: 1,
      first_lesson_thumbnail: "media/lessons/older/thumb.webp",
    });

    await db.prepare("UPDATE lessons SET status = 'published' WHERE id = 'shared'").run();
    expect(await cards(db)).toEqual(["playlist:list-b", "playlist:list-a", "lesson:slug-alone"]);
    expect((await listGalleryCards(db, 0, 12)).rows[1]).toMatchObject({ lesson_count: 2 });
    await db.prepare("UPDATE lessons SET published_at = 5 WHERE id = 'shared'").run();
    expect(await cards(db)).toEqual(["lesson:slug-alone", "playlist:list-a", "playlist:list-b"]);

    await db.prepare("DELETE FROM lessons WHERE id = 'shared'").run();
    expect(await cards(db)).toEqual(["lesson:slug-alone", "playlist:list-a"]);
    await db.prepare("DELETE FROM users WHERE id = 'owner'").run();
    expect(await cards(db)).toEqual([]);
  });

  it("restores only the last membership's lesson and reads reordered covers live", async () => {
    const db = createDb(
      [
        { id: "a", publishedAt: 30 },
        { id: "b", publishedAt: 20 },
      ],
      { x: ["a", "b"], y: ["a"] },
    );
    await db.prepare("UPDATE playlist_lessons SET position = 3 WHERE lesson_id = 'a'").run();
    await db.prepare("UPDATE lessons SET thumbnail = 'new.webp' WHERE id = 'b'").run();
    expect((await listGalleryCards(db, 0, 12)).rows[1]).toMatchObject({
      lesson_count: 2,
      first_lesson_thumbnail: "new.webp",
    });
    await db.prepare("DELETE FROM playlist_lessons WHERE playlist_id = 'y'").run();
    expect(await cards(db)).toEqual(["playlist:list-x"]);
    await db.prepare("UPDATE playlist_lessons SET playlist_id = 'y' WHERE lesson_id = 'b'").run();
    expect(await cards(db)).toEqual(["playlist:list-x", "playlist:list-y"]);
    await db.prepare("DELETE FROM playlists WHERE id = 'x'").run();
    expect(await cards(db)).toEqual(["lesson:slug-a", "playlist:list-y"]);
  });

  it("returns every card exactly once across pages, ties included", async () => {
    // A bulk publish: every lesson, and so every playlist, at the same millisecond.
    const lessons = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id, publishedAt: 100 }));
    const playlists = { one: ["a", "b"], two: ["c"] };
    const natural = createDb(lessons, playlists);
    const shuffled = createDb([...lessons].reverse(), { two: ["c"], one: ["a", "b"] });

    // Page 0 and page 1 are separate requests; read each from a database that
    // stores the tied rows the other way round.
    const first = await listGalleryCards(natural, 0, 3);
    const second = await listGalleryCards(shuffled, 1, 3);
    const all = [...(await cards(natural, 0, 3)), ...(await cards(shuffled, 1, 3))];

    expect(first.nextPage).toBe(1);
    expect(second.nextPage).toBeNull();
    expect([...all].sort()).toEqual([
      "lesson:slug-d",
      "lesson:slug-e",
      "lesson:slug-f",
      "lesson:slug-g",
      "playlist:list-one",
      "playlist:list-two",
    ]);
  });

  it("answers an offset past the int64 range with an empty page instead of failing", async () => {
    const db = {
      prepare() {
        throw new Error("the statement must not be issued for an unbindable offset");
      },
    } as unknown as D1Database;

    await expect(listGalleryCards(db, 1e300, 12)).resolves.toEqual({ rows: [], nextPage: null });
  });
});
