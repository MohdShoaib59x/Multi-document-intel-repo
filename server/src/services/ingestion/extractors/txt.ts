import { config } from '../../../config.js';
import { truncateText } from '../../../utils/sanitize.js';
import { chunkText } from '../chunker.js';
import type { DocumentChunk } from '../../../types/index.js';

export function extractTxt(buffer: Buffer): {
  text: string;
  chunks: DocumentChunk[];
  truncated: boolean;
  truncationNote?: string;
  charCount: number;
} {
  let text = buffer.toString('utf8');
  // Strip BOM
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const { text: limited, truncated } = truncateText(
    text,
    config.maxCharsPerDocument,
  );

  return {
    text: limited,
    chunks: chunkText(limited),
    truncated,
    truncationNote: truncated
      ? `Text truncated to ${config.maxCharsPerDocument} characters for analysis.`
      : undefined,
    charCount: limited.length,
  };
}
