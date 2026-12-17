import type { AnalysisResult, DocumentSummary } from '../types';

export function resultToMarkdown(
  result: AnalysisResult,
  documents?: DocumentSummary[],
): string {
  const lines: string[] = [
    `# Multi-Document Analysis`,
    ``,
    `- AI mode: **${result.metadata.aiMode}**${result.metadata.model ? ` (${result.metadata.model})` : ''}`,
    `- Analyzed at: ${result.metadata.analyzedAt}`,
    `- Documents: ${result.metadata.documentCount}`,
    `- Prompt: ${result.metadata.prompt}`,
    ``,
  ];

  if (documents?.length) {
    lines.push(`## Documents`, ``);
    for (const d of documents) {
      lines.push(
        `- ${d.originalFilename} [${d.format}] — ${d.status}${d.errorMessage ? `: ${d.errorMessage}` : ''} (${d.chunkCount} chunks)`,
      );
    }
    lines.push(``);
  }

  lines.push(result.consolidatedSummary, ``, `## Comparison Table`, ``);
  if (result.comparisonTable.length === 0) {
    lines.push('_No comparison rows._', ``);
  } else {
    const filenames = [
      ...new Set(
        result.comparisonTable.flatMap((r) => Object.keys(r.values)),
      ),
    ];
    lines.push(
      `| Attribute | Kind | ${filenames.join(' | ')} |`,
      `| --- | --- | ${filenames.map(() => '---').join(' | ')} |`,
    );
    for (const row of result.comparisonTable) {
      lines.push(
        `| ${row.attribute} | ${row.kind} | ${filenames.map((f) => row.values[f] ?? '—').join(' | ')} |`,
      );
    }
    lines.push(``);
  }

  lines.push(`## Discrepancies`, ``);
  for (const d of result.discrepancies) {
    lines.push(
      `### ${d.title} (${d.severity}, ${d.kind})`,
      d.description,
      `Evidence: ${d.evidence.map((e) => `${e.filename}: "${e.excerpt}"`).join('; ') || 'n/a'}`,
      ``,
    );
  }

  lines.push(`## Missing Information`, ``);
  for (const m of result.missingInformation) {
    lines.push(
      `- **${m.topic}** (${m.kind}): ${m.description}`,
    );
  }
  lines.push(``);

  lines.push(`## Key-Value Extraction`, ``);
  for (const kv of result.keyValueExtraction) {
    lines.push(
      `- **${kv.key}** = ${kv.value} _(from ${kv.filename}, ${kv.kind})_`,
    );
  }

  return lines.join('\n');
}

export function resultToJson(
  result: AnalysisResult,
  documents?: DocumentSummary[],
): string {
  return JSON.stringify({ documents, result }, null, 2);
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}
