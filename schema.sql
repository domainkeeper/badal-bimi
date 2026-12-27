-- CloudWise schema for Neon Postgres.
-- Run this once in the Neon SQL editor (or with psql) before using saved scenarios.

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  input JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Newest-first listing for /scenarios and GET /api/scenarios.
CREATE INDEX IF NOT EXISTS scenarios_created_at_idx ON scenarios (created_at DESC);
