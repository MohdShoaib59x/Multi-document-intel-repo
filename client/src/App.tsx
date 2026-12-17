import { useCallback, useEffect, useState } from 'react';
import {
  analyzeDocuments,
  fetchHealth,
  getRun,
  listRuns,
} from './api/client';
import { FileDropzone } from './components/FileDropzone';
import { PromptPanel } from './components/PromptPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { HistoryPanel } from './components/HistoryPanel';
import { AiModeBanner } from './components/AiModeBanner';
import type {
  AnalysisResult,
  DocumentSummary,
  RunListItem,
} from './types';

const DEFAULT_PROMPT =
  'Compare these documents side by side. Build a structured comparison of key entities, dates, amounts, and obligations. Flag inconsistencies and cite supporting excerpts.';

export default function App() {
  const [files, setFiles] = useState<File[]>([]);
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [runId, setRunId] = useState<string | null>(null);
  const [runs, setRuns] = useState<RunListItem[]>([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [healthMode, setHealthMode] = useState<string>('mock');
  const [healthModel, setHealthModel] = useState<string | null>(null);

  const refreshRuns = useCallback(async () => {
    setRunsLoading(true);
    try {
      const data = await listRuns();
      setRuns(data);
    } catch {
      // History is best-effort
    } finally {
      setRunsLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const h = await fetchHealth();
        setHealthMode(h.aiMode);
        setHealthModel(h.model);
      } catch {
        setHealthMode('unknown');
      }
      await refreshRuns();
    })();
  }, [refreshRuns]);

  async function handleAnalyze() {
    setError(null);
    if (files.length === 0) {
      setError('Add at least one document to analyze.');
      return;
    }
    if (prompt.trim().length < 3) {
      setError('Enter an analysis prompt (at least 3 characters).');
      return;
    }

    setBusy(true);
    try {
      const response = await analyzeDocuments(files, prompt.trim());
      setResult(response.result);
      setDocuments(response.documents);
      setRunId(response.runId);
      await refreshRuns();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSelectRun(id: string) {
    setError(null);
    setBusy(true);
    try {
      const detail = await getRun(id);
      setRunId(detail.id);
      setResult(detail.result);
      setPrompt(detail.prompt);
      setDocuments(
        detail.documents.map((d) => ({
          documentId: d.id,
          originalFilename: d.originalFilename,
          sanitizedFilename: d.sanitizedFilename,
          format: d.format,
          mimeType: d.mimeType,
          sizeBytes: d.sizeBytes,
          status: d.status === 'ready' ? 'ready' : 'error',
          errorMessage: d.errorMessage ?? undefined,
          metadata: d.metadata,
          chunkCount: d.chunkCount,
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load run');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-3 border-b border-[var(--color-line)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--color-accent)]">
            Document intelligence
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-serif)] text-3xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
            Multi-Document Intelligence Workbench
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--color-ink-muted)]">
            Upload related files, keep per-document provenance, and run
            structured cross-document analysis — comparison tables,
            discrepancies, missing information, and key-value extraction.
          </p>
        </div>
        {runId && (
          <p className="rounded-md bg-white/80 px-3 py-1.5 text-xs text-[var(--color-ink-muted)] ring-1 ring-[var(--color-line)]">
            Run <span className="font-mono text-[var(--color-ink)]">{runId.slice(0, 8)}</span>
          </p>
        )}
      </header>

      <div className="mb-5">
        <AiModeBanner mode={healthMode} model={healthModel} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="min-h-[320px] lg:sticky lg:top-4 lg:self-start">
          <HistoryPanel
            runs={runs}
            selectedId={runId}
            onSelect={(id) => void handleSelectRun(id)}
            onRefresh={() => void refreshRuns()}
            loading={runsLoading}
          />
        </aside>

        <main className="space-y-5">
          <section className="rounded-xl border border-[var(--color-line)] bg-white/90 p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
              1 · Upload
            </h2>
            <FileDropzone files={files} onChange={setFiles} disabled={busy} />
          </section>

          <section className="rounded-xl border border-[var(--color-line)] bg-white/90 p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
              2 · Instruct
            </h2>
            <PromptPanel prompt={prompt} onChange={setPrompt} disabled={busy} />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleAnalyze()}
                disabled={busy}
                className="inline-flex items-center justify-center rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'Analyzing…' : 'Run analysis'}
              </button>
              <button
                type="button"
                disabled={busy || (files.length === 0 && !result)}
                onClick={() => {
                  setFiles([]);
                  setResult(null);
                  setDocuments([]);
                  setRunId(null);
                  setError(null);
                }}
                className="rounded-lg border border-[var(--color-line)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--color-ink-muted)] hover:border-[var(--color-ink-muted)] disabled:opacity-50"
              >
                Clear
              </button>
              {error && (
                <p className="text-sm font-medium text-[var(--color-danger)]">
                  {error}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-[var(--color-line)] bg-white/90 p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--color-ink-muted)]">
              3 · Results
            </h2>
            {!result ? (
              <p className="rounded-lg border border-dashed border-[var(--color-line)] bg-[var(--color-paper)] px-4 py-10 text-center text-sm text-[var(--color-ink-muted)]">
                Results appear here after you run an analysis. Try the synthetic
                files in <code className="font-mono text-xs">/sample-documents</code>.
              </p>
            ) : (
              <ResultsPanel result={result} documents={documents} />
            )}
          </section>
        </main>
      </div>

      <footer className="mt-10 border-t border-[var(--color-line)] py-4 text-center text-xs text-[var(--color-ink-muted)]">
        Provenance-preserving multi-document analysis · SQLite persistence ·
        Mock or live LLM
      </footer>
    </div>
  );
}
