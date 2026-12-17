import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runMockAnalysis } from './mockAnalyzer.js';
import type { ExtractedDocument } from '../../types/index.js';

function makeDoc(
  overrides: Partial<ExtractedDocument> & {
    documentId: string;
    originalFilename: string;
    extractedText: string;
  },
): ExtractedDocument {
  return {
    sanitizedFilename: overrides.originalFilename,
    format: 'txt',
    mimeType: 'text/plain',
    sizeBytes: overrides.extractedText.length,
    chunks: [
      {
        index: 0,
        text: overrides.extractedText,
        startChar: 0,
        endChar: overrides.extractedText.length,
        locationLabel: `chars 0–${overrides.extractedText.length}`,
      },
    ],
    metadata: {
      truncated: false,
      charCount: overrides.extractedText.length,
    },
    status: 'ready',
    ...overrides,
  };
}

describe('runMockAnalysis', () => {
  it('preserves per-document provenance and flags monetary discrepancies', () => {
    const docs = [
      makeDoc({
        documentId: 'doc-profile',
        originalFilename: 'profile.txt',
        extractedText: [
          'Company: Acme Demo Corp',
          'Contact Email: finance@acme.example',
          'Requested Amount: USD 2,500,000',
          'Prepared Date: 03-Feb-2025',
        ].join('\n'),
      }),
      makeDoc({
        documentId: 'doc-invoice',
        originalFilename: 'invoice.txt',
        extractedText: [
          'Seller: Acme Demo Corp',
          'Invoice Date: 15-Jan-2025',
          'Total Due: USD 58,800.00',
          'Email: ar@acme.example',
        ].join('\n'),
      }),
    ];

    const result = runMockAnalysis(
      docs,
      'Compare documents and flag discrepancies in amounts and contacts.',
    );

    assert.equal(result.metadata.aiMode, 'mock');
    assert.equal(result.metadata.documentCount, 2);
    assert.ok(result.comparisonTable.length > 0, 'expected comparison rows');
    assert.ok(result.keyValueExtraction.length > 0, 'expected key-values');
    assert.ok(
      result.discrepancies.length > 0,
      'expected at least one discrepancy between differing monetary figures',
    );

    // Every comparison row should reference both document IDs (collective analysis)
    for (const row of result.comparisonTable) {
      assert.ok(
        row.documents.includes('doc-profile'),
        `row "${row.attribute}" missing profile document id`,
      );
      assert.ok(
        row.documents.includes('doc-invoice'),
        `row "${row.attribute}" missing invoice document id`,
      );
    }

    // Provenance: evidence must point back to real filenames / ids
    const withEvidence = result.discrepancies.filter((d) => d.evidence.length > 0);
    assert.ok(withEvidence.length > 0, 'discrepancies should cite evidence');
    for (const item of withEvidence) {
      for (const ev of item.evidence) {
        assert.ok(
          ev.documentId === 'doc-profile' || ev.documentId === 'doc-invoice',
          'evidence documentId must match an uploaded document',
        );
        assert.ok(ev.filename.length > 0, 'evidence must include filename');
        assert.ok(ev.excerpt.length > 0, 'evidence must include excerpt');
      }
    }

    // Fact vs inference distinction is present
    const kinds = new Set([
      ...result.comparisonTable.map((r) => r.kind),
      ...result.discrepancies.map((d) => d.kind),
      ...result.keyValueExtraction.map((k) => k.kind),
    ]);
    assert.ok(kinds.has('fact'), 'expected extracted facts');
    assert.ok(kinds.has('inference'), 'expected AI inferences');

    assert.match(result.consolidatedSummary, /Consolidated Summary/i);
  });

  it('returns a safe empty analysis when no ready documents exist', () => {
    const result = runMockAnalysis([], 'anything');
    assert.equal(result.metadata.documentCount, 0);
    assert.equal(result.comparisonTable.length, 0);
    assert.equal(result.keyValueExtraction.length, 0);
  });
});
