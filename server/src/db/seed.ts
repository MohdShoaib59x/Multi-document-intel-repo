/**
 * Optional seed script — inserts a demo analysis run so the History panel
 * is non-empty without uploading files.
 *
 * Usage (from repo root):
 *   npm run seed -w server
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v4 as uuidv4 } from 'uuid';
import { getDb, insertAnalysisRun, insertDocument } from './index.js';
import { ingestFile } from '../services/ingestion/index.js';
import { analyzeDocuments } from '../services/ai/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.resolve(__dirname, '../../../sample-documents');

const SAMPLE_FILES = [
  'acme-company-profile.txt',
  'acme-financial-summary.csv',
  'acme-supply-agreement.txt',
  'acme-invoice-neo.txt',
];

async function main(): Promise<void> {
  getDb();

  const prompt =
    'Compare these documents side by side. Flag inconsistencies in amounts, names, and dates.';

  const documents = [];
  for (const name of SAMPLE_FILES) {
    const full = path.join(samplesDir, name);
    if (!fs.existsSync(full)) {
      console.warn(`Skipping missing sample: ${name}`);
      continue;
    }
    const buffer = fs.readFileSync(full);
    const mime =
      name.endsWith('.csv') ? 'text/csv' : 'text/plain';
    const extracted = await ingestFile({
      buffer,
      originalFilename: name,
      mimeType: mime,
      sizeBytes: buffer.length,
    });
    documents.push(extracted);
  }

  if (documents.length === 0) {
    throw new Error('No sample documents found to seed');
  }

  const result = await analyzeDocuments(documents, prompt);
  const runId = uuidv4();

  insertAnalysisRun({
    id: runId,
    prompt,
    aiMode: result.metadata.aiMode,
    model: result.metadata.model,
    status: 'completed',
    resultJson: JSON.stringify(result),
    notesJson: JSON.stringify([
      ...(result.metadata.notes ?? []),
      'Seeded via npm run seed -w server',
    ]),
  });

  for (const doc of documents) {
    insertDocument({
      id: doc.documentId,
      runId,
      originalFilename: doc.originalFilename,
      sanitizedFilename: doc.sanitizedFilename,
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

  console.log(`Seeded analysis run ${runId} with ${documents.length} document(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
