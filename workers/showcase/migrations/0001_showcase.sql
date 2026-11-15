CREATE TABLE IF NOT EXISTS showcase_projects (
  id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, booth_number INTEGER NOT NULL UNIQUE CHECK(booth_number BETWEEN 1 AND 7),
  title TEXT NOT NULL, author_name TEXT NOT NULL, summary TEXT NOT NULL, description TEXT NOT NULL, app_url TEXT NOT NULL,
  thumbnail_key TEXT NOT NULL DEFAULT '', presentation_key TEXT NOT NULL DEFAULT '', presentation_url TEXT NOT NULL DEFAULT '',
  is_published INTEGER NOT NULL DEFAULT 0 CHECK(is_published IN (0,1)), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS showcase_comments (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES showcase_projects(id), visitor_id TEXT NOT NULL, nickname TEXT NOT NULL,
  body TEXT NOT NULL, client_request_id TEXT NOT NULL, payload_hash TEXT NOT NULL, is_hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, UNIQUE(visitor_id, client_request_id)
);
CREATE INDEX IF NOT EXISTS comments_project_page ON showcase_comments(project_id, is_hidden, created_at DESC, id DESC);
CREATE TABLE IF NOT EXISTS showcase_reactions (
  project_id TEXT NOT NULL REFERENCES showcase_projects(id), visitor_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('applause','heart','idea','rocket')), created_at INTEGER NOT NULL,
  PRIMARY KEY(project_id, visitor_id, kind)
);
CREATE INDEX IF NOT EXISTS reactions_project_kind ON showcase_reactions(project_id, kind);
CREATE TABLE IF NOT EXISTS showcase_rate_limits (
  scope TEXT NOT NULL, subject_hash TEXT NOT NULL, window_start INTEGER NOT NULL, count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL, PRIMARY KEY(scope, subject_hash, window_start)
);
CREATE INDEX IF NOT EXISTS rate_limit_expiry ON showcase_rate_limits(expires_at);
CREATE TABLE IF NOT EXISTS showcase_settings (id INTEGER PRIMARY KEY CHECK(id=1), event_id TEXT NOT NULL, realtime_enabled INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL);
INSERT OR IGNORE INTO showcase_settings(id, event_id, realtime_enabled, updated_at) VALUES (1, 'showcase-2026', 1, 0);
