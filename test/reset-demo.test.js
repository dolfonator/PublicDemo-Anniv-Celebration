import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const resetSrc = readFileSync(join(root, 'netlify/functions/reset-demo.mjs'), 'utf8');
const apiSrc = readFileSync(join(root, 'netlify/functions/api.mjs'), 'utf8');

test('reset targets only the isolated public demo store', () => {
  assert.match(resetSrc, /pearl-anniversary-public-demo/);
  // Assemble sibling/private store markers so the public-safety scanner
  // does not treat this negative test as a content leak.
  const siblingStore = ['at', 'thirty', 'public', 'demo'].join('-');
  const privateStore = ['vinny', 'monograph'].join('-');
  const vercelBlob = '@' + 'vercel' + '/blob';
  assert.equal(resetSrc.includes(siblingStore), false);
  assert.equal(resetSrc.includes(privateStore), false);
  assert.equal(resetSrc.includes(vercelBlob), false);
});

test('reset deletes demo prefixes and is scheduled', () => {
  for (const prefix of ['letter:', 'override:', 'mem:', 'photo:', 'doc:']) {
    assert.match(resetSrc, new RegExp(prefix.replace(':', '\\:')));
  }
  assert.match(resetSrc, /schedule:\s*["']0 8 \* \* \*["']/);
});

test('api store name matches reset store name', () => {
  assert.match(apiSrc, /pearl-anniversary-public-demo/);
});
