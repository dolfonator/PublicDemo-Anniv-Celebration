#!/usr/bin/env node
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const SKIP = new Set(['node_modules', '.git', '.netlify', '.npm-cache']);

/** @param {string} dir @param {string[]} out */
function collectJs(dir, out) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (SKIP.has(name)) continue;
    const abs = join(dir, name);
    const st = statSync(abs);
    if (st.isDirectory()) collectJs(abs, out);
    else if (/\.(m?js)$/.test(name)) out.push(abs);
  }
}

const files = [];
collectJs(root, files);
let failed = 0;
for (const file of files) {
  const rel = relative(root, file);
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed += 1;
    console.error(`FAIL ${rel}`);
    if (result.stderr) console.error(result.stderr.trim());
  } else {
    console.log(`ok   ${rel}`);
  }
}

if (failed) {
  console.error(`\n${failed} file(s) failed syntax check.`);
  process.exit(1);
}
console.log(`\nSyntax OK (${files.length} files).`);
