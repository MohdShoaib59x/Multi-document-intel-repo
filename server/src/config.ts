import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(serverRoot, '..');

dotenv.config({ path: path.join(repoRoot, '.env') });
dotenv.config({ path: path.join(serverRoot, '.env') });

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  port: intEnv('PORT', 3001),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  maxFileSizeMb: intEnv('MAX_FILE_SIZE_MB', 15),
  maxFilesPerUpload: intEnv('MAX_FILES_PER_UPLOAD', 10),
  databasePath: path.resolve(
    serverRoot,
    process.env.DATABASE_PATH ?? './data/workbench.db',
  ),
  uploadDir: path.resolve(serverRoot, process.env.UPLOAD_DIR ?? './uploads'),
  llmProvider: (process.env.LLM_PROVIDER ?? 'mock').toLowerCase(),
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || '',
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY?.trim() || '',
  anthropicModel: process.env.ANTHROPIC_MODEL ?? 'claude-3-5-haiku-20241022',
  chunkSize: intEnv('CHUNK_SIZE', 2000),
  chunkOverlap: intEnv('CHUNK_OVERLAP', 200),
  maxCharsPerDocument: intEnv('MAX_CHARS_PER_DOCUMENT', 100_000),
  serverRoot,
  repoRoot,
} as const;

export function resolveAiMode(): {
  mode: 'openai' | 'anthropic' | 'mock';
  model?: string;
} {
  const provider = config.llmProvider;
  if (provider === 'openai' && config.openaiApiKey) {
    return { mode: 'openai', model: config.openaiModel };
  }
  if (provider === 'anthropic' && config.anthropicApiKey) {
    return { mode: 'anthropic', model: config.anthropicModel };
  }
  if (provider !== 'mock' && provider !== 'openai' && provider !== 'anthropic') {
    // Unknown provider → mock
    return { mode: 'mock' };
  }
  // Prefer OpenAI key if present and provider not forced to mock
  if (provider !== 'mock' && config.openaiApiKey) {
    return { mode: 'openai', model: config.openaiModel };
  }
  if (provider !== 'mock' && config.anthropicApiKey) {
    return { mode: 'anthropic', model: config.anthropicModel };
  }
  return { mode: 'mock' };
}
