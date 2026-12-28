import seedManifest from "../../tube/data/lessons.json";
import type {
  CompletionSnapshot,
  CompletionTarget,
  LearnerProgress,
  SharedCompletion,
} from "../lessons/progress";

// One statement for the whole import, including the static lessons. Binding
// the two lists as JSON leaves room under D1's 100-parameter limit. CROSS JOIN
// keeps the small batch first so SQLite probes the unique slug index instead
// of scanning the published catalog on each completion.
function recordCompletions(db: D1Database, userId: string, slugs: readonly string[]) {
  const seeds = seedManifest.lessons.filter((l) => slugs.includes(l.slug)).map((l) => l.slug);
  return db
    .prepare(
      `INSERT OR IGNORE INTO lesson_completions (user_id, slug, lesson_id, completed_at)
       SELECT ?1, l.slug, l.id, ?2 FROM json_each(?3) batch CROSS JOIN lessons l
       WHERE l.slug = batch.value AND l.status = 'published'
       UNION ALL
       SELECT ?1, value, NULL, ?2 FROM json_each(?4)`,
    )
    .bind(userId, Date.now(), JSON.stringify(slugs), JSON.stringify(seeds));
}

interface ProgressRow {
  slug: string;
  playlistSlug: string | null;
}

/** An optional save and the following read see one snapshot, even across a playlist edit. */
export async function learnerProgress(
  db: D1Database,
  userId: string,
  slugs: readonly string[] = [],
): Promise<LearnerProgress> {
  const read = db
    .prepare(
      `SELECT c.slug, p.slug AS playlistSlug
       FROM lesson_completions c
       LEFT JOIN lessons l ON l.id = c.lesson_id
       LEFT JOIN playlist_lessons pl ON pl.lesson_id = l.id
       LEFT JOIN playlists p ON p.id = pl.playlist_id
       WHERE c.user_id = ? AND (c.lesson_id IS NULL OR l.status = 'published')
       ORDER BY c.slug`,
    )
    .bind(userId);
  const { results } = slugs.length
    ? (await db.batch<ProgressRow>([recordCompletions(db, userId, slugs), read]))[1]
    : await read.all<ProgressRow>();

  const completed = new Set<string>();
  const counts = new Map<string, number>();
  for (const { slug, playlistSlug } of results) {
    completed.add(slug);
    if (playlistSlug) counts.set(playlistSlug, (counts.get(playlistSlug) ?? 0) + 1);
  }
  return { userId, completed: [...completed], playlistCounts: Object.fromEntries(counts) };
}

// Only an inner join with published members can produce a group. Missing
// completions still count toward its size, so an empty or incomplete playlist
// cannot issue a link. The last member finished sets the completion time.
const PLAYLIST_RESULT = `
  SELECT ?1, ?2, 'playlist', p.slug, NULL, p.id, p.title, COUNT(*), MAX(c.completed_at)
  FROM playlists p
  JOIN playlist_lessons pl ON pl.playlist_id = p.id
  JOIN lessons l ON l.id = pl.lesson_id AND l.status = 'published'
  LEFT JOIN lesson_completions c ON c.user_id = ?2 AND c.slug = l.slug AND c.lesson_id = l.id
  WHERE p.slug = ?3
  GROUP BY p.id
  HAVING COUNT(*) = COUNT(c.completed_at)`;

const LESSON_RESULT = `
  SELECT ?1, ?2, 'lesson', c.slug, c.lesson_id, NULL, COALESCE(l.title, ?4), 1, c.completed_at
  FROM lesson_completions c
  LEFT JOIN lessons l ON l.id = c.lesson_id
  WHERE c.user_id = ?2 AND c.slug = ?3
    AND (l.status = 'published' OR (c.lesson_id IS NULL AND ?4 IS NOT NULL))`;

/** Gate both new and repeated shares inside the INSERT, so edits cannot race the check. */
export async function shareCompletion(
  db: D1Database,
  userId: string,
  { kind, slug }: CompletionTarget,
): Promise<CompletionSnapshot | "incomplete" | "not_found"> {
  const seed = kind === "lesson" ? seedManifest.lessons.find((l) => l.slug === slug) : undefined;
  const row = await db
    .prepare(
      `INSERT INTO shared_completions
         (id, user_id, kind, slug, lesson_id, playlist_id, title, lesson_count, completed_at)
       ${kind === "lesson" ? LESSON_RESULT : PLAYLIST_RESULT}
       ON CONFLICT (user_id, kind, slug, title, lesson_count, completed_at)
       DO UPDATE SET id = shared_completions.id
       RETURNING id, title, lesson_count AS lessonCount, completed_at AS completedAt`,
    )
    .bind(crypto.randomUUID(), userId, slug, ...(kind === "lesson" ? [seed?.title ?? null] : []))
    .first<CompletionSnapshot>();
  if (row) return row;

  const exists =
    seed ||
    (await db
      .prepare(
        kind === "lesson"
          ? "SELECT 1 FROM lessons WHERE slug = ? AND status = 'published'"
          : "SELECT 1 FROM playlists WHERE slug = ?",
      )
      .bind(slug)
      .first());
  return exists ? "incomplete" : "not_found";
}

/** Shared by the public JSON and social preview. Never return the account row or private history. */
export function getSharedCompletion(db: D1Database, id: string): Promise<SharedCompletion | null> {
  return db
    .prepare(
      `SELECT s.id, s.kind, s.slug, s.title, s.lesson_count AS lessonCount,
              s.completed_at AS completedAt, u.username
       FROM shared_completions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN lessons l ON l.id = s.lesson_id
       WHERE s.id = ? AND (s.lesson_id IS NULL OR l.status = 'published')`,
    )
    .bind(id)
    .first<SharedCompletion>();
}
