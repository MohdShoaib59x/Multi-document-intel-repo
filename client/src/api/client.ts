import type { AnalyzeResponse, RunDetail, RunListItem } from '../types';

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as {
      error?: { message?: string; code?: string };
    };
    return body.error?.message || `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export async function fetchHealth(): Promise<{
  ok: boolean;
  aiMode: string;
  model: string | null;
}> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function analyzeDocuments(
  files: File[],
  prompt: string,
): Promise<AnalyzeResponse> {
  const form = new FormData();
  form.append('prompt', prompt);
  for (const file of files) {
    form.append('files', file);
  }

  const res = await fetch('/api/analyze', {
    method: 'POST',
    body: form,
  });

  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function listRuns(): Promise<RunListItem[]> {
  const res = await fetch('/api/runs');
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as { runs: RunListItem[] };
  return data.runs;
}

export async function getRun(id: string): Promise<RunDetail> {
  const res = await fetch(`/api/runs/${id}`);
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}
