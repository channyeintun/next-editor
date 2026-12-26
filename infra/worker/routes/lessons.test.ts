import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { lessonsRoute } from "./lessons";
import { getCurrentUser } from "../auth/session";
import {
  deleteLesson,
  getOwnedLessonById,
  getOwnedLessonBySlug,
  insertDraftLesson,
  listPublishedLessons,
  updateLesson,
} from "../../db/queries";
import { forgetMediaObject, forgetMediaObjectsUnder } from "../../db/mediaObjects";
import type { LessonRow } from "../../db/types";
import { countingRateLimiter, refusingRateLimiter } from "../testing/rateLimit";

vi.mock("../auth/session", () => ({
  getCurrentUser: vi.fn<() => Promise<unknown>>(),
}));

vi.mock("../../db/queries", () => ({
  insertDraftLesson: vi.fn<() => Promise<LessonRow>>(),
  listPublishedLessons: vi.fn<() => Promise<{ rows: LessonRow[]; nextPage: number | null }>>(),
  updateLesson: vi.fn<() => Promise<LessonRow | null>>(),
  getOwnedLessonById: vi.fn<() => Promise<LessonRow | null>>(async () => null),
  getOwnedLessonBySlug: vi.fn<() => Promise<LessonRow | null>>(async () => null),
  deleteLesson: vi.fn<() => Promise<boolean>>(),
}));

vi.mock("../../db/mediaObjects", () => ({
  forgetMediaObject: vi.fn<() => Promise<void>>(async () => undefined),
  forgetMediaObjectsUnder: vi.fn<() => Promise<void>>(async () => undefined),
}));

vi.mock("../../db/slug", () => ({
  generateUniqueSlug: vi.fn<() => Promise<string>>(async () => "a-lesson"),
  isSlugUniqueViolation: () => false,
  MAX_SLUG_INSERT_ATTEMPTS: 3,
  slugifyTitle: (title: string, fallback: string) => title || fallback,
}));

const LESSON_ID = "4f0c2a5e-8c1b-4d0e-9a57-0b1f9d3e2c71";
const VICTIM_ID = "9b2d7c1e-3a4f-4e5b-8c6d-7e8f9a0b1c2d";

const env = {
  DB: {} as D1Database,
  CONTENT_CREATE_RATE_LIMITER: countingRateLimiter(Infinity),
} as never;

function lessonRow(id: string): LessonRow {
  return {
    id,
    slug: "a-lesson",
    owner_id: "user-1",
    title: "A lesson",
    description: null,
    thumbnail: null,
    ne: `media/lessons/${id}/${id}.ne`,
    duration: null,
    tags: null,
    author: "Ada",
    author_url: "/learn/@ada",
    status: "draft",
    published_at: null,
    created_at: 1,
    updated_at: 1,
  };
}

function createLesson(body: Record<string, unknown>, routeEnv: unknown = env) {
  return lessonsRoute.request(
    "https://nexteditor.dev/",
    { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } },
    routeEnv as never,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "user-1",
    name: "Ada",
    username: "ada",
  } as never);
  vi.mocked(insertDraftLesson).mockImplementation(async (_db, { id }) => lessonRow(id));
});

describe("lessonsRoute lesson ids", () => {
  it("creates a lesson whose media sits under its own id", async () => {
    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });

    expect(response.status).toBe(201);
    expect(insertDraftLesson).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: LESSON_ID, ne: `media/lessons/${LESSON_ID}/${LESSON_ID}.ne` }),
    );
  });

  it.each([`x/../${VICTIM_ID}`, `x%2f..%2f${VICTIM_ID}`, `..`, ""])(
    "refuses the id %j, which a browser could resolve to another lesson's media",
    async (id) => {
      const response = await createLesson({
        id,
        title: "Borrowed",
        ne: `lessons/${id}/${VICTIM_ID}.ne`,
        thumbnail: `lessons/${id}/thumb.png`,
      });

      expect(response.status).toBe(400);
      expect(insertDraftLesson).not.toHaveBeenCalled();
    },
  );

  // The upload modal reuses its lesson id on Retry, so when the first create
  // committed but its response was lost, the retry must get that draft back
  // rather than a 409 that every later Retry repeats.
  it("returns the caller's own draft when a retry reuses its id", async () => {
    vi.mocked(insertDraftLesson).mockRejectedValueOnce(
      new Error("D1_ERROR: UNIQUE constraint failed: lessons.id: SQLITE_CONSTRAINT"),
    );
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      slug: "first-attempt",
    });

    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: LESSON_ID,
      slug: "first-attempt",
    });
    expect(getOwnedLessonById).toHaveBeenCalledWith(expect.anything(), LESSON_ID, "user-1");
  });

  it("answers 409 when the lesson id is taken by a lesson the caller does not own", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(insertDraftLesson).mockRejectedValueOnce(
      new Error("D1_ERROR: UNIQUE constraint failed: lessons.id: SQLITE_CONSTRAINT"),
    );
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce(null);

    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "a lesson with this id already exists",
    });
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  // The client reads a 409 as "already uploaded", so a transient D1 failure
  // after a large upload must not answer with one.
  it("answers 500, not 409, when the insert fails for any other reason", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(insertDraftLesson).mockRejectedValueOnce(
      new Error("D1_ERROR: Network connection lost."),
    );

    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "failed to create lesson" });
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("does not route an id outside the charset to the owner-only handlers", async () => {
    const response = await lessonsRoute.request(
      `https://nexteditor.dev/x..${VICTIM_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify({ title: "Renamed" }),
        headers: { "content-type": "application/json" },
      },
      env,
    );

    expect(response.status).toBe(404);
    expect(updateLesson).not.toHaveBeenCalled();
  });
});

describe("lessonsRoute create bounds", () => {
  // One free account used to be able to create rows as fast as it could send
  // them, each up to the whole request body, in the D1 database every user shares.
  it("refuses a new lesson id longer than a UUID needs", async () => {
    const longId = "a".repeat(65);

    const refused = await createLesson({
      id: longId,
      title: "Flood",
      ne: `lessons/${longId}/a.ne`,
    });
    expect(refused.status).toBe(400);
    expect(insertDraftLesson).not.toHaveBeenCalled();

    const longest = "a".repeat(64);
    expect(
      (await createLesson({ id: longest, title: "Fine", ne: `lessons/${longest}/a.ne` })).status,
    ).toBe(201);
  });

  it("refuses media filenames longer than the client ever names them", async () => {
    const longName = `${"a".repeat(126)}.ne`;

    for (const body of [
      { ne: `lessons/${LESSON_ID}/${longName}` },
      { ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`, thumbnail: `lessons/${LESSON_ID}/${longName}` },
    ]) {
      const response = await createLesson({ id: LESSON_ID, title: "Flood", ...body });
      expect(response.status).toBe(400);
    }
    expect(insertDraftLesson).not.toHaveBeenCalled();
  });

  it("charges each create to the user's budget, and fails closed without one", async () => {
    const body = { id: LESSON_ID, title: "A lesson", ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne` };
    const limiter = countingRateLimiter(1);
    const limitedEnv = { DB: {} as D1Database, CONTENT_CREATE_RATE_LIMITER: limiter };

    expect((await createLesson(body, limitedEnv)).status).toBe(201);
    const refused = await createLesson(body, limitedEnv);
    expect(refused.status).toBe(429);
    expect(limiter.keys).toEqual(["user:user-1", "user:user-1"]);

    const refusing = { DB: {} as D1Database, CONTENT_CREATE_RATE_LIMITER: refusingRateLimiter() };
    expect((await createLesson(body, refusing)).status).toBe(429);
    expect((await createLesson(body, { DB: {} as D1Database })).status).toBe(503);
    expect(insertDraftLesson).toHaveBeenCalledTimes(1);
  });

  it("answers 403, not the 409 that means already uploaded, once the owner holds the most lessons", async () => {
    vi.mocked(insertDraftLesson).mockResolvedValueOnce(null);

    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "You can keep at most 2000 lessons; delete one to add another",
    });
  });

  it("still answers a retry of a create that landed, even at the cap", async () => {
    vi.mocked(insertDraftLesson).mockResolvedValueOnce(null);
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce(lessonRow(LESSON_ID));

    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: LESSON_ID });
  });
});

describe("lessonsRoute gallery pages", () => {
  function listPage(page: number) {
    return lessonsRoute.request(`https://nexteditor.dev/?page=${page}`, undefined, env);
  }

  it("answers each request with the page D1 holds now", async () => {
    vi.mocked(listPublishedLessons).mockResolvedValue({
      rows: [{ ...lessonRow(LESSON_ID), status: "published" }],
      nextPage: 1,
    });

    const response = await listPage(0);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      lessons: [
        expect.objectContaining({
          slug: "a-lesson",
          ne: `media/lessons/${LESSON_ID}/${LESSON_ID}.ne`,
        }),
      ],
      nextPage: 1,
    });
    expect(listPublishedLessons).toHaveBeenCalledWith(expect.anything(), 0, 12);
  });

  it("answers a page past the end with an empty page", async () => {
    vi.mocked(listPublishedLessons).mockResolvedValue({ rows: [], nextPage: null });

    const response = await listPage(500);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ lessons: [], nextPage: null });
  });
});

describe("lessonsRoute delete", () => {
  function createBucket() {
    return {
      list: vi.fn<
        () => Promise<{ objects: { key: string }[]; truncated?: boolean; cursor?: string }>
      >(async () => ({
        objects: [{ key: `lessons/${LESSON_ID}/${LESSON_ID}.ne` }],
      })),
      delete: vi.fn<() => Promise<void>>(async () => undefined),
    };
  }

  function deleteRequest(bucket: ReturnType<typeof createBucket>) {
    return lessonsRoute.request(`https://nexteditor.dev/${LESSON_ID}`, { method: "DELETE" }, {
      DB: {} as D1Database,
      BUCKET: bucket as unknown as R2Bucket,
    } as never);
  }

  // deleteLesson matches only the caller's own row, so a false answer is the
  // 404, and another owner's media prefix must never be emptied.
  it("answers 404 and deletes no media for a lesson the caller does not own", async () => {
    vi.mocked(deleteLesson).mockResolvedValue(false);
    const bucket = createBucket();

    const response = await deleteRequest(bucket);

    expect(response.status).toBe(404);
    expect(deleteLesson).toHaveBeenCalledWith(expect.anything(), LESSON_ID, "user-1");
    expect(bucket.list).not.toHaveBeenCalled();
    expect(bucket.delete).not.toHaveBeenCalled();
  });

  it("deletes the row and then the lesson's media", async () => {
    vi.mocked(deleteLesson).mockResolvedValue(true);
    const bucket = createBucket();

    const response = await deleteRequest(bucket);

    expect(response.status).toBe(200);
    expect(deleteLesson).toHaveBeenCalledWith(expect.anything(), LESSON_ID, "user-1");
    expect(bucket.list).toHaveBeenCalledWith({
      prefix: `lessons/${LESSON_ID}/`,
      cursor: undefined,
      limit: 1000,
    });
    expect(bucket.delete).toHaveBeenCalledWith([`lessons/${LESSON_ID}/${LESSON_ID}.ne`]);
    expect(getOwnedLessonById).not.toHaveBeenCalled();
    // The media no longer counts against the owner's storage quota.
    expect(forgetMediaObjectsUnder).toHaveBeenCalledWith(
      expect.anything(),
      `lessons/${LESSON_ID}/`,
      "user-1",
    );
  });

  // Media removed first and a row that then failed to delete left a lesson,
  // possibly published, whose recording 404s for every viewer.
  it("forgets a replaced thumbnail's storage once it is deleted", async () => {
    const bucket = createBucket();
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      thumbnail: `media/lessons/${LESSON_ID}/${LESSON_ID}-thumbnail-1.webp`,
    });
    vi.mocked(updateLesson).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      thumbnail: `media/lessons/${LESSON_ID}/${LESSON_ID}-thumbnail-2.webp`,
    });

    const response = await lessonsRoute.request(
      `https://nexteditor.dev/${LESSON_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify({ thumbnail: `lessons/${LESSON_ID}/${LESSON_ID}-thumbnail-2.webp` }),
        headers: { "content-type": "application/json" },
      },
      { DB: {} as D1Database, BUCKET: bucket as unknown as R2Bucket } as never,
    );

    expect(response.status).toBe(200);
    const previousKey = `lessons/${LESSON_ID}/${LESSON_ID}-thumbnail-1.webp`;
    expect(bucket.delete).toHaveBeenCalledWith(previousKey);
    expect(forgetMediaObject).toHaveBeenCalledWith(expect.anything(), previousKey, "user-1");
  });

  it("deletes every page of the lesson's media, not just the first", async () => {
    vi.mocked(deleteLesson).mockResolvedValue(true);
    const bucket = createBucket();
    bucket.list
      .mockResolvedValueOnce({
        objects: [{ key: `lessons/${LESSON_ID}/a.ne` }],
        truncated: true,
        cursor: "page-2",
      } as never)
      .mockResolvedValueOnce({
        objects: [{ key: `lessons/${LESSON_ID}/b.ogg` }],
        truncated: false,
      } as never);

    const response = await deleteRequest(bucket);

    expect(response.status).toBe(200);
    expect(bucket.list).toHaveBeenNthCalledWith(2, {
      prefix: `lessons/${LESSON_ID}/`,
      cursor: "page-2",
      limit: 1000,
    });
    expect(bucket.delete).toHaveBeenNthCalledWith(1, [`lessons/${LESSON_ID}/a.ne`]);
    expect(bucket.delete).toHaveBeenNthCalledWith(2, [`lessons/${LESSON_ID}/b.ogg`]);
  });

  it("never deletes a replaced thumbnail that sits outside the lesson's own folder", async () => {
    // A row written before thumbnails were held to the lesson's own uploads
    // may name another lesson's key.
    const bucket = createBucket();
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      thumbnail: `media/lessons/${VICTIM_ID}/${VICTIM_ID}-thumbnail.png`,
    });
    vi.mocked(updateLesson).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      thumbnail: `media/lessons/${LESSON_ID}/${LESSON_ID}-thumbnail-2.webp`,
    });

    const response = await lessonsRoute.request(
      `https://nexteditor.dev/${LESSON_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify({ thumbnail: `lessons/${LESSON_ID}/${LESSON_ID}-thumbnail-2.webp` }),
        headers: { "content-type": "application/json" },
      },
      { DB: {} as D1Database, BUCKET: bucket as unknown as R2Bucket } as never,
    );

    expect(response.status).toBe(200);
    expect(bucket.delete).not.toHaveBeenCalled();
    expect(forgetMediaObject).not.toHaveBeenCalled();
  });

  it("keeps the media when the row could not be deleted", async () => {
    vi.mocked(deleteLesson).mockRejectedValue(new Error("D1_ERROR: network connection lost"));
    const bucket = createBucket();

    const response = await deleteRequest(bucket);

    expect(response.status).toBe(500);
    expect(bucket.delete).not.toHaveBeenCalled();
  });
});

describe("lessonsRoute text limits", () => {
  // Lesson text is served in every gallery page, search result and author
  // profile, and the edge render copies the title seven times and the
  // description five times into each page, so none of it may be unbounded.
  it.each([
    ["title", { title: "t".repeat(201) }],
    ["description", { description: "d".repeat(10_001) }],
    ["tag count", { tags: Array.from({ length: 31 }, (_, index) => `tag-${index}`) }],
    ["tag length", { tags: ["t".repeat(51)] }],
    ["duration", { duration: "9".repeat(33) }],
  ])("refuses a lesson whose %s is over its limit", async (_field, overLimit) => {
    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
      ...overLimit,
    });

    expect(response.status).toBe(400);
    expect(insertDraftLesson).not.toHaveBeenCalled();
  });

  it("accepts text at the limits", async () => {
    const response = await createLesson({
      id: LESSON_ID,
      title: "t".repeat(200),
      description: "d".repeat(10_000),
      tags: Array.from({ length: 30 }, () => "t".repeat(50)),
      duration: "9".repeat(32),
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });

    expect(response.status).toBe(201);
  });

  it("refuses an edit that would put the description over its limit", async () => {
    const response = await lessonsRoute.request(
      `https://nexteditor.dev/${LESSON_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify({ description: "d".repeat(10_001) }),
        headers: { "content-type": "application/json" },
      },
      env,
    );

    expect(response.status).toBe(400);
    expect(updateLesson).not.toHaveBeenCalled();
  });

  // The body is read under a byte ceiling before it is parsed, so a client
  // cannot make the Worker buffer and JSON.parse an arbitrarily large body.
  it("refuses a create body over the request ceiling", async () => {
    const response = await createLesson({
      id: LESSON_ID,
      title: "A lesson",
      ne: `lessons/${LESSON_ID}/${LESSON_ID}.ne`,
      padding: "x".repeat(128 * 1024),
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "request body is too large" });
    expect(insertDraftLesson).not.toHaveBeenCalled();
  });

  it("refuses an edit whose declared length is over the request ceiling", async () => {
    const response = await lessonsRoute.request(
      `https://nexteditor.dev/${LESSON_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify({ title: "A lesson" }),
        headers: { "content-type": "application/json", "content-length": String(128 * 1024 + 1) },
      },
      env,
    );

    expect(response.status).toBe(413);
    expect(updateLesson).not.toHaveBeenCalled();
  });
});

describe("lessonsRoute duration edits", () => {
  function patchLesson(body: Record<string, unknown>) {
    return lessonsRoute.request(
      `https://nexteditor.dev/${LESSON_ID}`,
      {
        method: "PATCH",
        body: JSON.stringify(body),
        headers: { "content-type": "application/json" },
      },
      env,
    );
  }

  it.each(["0:07", "4:12", "75:03", "1:02:03"])("sets a duration of %s", async (duration) => {
    vi.mocked(updateLesson).mockResolvedValueOnce({ ...lessonRow(LESSON_ID), duration });

    const response = await patchLesson({ duration });

    expect(response.status).toBe(200);
    expect(updateLesson).toHaveBeenCalledWith(expect.anything(), LESSON_ID, "user-1", {
      duration,
    });
    expect(await response.json()).toMatchObject({ duration });
  });

  it.each([
    ["not text", 252],
    ["empty", ""],
    ["seconds past 59", "4:60"],
    ["one seconds digit", "4:2"],
    ["words", "about 4 minutes"],
    ["too long", "99999:00"],
    ["a trailing line", "4:12\n"],
  ])("refuses a duration that is %s", async (_, duration) => {
    const response = await patchLesson({ duration });

    expect(response.status).toBe(400);
    expect(updateLesson).not.toHaveBeenCalled();
  });

  it("answers 404 when the lesson is someone else's", async () => {
    // updateLesson scopes its UPDATE to the owner, so a non-owner matches no row.
    vi.mocked(updateLesson).mockResolvedValueOnce(null);

    const response = await patchLesson({ duration: "4:12" });

    expect(response.status).toBe(404);
  });

  it("requires a signed-in user", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null as never);

    const response = await patchLesson({ duration: "4:12" });

    expect(response.status).toBe(401);
    expect(updateLesson).not.toHaveBeenCalled();
  });
});

describe("lessonsRoute route order", () => {
  // "/mine" and "/:slug" both match /mine; Hono picks the one registered first.
  it("routes /mine to the owner's library, not the slug lookup", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);

    const response = await lessonsRoute.request("https://nexteditor.dev/mine", undefined, env);

    expect(response.status).toBe(401);
  });
});

describe("lessonsRoute GET /mine/:id", () => {
  it("requires a signed-in user", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);

    const response = await lessonsRoute.request(
      `https://nexteditor.dev/mine/${LESSON_ID}`,
      undefined,
      env,
    );

    expect(response.status).toBe(401);
    expect(getOwnedLessonById).not.toHaveBeenCalled();
  });

  it("returns the owner's draft lesson", async () => {
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      status: "draft",
      published_at: null,
    });

    const response = await lessonsRoute.request(
      `https://nexteditor.dev/mine/${LESSON_ID}`,
      undefined,
      env,
    );

    expect(response.status).toBe(200);
    expect(getOwnedLessonById).toHaveBeenCalledWith(expect.anything(), LESSON_ID, "user-1");
    expect(await response.json()).toMatchObject({
      id: LESSON_ID,
      status: "draft",
      ne: `media/lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });
  });

  it("returns the owner's published lesson", async () => {
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      status: "published",
      published_at: 123456,
    });

    const response = await lessonsRoute.request(
      `https://nexteditor.dev/mine/${LESSON_ID}`,
      undefined,
      env,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: LESSON_ID,
      status: "published",
      publishedAt: 123456,
    });
  });

  it("answers 404 when the lesson belongs to someone else or does not exist", async () => {
    vi.mocked(getOwnedLessonById).mockResolvedValueOnce(null);

    const response = await lessonsRoute.request(
      `https://nexteditor.dev/mine/${VICTIM_ID}`,
      undefined,
      env,
    );

    expect(response.status).toBe(404);
    expect(getOwnedLessonById).toHaveBeenCalledWith(expect.anything(), VICTIM_ID, "user-1");
  });
});

describe("lessonsRoute GET /mine/by-slug/:slug", () => {
  it("requires a signed-in user", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);

    const response = await lessonsRoute.request(
      "https://nexteditor.dev/mine/by-slug/my-draft",
      undefined,
      env,
    );

    expect(response.status).toBe(401);
    expect(getOwnedLessonBySlug).not.toHaveBeenCalled();
  });

  it("returns the owner's draft lesson with private no-store caching", async () => {
    vi.mocked(getOwnedLessonBySlug).mockResolvedValueOnce({
      ...lessonRow(LESSON_ID),
      slug: "my-draft",
      status: "draft",
      published_at: null,
    });

    const response = await lessonsRoute.request(
      "https://nexteditor.dev/mine/by-slug/my-draft",
      undefined,
      env,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(getOwnedLessonBySlug).toHaveBeenCalledWith(expect.anything(), "my-draft", "user-1");
    expect(await response.json()).toMatchObject({
      id: LESSON_ID,
      slug: "my-draft",
      status: "draft",
      authorUrl: "/learn/@ada",
      ne: `media/lessons/${LESSON_ID}/${LESSON_ID}.ne`,
    });
  });

  it("answers 404 when the slug belongs to someone else or does not exist", async () => {
    vi.mocked(getOwnedLessonBySlug).mockResolvedValueOnce(null);

    const response = await lessonsRoute.request(
      "https://nexteditor.dev/mine/by-slug/victim-draft",
      undefined,
      env,
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(getOwnedLessonBySlug).toHaveBeenCalledWith(expect.anything(), "victim-draft", "user-1");
  });
});
