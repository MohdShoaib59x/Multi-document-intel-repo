import { resolveAiMode } from '../../config.js';
import type { AnalysisResult, ExtractedDocument } from '../../types/index.js';
import { runMockAnalysis } from './mockAnalyzer.js';
import {
  runAnthropicAnalysis,
  runOpenAiAnalysis,
} from './llmAnalyzer.js';

export async function analyzeDocuments(
  docs: ExtractedDocument[],
  prompt: string,
): Promise<AnalysisResult> {
  const { mode, model } = resolveAiMode();
  const ready = docs.filter((d) => d.status === 'ready');

  if (ready.length === 0) {
    return {
      comparisonTable: [],
      consolidatedSummary:
        '## Consolidated Summary\n\nNo documents were successfully ingested for analysis.',
      discrepancies: [],
      missingInformation: [],
      keyValueExtraction: [],
      metadata: {
        aiMode: mode,
        model,
        analyzedAt: new Date().toISOString(),
        documentCount: 0,
        prompt,
        notes: ['No ready documents available.'],
      },
    };
  }

  try {
    if (mode === 'openai') {
      return await runOpenAiAnalysis(ready, prompt);
    }
    if (mode === 'anthropic') {
      return await runAnthropicAnalysis(ready, prompt);
    }
    return runMockAnalysis(ready, prompt);
  } catch (err) {
    // Fall back to mock so the product always works end-to-end
    const mock = runMockAnalysis(ready, prompt);
    const reason = err instanceof Error ? err.message : 'Unknown LLM error';
    return {
      ...mock,
      metadata: {
        ...mock.metadata,
        notes: [
          ...(mock.metadata.notes ?? []),
          `LLM call failed; used mock fallback. Reason: ${reason}`,
        ],
      },
    };
  }
}
