CREATE TABLE IF NOT EXISTS buddy_links (
  host TEXT PRIMARY KEY NOT NULL,
  guest TEXT UNIQUE,
  invite_hash TEXT UNIQUE,
  expires INTEGER,
  host_day INTEGER,
  guest_day INTEGER,
  shared_day INTEGER,
  streak INTEGER NOT NULL DEFAULT 0,
  CHECK(guest IS NULL OR guest <> host)
);
