#!/usr/bin/env node
// Fail build if any API key or secret token leaks into repo/data/dist.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SKIP_DIRS = new Set(['node_modules', '.git']);
const SKIP_FILES = new Set(['etag-cache.json', '.env', '.env.local']);
const PATTERNS = [
  /grk_[A-Za-z0-9_-]{8,}/,
  /GENRANK_API_KEY\s*=\s*(?!your_genrank_api_key_here|\$\{)[A-Za-z0-9_-]{8,}/,
  /AIza[0-9A-Za-z_-]{20,}/,
  /sk-[A-Za-z0-9]{20,}/,
];
const TEXT_EXT = /\.(mjs|js|json|html|css|md|py|yml|yaml|txt|xml|example)$/;

let scanned = 0;
const leaks = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || SKIP_FILES.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) { walk(full); continue; }
    if (!TEXT_EXT.test(name) && !name.startsWith('.env')) continue;
    scanned++;
    const content = readFileSync(full, 'utf8');
    for (const re of PATTERNS) {
      if (re.test(content)) leaks.push(`${full.replace(ROOT + '/', '')} matched ${re}`);
    }
  }
}

walk(ROOT);
if (leaks.length) {
  console.error('SECRET LEAK DETECTED:');
  for (const l of leaks) console.error('  -', l);
  process.exit(1);
}
console.log(`check:keys OK (${scanned} files scanned, 0 leaks)`);
