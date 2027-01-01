-- The public gallery pages by card, not by lesson. Keep just the sort keys
-- and count here. Titles, thumbnails and author names stay in their own
-- tables, so editing them or reordering a playlist needs no refresh.
CREATE TABLE gallery_cards (
  kind         TEXT NOT NULL,
  id           TEXT NOT NULL,
  shown_at     INTEGER NOT NULL,
  lesson_count INTEGER NOT NULL,
  PRIMARY KEY (kind, id)
) WITHOUT ROWID;

CREATE INDEX idx_gallery_order ON gallery_cards(shown_at DESC, kind DESC, id DESC);

-- The same definitions serve the backfill and the affected-key refreshes.
-- A playlist replaces its members at the time of its latest publication.
-- An empty or all-draft playlist has no card.
CREATE VIEW gallery_standalone AS
SELECT 'lesson' AS kind, id, COALESCE(published_at, 0) AS shown_at, 1 AS lesson_count
FROM lessons
WHERE status = 'published'
  AND NOT EXISTS (SELECT 1 FROM playlist_lessons WHERE lesson_id = lessons.id);

-- Filter by affected playlist ids before grouping. CROSS JOIN keeps SQLite
-- from starting a single publication with a scan of every published lesson.
CREATE VIEW gallery_members AS
SELECT pl.playlist_id, pl.lesson_id, pl.position, l.thumbnail, COALESCE(l.published_at, 0) AS shown_at
FROM playlist_lessons pl CROSS JOIN lessons l ON l.id = pl.lesson_id
WHERE l.status = 'published';

INSERT INTO gallery_cards SELECT * FROM gallery_standalone;
INSERT INTO gallery_cards
SELECT 'playlist', playlist_id, MAX(shown_at), COUNT(*) FROM gallery_members GROUP BY playlist_id;

CREATE TRIGGER gallery_lesson_insert AFTER INSERT ON lessons
WHEN NEW.status = 'published'
BEGIN
  INSERT INTO gallery_cards SELECT * FROM gallery_standalone WHERE id = NEW.id;
END;

CREATE TRIGGER gallery_lesson_delete AFTER DELETE ON lessons
BEGIN
  DELETE FROM gallery_cards WHERE kind = 'lesson' AND id = OLD.id;
END;

-- Unpublishing or republishing can change the newest member of several
-- playlists at once. A lesson deletion goes through the FK cascade below.
CREATE TRIGGER gallery_lesson_publish AFTER UPDATE OF status, published_at, id ON lessons
WHEN OLD.status <> NEW.status OR OLD.published_at IS NOT NEW.published_at OR OLD.id <> NEW.id
BEGIN
  DELETE FROM gallery_cards WHERE kind = 'lesson' AND id = OLD.id;
  INSERT INTO gallery_cards SELECT * FROM gallery_standalone WHERE id = NEW.id;
  DELETE FROM gallery_cards WHERE kind = 'playlist' AND id IN
    (SELECT playlist_id FROM playlist_lessons WHERE lesson_id = NEW.id);
  INSERT INTO gallery_cards
  SELECT 'playlist', playlist_id, MAX(shown_at), COUNT(*) FROM gallery_members
  WHERE playlist_id IN (SELECT playlist_id FROM playlist_lessons WHERE lesson_id = NEW.id)
  GROUP BY playlist_id;
END;

-- A bulk append must not recount an ever-growing playlist for each member.
CREATE TRIGGER gallery_member_insert AFTER INSERT ON playlist_lessons
BEGIN
  DELETE FROM gallery_cards WHERE kind = 'lesson' AND id = NEW.lesson_id;
  INSERT INTO gallery_cards (kind, id, shown_at, lesson_count)
  SELECT 'playlist', playlist_id, shown_at, 1 FROM gallery_members
  WHERE playlist_id = NEW.playlist_id AND lesson_id = NEW.lesson_id
  ON CONFLICT(kind, id) DO UPDATE SET
    shown_at = MAX(shown_at, excluded.shown_at), lesson_count = lesson_count + 1;
END;

-- A deleted playlist cascades through all its members. Restore standalone
-- lessons as usual but skip rebuilding a playlist that no longer exists.
CREATE TRIGGER gallery_member_delete AFTER DELETE ON playlist_lessons
BEGIN
  INSERT INTO gallery_cards SELECT * FROM gallery_standalone WHERE id = OLD.lesson_id;
  DELETE FROM gallery_cards WHERE kind = 'playlist' AND id = OLD.playlist_id;
  INSERT INTO gallery_cards
  SELECT 'playlist', playlist_id, MAX(shown_at), COUNT(*) FROM gallery_members
  WHERE playlist_id = (SELECT id FROM playlists WHERE id = OLD.playlist_id)
  GROUP BY playlist_id;
END;

CREATE TRIGGER gallery_member_move AFTER UPDATE OF playlist_id, lesson_id ON playlist_lessons
BEGIN
  DELETE FROM gallery_cards WHERE kind = 'lesson' AND id = NEW.lesson_id;
  INSERT INTO gallery_cards SELECT * FROM gallery_standalone WHERE id = OLD.lesson_id;
  DELETE FROM gallery_cards WHERE kind = 'playlist' AND id IN (OLD.playlist_id, NEW.playlist_id);
  INSERT INTO gallery_cards
  SELECT 'playlist', playlist_id, MAX(shown_at), COUNT(*) FROM gallery_members
  WHERE playlist_id IN (OLD.playlist_id, NEW.playlist_id)
  GROUP BY playlist_id;
END;
