-- Multi-Document Intelligence Workbench
-- SQLite schema (also applied automatically on server startup via node:sqlite)

CREATE TABLE IF NOT EXISTS analysis_runs (
  id TEXT PRIMARY KEY,
  prompt TEXT NOT NULL,
  ai_mode TEXT NOT NULL,
  model TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  result_json TEXT NOT NULL,
  notes_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  run_id TEXT,
  original_filename TEXT NOT NULL,
  sanitized_filename TEXT NOT NULL,
  stored_path TEXT,
  format TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  status TEXT NOT NULL,
  error_message TEXT,
  extracted_text TEXT,
  metadata_json TEXT,
  chunks_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (run_id) REFERENCES analysis_runs(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_documents_run_id ON documents(run_id);
CREATE INDEX IF NOT EXISTS idx_analysis_runs_created_at ON analysis_runs(created_at DESC);
