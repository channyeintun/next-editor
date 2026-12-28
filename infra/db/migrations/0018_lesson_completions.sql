-- A learner gets one completion per lesson across all playlists. The seed
-- catalog has no D1 id. For uploaded lessons the FK prevents a later upload
-- at a deleted slug from inheriting its completions.
CREATE TABLE lesson_completions (
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug          TEXT NOT NULL,
  lesson_id     TEXT REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, slug)
);

CREATE INDEX idx_completions_lesson ON lesson_completions(lesson_id);
-- The learner's gallery counts look up memberships by lesson, the reverse
-- direction from the playlist page.
CREATE INDEX idx_playlist_lessons_lesson ON playlist_lessons(lesson_id);

-- Created only on explicit share. Keep what was completed, even if an author
-- later expands or renames a playlist. Re-sharing the same result reuses its id.
CREATE TABLE shared_completions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL,
  slug          TEXT NOT NULL,
  lesson_id     TEXT REFERENCES lessons(id) ON DELETE CASCADE,
  playlist_id   TEXT REFERENCES playlists(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  lesson_count  INTEGER NOT NULL CHECK (lesson_count > 0),
  completed_at  INTEGER NOT NULL,
  CHECK ((kind = 'playlist' AND playlist_id IS NOT NULL AND lesson_id IS NULL)
      OR (kind = 'lesson' AND playlist_id IS NULL AND lesson_count = 1)),
  UNIQUE (user_id, kind, slug, title, lesson_count, completed_at)
);

CREATE INDEX idx_shared_completions_lesson ON shared_completions(lesson_id);
CREATE INDEX idx_shared_completions_playlist ON shared_completions(playlist_id);
