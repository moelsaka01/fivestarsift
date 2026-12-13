import { JSDOM } from 'jsdom';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SYNTH = join(ROOT, 'test', 'fixtures', 'synthetic');
export const REAL = join(ROOT, 'test', 'fixtures', 'real');

export function loadHtml(html) {
  return new JSDOM(html).window.document;
}
export function loadFixture(name) {
  return loadHtml(readFileSync(join(SYNTH, name), 'utf8'));
}
export function fixtureHtml(name) {
  return readFileSync(join(SYNTH, name), 'utf8');
}
export function realPages() {
  if (!existsSync(REAL)) return [];
  return readdirSync(REAL).filter((f) => /\.html?$/i.test(f)).map((f) => join(REAL, f));
}

let n = 0;
export function review(over = {}) {
  n += 1;
  return {
    id: `T${n}`,
    index: n,
    stars: 5,
    title: '',
    body: 'A perfectly ordinary review about the size, the colour and how the strap feels after a month.',
    hasBodyEl: true,
    dateText: '',
    date: '2024-01-01',
    verified: true,
    vine: false,
    author: 'x',
    ...over,
  };
}
