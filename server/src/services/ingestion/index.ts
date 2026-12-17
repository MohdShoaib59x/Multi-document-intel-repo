import { v4 as uuidv4 } from 'uuid';
import { getExtension, sanitizeFilename } from '../../utils/sanitize.js';
import type { DocumentFormat, ExtractedDocument } from '../../types/index.js';
import { extractTxt } from './extractors/txt.js';
import { extractCsv } from './extractors/csv.js';
import { extractPdf } from './extractors/pdf.js';
import { extractImage } from './extractors/image.js';

const EXT_TO_FORMAT: Record<string, DocumentFormat> = {
  pdf: 'pdf',
  txt: 'txt',
  text: 'txt',
  csv: 'csv',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  webp: 'image',
};

const MIME_TO_FORMAT: Record<string, DocumentFormat> = {
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/csv': 'csv',
  'image/png': 'image',
  'image/jpeg': 'image',
  'image/webp': 'image',
};

export function detectFormat(
  filename: string,
  mimeType: string,
): DocumentFormat {
  const byMime = MIME_TO_FORMAT[mimeType.toLowerCase()];
  if (byMime) return byMime;
  const ext = getExtension(filename);
  return EXT_TO_FORMAT[ext] ?? 'unknown';
}

export function isAllowedUpload(filename: string, mimeType: string): boolean {
  return detectFormat(filename, mimeType) !== 'unknown';
}

export async function ingestFile(input: {
  buffer: Buffer;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<ExtractedDocument> {
  const documentId = uuidv4();
  const sanitized = sanitizeFilename(input.originalFilename);
  const format = detectFormat(input.originalFilename, input.mimeType);

  const base: Omit<ExtractedDocument, 'extractedText' | 'chunks' | 'metadata' | 'status' | 'errorMessage'> = {
    documentId,
    originalFilename: input.originalFilename,
    sanitizedFilename: sanitized,
    format,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
  };

  if (format === 'unknown') {
    return {
      ...base,
      extractedText: '',
      chunks: [],
      metadata: { truncated: false, charCount: 0 },
      status: 'error',
      errorMessage: `Unsupported file type for "${sanitized}". Allowed: PDF, TXT, CSV, PNG, JPG, WEBP.`,
    };
  }

  if (input.sizeBytes === 0 || input.buffer.length === 0) {
    return {
      ...base,
      extractedText: '',
      chunks: [],
      metadata: { truncated: false, charCount: 0 },
      status: 'error',
      errorMessage: `File "${sanitized}" is empty.`,
    };
  }

  try {
    switch (format) {
      case 'txt': {
        const result = extractTxt(input.buffer);
        if (!result.text.trim()) {
          return {
            ...base,
            extractedText: '',
            chunks: [],
            metadata: { truncated: false, charCount: 0 },
            status: 'error',
            errorMessage: `File "${sanitized}" contains no readable text.`,
          };
        }
        return {
          ...base,
          extractedText: result.text,
          chunks: result.chunks,
          metadata: {
            truncated: result.truncated,
            truncationNote: result.truncationNote,
            charCount: result.charCount,
          },
          status: 'ready',
        };
      }
      case 'csv': {
        const result = extractCsv(input.buffer);
        if (!result.text.trim()) {
          return {
            ...base,
            extractedText: '',
            chunks: [],
            metadata: {
              truncated: false,
              charCount: 0,
              rowCount: 0,
              columnCount: 0,
              columns: [],
            },
            status: 'error',
            errorMessage: `CSV file "${sanitized}" is empty or unreadable.`,
          };
        }
        return {
          ...base,
          extractedText: result.text,
          chunks: result.chunks,
          metadata: {
            truncated: result.truncated,
            truncationNote: result.truncationNote,
            charCount: result.charCount,
            rowCount: result.rowCount,
            columnCount: result.columnCount,
            columns: result.columns,
          },
          status: 'ready',
        };
      }
      case 'pdf': {
        const result = await extractPdf(input.buffer);
        if (!result.text.trim()) {
          return {
            ...base,
            extractedText: '',
            chunks: [],
            metadata: {
              truncated: false,
              truncationNote: result.truncationNote,
              charCount: 0,
              pageCount: result.pageCount,
            },
            status: 'error',
            errorMessage:
              result.truncationNote ||
              `PDF "${sanitized}" contained no extractable text.`,
          };
        }
        return {
          ...base,
          extractedText: result.text,
          chunks: result.chunks,
          metadata: {
            truncated: result.truncated,
            truncationNote: result.truncationNote,
            charCount: result.charCount,
            pageCount: result.pageCount,
          },
          status: 'ready',
        };
      }
      case 'image': {
        const result = await extractImage(input.buffer);
        if (!result.text.trim()) {
          return {
            ...base,
            extractedText: '',
            chunks: [],
            metadata: {
              truncated: false,
              truncationNote: result.truncationNote,
              charCount: 0,
              ocrConfidence: result.ocrConfidence,
            },
            status: 'error',
            errorMessage:
              result.truncationNote ||
              `OCR could not extract text from image "${sanitized}".`,
          };
        }
        return {
          ...base,
          extractedText: result.text,
          chunks: result.chunks,
          metadata: {
            truncated: result.truncated,
            truncationNote: result.truncationNote,
            charCount: result.charCount,
            ocrConfidence: result.ocrConfidence,
          },
          status: 'ready',
        };
      }
      default:
        return {
          ...base,
          extractedText: '',
          chunks: [],
          metadata: { truncated: false, charCount: 0 },
          status: 'error',
          errorMessage: `Unsupported format for "${sanitized}".`,
        };
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unknown extraction error';
    return {
      ...base,
      extractedText: '',
      chunks: [],
      metadata: { truncated: false, charCount: 0 },
      status: 'error',
      errorMessage: `Failed to process "${sanitized}": ${message}`,
    };
  }
}
