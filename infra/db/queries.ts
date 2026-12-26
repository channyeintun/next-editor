import { firstFreeCandidate } from "./firstFreeCandidate";
import { MAX_LESSONS_PER_OWNER, MAX_LIVE_SESSIONS_PER_USER } from "./ownerLimits";
import type { LessonRow, SessionRow, UserRow } from "./types";
import { isUniqueViolation } from "./uniqueViolation";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/**
 * The LIKE pattern (used with `ESCAPE '\'`) that matches text containing `q`
 * anywhere. LIKE metacharacters in the user's text — `%`, `_` and `\` — are
 * escaped so they match literally instead of acting as wildcards. Every search
 * query (lessons, users, playlists) builds its pattern here.
 */
export function containsLikePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

export interface UpsertUserParams {
  googleSub: string;
  email: string;
  /** Whether Google verified `email`. An unverified address is never stored. */
  emailVerified: boolean;
  name: string | null;
  avatarUrl: string | null;
}

export type UpsertUserResult =
  | { status: "ok"; user: UserRow }
  /** A new Google identity whose address another account already holds. */
  | { status: "email-in-use" }
  /** A new Google identity whose address Google has not verified. */
  | { status: "email-unverified" };

/**
 * The shape of every username issued or chosen today: 3-32 characters of
 * lowercase letters, digits and hyphens, with no hyphen at either end.
 * generateUniqueUsername below only produces it, and PATCH /api/auth/username
 * only accepts it.
 *
 * Accounts from before 2026-09-23 may hold a name outside it: shorter or longer
 * (the generator had no length bound, and renames once allowed one character),
 * or, from 0002's backfill, other characters of the Google display name. They
 * are kept on purpose. Lookups are exact matches, so those profiles and author
 * links work, and renaming them would break links people have shared; their
 * owners can rename into this shape from their profile. Backfilled names
 * holding '/', '\', '?', '#' or an ASCII percent-escape, which broke their
 * /learn/@ URL, were rewritten by migration 0014_reachable_usernames.sql.
 */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

// Leaves room for the longest suffix generateUniqueUsername appends (a hyphen
// and 8 random hex characters) within USERNAME_PATTERN's 32.
const MAX_USERNAME_BASE_CHARS = 23;

function slugifyUsername(base: string): string {
  const slug = base
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_USERNAME_BASE_CHARS)
    .replace(/^-+|-+$/g, "");
  return slug || "user";
}

// Bounds the probe, as MAX_SLUG_SUFFIX_PROBES does in slug.ts: every name with
// no ASCII alphanumerics (a display name written entirely in Burmese, Chinese,
// Cyrillic, Arabic…) slugifies to the same "user" base, so without a ceiling
// each new member of that cohort would grow the lookup with the series, past
// D1's 100 bound parameters, inside a single OAuth-callback invocation.
const MAX_USERNAME_SUFFIX_PROBES = 50;

// Generates a username unique against the DB by appending -1, -2, ... on
// collision. Only called once per user, at creation — see updateUsername
// below for renames (which also has to keep the lesson author_url cascade
// in sync, unlike this initial assignment).
async function generateUniqueUsername(db: D1Database, base: string): Promise<string> {
  const slug = slugifyUsername(base);
  const candidates: string[] = [];
  for (let suffix = 0; suffix <= MAX_USERNAME_SUFFIX_PROBES; suffix++) {
    const candidate = suffix === 0 ? slug : `${slug}-${suffix}`;
    // A one- or two-letter name ("Jo") is too short on its own; it starts at "-1".
    if (USERNAME_PATTERN.test(candidate)) candidates.push(candidate);
  }
  // Past the ceiling, stop probing and take a random suffix. The caller's
  // INSERT retry still covers the (vanishingly unlikely) collision.
  return (
    (await firstFreeCandidate(db, "users.username", candidates)) ??
    `${slug}-${crypto.randomUUID().slice(0, 8)}`
  );
}

// Bounds the retry loop below: a persistent, unrelated failure should surface
// as an error rather than spin forever.
const MAX_USERNAME_INSERT_ATTEMPTS = 5;

// A returning user's profile refresh, or null when no account has this
// google_sub. The address is profile data but lives in the UNIQUE users.email,
// and Google does not promise an address stays with one account (sub): it is
// refreshed only to one Google verified and no other account holds. Otherwise
// the account keeps its stored address and the sign-in still succeeds, since
// accounts are keyed on google_sub.
async function refreshGoogleProfile(
  db: D1Database,
  params: UpsertUserParams,
): Promise<UserRow | null> {
  const refresh = (email: string | null) =>
    db
      .prepare(
        `UPDATE users SET email = COALESCE(?, email), name = ?, avatar_url = ?
         WHERE google_sub = ?
         RETURNING *`,
      )
      .bind(email, params.name, params.avatarUrl, params.googleSub)
      .first<UserRow>();
  try {
    return await refresh(params.emailVerified ? params.email : null);
  } catch (error) {
    if (!isUniqueViolation(error, "users.email")) throw error;
    return refresh(null);
  }
}

// Keyed on google_sub (stable across logins); email/name/avatar refresh on
// every sign-in so profile changes on the Google side propagate here (the
// email only as refreshGoogleProfile allows).
// username is only assigned here on first sign-in, never touched again by
// this function afterward — see updateUsername for user-initiated renames.
// The refresh runs first, as one UPDATE ... RETURNING, so a returning user
// costs one round trip; only when it matches no row does the INSERT path run
// (unlike a single INSERT ... ON CONFLICT, that path needs a new user's
// username looked up for uniqueness before the row exists).
//
// A new account takes the address into the UNIQUE users.email, so it must be
// one Google verified (otherwise anyone could claim someone else's address
// before they sign up) and one no other account holds. Either refusal is a
// result the route answers with a 4xx, never a thrown error.
export async function upsertUserByGoogleSub(
  db: D1Database,
  params: UpsertUserParams,
): Promise<UpsertUserResult> {
  const existing = await refreshGoogleProfile(db, params);
  if (existing) return { status: "ok", user: existing };
  if (!params.emailVerified) return { status: "email-unverified" };

  const base = params.name ?? params.email.split("@")[0];
  for (let attempt = 1; ; attempt++) {
    const username = await generateUniqueUsername(db, base);
    try {
      const row = await db
        .prepare(
          `INSERT INTO users (id, google_sub, email, name, avatar_url, username, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           RETURNING *`,
        )
        .bind(
          crypto.randomUUID(),
          params.googleSub,
          params.email,
          params.name,
          params.avatarUrl,
          username,
          Date.now(),
        )
        .first<UserRow>();
      if (!row) {
        throw new Error("upsertUserByGoogleSub: INSERT ... RETURNING produced no row");
      }
      return { status: "ok", user: row };
    } catch (error) {
      // Two concurrent first-sign-ins for the same brand-new google_sub (e.g.
      // the OAuth callback opened in two tabs) both find no row to UPDATE above
      // and race to INSERT; the loser hits the UNIQUE(google_sub) constraint. The
      // winner's row is what should be returned either way.
      const row = await db
        .prepare("SELECT * FROM users WHERE google_sub = ?")
        .bind(params.googleSub)
        .first<UserRow>();
      if (row) return { status: "ok", user: row };

      // Another account (a different google_sub) holds this address.
      if (isUniqueViolation(error, "users.email")) return { status: "email-in-use" };

      // Not a google_sub race: two concurrent brand-new sign-ins independently
      // generated the same username between generateUniqueUsername's read and
      // this INSERT. D1 serializes writes, so a retry's SELECT will see the
      // winner's row and pick the next suffix instead of colliding again.
      if (!isUniqueViolation(error, "users.username") || attempt >= MAX_USERNAME_INSERT_ATTEMPTS) {
        throw error;
      }
    }
  }
}

export interface CreateSessionOptions {
  /**
   * The session the signing-in browser held until now, whoever it belonged
   * to. Its cookie is about to be overwritten, so its row is deleted with the
   * new one's INSERT: otherwise it would stay valid until it expires, in reach
   * of anyone who copied that cookie.
   */
  replaces?: string;
}

export async function createSession(
  db: D1Database,
  userId: string,
  options: CreateSessionOptions = {},
): Promise<SessionRow> {
  const now = Date.now();
  const session: SessionRow = {
    id: crypto.randomUUID(),
    user_id: userId,
    created_at: now,
    expires_at: now + SESSION_TTL_MS,
  };
  // Opportunistic cleanup: sweep this user's own expired sessions on every new
  // sign-in so the table doesn't grow unbounded (there's no separate cron for
  // this yet), and end the oldest live ones past MAX_LIVE_SESSIONS_PER_USER, so
  // repeated sign-ins cannot pile up 30-day rows either. Bounded to this user's
  // rows only, so it stays cheap, and batched with the INSERT so sign-in pays
  // one round trip for all three.
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").bind(userId, now),
    ...(options.replaces
      ? [db.prepare("DELETE FROM sessions WHERE id = ?").bind(options.replaces)]
      : []),
    db
      .prepare("INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
      .bind(session.id, session.user_id, session.created_at, session.expires_at),
    db
      .prepare(
        `DELETE FROM sessions WHERE user_id = ?1 AND id <> ?2 AND id NOT IN (
           SELECT id FROM sessions WHERE user_id = ?1 AND id <> ?2
           ORDER BY created_at DESC, id DESC LIMIT ?3)`,
      )
      .bind(userId, session.id, MAX_LIVE_SESSIONS_PER_USER - 1),
  ]);
  return session;
}

/** A live session: the account it signs in, and when that sign-in happened. */
export interface LiveSession {
  user: UserRow;
  /** Epoch ms the session was created, i.e. when the user last proved who they are. */
  signedInAt: number;
}

// Null for a missing OR expired session — callers don't need to distinguish
// the two (both mean "not signed in").
export async function getLiveSession(
  db: D1Database,
  sessionId: string,
): Promise<LiveSession | null> {
  const row = await db
    .prepare(
      `SELECT users.*, sessions.created_at AS session_created_at FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.id = ? AND sessions.expires_at > ?`,
    )
    .bind(sessionId, Date.now())
    .first<UserRow & { session_created_at: number }>();
  if (!row) return null;
  const { session_created_at: signedInAt, ...user } = row;
  return { user, signedInAt };
}

export async function deleteSession(db: D1Database, sessionId: string): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
}

/** Signs the user out of every browser and device: all of their sessions, live or not. */
export async function deleteUserSessions(db: D1Database, userId: string): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId).run();
}

export interface ListPublishedLessonsResult {
  rows: LessonRow[];
  nextPage: number | null;
}

export async function listPublishedLessons(
  db: D1Database,
  page: number,
  pageSize = 12,
): Promise<ListPublishedLessonsResult> {
  const offset = page * pageSize;
  // An offset past the int64 range binds as a REAL and SQLite answers
  // "datatype mismatch", so a hand-crafted `?page=1e300` became a 500 rather
  // than the empty page every other out-of-range page returns.
  if (!Number.isSafeInteger(offset)) {
    return { rows: [], nextPage: null };
  }

  const result = await db
    .prepare(
      // `id` is not decoration: OFFSET paging only works when the sort is a
      // TOTAL order. `published_at` alone is not one — a backfill or a bulk
      // publish gives several rows the same millisecond, and SQLite is then
      // free to return tied rows in storage order, which can differ between
      // the query for page N and the query for page N+1 (they are separate
      // requests). A tie straddling a page boundary then lands on both pages:
      // the gallery shows one lesson twice and silently never shows another.
      `SELECT * FROM lessons WHERE status = 'published'
       ORDER BY published_at DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(pageSize + 1, offset)
    .all<LessonRow>();

  const rows = result.results ?? [];
  const hasNextPage = rows.length > pageSize;

  return {
    rows: hasNextPage ? rows.slice(0, pageSize) : rows,
    nextPage: hasNextPage ? page + 1 : null,
  };
}

export async function getPublishedLessonBySlug(
  db: D1Database,
  slug: string,
): Promise<LessonRow | null> {
  const result = await db
    .prepare("SELECT * FROM lessons WHERE slug = ? AND status = 'published' LIMIT 1")
    .bind(slug)
    .first<LessonRow>();

  return result ?? null;
}

export async function getLessonById(db: D1Database, id: string): Promise<LessonRow | null> {
  const row = await db.prepare("SELECT * FROM lessons WHERE id = ?").bind(id).first<LessonRow>();
  return row ?? null;
}

// Owner-scoped counterpart to getLessonById. Callers acting on behalf of a
// signed-in user must use this one, so a miss is indistinguishable from a
// lesson that does not exist.
export async function getOwnedLessonById(
  db: D1Database,
  id: string,
  ownerId: string,
): Promise<LessonRow | null> {
  const row = await db
    .prepare("SELECT * FROM lessons WHERE id = ? AND owner_id = ?")
    .bind(id, ownerId)
    .first<LessonRow>();
  return row ?? null;
}

// Owner-scoped counterpart to getPublishedLessonBySlug: lets the signed-in
// owner play their own lesson by slug while it is still a draft, while
// returning null for unknown slugs or another user's lesson.
export async function getOwnedLessonBySlug(
  db: D1Database,
  slug: string,
  ownerId: string,
): Promise<LessonRow | null> {
  const row = await db
    .prepare("SELECT * FROM lessons WHERE slug = ? AND owner_id = ? LIMIT 1")
    .bind(slug, ownerId)
    .first<LessonRow>();
  return row ?? null;
}

export interface InsertDraftLessonParams {
  id: string;
  slug: string;
  ownerId: string;
  title: string;
  description: string | null;
  thumbnail: string | null;
  ne: string;
  duration: string | null;
  tags: string[] | null;
  author: string | null;
  authorUrl: string | null;
}

/**
 * Insert a new draft, or answer null when its owner already holds
 * MAX_LESSONS_PER_OWNER lessons: the count is checked inside the INSERT, so
 * concurrent creates cannot pass it together.
 */
export async function insertDraftLesson(
  db: D1Database,
  params: InsertDraftLessonParams,
): Promise<LessonRow | null> {
  const now = Date.now();
  const row = await db
    .prepare(
      `INSERT INTO lessons
         (id, slug, owner_id, title, description, thumbnail, ne, duration, tags,
          author, author_url, status, created_at, updated_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 'draft', ?12, ?13
       WHERE (SELECT COUNT(*) FROM lessons WHERE owner_id = ?3) < ?14
       RETURNING *`,
    )
    .bind(
      params.id,
      params.slug,
      params.ownerId,
      params.title,
      params.description,
      params.thumbnail,
      params.ne,
      params.duration,
      params.tags ? JSON.stringify(params.tags) : null,
      params.author,
      params.authorUrl,
      now,
      now,
      MAX_LESSONS_PER_OWNER,
    )
    .first<LessonRow>();
  return row ?? null;
}

export interface UpdateLessonParams {
  title?: string;
  description?: string;
  tags?: string[] | null;
  thumbnail?: string;
  /** As formatDuration (infra/client/upload/uploadLesson.ts) writes it; the route checks the shape. */
  duration?: string;
}

// Only touches columns actually present in `params` — column names in the SET
// clause are always fixed literals from this function's own whitelist, never
// derived from caller input; only values are parameter-bound. owner_id is
// part of the WHERE, not just a post-hoc check, so a non-owner's update
// silently matches zero rows (null) rather than needing a separate read.
export async function updateLesson(
  db: D1Database,
  id: string,
  ownerId: string,
  params: UpdateLessonParams,
): Promise<LessonRow | null> {
  const sets: string[] = [];
  const values: unknown[] = [];
  if (params.title !== undefined) {
    sets.push("title = ?");
    values.push(params.title);
  }
  if (params.description !== undefined) {
    sets.push("description = ?");
    values.push(params.description);
  }
  if (params.tags !== undefined) {
    sets.push("tags = ?");
    values.push(params.tags ? JSON.stringify(params.tags) : null);
  }
  if (params.thumbnail !== undefined) {
    sets.push("thumbnail = ?");
    values.push(params.thumbnail);
  }
  if (params.duration !== undefined) {
    sets.push("duration = ?");
    values.push(params.duration);
  }
  if (sets.length === 0) {
    // A no-op update still has to answer as the owner-scoped UPDATE below
    // would. Using the unscoped getLessonById here made `PATCH /api/lessons/:id`
    // with an empty body a read oracle for any lesson id, including drafts the
    // author had unpublished, defeating the route's 404-for-non-owners contract.
    return getOwnedLessonById(db, id, ownerId);
  }
  sets.push("updated_at = ?");
  values.push(Date.now(), id, ownerId);

  const row = await db
    .prepare(`UPDATE lessons SET ${sets.join(", ")} WHERE id = ? AND owner_id = ? RETURNING *`)
    .bind(...values)
    .first<LessonRow>();
  return row ?? null;
}

export async function publishLesson(
  db: D1Database,
  id: string,
  ownerId: string,
): Promise<LessonRow | null> {
  const now = Date.now();
  const row = await db
    .prepare(
      `UPDATE lessons SET status = 'published', published_at = ?, updated_at = ?
       WHERE id = ? AND owner_id = ?
       RETURNING *`,
    )
    .bind(now, now, id, ownerId)
    .first<LessonRow>();
  return row ?? null;
}

export async function unpublishLesson(
  db: D1Database,
  id: string,
  ownerId: string,
): Promise<LessonRow | null> {
  const row = await db
    .prepare(
      `UPDATE lessons SET status = 'draft', published_at = NULL, updated_at = ?
       WHERE id = ? AND owner_id = ?
       RETURNING *`,
    )
    .bind(Date.now(), id, ownerId)
    .first<LessonRow>();
  return row ?? null;
}

// All of an owner's lessons regardless of status, newest-updated first — backs
// the "My Library" view (unlike listPublishedLessons, drafts are included and
// there's no pagination since a single author's lesson count is small).
export async function listOwnedLessons(db: D1Database, ownerId: string): Promise<LessonRow[]> {
  const result = await db
    .prepare("SELECT * FROM lessons WHERE owner_id = ? ORDER BY updated_at DESC")
    .bind(ownerId)
    .all<LessonRow>();
  return result.results ?? [];
}

export async function deleteLesson(db: D1Database, id: string, ownerId: string): Promise<boolean> {
  const result = await db
    .prepare("DELETE FROM lessons WHERE id = ? AND owner_id = ?")
    .bind(id, ownerId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}

export type UpdateUsernameResult = { status: "ok"; user: UserRow } | { status: "taken" };

// Renames a user and cascades the change into every lesson's denormalized
// author_url (see insertDraftLesson) in one D1 batch, so the rename and the
// link update commit atomically — a partial failure would otherwise leave
// published lessons pointing at a username that no longer exists.
export async function updateUsername(
  db: D1Database,
  userId: string,
  newUsername: string,
): Promise<UpdateUsernameResult> {
  try {
    const [userResult] = await db.batch<UserRow>([
      db
        .prepare("UPDATE users SET username = ? WHERE id = ? RETURNING *")
        .bind(newUsername, userId),
      db
        .prepare("UPDATE lessons SET author_url = ? WHERE owner_id = ?")
        .bind(`/learn/@${newUsername}`, userId),
    ]);
    const row = userResult.results?.[0];
    if (!row) {
      throw new Error("updateUsername: UPDATE ... RETURNING produced no row");
    }
    return { status: "ok", user: row };
  } catch (error) {
    if (isUniqueViolation(error, "users.username")) {
      return { status: "taken" };
    }
    throw error;
  }
}

/**
 * Whose rows a public author read selects: a user id, or a username, which the
 * statement resolves itself (users.username is UNIQUE, so it is one index
 * lookup) so a batch can run it alongside the user read instead of after it.
 */
export type AuthorRef = { id: string } | { username: string };

/** The `owner_id` condition, and its one bound value, that selects `owner`'s rows. */
export function ownerCondition(owner: AuthorRef): { sql: string; value: string } {
  return "id" in owner
    ? { sql: "owner_id = ?", value: owner.id }
    : { sql: "owner_id = (SELECT id FROM users WHERE username = ?)", value: owner.username };
}

// Backs the public author-profile view (/learn/@username for anyone but the
// owner) — published only, unlike listOwnedLessons. A statement rather than a
// read so getPublishedAuthorProfile can batch it.
export function publishedLessonsByOwnerStatement(
  db: D1Database,
  owner: AuthorRef,
): D1PreparedStatement {
  const { sql, value } = ownerCondition(owner);
  return db
    .prepare(
      `SELECT * FROM lessons WHERE ${sql} AND status = 'published' ORDER BY published_at DESC, id DESC`,
    )
    .bind(value);
}

// Backs GET /api/search — authors matched by username or display name.
export async function searchUsers(db: D1Database, q: string, limit: number): Promise<UserRow[]> {
  const like = containsLikePattern(q);
  const result = await db
    .prepare(
      `SELECT * FROM users
       WHERE username LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\'
       ORDER BY name LIMIT ?`,
    )
    .bind(like, like, limit)
    .all<UserRow>();
  return result.results ?? [];
}

/** One page of searchPublishedLessons. */
export interface LessonSearchPage {
  lessons: LessonRow[];
  /** How many published lessons match, across every page. */
  total: number;
}

// Which published lessons a search matches: title, description or tags.
// `tags` is stored as a JSON array string, so its LIKE is a substring match
// against that raw JSON text. ?1 is the containsLikePattern pattern.
const LESSON_SEARCH_MATCH = `status = 'published'
       AND (title LIKE ?1 ESCAPE '\\' OR description LIKE ?1 ESCAPE '\\' OR tags LIKE ?1 ESCAPE '\\')`;

// Backs GET /api/search — one page of the published lessons that match `q`.
// Lessons whose title matches come before those that match only in their
// description or tags; within each, newest first. The window count gives the
// total from the same scan that finds the page.
export async function searchPublishedLessons(
  db: D1Database,
  q: string,
  { limit, offset }: { limit: number; offset: number },
): Promise<LessonSearchPage> {
  const like = containsLikePattern(q);
  const result = await db
    .prepare(
      `SELECT *, COUNT(*) OVER () AS match_count FROM lessons
       WHERE ${LESSON_SEARCH_MATCH}
       ORDER BY (title LIKE ?1 ESCAPE '\\') DESC, published_at DESC, id DESC
       LIMIT ?2 OFFSET ?3`,
    )
    .bind(like, limit, offset)
    .all<LessonRow & { match_count: number }>();
  const rows = result.results ?? [];
  const lessons = rows.map(({ match_count: _matchCount, ...row }) => row);
  if (rows.length > 0 || offset === 0) return { lessons, total: rows[0]?.match_count ?? 0 };

  // A page past the end has no row to carry the count (matches were removed
  // since the reader's last page), so count them on their own.
  const count = await db
    .prepare(`SELECT COUNT(*) AS total FROM lessons WHERE ${LESSON_SEARCH_MATCH}`)
    .bind(like)
    .first<{ total: number }>();
  return { lessons, total: count?.total ?? 0 };
}
