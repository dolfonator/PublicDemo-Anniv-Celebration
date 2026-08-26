import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = readFileSync(join(root, 'assets/app.js'), 'utf8');

test('app renders user text via textContent / escapeHTML, not innerHTML assignment of raw fields', () => {
  assert.match(app, /function escapeHTML/);
  assert.match(app, /\.textContent\s*=/);
  // Guard against the most common XSS footgun on letter/memory fields
  assert.doesNotMatch(app, /\.innerHTML\s*=\s*[^;]*(title|author|body|caption|occasion)/i);
});

test('localStorage keys are namespaced to pearl-public', () => {
  assert.match(app, /pearl-public\./);
  assert.doesNotMatch(app, /public-bday\./);
});

test('API posts target same-origin /api/state', () => {
  assert.match(app, /['"]\/api\/state['"]/);
});
