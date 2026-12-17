import { Router } from 'express';
import { z } from 'zod';
import { upload } from '../middleware/upload.js';
import {
  createAnalysisRun,
  getRun,
  listRuns,
} from '../services/analysisService.js';
import { resolveAiMode } from '../config.js';
import { AppError } from '../utils/errors.js';

const promptSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(3, 'Prompt must be at least 3 characters')
    .max(4000, 'Prompt must be at most 4000 characters'),
});

export const analysisRouter = Router();

analysisRouter.get('/health', (_req, res) => {
  const ai = resolveAiMode();
  res.json({
    ok: true,
    service: 'multi-document-intelligence-workbench',
    aiMode: ai.mode,
    model: ai.model ?? null,
  });
});

analysisRouter.get('/runs', (req, res, next) => {
  try {
    const limit = Math.min(
      Number.parseInt(String(req.query.limit ?? '50'), 10) || 50,
      100,
    );
    res.json({ runs: listRuns(limit) });
  } catch (err) {
    next(err);
  }
});

analysisRouter.get('/runs/:id', (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    res.json(getRun(id));
  } catch (err) {
    next(err);
  }
});

analysisRouter.post(
  '/analyze',
  upload.array('files', 10),
  async (req, res, next) => {
    try {
      const parsed = promptSchema.safeParse({
        prompt: req.body?.prompt ?? '',
      });
      if (!parsed.success) {
        throw parsed.error;
      }

      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length === 0) {
        throw new AppError(400, 'NO_FILES', 'At least one file is required');
      }

      const outcome = await createAnalysisRun({
        files: files.map((f) => ({
          buffer: f.buffer,
          originalname: f.originalname,
          mimetype: f.mimetype,
          size: f.size,
        })),
        prompt: parsed.data.prompt,
      });

      res.status(201).json({
        runId: outcome.runId,
        documents: outcome.documents.map((d) => ({
          documentId: d.documentId,
          originalFilename: d.originalFilename,
          sanitizedFilename: d.sanitizedFilename,
          format: d.format,
          mimeType: d.mimeType,
          sizeBytes: d.sizeBytes,
          status: d.status,
          errorMessage: d.errorMessage,
          metadata: d.metadata,
          chunkCount: d.chunks.length,
        })),
        result: outcome.result,
      });
    } catch (err) {
      next(err);
    }
  },
);
