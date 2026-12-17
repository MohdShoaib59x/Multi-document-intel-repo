import { parse } from 'csv-parse/sync';
import { config } from '../../../config.js';
import { truncateText } from '../../../utils/sanitize.js';
import { chunkCsvRows, chunkText } from '../chunker.js';
import type { DocumentChunk } from '../../../types/index.js';

export function extractCsv(buffer: Buffer): {
  text: string;
  chunks: DocumentChunk[];
  truncated: boolean;
  truncationNote?: string;
  charCount: number;
  rowCount: number;
  columnCount: number;
  columns: string[];
} {
  const raw = buffer.toString('utf8').replace(/^\uFEFF/, '');

  if (!raw.trim()) {
    return {
      text: '',
      chunks: [],
      truncated: false,
      charCount: 0,
      rowCount: 0,
      columnCount: 0,
      columns: [],
    };
  }

  let records: string[][];
  try {
    records = parse(raw, {
      relax_column_count: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    }) as string[][];
  } catch (err) {
    // Fallback: treat as plain text if CSV parsing fails
    const { text: limited, truncated } = truncateText(
      raw,
      config.maxCharsPerDocument,
    );
    return {
      text: limited,
      chunks: chunkText(limited),
      truncated,
      truncationNote: truncated
        ? `CSV parse failed; treated as text and truncated to ${config.maxCharsPerDocument} characters.`
        : `CSV parse failed (${err instanceof Error ? err.message : 'unknown'}); treated as plain text.`,
      charCount: limited.length,
      rowCount: 0,
      columnCount: 0,
      columns: [],
    };
  }

  if (records.length === 0) {
    return {
      text: '',
      chunks: [],
      truncated: false,
      charCount: 0,
      rowCount: 0,
      columnCount: 0,
      columns: [],
    };
  }

  const header = records[0].map((h, i) => h || `col_${i + 1}`);
  const dataRows = records.slice(1);
  const maxRows = 2000;
  const truncatedRows = dataRows.length > maxRows;
  const limitedRows = truncatedRows ? dataRows.slice(0, maxRows) : dataRows;

  const summaryLines = [
    `CSV columns: ${header.join(', ')}`,
    `Row count (data): ${dataRows.length}${truncatedRows ? ` (using first ${maxRows})` : ''}`,
    '',
    ...limitedRows.map((row, i) => {
      const pairs = header
        .map((col, ci) => `${col}: ${row[ci] ?? ''}`)
        .join('; ');
      return `Row ${i + 1}: ${pairs}`;
    }),
  ];

  let text = summaryLines.join('\n');
  const { text: limited, truncated: charTruncated } = truncateText(
    text,
    config.maxCharsPerDocument,
  );
  text = limited;

  const chunks = chunkCsvRows(limitedRows, header);

  return {
    text,
    chunks: chunks.length > 0 ? chunks : chunkText(text),
    truncated: truncatedRows || charTruncated,
    truncationNote:
      truncatedRows || charTruncated
        ? `CSV content limited${truncatedRows ? ` to first ${maxRows} rows` : ''}${charTruncated ? ` and ${config.maxCharsPerDocument} characters` : ''}.`
        : undefined,
    charCount: text.length,
    rowCount: dataRows.length,
    columnCount: header.length,
    columns: header,
  };
}
