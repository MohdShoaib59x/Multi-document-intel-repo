import type { FindingKind } from '../types';

export function KindBadge({ kind }: { kind: FindingKind }) {
  const isFact = kind === 'fact';
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
        isFact
          ? 'bg-emerald-50 text-[var(--color-fact)] ring-1 ring-emerald-200'
          : 'bg-violet-50 text-[var(--color-inference)] ring-1 ring-violet-200'
      }`}
      title={
        isFact
          ? 'Extracted fact grounded in document text'
          : 'AI-generated interpretation / inference'
      }
    >
      {isFact ? 'Extracted Fact' : 'AI Inference'}
    </span>
  );
}
