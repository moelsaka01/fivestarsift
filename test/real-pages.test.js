// Runs over Amazon pages you saved yourself (Ctrl+S) into test/fixtures/real/.
// That folder is git-ignored: real pages contain other people's reviews and
// may contain your name or address in the page header.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parsePage } from '../src/parser.js';
import { analyze } from '../src/analyze.js';
import { loadHtml, realPages } from './helpers.js';

const pages = realPages();

// Saved pages are 1-3 MB; jsdom needs several seconds to load each one.
describe.skipIf(!pages.length)('saved real Amazon pages', { timeout: 60000 }, () => {
  it.each(pages.map((p) => [basename(p), p]))('%s is read or fails visibly', (_name, path) => {
    const parsed = parsePage(loadHtml(readFileSync(path, 'utf8')));
    expect(['ok', 'no-reviews', 'not-found', 'unreadable']).toContain(parsed.status);
    if (parsed.status === 'ok') {
      expect(parsed.reviews.length).toBeGreaterThan(0);
      parsed.reviews.forEach((r) => {
        expect(r.stars).toBeGreaterThanOrEqual(1);
        expect(r.stars).toBeLessThanOrEqual(5);
        expect(r.body.length).toBeGreaterThan(0);
      });
      const a = analyze(parsed);
      expect(a.rating.value).toBeGreaterThanOrEqual(1);
      expect(a.rating.value).toBeLessThanOrEqual(5);
    } else {
      expect(parsed.reason).toBeTruthy();
      // Surface it loudly: a real product page that can't be read means the selectors need updating.
      console.warn(`[FiveStarSift] ${basename(path)}: ${parsed.status} - ${parsed.reason}`);
    }
  });
});
