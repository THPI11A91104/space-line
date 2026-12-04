CREATE TABLE IF NOT EXISTS revisions (id INTEGER PRIMARY KEY CHECK(id = 1), value INTEGER NOT NULL);
INSERT OR IGNORE INTO revisions VALUES (1, 0);
CREATE TABLE IF NOT EXISTS checkins (
  number INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  clientHash TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL,
  avatarId INTEGER NOT NULL,
  visitDate TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT '',
  planetId TEXT NOT NULL,
  slotId TEXT NOT NULL UNIQUE,
  createdAt TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS checkins_revision ON checkins(revision);
CREATE TRIGGER IF NOT EXISTS checkins_insert AFTER INSERT ON checkins BEGIN
  UPDATE revisions SET value = value + 1 WHERE id = 1;
  UPDATE checkins SET revision = (SELECT value FROM revisions WHERE id = 1) WHERE id = NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS checkins_message AFTER UPDATE OF message ON checkins BEGIN
  UPDATE revisions SET value = value + 1 WHERE id = 1;
  UPDATE checkins SET revision = (SELECT value FROM revisions WHERE id = 1) WHERE id = NEW.id;
END;
