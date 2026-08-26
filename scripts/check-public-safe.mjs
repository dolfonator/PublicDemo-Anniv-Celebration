#!/usr/bin/env node
/**
 * Public-safety scan for the Pearl Anniversary portfolio demo.
 * Fails if private family material, production identifiers, secrets,
 * or disallowed private media references appear in source/output.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const scriptRel = relative(root, fileURLToPath(import.meta.url)).replaceAll('\\', '/');

/**
 * SHA-256 digests of the private anniversary hero/secondary WebP derivatives
 * (full, medium, thumb) for Drive ids 13ABIOhmwjMc_o0hTwiFc7581VRuRYxfv and
 * 17AkPIHKwybuaHljmWqPMRh4y96TLdopm. Matching bytes must never ship here.
 */
const PRIVATE_PHOTO_SHA256 = new Set([
  '7e20ed55fa211c3597ef5920ab03d694620a6a8e22eaeca489ed1d7af53d66e7',
  'caac40aa41a37d6ea0fffdd1870ade9e27088e8280c62962938f7567667751f2',
  '76c556a85947eb069ff4c41bc25cf840d5ca9e59e16bf6eb97a637bcbdc08709',
  '30a4e3500ee253553016e6f36d956b33070e0ef4a217720699dbe989d0f50c1e',
  '7363b0a3797bc28059b353c846a2222d0499ebb2360669f6e4b2133ea7b96360',
  '40258655c6ddc0197c27cb8bea76369f3939f71d2484b0e0b1511ebbb51d241d',
]);

/** Banned substrings (case-insensitive). Keep as data so prose in this file is controlled. */
const BANNED = [
  // Private anniversary family / biography markers
  'boyet',
  'bobot',
  'novaliches',
  'citibank',
  'christ the king',
  'spandau ballet',
  'rey valera',
  'apo hiking society',
  'kahit maputi',
  'panalangin',
  'when i met you',
  // Private / sibling store and auth surfaces
  'vinny-monograph',
  'at-thirty-public-demo',
  '@vercel/blob',
  'BLOB_READ_WRITE_TOKEN',
  'BLOB_STORE_ID',
  'SITE_PASSCODE',
  'SITE_SESSION_SECRET',
  'passcode',
  // Private photo / Drive style identifiers observed in private source shapes
  '13abiohmwjmc',
  '17akpihkwybua',
  '1ofsx0xex1b',
  '_mg_6150',
  '_mg_6158',
  // Production hosts that must not leak into the demo
  'vercel.app',
  'blob.vercel-storage.com',
  // Credential shapes
  'sk-ant-',
  'sk-proj-',
  'BEGIN PRIVATE KEY',
];

/** Allowed only inside this scanner (and music-license docs for CC0 evidence pages). */
const ALLOW_FILE_TOKEN = {
  [scriptRel]: BANNED,
};

const SCAN_ROOTS = [
  'assets',
  'data',
  'docs',
  'fonts',
  'lib',
  'netlify',
  'scripts',
  'test',
  'index.html',
  'favicon.svg',
  'robots.txt',
  'netlify.toml',
  'package.json',
  'package-lock.json',
  'README.md',
];

const SKIP_DIR = new Set(['node_modules', '.git', '.netlify', '.npm-cache']);
const TEXT_EXT = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.css',
  '.html',
  '.svg',
  '.md',
  '.json',
  '.toml',
  '.txt',
  '.yml',
  '.yaml',
]);

/** @type {{ file: string, line: number, token: string }[]} */
const hits = [];
let filesScanned = 0;

function collect(entryPath, out) {
  if (!existsSync(entryPath)) return;
  const st = statSync(entryPath);
  if (st.isFile()) {
    out.push(entryPath);
    return;
  }
  if (!st.isDirectory()) return;
  for (const name of readdirSync(entryPath)) {
    if (SKIP_DIR.has(name)) continue;
    collect(join(entryPath, name), out);
  }
}

function isTextFile(absPath) {
  const lower = absPath.toLowerCase();
  const dot = lower.lastIndexOf('.');
  if (dot === -1) return false;
  return TEXT_EXT.has(lower.slice(dot));
}

function scanFile(absPath) {
  const rel = relative(root, absPath).replaceAll('\\', '/');
  if (!isTextFile(absPath)) return;
  if (rel === scriptRel) return;

  let text;
  try {
    text = readFileSync(absPath, 'utf8');
  } catch {
    return;
  }

  filesScanned += 1;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase();
    for (const token of BANNED) {
      if (!lower.includes(token.toLowerCase())) continue;
      const allowed = ALLOW_FILE_TOKEN[rel];
      if (allowed && allowed.includes(token)) continue;
      // music-license may mention CC0 source pages only — still ban private song titles
      hits.push({ file: rel, line: i + 1, token });
    }
  }
}

function findEnvFiles(dir, out) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const abs = join(dir, name);
    let st;
    try {
      st = statSync(abs);
    } catch {
      continue;
    }
    if (st.isDirectory()) findEnvFiles(abs, out);
    else if (name === '.env' || name.startsWith('.env.')) out.push(relative(root, abs).replaceAll('\\', '/'));
  }
}

function assertIsolatedStore() {
  const api = join(root, 'netlify/functions/api.mjs');
  const reset = join(root, 'netlify/functions/reset-demo.mjs');
  for (const file of [api, reset]) {
    if (!existsSync(file)) {
      hits.push({ file: relative(root, file), line: 0, token: 'missing-function' });
      continue;
    }
    const text = readFileSync(file, 'utf8');
    if (!text.includes('pearl-anniversary-public-demo')) {
      hits.push({
        file: relative(root, file).replaceAll('\\', '/'),
        line: 0,
        token: 'missing-isolated-store-name',
      });
    }
  }
}

function assertNoPrivateAudioFilenames() {
  const audioDir = join(root, 'assets/audio');
  if (!existsSync(audioDir)) return;
  for (const name of readdirSync(audioDir)) {
    const lower = name.toLowerCase();
    if (
      lower === 'story.mp3' ||
      lower.startsWith('album') ||
      lower.includes('true') ||
      lower.includes('spandau')
    ) {
      hits.push({ file: `assets/audio/${name}`, line: 0, token: 'disallowed-private-audio-filename' });
    }
  }
}

function assertNoPrivatePhotoBytes() {
  const files = [];
  collect(join(root, 'assets'), files);
  for (const abs of files) {
    const rel = relative(root, abs).replaceAll('\\', '/');
    if (rel === scriptRel) continue;
    let buf;
    try {
      buf = readFileSync(abs);
    } catch {
      continue;
    }
    const digest = createHash('sha256').update(buf).digest('hex');
    if (PRIVATE_PHOTO_SHA256.has(digest)) {
      hits.push({ file: rel, line: 0, token: `private-photo-sha256:${digest.slice(0, 12)}` });
    }
  }
}

function main() {
  const files = [];
  for (const entry of SCAN_ROOTS) collect(join(root, entry), files);
  for (const file of [...new Set(files)]) scanFile(file);

  assertIsolatedStore();
  assertNoPrivateAudioFilenames();
  assertNoPrivatePhotoBytes();

  const envFiles = [];
  findEnvFiles(root, envFiles);
  for (const env of envFiles) {
    if (env === '.env.example') continue;
    hits.push({ file: env, line: 0, token: 'env-file-not-allowed' });
  }

  if (hits.length) {
    console.error(`Public-safety scan FAILED (${hits.length} hit(s); ${filesScanned} text files scanned).`);
    for (const hit of hits.slice(0, 50)) {
      console.error(`  ${hit.file}:${hit.line}  token=${hit.token}`);
    }
    if (hits.length > 50) console.error(`  … ${hits.length - 50} more`);
    process.exit(1);
  }

  console.log(
    `Public-safety scan OK (${filesScanned} text files). Store isolation markers present; private photo SHA-256 denylist clean.`,
  );
}

main();
