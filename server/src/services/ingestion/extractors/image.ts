import Tesseract from 'tesseract.js';
import { config } from '../../../config.js';
import { truncateText } from '../../../utils/sanitize.js';
import { chunkText } from '../chunker.js';
import type { DocumentChunk } from '../../../types/index.js';

export async function extractImage(buffer: Buffer): Promise<{
  text: string;
  chunks: DocumentChunk[];
  truncated: boolean;
  truncationNote?: string;
  charCount: number;
  ocrConfidence?: number;
}> {
  const result = await Tesseract.recognize(buffer, 'eng', {
    logger: () => {
      // Suppress verbose OCR logs
    },
  });

  const rawText = (result.data.text || '').replace(/\r\n/g, '\n').trim();
  const confidence = result.data.confidence;

  if (!rawText) {
    return {
      text: '',
      chunks: [],
      truncated: false,
      truncationNote: 'OCR produced no readable text from the image.',
      charCount: 0,
      ocrConfidence: confidence,
    };
  }

  const { text: limited, truncated } = truncateText(
    rawText,
    config.maxCharsPerDocument,
  );

  return {
    text: limited,
    chunks: chunkText(limited),
    truncated,
    truncationNote: truncated
      ? `OCR text truncated to ${config.maxCharsPerDocument} characters for analysis.`
      : undefined,
    charCount: limited.length,
    ocrConfidence: confidence,
  };
}
