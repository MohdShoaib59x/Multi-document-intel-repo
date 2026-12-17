import fs from 'node:fs';
import { createApp } from './app.js';
import { config } from './config.js';
import { getDb } from './db/index.js';
import { resolveAiMode } from './config.js';

fs.mkdirSync(config.uploadDir, { recursive: true });
getDb();

const app = createApp();
const ai = resolveAiMode();

app.listen(config.port, () => {
  console.log(
    `Workbench API listening on http://localhost:${config.port} (aiMode=${ai.mode}${ai.model ? ` model=${ai.model}` : ''})`,
  );
});
