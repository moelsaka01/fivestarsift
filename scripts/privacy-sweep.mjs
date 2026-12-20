// Privacy sweep of the whole repository history: every blob reachable from any
// ref (text and binary), every commit message and every author/committer.
// Read-only: it changes nothing. Prints what it finds, grouped by check.
//
//   node scripts/privacy-sweep.mjs [dir with saved real pages ...]
//
// Saved real pages (git-ignored test/fixtures/real/ by default, plus any
// directories given) are used to look for real reviewer names, review titles
// and review text anywhere in the history.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { JSDOM } from 'jsdom';
import { parsePage } from '../src/parser.js';

const git = (args, opts = {}) => execFileSync('git', args, { maxBuffer: 1 << 30, ...opts });
const out = {};
const add = (check, item) => { (out[check] ||= []).push(item); };

// ---- every blob in every commit, with every path it appeared under
const objects = git(['rev-list', '--all', '--objects']).toString().trim().split('\n');
const commits = git(['rev-list', '--all']).toString().trim().split('\n');
const paths = new Map(); // blob sha -> Set(paths)
const types = new Map(git(['cat-file', '--batch-all-objects', '--batch-check=%(objectname) %(objecttype) %(objectsize)']).toString().trim().split('\n')
  .map((l) => l.split(' ')).map(([sha, type, size]) => [sha, { type, size: Number(size) }]));
for (const line of objects) {
  const [sha, ...rest] = line.split(' ');
  const p = rest.join(' ');
  if (!p || types.get(sha)?.type !== 'blob') continue;
  if (!paths.has(sha)) paths.set(sha, new Set());
  paths.get(sha).add(p);
}
const blobs = [...paths.keys()];

const ALLOWED_HTML = /^test\/fixtures\/(synthetic|redacted)\//;
const BINARY_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.zip', '.mp4', '.webm', '.mov', '.wav', '.mp3', '.pdf', '.woff', '.woff2', '.onnx', '.bin']);
const SECRET_FILES = /(^|\/)(\.env(\..*)?|.*\.pem|.*\.key|id_rsa.*|id_ed25519.*|credentials.*\.json|.*\.p12|.*\.pfx|.*\.har|.*\.mhtml?|.*\.sqlite|cookies.*)$/i;

const PATTERNS = {
  'email address': /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
  'phone number': /(?<![\w.])(?:\+\d{1,3}[ -]?)?(?:\(?\d{2,4}\)?[ -]?)\d{3}[ -]\d{3,4}(?![\w.])/g,
  'API key or token': /\b(?:AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50,}|gho_[A-Za-z0-9]{36}|sk-[A-Za-z0-9_-]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35}|glpat-[A-Za-z0-9_-]{20})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:api[_-]?key|secret|token|password)\s*[:=]\s*["'][^"'\s]{8,}["']/gi,
  'absolute path with a username': /[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s"'`<>]+|\/(?:Users|home)\/[^/\s"'`<>]+/g,
  'Amazon profile or account link': /amazon\.[a-z.]+\/gp\/(?:profile|customer-reviews|cdp)\/[^\s"'<>)]*|amzn1\.account\.[A-Z0-9]+/gi,
  'Amazon review id': /\bR[0-9A-Z]{11,15}\b/g,
  'session or customer id': /\b(?:session-id|ubid-[a-z]+|x-main|at-main|sess-at-[a-z]+)\s*[=:]\s*[^\s;"']+/gi,
};
// Known, expected matches (not findings).
const EXPECTED = {
  'email address': /^(noreply@anthropic\.com|[\w.-]+@example\.(com|org)|you@example\.com)$/i,
  'absolute path with a username': /^\/(Users|home)\/(you|user|runner|me|<you>|\$\{?USER\}?)$|^C:[\\/]+Users[\\/]+(you|<you>|User|USERNAME|%USERNAME%)$/i,
};

const isText = (buf) => !buf.subarray(0, 8000).includes(0);
const contextOf = (text, i, len) => text.slice(Math.max(0, i - 50), i + len + 50).replace(/\s+/g, ' ');

// ---- real pages: names, titles, review sentences
const realDirs = [join('test', 'fixtures', 'real'), ...process.argv.slice(2)].filter((d) => existsSync(d) && statSync(d).isDirectory());
const realNames = new Set(); const realTitles = new Set(); const realRuns = new Map(); const realReviewIds = new Set();
const words = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').split(/\s+/).filter(Boolean);
let realReviews = 0; let realPages = 0;
for (const dir of realDirs) {
  for (const f of readdirSync(dir).filter((x) => /\.html?$/i.test(x))) {
    realPages += 1;
    const html = readFileSync(join(dir, f), 'utf8');
    const doc = new JSDOM(html).window.document;
    for (const e of doc.querySelectorAll('.a-profile-name, [data-hook="review-author"], [data-testid="arp-review-author"], [data-testid*="author"]')) {
      const n = e.textContent.trim();
      if (n && n.length >= 3 && !/^amazon customer$/i.test(n)) realNames.add(n);
    }
    for (const m of html.matchAll(/\b(R[0-9A-Z]{11,15})\b/g)) realReviewIds.add(m[1]);
    for (const r of parsePage(doc).reviews) {
      realReviews += 1;
      const t = words(r.title).join(' ');
      if (t.split(' ').length >= 3) realTitles.add(t);
      const w = words(`${r.title} . ${r.body}`);
      for (let i = 0; i + 6 <= w.length; i += 1) realRuns.set(w.slice(i, i + 6).join(' '), f);
    }
  }
}

// ---- scan blobs
let textBlobs = 0; let binaryBlobs = 0; let bytes = 0;
for (const sha of blobs) {
  const ps = [...paths.get(sha)];
  const size = types.get(sha).size;
  bytes += size;
  for (const p of ps) {
    if (/\.html?$/i.test(p) && !ALLOWED_HTML.test(p)) add('HTML outside test/fixtures/synthetic|redacted', `${p} (${size} bytes)`);
    if (SECRET_FILES.test(p)) add('secret-looking or saved-session file', p);
    if (/^test\/fixtures\/(real|real-web)\/(?!README\.md$)/.test(p)) add('file under the git-ignored real-page folders', p);
    if (/^validation\/data\//.test(p)) add('validation dataset file', p);
  }
  if (size > 300_000) add('blob over 300 KB', `${ps.join(', ')} (${size} bytes)`);
  const buf = git(['cat-file', 'blob', sha]);
  if (!isText(buf) || ps.every((p) => BINARY_EXT.has(extname(p).toLowerCase()))) {
    binaryBlobs += 1;
    // Binaries: look for text chunks / metadata and for strings inside.
    const ascii = buf.toString('latin1');
    if (/\.png$/i.test(ps[0])) {
      for (let i = 8; i + 8 <= buf.length;) {
        const n = buf.readUInt32BE(i); const t = buf.toString('latin1', i + 4, i + 8);
        if (/^(tEXt|zTXt|iTXt|eXIf)$/.test(t)) add('image metadata', `${ps[0]}: ${t} chunk`);
        i += 12 + n;
      }
    }
    for (const [name, re] of Object.entries(PATTERNS)) {
      if (name === 'Amazon review id' || name === 'phone number') continue; // random bytes match these
      for (const m of ascii.matchAll(re)) if (!EXPECTED[name]?.test(m[0])) add(`${name} (in a binary)`, `${ps[0]}: ${m[0]}`);
    }
    for (const n of realNames) if (n.length >= 5 && ascii.includes(n)) add('real reviewer name (in a binary)', `${ps[0]}: ${n}`);
    continue;
  }
  textBlobs += 1;
  const text = buf.toString('utf8');
  for (const [name, re] of Object.entries(PATTERNS)) {
    for (const m of text.matchAll(re)) {
      if (EXPECTED[name]?.test(m[0])) continue;
      add(name, `${ps.join(', ')}: "${m[0]}" … ${contextOf(text, m.index, m[0].length)}`);
    }
  }
  for (const id of realReviewIds) if (text.includes(id)) add('real review id from a saved page', `${ps.join(', ')}: ${id}`);
  const lower = ` ${words(text).join(' ')} `;
  for (const n of realNames) {
    const re = new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u');
    if (re.test(text)) add('real reviewer name', `${ps.join(', ')}: ${n}`);
  }
  for (const t of realTitles) if (lower.includes(` ${t} `)) add('real review title', `${ps.join(', ')}: "${t}"`);
  const w = words(text);
  const seen = new Set();
  for (let i = 0; i + 6 <= w.length; i += 1) {
    const g = w.slice(i, i + 6).join(' ');
    if (realRuns.has(g) && !seen.has(g)) { seen.add(g); add('six-word run from a real review', `${ps.join(', ')}: "${g}" (from ${realRuns.get(g)})`); }
  }
}

// ---- commit metadata and messages
const meta = git(['log', '--all', '--format=%H%x00%an%x00%ae%x00%cn%x00%ce%x00%B%x01']).toString().split('\x01').map((s) => s.trim()).filter(Boolean);
const people = new Set();
for (const m of meta) {
  const [h, an, ae, cn, ce, body] = m.split('\x00');
  people.add(`author ${an} <${ae}>`); people.add(`committer ${cn} <${ce}>`);
  for (const [name, re] of Object.entries(PATTERNS)) {
    for (const x of (body || '').matchAll(re)) if (!EXPECTED[name]?.test(x[0])) add(`${name} (commit message)`, `${h.slice(0, 7)}: ${x[0]}`);
  }
  for (const n of realNames) if ((body || '').includes(n) && n.length >= 4) add('real reviewer name (commit message)', `${h.slice(0, 7)}: ${n}`);
  const mw = words(body || '');
  const ml = ` ${mw.join(' ')} `;
  for (const t of realTitles) if (ml.includes(` ${t} `)) add('real review title (commit message)', `${h.slice(0, 7)}: "${t}"`);
  for (let i = 0; i + 6 <= mw.length; i += 1) {
    const g = mw.slice(i, i + 6).join(' ');
    if (realRuns.has(g)) add('six-word run from a real review (commit message)', `${h.slice(0, 7)}: "${g}" (from ${realRuns.get(g)})`);
  }
}

console.log(JSON.stringify({
  scanned: { commits: commits.length, blobs: blobs.length, textBlobs, binaryBlobs, bytes, realPages, realReviews, realNames: realNames.size, realTitles: realTitles.size, realReviewIds: realReviewIds.size },
  identities: [...people],
  findings: Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...new Set(v)]])),
}, null, 2));
