const PRESETS = [
  {
    label: 'Compare across docs',
    prompt:
      'Compare these documents side by side. Build a structured comparison of key entities, dates, amounts, and obligations. Flag inconsistencies and cite supporting excerpts.',
  },
  {
    label: 'Spot discrepancies',
    prompt:
      'Identify discrepancies and contradictions between the documents (names, figures, dates, terms). Rank by severity and show evidence from each source.',
  },
  {
    label: 'Extract dates & obligations',
    prompt:
      'Extract all dates, contractual obligations, deadlines, and responsible parties. Separate extracted facts from inferred interpretations.',
  },
  {
    label: 'Financial figures',
    prompt:
      'Extract and reconcile financial figures across documents. Highlight mismatches in amounts, currencies, or reporting periods. Note any missing financial details.',
  },
  {
    label: 'Missing information',
    prompt:
      'Produce a missing-information report: what expected fields (identity, contact, amounts, signatures, dates) are absent from one or more documents.',
  },
  {
    label: 'Company financial position',
    prompt:
      'Compare the company financial position implied by these materials. Summarize revenues, costs, balances, and risks with provenance to each document.',
  },
];

export function PromptPanel({
  prompt,
  onChange,
  disabled,
}: {
  prompt: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          Analysis prompt
        </span>
        <textarea
          value={prompt}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          rows={5}
          placeholder="Describe what you want to learn across these documents…"
          className="w-full resize-y rounded-lg border border-[var(--color-line)] bg-white px-3 py-2 text-sm leading-relaxed outline-none ring-[var(--color-accent)] focus:ring-2 disabled:opacity-60"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            disabled={disabled}
            onClick={() => onChange(p.prompt)}
            className="rounded-md border border-[var(--color-line)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] disabled:opacity-50"
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
