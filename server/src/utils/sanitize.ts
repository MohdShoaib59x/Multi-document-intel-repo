import path from 'node:path';

const UNSAFE_CHARS = /[^\w.\-()+\s]/g;
const MULTI_SPACE = /\s+/g;

/**
 * Sanitize an uploaded filename for safe storage and display.
 * Strips path components, null bytes, and unsafe characters.
 */
export function sanitizeFilename(original: string): string {
  const base = path.basename(original || 'unnamed').replace(/\0/g, '');
  const cleaned = base
    .replace(UNSAFE_CHARS, '_')
    .replace(MULTI_SPACE, ' ')
    .trim()
    .slice(0, 180);

  return cleaned || 'unnamed';
}

export function getExtension(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return ext.startsWith('.') ? ext.slice(1) : ext;
}

export function truncateText(text: string, max: number): {
  text: string;
  truncated: boolean;
} {
  if (text.length <= max) {
    return { text, truncated: false };
  }
  return { text: text.slice(0, max), truncated: true };
}

export function excerptAround(text: string, needle: string, radius = 80): string {
  if (!needle) return text.slice(0, radius * 2);
  const idx = text.toLowerCase().indexOf(needle.toLowerCase());
  if (idx < 0) return text.slice(0, Math.min(text.length, radius * 2));
  const start = Math.max(0, idx - radius);
  const end = Math.min(text.length, idx + needle.length + radius);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${suffix}`;
}
