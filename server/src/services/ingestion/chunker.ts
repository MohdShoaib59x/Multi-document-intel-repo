import { config } from '../../config.js';
import type { DocumentChunk } from '../../types/index.js';

export function chunkText(
  text: string,
  options?: {
    chunkSize?: number;
    overlap?: number;
    pageBreaks?: number[];
  },
): DocumentChunk[] {
  const chunkSize = options?.chunkSize ?? config.chunkSize;
  const overlap = options?.overlap ?? config.chunkOverlap;
  const normalized = text.replace(/\r\n/g, '\n');

  if (!normalized.trim()) {
    return [];
  }

  if (normalized.length <= chunkSize) {
    return [
      {
        index: 0,
        text: normalized,
        startChar: 0,
        endChar: normalized.length,
        locationLabel: 'chars 0–' + normalized.length,
      },
    ];
  }

  const chunks: DocumentChunk[] = [];
  let start = 0;
  let index = 0;

  while (start < normalized.length) {
    let end = Math.min(start + chunkSize, normalized.length);

    // Prefer breaking on paragraph / sentence boundary
    if (end < normalized.length) {
      const window = normalized.slice(start, end);
      const breakAt = Math.max(
        window.lastIndexOf('\n\n'),
        window.lastIndexOf('\n'),
        window.lastIndexOf('. '),
      );
      if (breakAt > chunkSize * 0.4) {
        end = start + breakAt + 1;
      }
    }

    const slice = normalized.slice(start, end);
    const pageOrRow = estimatePage(start, options?.pageBreaks);

    chunks.push({
      index,
      text: slice,
      startChar: start,
      endChar: end,
      pageOrRow,
      locationLabel: pageOrRow
        ? `page/section ~${pageOrRow}, chars ${start}–${end}`
        : `chars ${start}–${end}`,
    });

    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
    index += 1;

    // Safety valve
    if (index > 500) break;
  }

  return chunks;
}

function estimatePage(charOffset: number, pageBreaks?: number[]): number | undefined {
  if (!pageBreaks || pageBreaks.length === 0) return undefined;
  let page = 1;
  for (let i = 0; i < pageBreaks.length; i++) {
    if (charOffset >= pageBreaks[i]) page = i + 2;
  }
  return page;
}

export function chunkCsvRows(
  rows: string[][],
  columns: string[],
  options?: { rowsPerChunk?: number },
): DocumentChunk[] {
  const rowsPerChunk = options?.rowsPerChunk ?? 25;
  if (rows.length === 0) return [];

  const chunks: DocumentChunk[] = [];
  let charCursor = 0;
  let chunkIndex = 0;

  for (let i = 0; i < rows.length; i += rowsPerChunk) {
    const slice = rows.slice(i, i + rowsPerChunk);
    const lines = slice.map((row, offset) => {
      const rowNum = i + offset + 1;
      const pairs = columns
        .map((col, ci) => `${col}=${row[ci] ?? ''}`)
        .join(' | ');
      return `Row ${rowNum}: ${pairs}`;
    });
    const text = lines.join('\n');
    const startChar = charCursor;
    const endChar = charCursor + text.length;

    chunks.push({
      index: chunkIndex,
      text,
      startChar,
      endChar,
      pageOrRow: i + 1,
      locationLabel: `rows ${i + 1}–${i + slice.length}`,
    });

    charCursor = endChar + 1;
    chunkIndex += 1;
  }

  return chunks;
}
