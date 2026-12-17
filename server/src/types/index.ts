export type DocumentFormat = 'pdf' | 'txt' | 'csv' | 'image' | 'unknown';

export type FindingKind = 'fact' | 'inference';

export type AiMode = 'openai' | 'anthropic' | 'mock';

export interface ProvenanceRef {
  documentId: string;
  filename: string;
  chunkIndex?: number;
  excerpt: string;
  locationLabel?: string;
}

export interface DocumentChunk {
  index: number;
  text: string;
  startChar: number;
  endChar: number;
  pageOrRow?: number;
  locationLabel: string;
}

export interface ExtractedDocument {
  documentId: string;
  originalFilename: string;
  sanitizedFilename: string;
  format: DocumentFormat;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  chunks: DocumentChunk[];
  metadata: {
    pageCount?: number;
    rowCount?: number;
    columnCount?: number;
    columns?: string[];
    truncated: boolean;
    truncationNote?: string;
    ocrConfidence?: number;
    charCount: number;
  };
  status: 'ready' | 'error';
  errorMessage?: string;
}

export interface ComparisonRow {
  id: string;
  attribute: string;
  values: Record<string, string>;
  documents: string[];
  kind: FindingKind;
  evidence: ProvenanceRef[];
}

export interface DiscrepancyItem {
  id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  documents: string[];
  kind: FindingKind;
  evidence: ProvenanceRef[];
}

export interface MissingInfoItem {
  id: string;
  topic: string;
  description: string;
  expectedIn: string[];
  kind: FindingKind;
  evidence: ProvenanceRef[];
}

export interface KeyValueItem {
  id: string;
  key: string;
  value: string;
  documentId: string;
  filename: string;
  kind: FindingKind;
  evidence: ProvenanceRef[];
}

export interface AnalysisResult {
  comparisonTable: ComparisonRow[];
  consolidatedSummary: string;
  discrepancies: DiscrepancyItem[];
  missingInformation: MissingInfoItem[];
  keyValueExtraction: KeyValueItem[];
  metadata: {
    aiMode: AiMode;
    model?: string;
    analyzedAt: string;
    documentCount: number;
    prompt: string;
    notes?: string[];
  };
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
