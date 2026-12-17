export type FindingKind = 'fact' | 'inference';
export type AiMode = 'openai' | 'anthropic' | 'mock';

export interface ProvenanceRef {
  documentId: string;
  filename: string;
  chunkIndex?: number;
  excerpt: string;
  locationLabel?: string;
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

export interface DocumentSummary {
  documentId: string;
  originalFilename: string;
  sanitizedFilename: string;
  format: string;
  mimeType: string;
  sizeBytes: number;
  status: 'ready' | 'error';
  errorMessage?: string;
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
  chunkCount: number;
}

export interface AnalyzeResponse {
  runId: string;
  documents: DocumentSummary[];
  result: AnalysisResult;
}

export interface RunListItem {
  id: string;
  prompt: string;
  aiMode: string;
  model: string | null;
  status: string;
  createdAt: string;
  documentCount: number;
}

export interface RunDetail {
  id: string;
  prompt: string;
  aiMode: string;
  model: string | null;
  status: string;
  createdAt: string;
  result: AnalysisResult;
  documents: Array<{
    id: string;
    originalFilename: string;
    sanitizedFilename: string;
    format: string;
    mimeType: string;
    sizeBytes: number;
    status: string;
    errorMessage: string | null;
    metadata: DocumentSummary['metadata'];
    chunkCount: number;
    extractedTextPreview: string;
  }>;
}

export type ResultSection =
  | 'summary'
  | 'comparison'
  | 'discrepancies'
  | 'missing'
  | 'keyvalues';
