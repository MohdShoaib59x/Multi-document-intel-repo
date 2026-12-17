import OpenAI from 'openai';
import { config } from '../../config.js';
import type {
  AnalysisResult,
  ExtractedDocument,
  AiMode,
} from '../../types/index.js';
import { runMockAnalysis } from './mockAnalyzer.js';

const ANALYSIS_SCHEMA_HINT = `
Return ONLY valid JSON matching this TypeScript-like shape:
{
  "comparisonTable": [{
    "id": string,
    "attribute": string,
    "values": { [filename: string]: string },
    "documents": string[],  // document IDs
    "kind": "fact" | "inference",
    "evidence": [{ "documentId": string, "filename": string, "excerpt": string, "locationLabel"?: string, "chunkIndex"?: number }]
  }],
  "consolidatedSummary": string,  // markdown
  "discrepancies": [{
    "id": string,
    "title": string,
    "description": string,
    "severity": "low" | "medium" | "high",
    "documents": string[],
    "kind": "fact" | "inference",
    "evidence": [...]
  }],
  "missingInformation": [{
    "id": string,
    "topic": string,
    "description": string,
    "expectedIn": string[],  // filenames
    "kind": "fact" | "inference",
    "evidence": [...]
  }],
  "keyValueExtraction": [{
    "id": string,
    "key": string,
    "value": string,
    "documentId": string,
    "filename": string,
    "kind": "fact" | "inference",
    "evidence": [...]
  }]
}

Rules:
- Distinguish Extracted Facts (kind="fact") from AI Interpretation (kind="inference").
- Every item must cite supporting documentId(s) and short excerpts from the provided text.
- Do not invent document IDs or filenames; use only those provided.
- Analyze both individually and collectively across documents.
`;

function buildDocumentContext(docs: ExtractedDocument[]): string {
  return docs
    .map((d) => {
      const chunkPreview = d.chunks
        .slice(0, 8)
        .map(
          (c) =>
            `[chunk ${c.index} | ${c.locationLabel}]\n${c.text.slice(0, 1500)}`,
        )
        .join('\n\n');
      return [
        `=== DOCUMENT ===`,
        `documentId: ${d.documentId}`,
        `filename: ${d.originalFilename}`,
        `format: ${d.format}`,
        `charCount: ${d.metadata.charCount}`,
        `truncated: ${d.metadata.truncated}`,
        `--- content ---`,
        chunkPreview || d.extractedText.slice(0, 12000),
      ].join('\n');
    })
    .join('\n\n');
}

function coerceResult(
  parsed: Partial<AnalysisResult>,
  docs: ExtractedDocument[],
  prompt: string,
  mode: AiMode,
  model?: string,
): AnalysisResult {
  const fallback = runMockAnalysis(docs, prompt);
  return {
    comparisonTable: Array.isArray(parsed.comparisonTable)
      ? parsed.comparisonTable
      : fallback.comparisonTable,
    consolidatedSummary:
      typeof parsed.consolidatedSummary === 'string'
        ? parsed.consolidatedSummary
        : fallback.consolidatedSummary,
    discrepancies: Array.isArray(parsed.discrepancies)
      ? parsed.discrepancies
      : fallback.discrepancies,
    missingInformation: Array.isArray(parsed.missingInformation)
      ? parsed.missingInformation
      : fallback.missingInformation,
    keyValueExtraction: Array.isArray(parsed.keyValueExtraction)
      ? parsed.keyValueExtraction
      : fallback.keyValueExtraction,
    metadata: {
      aiMode: mode,
      model,
      analyzedAt: new Date().toISOString(),
      documentCount: docs.length,
      prompt,
      notes: [
        `LLM analyzer (${mode}${model ? ` / ${model}` : ''})`,
        'Findings with kind="fact" should be grounded in document text; kind="inference" are model interpretations.',
      ],
    },
  };
}

function extractJson(content: string): unknown {
  const trimmed = content.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence?.[1]) {
      return JSON.parse(fence[1].trim());
    }
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Model response was not valid JSON');
  }
}

export async function runOpenAiAnalysis(
  docs: ExtractedDocument[],
  prompt: string,
): Promise<AnalysisResult> {
  const client = new OpenAI({ apiKey: config.openaiApiKey });
  const context = buildDocumentContext(docs);

  const completion = await client.chat.completions.create({
    model: config.openaiModel,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You are a careful multi-document analysis assistant. Ground claims in provided excerpts. Never fabricate provenance.',
      },
      {
        role: 'user',
        content: `${ANALYSIS_SCHEMA_HINT}\n\nUser analysis prompt:\n${prompt}\n\nDocuments:\n${context}`,
      },
    ],
  });

  const content = completion.choices[0]?.message?.content ?? '{}';
  const parsed = extractJson(content) as Partial<AnalysisResult>;
  return coerceResult(parsed, docs, prompt, 'openai', config.openaiModel);
}

export async function runAnthropicAnalysis(
  docs: ExtractedDocument[],
  prompt: string,
): Promise<AnalysisResult> {
  // Lightweight Anthropic Messages API via fetch to avoid extra SDK dependency weight.
  const context = buildDocumentContext(docs);
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': config.anthropicApiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.anthropicModel,
      max_tokens: 4096,
      temperature: 0.2,
      messages: [
        {
          role: 'user',
          content: `${ANALYSIS_SCHEMA_HINT}\n\nUser analysis prompt:\n${prompt}\n\nDocuments:\n${context}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Anthropic API error ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text =
    data.content?.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n') ??
    '{}';
  const parsed = extractJson(text) as Partial<AnalysisResult>;
  return coerceResult(parsed, docs, prompt, 'anthropic', config.anthropicModel);
}
