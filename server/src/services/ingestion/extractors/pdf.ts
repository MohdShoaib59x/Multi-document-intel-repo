import pdfParse from 'pdf-parse';
import { config } from '../../../config.js';
import { truncateText } from '../../../utils/sanitize.js';
import { chunkText } from '../chunker.js';
import type { DocumentChunk } from '../../../types/index.js';

export async function extractPdf(buffer: Buffer): Promise<{
  text: string;
  chunks: DocumentChunk[];
  truncated: boolean;
  truncationNote?: string;
  charCount: number;
  pageCount: number;
}> {
  const parsed = await pdfParse(buffer);
  const pageCount = parsed.numpages || 0;
  let text = (parsed.text || '').replace(/\r\n/g, '\n').trim();

  if (!text) {
    return {
      text: '',
      chunks: [],
      truncated: false,
      truncationNote: 'PDF contained no extractable text (may be scanned). Try uploading as an image for OCR.',
      charCount: 0,
      pageCount,
    };
  }

  const { text: limited, truncated } = truncateText(
    text,
    config.maxCharsPerDocument,
  );

  // Approximate page breaks by form-feed or equal split
  const formFeeds: number[] = [];
  for (let i = 0; i < limited.length; i++) {
    if (limited[i] === '\f') formFeeds.push(i);
  }

  return {
    text: limited,
    chunks: chunkText(limited, { pageBreaks: formFeeds }),
    truncated,
    truncationNote: truncated
      ? `PDF text truncated to ${config.maxCharsPerDocument} characters for analysis.`
      : undefined,
    charCount: limited.length,
    pageCount,
  };
}
