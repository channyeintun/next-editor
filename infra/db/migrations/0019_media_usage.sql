-- One indexed quota lookup per upload. Keep the totals in the same transaction
-- as the objects, including writes from the previous Worker during rollout.
CREATE TABLE media_usage (
  owner_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  bytes        INTEGER NOT NULL CHECK (bytes >= 0),
  object_count INTEGER NOT NULL CHECK (object_count >= 0)
) WITHOUT ROWID;

INSERT INTO media_usage (owner_id, bytes, object_count)
SELECT owner_id, SUM(bytes), COUNT(*) FROM media_objects GROUP BY owner_id;

-- The remaining range read is deleting one lesson's objects by key prefix.
DROP INDEX idx_media_objects_owner;
CREATE INDEX idx_media_objects_owner_key ON media_objects(owner_id, key);

CREATE TRIGGER media_usage_insert AFTER INSERT ON media_objects
BEGIN
  INSERT INTO media_usage (owner_id, bytes, object_count) VALUES (NEW.owner_id, NEW.bytes, 1)
  ON CONFLICT(owner_id) DO UPDATE SET bytes = bytes + NEW.bytes, object_count = object_count + 1;
END;

CREATE TRIGGER media_usage_delete AFTER DELETE ON media_objects
BEGIN
  UPDATE media_usage SET bytes = bytes - OLD.bytes, object_count = object_count - 1
  WHERE owner_id = OLD.owner_id;
END;

CREATE TRIGGER media_usage_resize AFTER UPDATE OF bytes ON media_objects
WHEN OLD.owner_id = NEW.owner_id AND OLD.bytes <> NEW.bytes
BEGIN
  UPDATE media_usage SET bytes = bytes - OLD.bytes + NEW.bytes WHERE owner_id = NEW.owner_id;
END;

-- A transfer may also resize the object. Charge the new owner its final size.
CREATE TRIGGER media_usage_transfer AFTER UPDATE OF owner_id ON media_objects
WHEN OLD.owner_id <> NEW.owner_id
BEGIN
  UPDATE media_usage SET bytes = bytes - OLD.bytes, object_count = object_count - 1
  WHERE owner_id = OLD.owner_id;
  INSERT INTO media_usage (owner_id, bytes, object_count) VALUES (NEW.owner_id, NEW.bytes, 1)
  ON CONFLICT(owner_id) DO UPDATE SET bytes = bytes + NEW.bytes, object_count = object_count + 1;
END;
