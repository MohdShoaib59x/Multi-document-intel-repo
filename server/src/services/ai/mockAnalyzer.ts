import { v4 as uuidv4 } from 'uuid';
import { excerptAround } from '../../utils/sanitize.js';
import type {
  AnalysisResult,
  ComparisonRow,
  DiscrepancyItem,
  ExtractedDocument,
  KeyValueItem,
  MissingInfoItem,
  ProvenanceRef,
} from '../../types/index.js';

const MONEY_RE =
  /(?:USD|INR|EUR|GBP|\$|₹|€|£)\s*[\d,]+(?:\.\d+)?|\b[\d,]+\.\d{2}\b/gi;
const DATE_RE =
  /\b(?:\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const COMPANY_RE =
  /\b(?:Company|Entity|Applicant|Organization|Client)\s*[:=]\s*(.+)$/gim;
const KEY_VALUE_LINE_RE =
  /^\s*([A-Za-z][A-Za-z0-9 /_\-]{1,40})\s*[:=]\s*(.+)$/gm;

function provenance(
  doc: ExtractedDocument,
  needle: string,
  locationLabel?: string,
): ProvenanceRef {
  return {
    documentId: doc.documentId,
    filename: doc.originalFilename,
    excerpt: excerptAround(doc.extractedText, needle || doc.extractedText.slice(0, 40)),
    locationLabel:
      locationLabel ||
      doc.chunks[0]?.locationLabel ||
      `chars 0–${Math.min(160, doc.extractedText.length)}`,
    chunkIndex: 0,
  };
}

function uniqueMatches(text: string, re: RegExp): string[] {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const clone = new RegExp(re.source, flags);
  const found = text.match(clone) ?? [];
  return [...new Set(found.map((s) => s.trim()).filter(Boolean))];
}

function extractLabeled(text: string, label: RegExp): string | undefined {
  const m = label.exec(text);
  return m?.[1]?.trim();
}

function buildKeyValues(docs: ExtractedDocument[]): KeyValueItem[] {
  const items: KeyValueItem[] = [];

  for (const doc of docs) {
    const seen = new Set<string>();
    KEY_VALUE_LINE_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = KEY_VALUE_LINE_RE.exec(doc.extractedText)) !== null) {
      const key = match[1].trim();
      const value = match[2].trim();
      const dedupe = `${key.toLowerCase()}::${value.toLowerCase()}`;
      if (seen.has(dedupe) || value.length > 200) continue;
      seen.add(dedupe);
      items.push({
        id: uuidv4(),
        key,
        value,
        documentId: doc.documentId,
        filename: doc.originalFilename,
        kind: 'fact',
        evidence: [provenance(doc, value)],
      });
      if (items.length >= 80) return items;
    }

    for (const money of uniqueMatches(doc.extractedText, MONEY_RE).slice(0, 8)) {
      items.push({
        id: uuidv4(),
        key: 'Monetary amount',
        value: money,
        documentId: doc.documentId,
        filename: doc.originalFilename,
        kind: 'fact',
        evidence: [provenance(doc, money)],
      });
    }

    for (const date of uniqueMatches(doc.extractedText, DATE_RE).slice(0, 8)) {
      items.push({
        id: uuidv4(),
        key: 'Date',
        value: date,
        documentId: doc.documentId,
        filename: doc.originalFilename,
        kind: 'fact',
        evidence: [provenance(doc, date)],
      });
    }
  }

  return items;
}

function buildComparison(docs: ExtractedDocument[]): ComparisonRow[] {
  const rows: ComparisonRow[] = [];

  const attributes: { name: string; extractor: (t: string) => string | undefined }[] = [
    {
      name: 'Company / Entity',
      extractor: (t) =>
        extractLabeled(t, COMPANY_RE) ||
        extractLabeled(t, /\b(?:Name|Legal Name)\s*[:=]\s*(.+)$/im),
    },
    {
      name: 'Primary date(s)',
      extractor: (t) => uniqueMatches(t, DATE_RE).slice(0, 3).join('; ') || undefined,
    },
    {
      name: 'Monetary figures',
      extractor: (t) => uniqueMatches(t, MONEY_RE).slice(0, 4).join('; ') || undefined,
    },
    {
      name: 'Contact email',
      extractor: (t) => uniqueMatches(t, EMAIL_RE)[0],
    },
    {
      name: 'Document format',
      extractor: () => undefined,
    },
  ];

  for (const attr of attributes) {
    const values: Record<string, string> = {};
    const evidence: ProvenanceRef[] = [];
    const docIds: string[] = [];

    for (const doc of docs) {
      let value: string | undefined;
      if (attr.name === 'Document format') {
        value = doc.format.toUpperCase();
      } else {
        value = attr.extractor(doc.extractedText);
      }
      values[doc.originalFilename] = value ?? '— not found —';
      docIds.push(doc.documentId);
      if (value && value !== '— not found —') {
        evidence.push(provenance(doc, value.split(';')[0]));
      }
    }

    rows.push({
      id: uuidv4(),
      attribute: attr.name,
      values,
      documents: docIds,
      kind: attr.name === 'Document format' ? 'fact' : 'fact',
      evidence,
    });
  }

  // Per-document char / structure stats as facts
  const sizeValues: Record<string, string> = {};
  const sizeEvidence: ProvenanceRef[] = [];
  const sizeDocIds: string[] = [];
  for (const doc of docs) {
    const parts = [`${doc.metadata.charCount} chars`];
    if (doc.metadata.pageCount != null) parts.push(`${doc.metadata.pageCount} pages`);
    if (doc.metadata.rowCount != null) parts.push(`${doc.metadata.rowCount} rows`);
    sizeValues[doc.originalFilename] = parts.join(', ');
    sizeDocIds.push(doc.documentId);
    sizeEvidence.push(
      provenance(doc, '', `metadata · ${doc.chunks.length} chunk(s)`),
    );
  }
  rows.push({
    id: uuidv4(),
    attribute: 'Extracted size',
    values: sizeValues,
    documents: sizeDocIds,
    kind: 'fact',
    evidence: sizeEvidence,
  });

  return rows;
}

function buildDiscrepancies(
  docs: ExtractedDocument[],
  comparison: ComparisonRow[],
): DiscrepancyItem[] {
  const items: DiscrepancyItem[] = [];

  for (const row of comparison) {
    if (row.attribute === 'Document format' || row.attribute === 'Extracted size') {
      continue;
    }
    const present = Object.entries(row.values).filter(
      ([, v]) => v && !v.startsWith('—'),
    );
    const uniqueVals = new Set(present.map(([, v]) => v.toLowerCase()));
    if (uniqueVals.size > 1) {
      items.push({
        id: uuidv4(),
        title: `Inconsistent ${row.attribute}`,
        description: `Documents report different values for "${row.attribute}": ${present
          .map(([f, v]) => `${f}=${v}`)
          .join('; ')}.`,
        severity: row.attribute.toLowerCase().includes('monetar')
          ? 'high'
          : 'medium',
        documents: row.documents,
        kind: 'inference',
        evidence: row.evidence,
      });
    }
  }

  // Cross-doc money set comparison
  if (docs.length >= 2) {
    const moneyByDoc = docs.map((d) => ({
      doc: d,
      amounts: uniqueMatches(d.extractedText, MONEY_RE),
    }));
    const allAmounts = moneyByDoc.flatMap((m) => m.amounts);
    const uniqueAmounts = new Set(allAmounts.map((a) => a.replace(/\s/g, '')));
    if (uniqueAmounts.size > 1 && allAmounts.length >= 2) {
      items.push({
        id: uuidv4(),
        title: 'Monetary figures differ across documents',
        description:
          'Multiple distinct monetary amounts were found across the uploaded set. Review whether they refer to the same obligation or reporting period.',
        severity: 'high',
        documents: docs.map((d) => d.documentId),
        kind: 'inference',
        evidence: moneyByDoc
          .filter((m) => m.amounts[0])
          .map((m) => provenance(m.doc, m.amounts[0])),
      });
    }
  }

  if (items.length === 0 && docs.length >= 2) {
    items.push({
      id: uuidv4(),
      title: 'No strong numeric/textual conflicts detected',
      description:
        'The deterministic mock analyzer did not find conflicting labeled fields or monetary mismatches. Provide an API key for deeper LLM-based discrepancy detection, or refine the analysis prompt.',
      severity: 'low',
      documents: docs.map((d) => d.documentId),
      kind: 'inference',
      evidence: docs.slice(0, 2).map((d) => provenance(d, d.extractedText.slice(0, 40))),
    });
  }

  return items;
}

function buildMissing(docs: ExtractedDocument[], prompt: string): MissingInfoItem[] {
  const items: MissingInfoItem[] = [];
  const expectedTopics = [
    { topic: 'Company / legal name', re: /company|entity|applicant|legal name/i },
    { topic: 'Date', re: DATE_RE },
    { topic: 'Monetary amount', re: MONEY_RE },
    { topic: 'Contact email', re: EMAIL_RE },
    { topic: 'Address', re: /\baddress\b/i },
    { topic: 'Signature / signatory', re: /signat|signed by|authorized/i },
  ];

  const promptWantsFinancial = /financ|revenue|obligation|discrepan|compar/i.test(
    prompt,
  );

  for (const topic of expectedTopics) {
    const presentIn: ExtractedDocument[] = [];
    const missingFrom: ExtractedDocument[] = [];
    for (const doc of docs) {
      const hit =
        topic.re instanceof RegExp && topic.re.flags.includes('g')
          ? topic.re.test(doc.extractedText) ||
            new RegExp(topic.re.source, topic.re.flags.replace('g', '')).test(
              doc.extractedText,
            )
          : topic.re.test(doc.extractedText);
      // Reset lastIndex for global regexes
      if (topic.re.global) topic.re.lastIndex = 0;
      if (hit) presentIn.push(doc);
      else missingFrom.push(doc);
    }

    if (missingFrom.length > 0 && (presentIn.length > 0 || promptWantsFinancial)) {
      items.push({
        id: uuidv4(),
        topic: topic.topic,
        description:
          presentIn.length > 0
            ? `"${topic.topic}" appears in ${presentIn.map((d) => d.originalFilename).join(', ')} but is missing from ${missingFrom.map((d) => d.originalFilename).join(', ')}.`
            : `"${topic.topic}" was not detected in any uploaded document.`,
        expectedIn: missingFrom.map((d) => d.originalFilename),
        kind: 'inference',
        evidence: presentIn.slice(0, 2).map((d) => provenance(d, topic.topic)),
      });
    }
  }

  return items;
}

function buildSummary(
  docs: ExtractedDocument[],
  comparison: ComparisonRow[],
  discrepancies: DiscrepancyItem[],
  missing: MissingInfoItem[],
  prompt: string,
): string {
  const names = docs.map((d) => d.originalFilename).join(', ');
  const companyRow = comparison.find((r) => r.attribute === 'Company / Entity');
  const companies = companyRow
    ? Object.values(companyRow.values).filter((v) => !v.startsWith('—'))
    : [];

  const lines = [
    `## Consolidated Summary`,
    ``,
    `Analyzed **${docs.length}** document(s): ${names}.`,
    ``,
    `**User prompt:** ${prompt}`,
    ``,
    companies.length
      ? `Identified entity label(s): ${[...new Set(companies)].join('; ')}.`
      : `No consistent company/entity label was extracted across all files.`,
    ``,
    `### Per-document notes`,
    ...docs.map((d) => {
      const trunc = d.metadata.truncated
        ? ` Content was truncated (${d.metadata.truncationNote ?? 'limit reached'}).`
        : '';
      return `- **${d.originalFilename}** (${d.format}, ${d.metadata.charCount} chars, ${d.chunks.length} chunk(s)).${trunc}`;
    }),
    ``,
    `### Cross-document findings`,
    `- Discrepancies flagged: **${discrepancies.filter((d) => d.severity !== 'low').length}** material, **${discrepancies.length}** total.`,
    `- Missing-information items: **${missing.length}**.`,
    ``,
    `> This summary was produced by the **deterministic mock analyzer** (no LLM API key / offline mode). Extracted facts are regex/structure grounded; discrepancy and missing-info judgments are heuristic inferences.`,
  ];

  return lines.join('\n');
}

export function runMockAnalysis(
  docs: ExtractedDocument[],
  prompt: string,
): AnalysisResult {
  const ready = docs.filter((d) => d.status === 'ready');

  if (ready.length === 0) {
    return {
      comparisonTable: [],
      consolidatedSummary:
        '## Consolidated Summary\n\nNo documents were available for analysis.',
      discrepancies: [],
      missingInformation: [],
      keyValueExtraction: [],
      metadata: {
        aiMode: 'mock',
        analyzedAt: new Date().toISOString(),
        documentCount: 0,
        prompt,
        notes: [
          'Mock analyzer active — no ready documents supplied.',
        ],
      },
    };
  }

  const comparisonTable = buildComparison(ready);
  const keyValueExtraction = buildKeyValues(ready);
  const discrepancies = buildDiscrepancies(ready, comparisonTable);
  const missingInformation = buildMissing(ready, prompt);
  const consolidatedSummary = buildSummary(
    ready,
    comparisonTable,
    discrepancies,
    missingInformation,
    prompt,
  );

  return {
    comparisonTable,
    consolidatedSummary,
    discrepancies,
    missingInformation,
    keyValueExtraction,
    metadata: {
      aiMode: 'mock',
      analyzedAt: new Date().toISOString(),
      documentCount: ready.length,
      prompt,
      notes: [
        'Mock analyzer active — deterministic, structured fallback (no external LLM call).',
        'Findings marked "fact" are grounded in extracted text; "inference" items are heuristic judgments.',
      ],
    },
  };
}
