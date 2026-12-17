import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import {
  getAnalysisRun,
  getDocumentsForRun,
  insertAnalysisRun,
  insertDocument,
  listAnalysisRuns,
} from '../db/index.js';
import { ingestFile } from './ingestion/index.js';
import { analyzeDocuments } from './ai/index.js';
import type { AnalysisResult, ExtractedDocument } from '../types/index.js';
import { AppError } from '../utils/errors.js';

export interface UploadedFileInput {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

function persistUploadedFile(
  documentId: string,
  sanitizedFilename: string,
  buffer: Buffer,
): string {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const safeName = `${documentId}__${sanitizedFilename}`;
  const storedPath = path.join(config.uploadDir, safeName);
  // Prevent path traversal — stored path must remain inside uploadDir
  const resolved = path.resolve(storedPath);
  if (!resolved.startsWith(path.resolve(config.uploadDir))) {
    throw new AppError(400, 'INVALID_PATH', 'Invalid upload path');
  }
  fs.writeFileSync(resolved, buffer);
  return resolved;
}

export async function createAnalysisRun(input: {
  files: UploadedFileInput[];
  prompt: string;
}): Promise<{
  runId: string;
  documents: ExtractedDocument[];
  result: AnalysisResult;
}> {
  if (!input.files.length) {
    throw new AppError(400, 'NO_FILES', 'At least one file is required');
  }
  if (input.files.length > config.maxFilesPerUpload) {
    throw new AppError(
      400,
      'TOO_MANY_FILES',
      `Maximum ${config.maxFilesPerUpload} files per upload`,
    );
  }

  const documents: ExtractedDocument[] = [];
  for (const file of input.files) {
    const extracted = await ingestFile({
      buffer: file.buffer,
      originalFilename: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    });

    if (extracted.status === 'ready') {
      try {
        persistUploadedFile(
          extracted.documentId,
          extracted.sanitizedFilename,
          file.buffer,
        );
      } catch {
        // Non-fatal: analysis can proceed without disk persistence of binary
      }
    }

    documents.push(extracted);
  }

  const readyCount = documents.filter((d) => d.status === 'ready').length;
  if (readyCount === 0) {
    throw new AppError(
      422,
      'INGESTION_FAILED',
      'None of the uploaded files could be processed',
      {
        documents: documents.map((d) => ({
          filename: d.originalFilename,
          status: d.status,
          errorMessage: d.errorMessage,
        })),
      },
    );
  }

  const result = await analyzeDocuments(documents, input.prompt);
  const runId = uuidv4();

  insertAnalysisRun({
    id: runId,
    prompt: input.prompt,
    aiMode: result.metadata.aiMode,
    model: result.metadata.model,
    status: 'completed',
    resultJson: JSON.stringify(result),
    notesJson: JSON.stringify(result.metadata.notes ?? []),
  });

  for (const doc of documents) {
    insertDocument({
      id: doc.documentId,
      runId,
      originalFilename: doc.originalFilename,
      sanitizedFilename: doc.sanitizedFilename,
      storedPath: path.join(
        config.uploadDir,
        `${doc.documentId}__${doc.sanitizedFilename}`,
      ),
      format: doc.format,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      status: doc.status,
      errorMessage: doc.errorMessage,
      extractedText: doc.extractedText,
      metadataJson: JSON.stringify(doc.metadata),
      chunksJson: JSON.stringify(doc.chunks),
    });
  }

  return { runId, documents, result };
}

export function listRuns(limit = 50) {
  return listAnalysisRuns(limit).map((row) => ({
    id: row.id,
    prompt: row.prompt,
    aiMode: row.ai_mode,
    model: row.model,
    status: row.status,
    createdAt: row.created_at,
    documentCount: getDocumentsForRun(row.id).length,
  }));
}

export function getRun(runId: string) {
  const row = getAnalysisRun(runId);
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', `Analysis run ${runId} not found`);
  }
  const docs = getDocumentsForRun(runId);
  let result: AnalysisResult;
  try {
    result = JSON.parse(row.result_json) as AnalysisResult;
  } catch {
    throw new AppError(500, 'CORRUPT_RESULT', 'Stored analysis result is corrupt');
  }

  return {
    id: row.id,
    prompt: row.prompt,
    aiMode: row.ai_mode,
    model: row.model,
    status: row.status,
    createdAt: row.created_at,
    result,
    documents: docs.map((d) => ({
      id: d.id,
      originalFilename: d.original_filename,
      sanitizedFilename: d.sanitized_filename,
      format: d.format,
      mimeType: d.mime_type,
      sizeBytes: d.size_bytes,
      status: d.status,
      errorMessage: d.error_message,
      metadata: d.metadata_json ? JSON.parse(d.metadata_json) : {},
      chunkCount: d.chunks_json
        ? (JSON.parse(d.chunks_json) as unknown[]).length
        : 0,
      extractedTextPreview: (d.extracted_text ?? '').slice(0, 500),
    })),
  };
}
