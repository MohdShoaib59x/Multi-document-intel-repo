import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

let db: DatabaseSync | null = null;

const schemaPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'schema.sql',
);

export function getDb(): DatabaseSync {
  if (db) return db;

  const dir = path.dirname(config.databasePath);
  fs.mkdirSync(dir, { recursive: true });

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  db = new DatabaseSync(config.databasePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(schemaSql);
  return db;
}

export interface AnalysisRunRow {
  id: string;
  prompt: string;
  ai_mode: string;
  model: string | null;
  status: string;
  result_json: string;
  notes_json: string | null;
  created_at: string;
}

export interface DocumentRow {
  id: string;
  run_id: string | null;
  original_filename: string;
  sanitized_filename: string;
  stored_path: string | null;
  format: string;
  mime_type: string;
  size_bytes: number;
  status: string;
  error_message: string | null;
  extracted_text: string | null;
  metadata_json: string | null;
  chunks_json: string | null;
  created_at: string;
}

export function insertAnalysisRun(input: {
  id: string;
  prompt: string;
  aiMode: string;
  model?: string;
  status: string;
  resultJson: string;
  notesJson?: string;
}): void {
  const database = getDb();
  database
    .prepare(
      `INSERT INTO analysis_runs (id, prompt, ai_mode, model, status, result_json, notes_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.prompt,
      input.aiMode,
      input.model ?? null,
      input.status,
      input.resultJson,
      input.notesJson ?? null,
    );
}

export function insertDocument(input: {
  id: string;
  runId?: string;
  originalFilename: string;
  sanitizedFilename: string;
  storedPath?: string;
  format: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  errorMessage?: string;
  extractedText?: string;
  metadataJson?: string;
  chunksJson?: string;
}): void {
  const database = getDb();
  database
    .prepare(
      `INSERT INTO documents (
        id, run_id, original_filename, sanitized_filename, stored_path,
        format, mime_type, size_bytes, status, error_message,
        extracted_text, metadata_json, chunks_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.runId ?? null,
      input.originalFilename,
      input.sanitizedFilename,
      input.storedPath ?? null,
      input.format,
      input.mimeType,
      input.sizeBytes,
      input.status,
      input.errorMessage ?? null,
      input.extractedText ?? null,
      input.metadataJson ?? null,
      input.chunksJson ?? null,
    );
}

export function listAnalysisRuns(limit = 50): AnalysisRunRow[] {
  return getDb()
    .prepare(`SELECT * FROM analysis_runs ORDER BY created_at DESC LIMIT ?`)
    .all(limit) as unknown as AnalysisRunRow[];
}

export function getAnalysisRun(id: string): AnalysisRunRow | undefined {
  return getDb()
    .prepare(`SELECT * FROM analysis_runs WHERE id = ?`)
    .get(id) as unknown as AnalysisRunRow | undefined;
}

export function getDocumentsForRun(runId: string): DocumentRow[] {
  return getDb()
    .prepare(`SELECT * FROM documents WHERE run_id = ? ORDER BY created_at ASC`)
    .all(runId) as unknown as DocumentRow[];
}

export function getDocument(id: string): DocumentRow | undefined {
  return getDb()
    .prepare(`SELECT * FROM documents WHERE id = ?`)
    .get(id) as unknown as DocumentRow | undefined;
}
