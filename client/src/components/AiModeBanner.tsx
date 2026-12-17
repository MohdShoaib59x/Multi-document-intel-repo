import type { AiMode } from '../types';

export function AiModeBanner({
  mode,
  model,
  notes,
}: {
  mode: AiMode | string;
  model?: string | null;
  notes?: string[];
}) {
  const isMock = mode === 'mock';
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm ${
        isMock
          ? 'border-amber-300 bg-amber-50 text-amber-950'
          : 'border-teal-300 bg-teal-50 text-teal-950'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 font-semibold">
        <span
          className={`inline-block h-2 w-2 rounded-full ${
            isMock ? 'bg-amber-500' : 'bg-teal-600'
          }`}
        />
        {isMock
          ? 'Mock / offline analyzer active'
          : `Live LLM analyzer (${mode}${model ? ` · ${model}` : ''})`}
      </div>
      <p className="mt-1 text-[13px] opacity-90">
        {isMock
          ? 'No API key configured (or LLM_PROVIDER=mock). Results are deterministic and structured so the workbench always runs end-to-end.'
          : 'Responses come from the configured LLM provider. Facts vs inferences are labeled in each finding.'}
      </p>
      {notes && notes.length > 0 && (
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[12px] opacity-80">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
