CREATE TABLE IF NOT EXISTS pieces (
  id TEXT PRIMARY KEY,
  tags TEXT NOT NULL,        -- JSON, see cleanTags() in src/index.js
  created_at INTEGER NOT NULL,
  last_worn INTEGER
);

-- Kept apart from pieces so listing the wardrobe never reads the photos.
CREATE TABLE IF NOT EXISTS photos (
  piece_id TEXT PRIMARY KEY,
  data_url TEXT NOT NULL
);

-- Wrong passwords, for limiting guesses.
CREATE TABLE IF NOT EXISTS failed_unlocks (
  ip TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS failed_unlocks_at ON failed_unlocks (at);
