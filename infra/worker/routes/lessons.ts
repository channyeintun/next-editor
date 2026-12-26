import { Hono } from "hono";
import type { Env } from "../env";
import { readJsonWithLimit } from "../httpBody";
import { forgetMediaObject, forgetMediaObjectsUnder } from "../../db/mediaObjects";
import {
  deleteLesson,
  getOwnedLessonById,
  getOwnedLessonBySlug,
  insertDraftLesson,
  listOwnedLessons,
  publishLesson,
  unpublishLesson,
  updateLesson,
  type UpdateLessonParams,
} from "../../db/queries";
import {
  generateUniqueSlug,
  isSlugUniqueViolation,
  MAX_SLUG_INSERT_ATTEMPTS,
  slugifyTitle,
} from "../../db/slug";
import { MAX_LESSONS_PER_OWNER } from "../../db/ownerLimits";
import { isUniqueViolation } from "../../db/uniqueViolation";
import { lessonRowToOwnedLesson } from "../../db/types";
import { requireUser } from "../auth/requireUser";
import { DEFAULT_THUMBNAIL_PATH } from "../../lessons/defaultThumbnail";
import { metadataTextError } from "../../lessons/metadataLimits";
import {
  catalogPageParam,
  findPublishedLessonBySlug,
  readPublishedLessonsPage,
} from "../lessonCatalog";
import { isNewLessonId, LESSON_ID_PATTERN } from "../lessonIds";
import { isLessonMediaFilename } from "../lessonMediaFiles";
import { chargeUserWriteBudget } from "../rateLimit";

// Well above the largest lesson metadata metadataLimits.ts allows (a
// 10,000-character description is at most ~60 KB of JSON).
const MAX_LESSON_REQUEST_BYTES = 128 * 1024;

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is string => typeof item === "string");
}

// The client sends the raw R2 key it just uploaded to (e.g.
// "lessons/<id>/<id>.ne", from POST /api/uploads/:id/media/:filename's
// response) — but that key is only actually servable at /media/<key> (see
// routes/media.ts), not at the bare key path. tube's resolveThumb()/
// LessonDetail always do `/${lesson.ne}` (matching the static seed
// manifest's convention, where seed files really do live at the site root),
// so the value stored here must already include the "media/" prefix or the
// resulting URL 404s straight to the SPA shell instead of the real bytes.
function toMediaPath(rawUploadPath: string): string {
  return `media/${rawUploadPath}`;
}

// The default thumbnail is a static asset at the site root (public/default-thumbnail.webp),
// not something the client uploaded to R2 — so unlike every other `thumbnail` value, it must
// NOT get the "media/" prefix above, or it'd 404 looking for R2 bytes that don't exist.
function toStoredThumbnailPath(rawThumbnail: string): string {
  return rawThumbnail === DEFAULT_THUMBNAIL_PATH
    ? DEFAULT_THUMBNAIL_PATH
    : toMediaPath(rawThumbnail);
}

// The upload route enforces ownership when the bytes are written, but nothing
// used to link the `ne`/`thumbnail` value stored on the lesson row back to
// that check — a signed-in user could point their lesson at another lesson's
// public media key. Require the value to sit under this lesson's own upload
// prefix with an uploadable filename.
function isOwnUploadPath(value: string, lessonId: string): boolean {
  const prefix = `lessons/${lessonId}/`;
  return value.startsWith(prefix) && isLessonMediaFilename(value.slice(prefix.length));
}

// The display length formatDuration (infra/client/upload/uploadLesson.ts)
// writes: "m:ss", where the minutes run past 59 ("75:03"). "h:mm:ss" is also
// taken, so a tool that writes hours is not refused. An edit is held to that
// shape because the gallery shows the text as it is.
const LESSON_DURATION_RE = /^(?:\d{1,4}:[0-5]\d|\d{1,3}:[0-5]\d:[0-5]\d)$/;

// A lesson holds a handful of objects; the per-owner object quota
// (infra/db/ownerLimits.ts) bounds the rest. Past this many pages the cleanup
// stops and says so rather than looping without end.
const MEDIA_DELETE_PAGE_SIZE = 1000;
const MAX_MEDIA_DELETE_PAGES = 50;

/** Delete every object under a lesson's R2 folder, a listing page at a time. */
async function deleteLessonMedia(bucket: R2Bucket, lessonId: string): Promise<void> {
  const prefix = `lessons/${lessonId}/`;
  let cursor: string | undefined;
  for (let page = 0; page < MAX_MEDIA_DELETE_PAGES; page++) {
    const listed = await bucket.list({ prefix, cursor, limit: MEDIA_DELETE_PAGE_SIZE });
    if (listed.objects.length > 0) {
      await bucket.delete(listed.objects.map((object) => object.key));
    }
    if (!listed.truncated) return;
    cursor = listed.cursor;
  }
  throw new Error("lesson media cleanup page limit exceeded");
}

// Mounted at /api/lessons in worker/index.ts. GET routes are public and
// published-only — draft rows never reach the public gallery (see
// docs/cloudflare-architecture.md). Everything else requires the signed-in
// owner (requireUser + an owner_id match enforced in the query itself).
export const lessonsRoute = new Hono<{ Bindings: Env }>();

lessonsRoute.get("/", async (c) => {
  const page = catalogPageParam(c.req.query("page"));
  if (page === null) {
    return c.json({ error: "invalid page" }, 400);
  }

  // Read from D1 on every request, like the other public catalog reads (see
  // cache.ts), so a publish or unpublish shows up immediately.
  return c.json(await readPublishedLessonsPage(c.env, page));
});

interface CreateLessonBody {
  id?: unknown;
  title?: unknown;
  description?: unknown;
  tags?: unknown;
  duration?: unknown;
  ne?: unknown;
  thumbnail?: unknown;
}

lessonsRoute.post("/", requireUser, async (c) => {
  const user = c.get("user");
  const limited = await chargeUserWriteBudget(
    c,
    c.env.CONTENT_CREATE_RATE_LIMITER,
    user.id,
    "Lesson creation",
  );
  if (limited) return limited;

  const read = await readJsonWithLimit(c.req.raw, MAX_LESSON_REQUEST_BYTES);
  if (read.status === "too-large") {
    return c.json({ error: "request body is too large" }, 413);
  }
  const body = read.status === "ok" ? (read.value as CreateLessonBody | null) : null;
  if (!body || !isNewLessonId(body.id)) {
    return c.json({ error: "a lesson id is required" }, 400);
  }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return c.json({ error: "title is required" }, 400);
  }
  if (typeof body.ne !== "string" || !body.ne) {
    return c.json({ error: "ne is required" }, 400);
  }
  if (!isOwnUploadPath(body.ne, body.id)) {
    return c.json({ error: "ne must be a media path uploaded for this lesson" }, 400);
  }
  if (
    typeof body.thumbnail === "string" &&
    body.thumbnail !== DEFAULT_THUMBNAIL_PATH &&
    !isOwnUploadPath(body.thumbnail, body.id)
  ) {
    return c.json({ error: "thumbnail must be a media path uploaded for this lesson" }, 400);
  }
  const description = typeof body.description === "string" ? body.description : null;
  const duration = typeof body.duration === "string" ? body.duration : null;
  const tags = asStringArray(body.tags);
  const textError = metadataTextError({ title, description, tags, duration });
  if (textError) {
    return c.json({ error: textError }, 400);
  }

  for (let attempt = 1; ; attempt++) {
    const slug = await generateUniqueSlug(c.env.DB, "lessons", slugifyTitle(title, "lesson"));
    try {
      const row = await insertDraftLesson(c.env.DB, {
        id: body.id,
        slug,
        ownerId: user.id,
        title,
        description,
        thumbnail:
          typeof body.thumbnail === "string" ? toStoredThumbnailPath(body.thumbnail) : null,
        ne: toMediaPath(body.ne),
        duration,
        tags,
        author: user.name,
        authorUrl: `/learn/@${user.username}`,
      });
      if (row) return c.json(lessonRowToOwnedLesson(row), 201);
      // The owner already holds MAX_LESSONS_PER_OWNER lessons. A retry of a
      // create that landed is still answered with its row, as below. Not a
      // 409: the upload modal reads that as "already uploaded".
      const existing = await getOwnedLessonById(c.env.DB, body.id, user.id);
      if (existing) return c.json(lessonRowToOwnedLesson(existing), 200);
      return c.json(
        {
          error: `You can keep at most ${MAX_LESSONS_PER_OWNER} lessons; delete one to add another`,
        },
        403,
      );
    } catch (error) {
      // Two concurrent creates with the same title both passed
      // generateUniqueSlug's read and raced to INSERT — retry picks the next
      // suffix (D1 serializes writes, so the retry's read sees the winner).
      if (isSlugUniqueViolation(error, "lessons")) {
        if (attempt >= MAX_SLUG_INSERT_ATTEMPTS) {
          console.error("Failed to insert draft lesson after slug retries", error);
          return c.json({ error: "failed to create lesson" }, 500);
        }
        continue;
      }
      // `id` (the primary key) already exists. The upload modal reuses its id on
      // Retry, so when an earlier attempt's insert committed but its response
      // was lost, the row is this caller's own draft: return it, as that attempt
      // would have. It keeps the first attempt's metadata, which the author can
      // still rename. A row someone else owns (a vanishingly unlikely UUID
      // collision) stays a 409 and is never shown.
      if (isUniqueViolation(error, "lessons.id")) {
        const existing = await getOwnedLessonById(c.env.DB, body.id, user.id);
        if (existing) {
          return c.json(lessonRowToOwnedLesson(existing), 200);
        }
        console.error("Draft lesson id already exists", error);
        return c.json({ error: "a lesson with this id already exists" }, 409);
      }
      // Anything else (D1 unreachable or overloaded, say) is a server error
      // the client can retry as-is; a 409 would tell it the upload is a duplicate.
      console.error("Failed to insert draft lesson", error);
      return c.json({ error: "failed to create lesson" }, 500);
    }
  }
});

lessonsRoute.patch(`/:id{${LESSON_ID_PATTERN}}`, requireUser, async (c) => {
  const user = c.get("user");

  const read = await readJsonWithLimit(c.req.raw, MAX_LESSON_REQUEST_BYTES);
  if (read.status === "too-large") {
    return c.json({ error: "request body is too large" }, 413);
  }
  const body = read.status === "ok" ? (read.value as CreateLessonBody | null) : null;
  if (!body) {
    return c.json({ error: "invalid body" }, 400);
  }

  const id = c.req.param("id");
  const updateParams: UpdateLessonParams = {};
  if (typeof body.title === "string") {
    const trimmed = body.title.trim();
    if (!trimmed) {
      return c.json({ error: "title cannot be empty" }, 400);
    }
    updateParams.title = trimmed;
  }
  if (typeof body.description === "string") {
    updateParams.description = body.description;
  }
  const tags = asStringArray(body.tags);
  if (tags !== null) {
    updateParams.tags = tags;
  }
  if (typeof body.thumbnail === "string") {
    if (body.thumbnail !== DEFAULT_THUMBNAIL_PATH && !isOwnUploadPath(body.thumbnail, id)) {
      return c.json({ error: "thumbnail must be a media path uploaded for this lesson" }, 400);
    }
    updateParams.thumbnail = toStoredThumbnailPath(body.thumbnail);
  }
  if (body.duration !== undefined) {
    if (typeof body.duration !== "string" || !LESSON_DURATION_RE.test(body.duration)) {
      return c.json({ error: "duration must be m:ss or h:mm:ss" }, 400);
    }
    updateParams.duration = body.duration;
  }
  const textError = metadataTextError(updateParams);
  if (textError) {
    return c.json({ error: textError }, 400);
  }

  // Grabbed before the write because updateLesson's RETURNING reflects the
  // post-update row — the old value would otherwise already be gone by the
  // time we know whether the thumbnail actually changed.
  const previousThumbnail =
    updateParams.thumbnail !== undefined
      ? (await getOwnedLessonById(c.env.DB, id, user.id))?.thumbnail
      : null;

  const row = await updateLesson(c.env.DB, id, user.id, updateParams);
  // Deliberately the same 404 whether the lesson doesn't exist or exists but
  // belongs to someone else — doesn't leak existence to a non-owner.
  if (!row) {
    return c.json({ error: "not found" }, 404);
  }

  // Only a key under this lesson's own folder is ever deleted: a row written
  // before thumbnails were held to isOwnUploadPath may name another lesson's.
  const previousKey = previousThumbnail?.replace(/^media\//, "") ?? null;
  if (
    previousThumbnail &&
    previousKey &&
    previousThumbnail !== row.thumbnail &&
    previousThumbnail !== DEFAULT_THUMBNAIL_PATH &&
    isOwnUploadPath(previousKey, id)
  ) {
    // updateLessonThumbnail() (infra/client/library/myLessonsApi.ts) always
    // uploads the replacement to a fresh R2 key (timestamped, to dodge CDN
    // caching of the old bytes) rather than overwriting the old one in
    // place, so the superseded object is now orphaned — clean it up here.
    // Best-effort, same reasoning as the delete-lesson cleanup below: an
    // orphaned R2 object is a minor storage cost, not a correctness problem.
    try {
      await c.env.BUCKET.delete(previousKey);
      await forgetMediaObject(c.env.DB, previousKey, user.id);
    } catch (error) {
      console.error("Failed to delete superseded thumbnail", { lessonId: id }, error);
    }
  }

  return c.json(lessonRowToOwnedLesson(row));
});

lessonsRoute.post(`/:id{${LESSON_ID_PATTERN}}/publish`, requireUser, async (c) => {
  const user = c.get("user");

  const row = await publishLesson(c.env.DB, c.req.param("id"), user.id);
  if (!row) {
    return c.json({ error: "not found" }, 404);
  }
  return c.json(lessonRowToOwnedLesson(row));
});

lessonsRoute.post(`/:id{${LESSON_ID_PATTERN}}/unpublish`, requireUser, async (c) => {
  const user = c.get("user");

  const row = await unpublishLesson(c.env.DB, c.req.param("id"), user.id);
  if (!row) {
    return c.json({ error: "not found" }, 404);
  }
  return c.json(lessonRowToOwnedLesson(row));
});

lessonsRoute.delete(`/:id{${LESSON_ID_PATTERN}}`, requireUser, async (c) => {
  const user = c.get("user");

  const id = c.req.param("id");
  // deleteLesson only matches the caller's own row, so its answer is the owner
  // check: an unknown id or someone else's lesson deletes nothing and gets a
  // 404, and never reaches the media cleanup below.
  if (!(await deleteLesson(c.env.DB, id, user.id))) {
    return c.json({ error: "not found" }, 404);
  }

  // The row goes first. If this cleanup fails the cost is orphaned R2 objects;
  // in the other order a failed row delete left a live lesson, possibly
  // published, whose media 404s for every viewer. Best-effort, and nothing
  // sweeps what it misses.
  try {
    await deleteLessonMedia(c.env.BUCKET, id);
    // What the lesson's media counted against its owner's storage quota.
    await forgetMediaObjectsUnder(c.env.DB, `lessons/${id}/`, user.id);
  } catch (error) {
    console.error("Failed to clean up R2 objects", { lessonId: id }, error);
  }

  return c.json({ success: true });
});

// All of the signed-in owner's lessons (draft + published) — backs "My
// Library". Must be registered before the catch-all "/:slug" GET below (see
// the comment there).
lessonsRoute.get("/mine", requireUser, async (c) => {
  const user = c.get("user");

  const rows = await listOwnedLessons(c.env.DB, user.id);
  return c.json({ lessons: rows.map(lessonRowToOwnedLesson) });
});

// Single owned lesson (draft or published) by slug — lets the signed-in owner
// play and review their own draft lesson at /learn/:slug while keeping the
// public /:slug route below published-only. Returns 404 for unknown slugs and
// for lessons owned by someone else.
lessonsRoute.get("/mine/by-slug/:slug", requireUser, async (c) => {
  const user = c.get("user");

  const row = await getOwnedLessonBySlug(c.env.DB, c.req.param("slug"), user.id);
  if (!row) {
    return c.json({ error: "not found" }, 404, { "Cache-Control": "private, no-store" });
  }
  return c.json(lessonRowToOwnedLesson(row), 200, { "Cache-Control": "private, no-store" });
});

// Single owned lesson (draft or published) by id — backs owner-only flows
// such as video export. Returns 404 for unknown ids and for lessons owned by
// someone else so non-owners cannot probe or access another user's lesson.
lessonsRoute.get(`/mine/:id{${LESSON_ID_PATTERN}}`, requireUser, async (c) => {
  const user = c.get("user");

  const row = await getOwnedLessonById(c.env.DB, c.req.param("id"), user.id);
  if (!row) {
    return c.json({ error: "not found" }, 404);
  }
  return c.json(lessonRowToOwnedLesson(row));
});

// Registered last: Hono dispatches in registration order, so a "/:slug" GET
// above "/mine" would answer /api/lessons/mine itself. (db/slug.ts never gives
// a row the slug "mine" for the same reason.)
lessonsRoute.get("/:slug", async (c) => {
  const lesson = await findPublishedLessonBySlug(c.env, c.req.param("slug"));
  if (!lesson) {
    return c.json({ error: "not found" }, 404);
  }
  return c.json(lesson);
});
