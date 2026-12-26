ALTER TABLE generations ADD COLUMN provider TEXT NOT NULL DEFAULT 'cloudflare-workers-ai';
ALTER TABLE generations ADD COLUMN content_type TEXT NOT NULL DEFAULT 'image/jpeg';

CREATE TABLE IF NOT EXISTS generation_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_request_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_generation_jobs_user_status
ON generation_jobs(user_id, status, created_at DESC);
