import { FIRST_LESSON_THUMBNAIL_SUBQUERY } from "./playlistQueries";
import type { GalleryCardRow } from "./types";

export interface ListGalleryCardsResult {
  rows: GalleryCardRow[];
  nextPage: number | null;
}

/**
 * Migration 0020 keeps the public card order and counts current whenever a
 * lesson is published, unpublished or moved into or out of a playlist. Walk
 * that index and look up the card details live. Kind and id break ties so
 * simultaneous publications still have a stable order across pages.
 */
export async function listGalleryCards(
  db: D1Database,
  page: number,
  pageSize: number,
): Promise<ListGalleryCardsResult> {
  const offset = page * pageSize;
  // As in listPublishedLessons: an offset past the int64 range binds as a REAL
  // and SQLite rejects it, where every other out-of-range page is empty.
  if (!Number.isSafeInteger(offset)) {
    return { rows: [], nextPage: null };
  }

  // Check the source row's visibility as well. Even a stale key left by a
  // manual import must never expose a draft through the public gallery.
  const result = await db
    .prepare(
      `SELECT cards.kind,
              card_lesson.*,
              playlists.slug AS playlist_slug,
              playlists.title AS playlist_title,
              playlists.description AS playlist_description,
              cards.lesson_count,
              ${FIRST_LESSON_THUMBNAIL_SUBQUERY},
              users.name AS playlist_author,
              users.username AS playlist_author_username
       FROM gallery_cards AS cards
       LEFT JOIN lessons AS card_lesson ON cards.kind = 'lesson' AND card_lesson.id = cards.id
       LEFT JOIN playlists ON cards.kind = 'playlist' AND playlists.id = cards.id
       LEFT JOIN users ON users.id = playlists.owner_id
       WHERE card_lesson.status = 'published' OR playlists.id IS NOT NULL
       ORDER BY cards.shown_at DESC, cards.kind DESC, cards.id DESC
       LIMIT ?1 OFFSET ?2`,
    )
    .bind(pageSize + 1, offset)
    .all<GalleryCardRow>();

  const rows = result.results ?? [];
  const hasNextPage = rows.length > pageSize;

  return {
    rows: hasNextPage ? rows.slice(0, pageSize) : rows,
    nextPage: hasNextPage ? page + 1 : null,
  };
}
