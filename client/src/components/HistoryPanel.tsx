import type { RunListItem } from '../types';

export function HistoryPanel({
  runs,
  selectedId,
  onSelect,
  onRefresh,
  loading,
}: {
  runs: RunListItem[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
  onRefresh: () => void;
  loading?: boolean;
}) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-[var(--color-line)] bg-white/80">
      <div className="flex items-center justify-between border-b border-[var(--color-line)] px-3 py-2">
        <h2 className="text-sm font-semibold">Past runs</h2>
        <button
          type="button"
          onClick={onRefresh}
          className="text-xs font-semibold text-[var(--color-accent)] hover:underline"
        >
          Refresh
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {loading && (
          <p className="px-3 py-4 text-xs text-[var(--color-ink-muted)]">
            Loading…
          </p>
        )}
        {!loading && runs.length === 0 && (
          <p className="px-3 py-4 text-xs text-[var(--color-ink-muted)]">
            No saved analyses yet. Run an analysis to persist it in SQLite.
          </p>
        )}
        <ul>
          {runs.map((run) => (
            <li key={run.id}>
              <button
                type="button"
                onClick={() => onSelect(run.id)}
                className={`w-full border-b border-[var(--color-line)] px-3 py-2.5 text-left transition hover:bg-[var(--color-paper)] ${
                  selectedId === run.id ? 'bg-[var(--color-accent-soft)]' : ''
                }`}
              >
                <p className="line-clamp-2 text-xs font-medium leading-snug">
                  {run.prompt}
                </p>
                <p className="mt-1 text-[10px] text-[var(--color-ink-muted)]">
                  {new Date(run.createdAt + 'Z').toLocaleString()} ·{' '}
                  {run.documentCount} docs · {run.aiMode}
                </p>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
