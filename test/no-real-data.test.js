// Committed screenshots and synthetic pages must hold no real reviews.
// Every docs/*.png is rendered by scripts/screenshots.mjs from a page in
// test/fixtures/synthetic/, so those pages are what gets checked. If your
// git-ignored real pages are present (test/fixtures/real/*.html), the
// synthetic pages and the redacted portal page are also checked against them:
// no real reviewer name, no real review title, and no run of five words from a real review.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { parsePage } from '../src/parser.js';
import { ROOT, SYNTH } from './helpers.js';

const script = readFileSync(join(ROOT, 'scripts', 'screenshots.mjs'), 'utf8');
const shots = [...script.matchAll(/\['([\w.-]+\.html)', '([\w.-]+\.png)'/g)].map((m) => ({ page: m[1], png: m[2] }));
const synthFiles = readdirSync(SYNTH).filter((f) => f.endsWith('.html'));
const REDACTED = join(ROOT, 'test', 'fixtures', 'redacted');
// Committed pages checked against your real pages: synthetic, and the redacted
// portal page (real markup, invented review text).
const committedPages = [...synthFiles.map((f) => join(SYNTH, f)), ...readdirSync(REDACTED).filter((f) => f.endsWith('.html')).map((f) => join(REDACTED, f))];

describe('committed screenshots come only from synthetic pages', () => {
  it('the screenshot script reads pages only from test/fixtures/synthetic', () => {
    expect(shots.length).toBeGreaterThan(10);
    expect(script).toContain("readFileSync(join('test/fixtures/synthetic', fixture)");
    expect(script).not.toMatch(/fixtures[\\/](real|real-web|redacted)/);
  });

  it('every docs/*.png is one the script makes, from a page marked SYNTHETIC', () => {
    const pngs = readdirSync(join(ROOT, 'docs')).filter((f) => f.endsWith('.png')).sort();
    expect(pngs).toEqual([...new Set(shots.map((s) => s.png))].sort());
    for (const { page } of shots) {
      expect(synthFiles, page).toContain(page);
      expect(readFileSync(join(SYNTH, page), 'utf8'), page).toMatch(/SYNTHETIC (TEST|THEME) PAGE|\(synthetic/);
    }
  });
});

const REAL = join(ROOT, 'test', 'fixtures', 'real');
const realFiles = existsSync(REAL) ? readdirSync(REAL).filter((f) => f.endsWith('.html')) : [];
const words = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').split(/\s+/).filter(Boolean);
const runs = (t, k = 5) => { const w = words(t); const out = new Set(); for (let i = 0; i + k <= w.length; i += 1) out.add(w.slice(i, i + k).join(' ')); return out; };

describe.skipIf(!realFiles.length)('committed pages share no review text with your saved real pages', () => {
  const synth = committedPages.map((f) => {
    const doc = new JSDOM(readFileSync(f, 'utf8')).window.document;
    return { f, text: doc.body.textContent, joined: words(doc.body.textContent).join(' '), authors: new Set([...doc.querySelectorAll('.a-profile-name')].map((e) => e.textContent.trim())) };
  });
  const real = realFiles.map((f) => {
    const doc = new JSDOM(readFileSync(join(REAL, f), 'utf8')).window.document;
    const authors = [...doc.querySelectorAll('.a-profile-name, [data-hook="review-author"], [data-testid="arp-review-author"]')]
      .map((e) => e.textContent.trim()).filter((a) => a && !/^amazon customer$/i.test(a));
    return { f, reviews: parsePage(doc).reviews, authors };
  });

  it('reads reviews from the real pages (so the check means something)', () => {
    expect(real.reduce((a, r) => a + r.reviews.length, 0)).toBeGreaterThan(20);
  });

  it('no real reviewer name is used as a synthetic reviewer', () => {
    // Exact reviewer names; and any real name of two or more words anywhere in the text (e.g. schema.org authors).
    const hits = real.flatMap((r) => r.authors.filter((a) => synth.some((s) => s.authors.has(a)
      || (words(a).length >= 2 && ` ${s.joined} `.includes(` ${words(a).join(' ')} `)))).map((a) => `${a} (${r.f})`));
    expect(hits).toEqual([]);
  });

  it('no real review title of three or more words appears in a committed page', () => {
    const hits = real.flatMap((r) => r.reviews.map((v) => words(v.title).join(' ')).filter((t) => t.split(' ').length >= 3)
      .filter((t) => synth.some((s) => ` ${s.joined} `.includes(` ${t} `))).map((t) => `${t} (${r.f})`));
    expect(hits).toEqual([]);
  });

  it('no run of five words from a real review appears in a committed page', () => {
    const synthRuns = new Map();
    for (const s of synth) for (const g of runs(s.text)) if (!synthRuns.has(g)) synthRuns.set(g, s.f);
    const hits = [];
    for (const r of real) for (const v of r.reviews) for (const g of runs(`${v.title} . ${v.body}`)) if (synthRuns.has(g)) hits.push(`"${g}" ${r.f} -> ${synthRuns.get(g)}`);
    expect(hits).toEqual([]);
  });
});
