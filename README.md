# Multi-Document Intelligence Workbench

Full-stack workbench for uploading multiple related documents, preserving **per-document provenance**, and producing structured cross-document analysis (comparison table, consolidated summary, discrepancies, missing-information report, and key-value extraction).

Works **end-to-end without an API key** via a deterministic mock analyzer. Optionally uses OpenAI or Anthropic when configured.

**Repository:** https://github.com/MohdShoaib59x/Multi-document-intel-repo

---

## Setup instructions

### Prerequisites

- Node.js **22.5+** (built-in `node:sqlite`)
- npm 9+

### Install

```bash
npm install
cp .env.example .env
```

Default `.env` uses `LLM_PROVIDER=mock` (no API key required).

### Run (development)

```bash
npm run dev
```

- UI: http://localhost:5173  
- API: http://localhost:3001  

### Optional: seed demo history

```bash
npm run seed
```

Loads synthetic files from `sample-documents/` into SQLite so the **Past runs** panel is populated.

### Tests / typecheck / production build

```bash
npm test
npm run typecheck
npm run build
npm run start
```

### Live LLM (optional)

```env
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
```

or

```env
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

If the LLM call fails, the server falls back to the mock analyzer and labels that in metadata/UI.

### Sample documents

Upload files from [`sample-documents/`](./sample-documents) (synthetic company profile, financial CSV, supply agreement, invoice). Presets such as **Compare across docs** or **Spot discrepancies** exercise cross-document findings.

---

## Architecture

```
client/                 React + Vite + Tailwind workbench UI
server/
  src/
    routes/             HTTP API (analyze, runs, health)
    services/
      ingestion/        Per-file extractors (pdf/txt/csv/image OCR) + chunker
      ai/               Mock analyzer + OpenAI / Anthropic adapters
    db/                 SQLite schema.sql, auto-init, optional seed
sample-documents/       Synthetic fixtures for demos & seed
```

**Request flow**

1. Client uploads multiple files + analysis prompt (`POST /api/analyze`).
2. Each file is validated, sanitized, and ingested **individually** (not concatenated).
3. Text/OCR/CSV extraction yields chunks with character / row / page location labels.
4. Analyzer (mock or LLM) returns structured sections with provenance evidence.
5. Run + document records persist in SQLite for reload via History.

**Database schema:** [`server/src/db/schema.sql`](./server/src/db/schema.sql)  
Tables: `analysis_runs`, `documents` (FK to runs). Schema is also applied automatically on server startup.

---

## Assumptions

- Reviewers / clients can run locally with Node 22.5+ and no paid API key.
- Uploaded content is trusted enough for a demo workbench (not a multi-tenant SaaS isolation model).
- PDF text extraction covers text-based PDFs; scanned PDFs may need image OCR upload.
- “Fact” vs “Inference” labels are enforced in the mock analyzer and requested in the LLM JSON schema; live LLM compliance depends on the model.
- SQLite file storage is acceptable for the take-home / local demo scope.

---

## Completed functionality

- Multi-file upload (drag-and-drop + picker) for PDF, TXT, CSV, PNG/JPG/WEBP
- Validation of type/size/empty/unreadable files with structured JSON errors
- Modular ingestion pipeline with chunking and provenance (document ID, filename, spans, chunk index)
- Truncation safeguards + UI indicators when content is limited
- User prompt + quick presets (compare, discrepancies, dates/obligations, financials, missing info)
- Structured outputs: comparison table, summary, discrepancies, missing info, key-values
- Clear **Extracted Fact** vs **AI Inference** labeling and source excerpts
- Copy Markdown / JSON; filter sections by kind
- Persist and reload analysis runs (SQLite)
- Mock AI always available; optional OpenAI/Anthropic with automatic fallback
- `.env.example`, sample synthetic documents, schema + seed script, automated tests

---

## Known limitations

- OCR (`tesseract.js`) is slower on first run (language data) and quality depends on image clarity.
- Mock analyzer uses deterministic heuristics (regex / structure); it is not a substitute for a strong LLM on nuanced legal/financial interpretation.
- LLM responses are coerced to the expected JSON shape; malformed model output falls back to mock sections where needed.
- No authentication, multi-tenancy, or per-user isolation.
- Upload storage is local disk; no virus scanning or object-storage lifecycle.
- Node `node:sqlite` currently requires the `--experimental-sqlite` flag.
- Image/PDF binary fixtures are not included in samples (TXT/CSV cover the multi-doc comparison path); formats are still implemented in code.

---

## Security considerations

- Filenames sanitized; stored paths constrained under `server/uploads`
- Upload limits (`MAX_FILE_SIZE_MB`, `MAX_FILES_PER_UPLOAD`) and MIME/extension allow-list
- Request validation with Zod; consistent `{ error: { code, message, details } }` responses
- `.env` gitignored; secrets never logged
- CORS restricted to configured `CLIENT_ORIGIN`
- No execution of uploaded document content beyond parsing/OCR libraries

For production, add authn/authz, malware scanning, signed URLs, stricter rate limits, and private network placement for the API.

---

## How the solution would be productionised

1. **Platform:** Containerize API + static UI; managed Postgres (or Turso/libSQL) instead of local SQLite; object storage (S3) for originals.
2. **Auth:** OIDC / session auth; tenant-scoped document and run tables; audit log of access.
3. **Processing:** Async job queue (e.g. BullMQ) for OCR/LLM; progress events over WebSocket/SSE; idempotent retries.
4. **AI:** Provider abstraction with timeouts, token budgets, prompt versioning, grounded citation checks, and eval harnesses.
5. **Observability:** Structured logs (redacting PII), traces, metrics on ingest latency and LLM cost.
6. **Hardening:** WAF, rate limits, content scanning, encryption at rest, backup/restore drills.
7. **CI/CD:** Lint, typecheck, unit/integration tests, vulnerability scanning, staged deploys.

---

## Automated tests

```bash
npm test
```

Meaningful coverage includes:

- **Mock analyzer provenance & discrepancies** — ensures differing monetary figures across documents produce discrepancy items with evidence pointing at the correct `documentId` / filename, and that fact vs inference kinds are present (`server/src/services/ai/mockAnalyzer.test.ts`).
- **Filename sanitization / truncation** — path traversal and unsafe character handling (`server/src/utils/sanitize.test.ts`).

---

## API summary

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness + active AI mode |
| `POST` | `/api/analyze` | `multipart/form-data`: `files`, `prompt` |
| `GET` | `/api/runs` | List persisted analysis runs |
| `GET` | `/api/runs/:id` | Load run + documents + result |

---

## Project scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Concurrent API + Vite UI |
| `npm test` | Automated server tests |
| `npm run seed` | Seed SQLite from sample documents |
| `npm run build` | Compile server + build client |
| `npm run typecheck` | Strict TypeScript on both packages |
| `npm run start` | Run compiled server |

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4 |
| Backend | Node.js, Express, TypeScript |
| Database | SQLite via `node:sqlite` (auto-init + `schema.sql`) |
| Ingestion | `pdf-parse`, `csv-parse`, `tesseract.js`, TXT + chunker |
| Validation | Zod |
| AI | OpenAI SDK / Anthropic HTTP + labeled mock fallback |
