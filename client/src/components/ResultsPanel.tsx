import { useMemo, useState } from 'react';
import type {
  AnalysisResult,
  DocumentSummary,
  ResultSection,
} from '../types';
import { KindBadge } from './KindBadge';
import { AiModeBanner } from './AiModeBanner';
import { copyText, resultToJson, resultToMarkdown } from '../lib/export';

const SECTIONS: { id: ResultSection; label: string }[] = [
  { id: 'summary', label: 'Summary' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'discrepancies', label: 'Discrepancies' },
  { id: 'missing', label: 'Missing info' },
  { id: 'keyvalues', label: 'Key-values' },
];

function EvidenceList({
  evidence,
}: {
  evidence: AnalysisResult['discrepancies'][0]['evidence'];
}) {
  if (!evidence?.length) return null;
  return (
    <ul className="mt-2 space-y-1.5 border-l-2 border-[var(--color-line)] pl-3 text-xs text-[var(--color-ink-muted)]">
      {evidence.map((e, i) => (
        <li key={`${e.documentId}-${i}`}>
          <span className="font-semibold text-[var(--color-ink)]">
            {e.filename}
          </span>
          {e.locationLabel ? (
            <span className="text-[var(--color-ink-muted)]">
              {' '}
              · {e.locationLabel}
            </span>
          ) : null}
          <p className="mt-0.5 italic text-[var(--color-ink)]">
            “{e.excerpt}”
          </p>
        </li>
      ))}
    </ul>
  );
}

export function ResultsPanel({
  result,
  documents,
}: {
  result: AnalysisResult;
  documents: DocumentSummary[];
}) {
  const [section, setSection] = useState<ResultSection>('summary');
  const [kindFilter, setKindFilter] = useState<'all' | 'fact' | 'inference'>(
    'all',
  );
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  const filenames = useMemo(() => {
    const set = new Set<string>();
    for (const row of result.comparisonTable) {
      Object.keys(row.values).forEach((k) => set.add(k));
    }
    documents.forEach((d) => set.add(d.originalFilename));
    return Array.from(set);
  }, [result.comparisonTable, documents]);

  async function handleCopy(format: 'markdown' | 'json') {
    const text =
      format === 'markdown'
        ? resultToMarkdown(result, documents)
        : resultToJson(result, documents);
    await copyText(text);
    setCopyMsg(`Copied ${format}`);
    window.setTimeout(() => setCopyMsg(null), 2000);
  }

  const discrepancies = result.discrepancies.filter(
    (d) => kindFilter === 'all' || d.kind === kindFilter,
  );
  const missing = result.missingInformation.filter(
    (d) => kindFilter === 'all' || d.kind === kindFilter,
  );
  const keyValues = result.keyValueExtraction.filter(
    (d) => kindFilter === 'all' || d.kind === kindFilter,
  );
  const comparison = result.comparisonTable.filter(
    (d) => kindFilter === 'all' || d.kind === kindFilter,
  );

  return (
    <div className="space-y-4">
      <AiModeBanner
        mode={result.metadata.aiMode}
        model={result.metadata.model}
        notes={result.metadata.notes}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-[var(--color-line)] bg-white p-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                section === s.id
                  ? 'bg-[var(--color-accent)] text-white'
                  : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-paper)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kindFilter}
            onChange={(e) =>
              setKindFilter(e.target.value as 'all' | 'fact' | 'inference')
            }
            className="rounded-md border border-[var(--color-line)] bg-white px-2 py-1.5 text-xs"
          >
            <option value="all">All kinds</option>
            <option value="fact">Extracted facts</option>
            <option value="inference">AI inferences</option>
          </select>
          <button
            type="button"
            onClick={() => void handleCopy('markdown')}
            className="rounded-md border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[var(--color-accent)]"
          >
            Copy Markdown
          </button>
          <button
            type="button"
            onClick={() => void handleCopy('json')}
            className="rounded-md border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[var(--color-accent)]"
          >
            Copy JSON
          </button>
          {copyMsg && (
            <span className="text-xs font-medium text-[var(--color-accent)]">
              {copyMsg}
            </span>
          )}
        </div>
      </div>

      {documents.length > 0 && (
        <div className="rounded-lg border border-[var(--color-line)] bg-white p-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
            Ingested documents
          </h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {documents.map((d) => (
              <li
                key={d.documentId}
                className="rounded-md bg-[var(--color-paper)] px-3 py-2 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{d.originalFilename}</p>
                  <span
                    className={`shrink-0 text-[10px] font-bold uppercase ${
                      d.status === 'ready'
                        ? 'text-[var(--color-fact)]'
                        : 'text-[var(--color-danger)]'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                  {d.format.toUpperCase()} · {d.chunkCount} chunks ·{' '}
                  {d.metadata.charCount} chars
                  {d.metadata.truncated ? ' · truncated' : ''}
                </p>
                {d.errorMessage && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">
                    {d.errorMessage}
                  </p>
                )}
                {d.metadata.truncationNote && (
                  <p className="mt-1 text-xs text-[var(--color-warn)]">
                    {d.metadata.truncationNote}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-[var(--color-line)] bg-white p-4 shadow-sm">
        {section === 'summary' && (
          <div className="prose-workbench space-y-2 whitespace-pre-wrap text-sm leading-relaxed">
            {result.consolidatedSummary}
          </div>
        )}

        {section === 'comparison' && (
          <div className="overflow-x-auto">
            {comparison.length === 0 ? (
              <p className="text-sm text-[var(--color-ink-muted)]">
                No comparison rows for this filter.
              </p>
            ) : (
              <table className="min-w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)] text-xs uppercase tracking-wide text-[var(--color-ink-muted)]">
                    <th className="px-2 py-2">Attribute</th>
                    <th className="px-2 py-2">Kind</th>
                    {filenames.map((f) => (
                      <th key={f} className="px-2 py-2">
                        {f}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparison.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-[var(--color-line)] align-top"
                    >
                      <td className="px-2 py-3 font-medium">{row.attribute}</td>
                      <td className="px-2 py-3">
                        <KindBadge kind={row.kind} />
                      </td>
                      {filenames.map((f) => (
                        <td key={f} className="px-2 py-3 text-[var(--color-ink-muted)]">
                          {row.values[f] ?? '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {section === 'discrepancies' && (
          <ul className="space-y-4">
            {discrepancies.length === 0 && (
              <p className="text-sm text-[var(--color-ink-muted)]">
                No discrepancies for this filter.
              </p>
            )}
            {discrepancies.map((d) => (
              <li
                key={d.id}
                className="rounded-lg border border-[var(--color-line)] p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-semibold">{d.title}</h4>
                  <KindBadge kind={d.kind} />
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      d.severity === 'high'
                        ? 'bg-red-50 text-red-800'
                        : d.severity === 'medium'
                          ? 'bg-amber-50 text-amber-900'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {d.severity}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                  {d.description}
                </p>
                <EvidenceList evidence={d.evidence} />
              </li>
            ))}
          </ul>
        )}

        {section === 'missing' && (
          <ul className="space-y-3">
            {missing.length === 0 && (
              <p className="text-sm text-[var(--color-ink-muted)]">
                No missing-information items for this filter.
              </p>
            )}
            {missing.map((m) => (
              <li
                key={m.id}
                className="rounded-lg border border-[var(--color-line)] p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-semibold">{m.topic}</h4>
                  <KindBadge kind={m.kind} />
                </div>
                <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                  {m.description}
                </p>
                {m.expectedIn.length > 0 && (
                  <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                    Expected in: {m.expectedIn.join(', ')}
                  </p>
                )}
                <EvidenceList evidence={m.evidence} />
              </li>
            ))}
          </ul>
        )}

        {section === 'keyvalues' && (
          <div className="overflow-x-auto">
            {keyValues.length === 0 ? (
              <p className="text-sm text-[var(--color-ink-muted)]">
                No key-value extractions for this filter.
              </p>
            ) : (
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-line)] text-xs uppercase tracking-wide text-[var(--color-ink-muted)]">
                    <th className="px-2 py-2">Key</th>
                    <th className="px-2 py-2">Value</th>
                    <th className="px-2 py-2">Document</th>
                    <th className="px-2 py-2">Kind</th>
                  </tr>
                </thead>
                <tbody>
                  {keyValues.map((kv) => (
                    <tr
                      key={kv.id}
                      className="border-b border-[var(--color-line)] align-top"
                    >
                      <td className="px-2 py-2 font-medium">{kv.key}</td>
                      <td className="px-2 py-2">{kv.value}</td>
                      <td className="px-2 py-2 text-[var(--color-ink-muted)]">
                        {kv.filename}
                      </td>
                      <td className="px-2 py-2">
                        <KindBadge kind={kv.kind} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
