PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY NOT NULL, nickname TEXT NOT NULL, nickname_key TEXT NOT NULL,
 pin_hash TEXT, created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE UNIQUE INDEX IF NOT EXISTS users_beta_name ON users(nickname_key) WHERE pin_hash IS NULL;
CREATE TABLE IF NOT EXISTS progress (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 bank_version TEXT NOT NULL, scoring_version TEXT NOT NULL, tier TEXT NOT NULL, mode TEXT NOT NULL,
 axis_id TEXT, question_id TEXT, answers_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(answers_json)),
 revision INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
