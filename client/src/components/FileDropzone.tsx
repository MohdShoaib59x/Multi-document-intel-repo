import { useCallback, useRef, useState } from 'react';

const ACCEPT =
  '.pdf,.txt,.csv,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,text/csv,image/png,image/jpeg,image/webp';

export function FileDropzone({
  files,
  onChange,
  disabled,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const mergeFiles = useCallback(
    (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      const byKey = new Map<string, File>();
      for (const f of [...files, ...list]) {
        byKey.set(`${f.name}:${f.size}:${f.lastModified}`, f);
      }
      onChange(Array.from(byKey.values()));
    },
    [files, onChange],
  );

  return (
    <div className="space-y-3">
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (disabled) return;
          if (e.dataTransfer.files?.length) mergeFiles(e.dataTransfer.files);
        }}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragging
            ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
            : 'border-[var(--color-line)] bg-white/70 hover:border-[var(--color-accent)] hover:bg-white'
        } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            if (e.target.files) mergeFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <p className="font-semibold text-[var(--color-ink)]">
          Drop documents here, or click to browse
        </p>
        <p className="mt-1 max-w-md text-sm text-[var(--color-ink-muted)]">
          PDF, TXT, CSV, PNG, JPG, WEBP — multiple files keep separate provenance
          for comparison and discrepancy detection.
        </p>
      </div>

      {files.length > 0 && (
        <ul className="divide-y divide-[var(--color-line)] overflow-hidden rounded-lg border border-[var(--color-line)] bg-white">
          {files.map((f) => (
            <li
              key={`${f.name}-${f.size}-${f.lastModified}`}
              className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{f.name}</p>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  {(f.size / 1024).toFixed(1)} KB · {f.type || 'unknown type'}
                </p>
              </div>
              <button
                type="button"
                className="shrink-0 text-xs font-semibold text-[var(--color-danger)] hover:underline"
                disabled={disabled}
                onClick={() =>
                  onChange(
                    files.filter(
                      (x) =>
                        `${x.name}:${x.size}:${x.lastModified}` !==
                        `${f.name}:${f.size}:${f.lastModified}`,
                    ),
                  )
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
