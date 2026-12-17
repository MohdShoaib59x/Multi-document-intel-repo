import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, '../src/db/schema.sql');
const destDir = path.join(root, '../dist/db');
const dest = path.join(destDir, 'schema.sql');

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log(`Copied schema.sql → ${dest}`);
