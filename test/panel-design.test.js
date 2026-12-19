// @vitest-environment jsdom
// The redesigned panel: header with the FiveStarSift mark, three stat tiles,
// the checklist, the rating line and the footer, in every state; the pill;
// and the theme following the page (including a light/dark switch).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadFixture, fixtureHtml } from './helpers.js';
import { parsePage } from '../src/parser.js';
import { analyze } from '../src/analyze.js';
import { renderContent, mountPanel, CHECK_ORDER } from '../src/panel.js';
import { deriveTheme, parseColor, FIXED, isGreenish } from '../src/theme.js';
import { S, SIGNAL_TEXT } from '../src/strings.js';
import { createPrefs } from '../src/prefs.js';

window.__FIVESTARSIFT_NO_AUTOSTART__ = true;
const { start } = await import('../src/content.js');

const stateFor = (name) => { const parsed = parsePage(loadFixture(name)); return { parsed, state: analyze(parsed) }; };
// Visible text, with block-level parts separated by a space (as a reader sees it).
const text = (node) => {
  const parts = [];
  const walk = (n) => { if (n.nodeType === 3) parts.push(n.textContent); else if (n.nodeType === 1 && n.tagName !== 'svg') { parts.push(' '); n.childNodes.forEach(walk); parts.push(' '); } };
  walk(node);
  return parts.join('').replace(/\s+/g, ' ').trim();
};
const tileValue = (node, kind) => node.querySelector(`[data-tile="${kind}"] .tile-value`).textContent;
const rows = (node) => Array.from(node.querySelectorAll('li.check'));
const row = (node, id) => node.querySelector(`li.check[data-signal="${id}"]`);

describe('signals found (synthetic all-reviews page)', () => {
  const { state, parsed } = stateFor('all-reviews-suspicious.html');
  const node = renderContent(state, parsed.elements);

  it('tiles: reviews visible, signals in amber, confidence as a word and a 3-part meter', () => {
    expect(tileValue(node, 'reviews')).toBe('20');
    expect(text(node.querySelector('[data-tile="reviews"]'))).toBe('Reviews 20 visible');
    expect(tileValue(node, 'signals')).toBe('6');
    expect(node.querySelector('[data-tile="signals"]').classList.contains('hit')).toBe(true);
    expect(tileValue(node, 'confidence')).toBe('Medium');
    const meter = node.querySelector('.meter');
    expect(meter.getAttribute('data-level')).toBe('2');
    expect(meter.querySelectorAll('.seg')).toHaveLength(3);
    expect(meter.querySelectorAll('.seg.on')).toHaveLength(2);
    expect(meter.getAttribute('aria-label')).toBe('Confidence medium, from 20 visible reviews');
  });

  it('a checklist row for every check that ran, wording checks first', () => {
    expect(rows(node).map((r) => r.getAttribute('data-signal'))).toEqual(CHECK_ORDER);
    expect(rows(node).map((r) => r.querySelector('.check-label').textContent)).toEqual(CHECK_ORDER.map((id) => SIGNAL_TEXT[id].label));
  });

  it('hit rows: amber icon, a "k of n" badge, and a collapsed chevron button', () => {
    const badges = Object.fromEntries(rows(node).map((r) => [r.getAttribute('data-signal'), r.querySelector('.badge').textContent]));
    expect(badges).toEqual({ duplicate: '2 of 20', incentive: '1 of 20', mismatch: '3 of 20', shortGeneric: '5 of 20', burst: '7 of 20', unverified: '6 of 12 5★' });
    for (const r of rows(node)) {
      expect(r.classList.contains('hit')).toBe(true);
      expect(r.querySelector('svg.ic .c-hit')).not.toBeNull();
      const btn = r.querySelector('button.check-row');
      expect(btn.getAttribute('aria-expanded')).toBe('false');
      expect(node.querySelector(`#${btn.getAttribute('aria-controls')}`).hidden).toBe(true);
      expect(btn.querySelector('svg.chev')).not.toBeNull();
    }
  });

  it('expanding a row shows the explanation, whether it changes the rating, and the example chips', () => {
    const r = row(node, 'shortGeneric');
    r.querySelector('button.check-row').click();
    const detail = r.querySelector('.check-detail');
    expect(r.querySelector('button.check-row').getAttribute('aria-expanded')).toBe('true');
    expect(detail.hidden).toBe(false);
    expect(text(detail)).toContain('5 of 20 visible reviews are a few generic words');
    expect(detail.querySelector('.tag').textContent).toBe(S.infoOnly);
    expect(detail.querySelectorAll('.ex button').length).toBeGreaterThan(0);
    expect(row(node, 'duplicate').querySelector('.tag').textContent).toBe(S.lowersRating);
    r.querySelector('button.check-row').click();
    expect(detail.hidden).toBe(true);
  });

  it('summary line, rating line and footer', () => {
    expect(node.querySelector('[data-part="verdict"]').textContent).toBe('6 suspicious signals found');
    expect(text(node.querySelector('[data-part="rating"]'))).toBe('Rating unchanged: the signals moved it by less than 0.1 · Amazon shows 4.6');
    expect(node.querySelector('[data-part="footer"]').textContent).toBe(S.footer);
  });
});

describe('no signals (synthetic product page, 8 reviews)', () => {
  const { state } = stateFor('product-page-us.html');
  const node = renderContent(state);

  it('neutral tiles: 0 signals is not amber, confidence Low with one segment', () => {
    expect(tileValue(node, 'signals')).toBe('0');
    expect(node.querySelector('[data-tile="signals"]').classList.contains('hit')).toBe(false);
    expect(tileValue(node, 'confidence')).toBe('Low');
    expect(node.querySelectorAll('.meter .seg.on')).toHaveLength(1);
    expect(node.querySelector('[data-part="verdict"]').textContent).toBe('Only 8 reviews visible, low confidence: no suspicious signals');
  });

  it('clean rows say "none" with a neutral icon; checks that could not run say why', () => {
    for (const r of rows(node)) {
      const status = r.getAttribute('data-status');
      expect(r.querySelector('.badge')).toBeNull();
      expect(r.querySelector('button')).toBeNull();
      if (status === 'clear') {
        expect(r.querySelector('.check-status').textContent).toBe(S.checkNone);
        expect(r.querySelector('svg.ic .c-line')).not.toBeNull();
      } else {
        expect(status).toBe('not-applicable');
        expect(r.querySelector('.check-status').textContent).toBe(S.checkSkipped);
        expect(r.querySelector('.check-reason').textContent.length).toBeGreaterThan(10);
      }
    }
    expect(row(node, 'burst').querySelector('.check-reason').textContent).toBe(SIGNAL_TEXT.burst.notApplicable.few);
  });

  it('product pages keep the "See more reviews" hint', () => {
    expect(text(node)).toContain(S.moreReviewsHint);
    expect(text(node)).toContain('Rating unchanged · Amazon shows 4.4');
  });
});

describe("couldn't read reviews", () => {
  const { state } = stateFor('layout-changed-section-renamed.html');
  const node = renderContent(state);
  it('a red alert card with the reason, no tiles, no checklist, no rating', () => {
    const card = node.querySelector('[data-part="state"]');
    expect(card.getAttribute('data-state')).toBe('danger');
    expect(card.getAttribute('role')).toBe('alert');
    expect(card.querySelector('.state-title').textContent).toBe(S.cantReadTitle);
    expect(text(card)).toContain(S.cantReadBody);
    expect(text(card)).toContain(state.reason);
    expect(card.querySelector('svg.ic .c-danger')).not.toBeNull();
    for (const part of ['stats', 'checks', 'rating']) expect(node.querySelector(`[data-part="${part}"]`)).toBeNull();
    expect(node.querySelector('[data-part="footer"]')).not.toBeNull();
  });
});

describe('no reviews', () => {
  const { state } = stateFor('product-no-reviews.html');
  const node = renderContent(state);
  it('a neutral card, no rating, no tiles', () => {
    expect(state.status).toBe('no-reviews');
    const card = node.querySelector('[data-part="state"]');
    expect(card.getAttribute('data-state')).toBe('empty');
    expect(card.getAttribute('role')).toBeNull();
    expect(text(card)).toBe(`${S.noReviewsTitle} ${S.noReviews}`);
    for (const part of ['stats', 'checks', 'rating']) expect(node.querySelector(`[data-part="${part}"]`)).toBeNull();
  });
});

describe('reviews not in English', () => {
  it('7 of 8 in German (synthetic amazon.de page): said up front, and a check that lacks English reviews says so', () => {
    const { state } = stateFor('product-page-de.html');
    const node = renderContent(state);
    expect([state.n, state.nonEnglish]).toEqual([8, 7]);
    expect(node.querySelector('[data-part="verdict"]').textContent).toBe(S.verdictLow(8, 0) + S.wordingChecked(1, 8));
    expect(node.querySelector('[data-part="language-summary"]').textContent).toBe('7 not in English, wording checks skipped them');
    const lang = node.querySelector('button.lang-row');
    const detail = node.querySelector('[data-part="language-detail"]');
    expect(detail.textContent).toBe(S.notEnglishSome(7, 8));
    expect([lang.getAttribute('aria-expanded'), detail.hidden]).toEqual(['false', true]);
    expect(lang.getAttribute('aria-controls')).toBe(detail.id);
    lang.click();
    expect([lang.getAttribute('aria-expanded'), detail.hidden]).toEqual(['true', false]);
    lang.click();
    expect(detail.hidden).toBe(true);
    const dup = row(node, 'duplicate');
    expect(dup.getAttribute('data-status')).toBe('not-applicable');
    expect(dup.querySelector('.check-status').textContent).toBe(S.checkSkipped);
    expect(dup.querySelector('.check-reason').textContent).toBe(SIGNAL_TEXT.duplicate.notApplicable.language);
    expect(row(node, 'burst').querySelector('.check-reason').textContent).toBe(SIGNAL_TEXT.burst.notApplicable.dates);
  });

  it('none in English: every wording check says it was skipped because of the language', () => {
    const { state } = stateFor('product-page-de.html');
    const parsed = parsePage(loadFixture('product-page-de.html'));
    parsed.reviews.forEach((r) => { r.english = false; });
    const all = analyze(parsed);
    const node = renderContent(all);
    expect(all.nonEnglish).toBe(state.n);
    expect(node.querySelector('[data-part="verdict"]').textContent).toBe(S.verdictNoEnglish(state.n));
    expect(node.querySelector('[data-part="language-summary"]').textContent).toBe(`All ${state.n} not in English, wording checks skipped them`);
    expect(node.querySelector('[data-part="language-detail"]').textContent).toBe(S.notEnglishAll(state.n));
    for (const id of ['duplicate', 'incentive', 'mismatch', 'shortGeneric']) {
      const r = row(node, id);
      expect(r.getAttribute('data-status'), id).toBe('not-applicable');
      expect(r.querySelector('.check-reason').textContent).toBe(SIGNAL_TEXT[id].notApplicable.language);
    }
  });
});

describe('while looking', () => {
  it('a neutral card', () => {
    const node = renderContent({ status: 'looking' });
    expect(text(node)).toBe(S.looking);
    expect(node.querySelector('[data-part="state"]').getAttribute('data-state')).toBe('info');
  });
});

describe('header, pill and styles', () => {
  beforeEach(() => { document.getElementById('fivestarsift-host')?.remove(); });

  it('the header shows the FiveStarSift mark and name, with Hide on the right', () => {
    const p = mountPanel(document);
    p.expand();
    const head = p.shadow.querySelector('.head');
    expect(head.querySelector('.mark svg .m-star')).not.toBeNull();
    expect(head.querySelector('.mark').textContent).toBe(S.appName);
    expect(head.lastElementChild.textContent).toBe(S.collapse);
    expect(head.lastElementChild.classList.contains('hide')).toBe(true);
  });

  it.each([
    ['all-reviews-suspicious.html', false, true],
    ['product-page-us.html', false, false],
    ['layout-changed-section-renamed.html', true, false],
    ['product-no-reviews.html', false, false],
  ])('the pill on %s: the mark, its label, red only for "couldn\'t read", an amber dot only with signals', (name, warn, dot) => {
    const { state } = stateFor(name);
    const p = mountPanel(document);
    p.update(state);
    const pill = p.pill();
    expect(pill.querySelector('.mark svg')).not.toBeNull();
    expect(pill.classList.contains('warn')).toBe(warn);
    expect(Boolean(pill.querySelector('.dot'))).toBe(dot);
  });

  it('the mark is in every state, and the panel always has its own border and shadow', () => {
    const p = mountPanel(document);
    for (const name of ['all-reviews-suspicious.html', 'product-page-us.html', 'layout-changed-section-renamed.html', 'product-no-reviews.html', 'product-page-de.html']) {
      p.update(stateFor(name).state);
      p.expand();
      expect(p.shadow.querySelector('.panel .head .mark svg'), name).not.toBeNull();
      p.collapse();
    }
    const css = p.shadow.querySelector('style').textContent;
    expect(css).toMatch(/\.panel \{[^}]*border: 1px solid var\(--fss-border\)/);
    expect(css).toMatch(/\.panel \{[^}]*box-shadow: var\(--fss-shadow\)/);
  });

  it('no web fonts, imports or external images; nothing green', () => {
    const p = mountPanel(document);
    p.update(stateFor('all-reviews-suspicious.html').state);
    p.expand();
    const css = p.shadow.querySelector('style').textContent;
    expect(css).not.toMatch(/url\(|@import|@font-face|https?:/);
    expect(css).not.toMatch(/\bgreen\b|#1e5b24|#edf7ee/i);
    for (const m of css.matchAll(/rgb\((\d+), (\d+), (\d+)\)/g)) {
      expect(isGreenish(parseColor(m[0])), m[0]).toBe(false);
    }
    expect(p.shadow.querySelectorAll('img, link, iframe')).toHaveLength(0);
  });

  it('every icon is hidden from screen readers', () => {
    const p = mountPanel(document);
    p.update(stateFor('all-reviews-suspicious.html').state);
    p.expand();
    for (const s of p.shadow.querySelectorAll('svg')) expect(s.getAttribute('aria-hidden')).toBe('true');
  });

  it('an expanded row stays open when the panel is redrawn', () => {
    const { state } = stateFor('all-reviews-suspicious.html');
    const p = mountPanel(document);
    p.update(state);
    p.expand();
    p.shadow.querySelector('li.check[data-signal="burst"] button.check-row').click();
    p.update(state);
    expect(p.shadow.querySelector('li.check[data-signal="burst"] .check-detail').hidden).toBe(false);
    expect(p.shadow.querySelector('li.check[data-signal="duplicate"] .check-detail').hidden).toBe(true);
  });

  it('uses the theme it is given: dark mode, with the fixed dark amber', () => {
    const dark = deriveTheme({ background: parseColor('#121417'), text: parseColor('#e7e9ea') });
    const p = mountPanel(document, { theme: dark });
    p.update(stateFor('all-reviews-suspicious.html').state);
    p.expand();
    expect(p.shadow.querySelector('.panel').getAttribute('data-mode')).toBe('dark');
    expect(p.pill().getAttribute('data-mode')).toBe('dark');
    const css = p.shadow.querySelector('style').textContent;
    expect(css).toContain('--fss-bg: rgb(18, 20, 23);');
    expect(css).toContain(`--fss-amber-tint: rgb(${FIXED.dark.amberTint.r}, ${FIXED.dark.amberTint.g}, ${FIXED.dark.amberTint.b});`);
    expect(css).toContain('color-scheme: dark;');
  });
});

describe('in the content script: the theme follows the page', () => {
  function bodyOf(html) { return html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>')); }
  function headStyles(html) { return [...html.matchAll(/<style>[\s\S]*?<\/style>/g)].map((m) => m[0]).join(''); }
  beforeEach(() => {
    vi.useFakeTimers();
    delete window.__fivestarsiftStarted;
    document.getElementById('fivestarsift-host')?.remove();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.className = '';
  });
  afterEach(() => { vi.useRealTimers(); document.head.innerHTML = ''; document.documentElement.className = ''; });

  it('reads the page when it starts, and re-themes when the page switches to dark', async () => {
    const html = fixtureHtml('theme-light-store.html');
    document.head.innerHTML = `${headStyles(html)}<style>html.night, html.night body { background: #121417; color: #e7e9ea; }</style>`;
    document.body.innerHTML = bodyOf(html);
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    expect(app.panel.getTheme()).toMatchObject({ mode: 'light', source: 'site', radius: 8 });
    expect(app.panel.pill().getAttribute('data-mode')).toBe('light');
    document.documentElement.classList.add('night');
    await vi.advanceTimersByTimeAsync(300);
    expect(app.panel.getTheme().mode).toBe('dark');
    expect(app.panel.pill().getAttribute('data-mode')).toBe('dark');
    document.documentElement.classList.remove('night');
    await vi.advanceTimersByTimeAsync(300);
    expect(app.panel.getTheme().mode).toBe('light');
    app.observer.disconnect();
    app.stopThemeWatch();
  });
});

// "Counts toward the adjusted rating" on a row and "Rating unchanged" at the
// bottom must never contradict each other.
describe('the rating line agrees with the checks', () => {
  const tags = (node) => Array.from(node.querySelectorAll('.check-detail .tag')).map((t) => t.textContent);
  const ratingText = (node) => text(node.querySelector('[data-part="rating"]'));

  it('the 20-review page: counted signals fired, but really moved the rating by less than 0.1', () => {
    const { state, parsed } = stateFor('all-reviews-suspicious.html');
    const { rating } = state;
    // Recompute independently: weighted vs plain visible average, shrunk, added to Amazon's 4.6.
    const reviews = parsed.reviews.filter((r) => r.stars !== null);
    const plain = reviews.reduce((a, r) => a + r.stars, 0) / reviews.length;
    const wsum = reviews.reduce((a, r) => a + rating.weights[r.id], 0);
    const weighted = reviews.reduce((a, r) => a + r.stars * rating.weights[r.id], 0) / wsum;
    const shift = rating.alpha * (weighted - plain);
    expect(Object.values(rating.weights).filter((w) => w < 1)).toHaveLength(3);
    expect(shift).toBeLessThan(0);
    expect(Math.abs(shift)).toBeLessThan(0.1);
    expect(rating.baseline + shift).toBeCloseTo(4.55, 2);
    expect(rating).toMatchObject({ value: 4.6, changed: false });

    const node = renderContent(state, parsed.elements);
    expect(tags(node).filter((t) => t === S.lowersRating)).toHaveLength(2); // near-duplicates, incentive phrases
    expect(ratingText(node)).toBe(`${S.ratingUnchangedSmall} · Amazon shows 4.6`);
  });

  it('no wording promises the rating goes down', () => {
    expect(S.lowersRating).toBe('Counts toward the adjusted rating.');
    expect(S.ratingUnchangedSmall).toBe('Rating unchanged: the signals moved it by less than 0.1');
    expect(Object.values(S).filter((v) => typeof v === 'string').join(' ')).not.toMatch(/\blowers?\b/i);
  });

  it('nothing counted: plain "Rating unchanged"', () => {
    const { state } = stateFor('product-page-us.html');
    expect(Object.values(state.rating.weights).every((w) => w === 1)).toBe(true);
    expect(ratingText(renderContent(state))).toBe('Rating unchanged · Amazon shows 4.4');
  });

  it('a counted signal that moves it by 0.1 or more: the adjusted rating is shown instead', () => {
    const { state } = stateFor('all-reviews-suspicious.html');
    const moved = { ...state, rating: { ...state.rating, value: 4.5, changed: true } };
    const node = renderContent(moved);
    expect(ratingText(node)).toContain('4.5 ★');
    expect(ratingText(node)).not.toContain('unchanged');
  });

  it.each(['all-reviews-suspicious.html', 'product-page-us.html', 'product-page-ae.html', 'product-page-de.html', 'theme-dark-store.html', 'theme-orange-store.html'])(
    '%s: "moved it by less than 0.1" exactly when a review weighs less and the rating is unchanged', (name) => {
      const { state, parsed } = stateFor(name);
      const node = renderContent(state, parsed.elements);
      const counted = Object.values(state.rating.weights).some((w) => w < 1);
      if (state.rating.changed) expect(ratingText(node)).toContain(S.adjustedLabel);
      else expect(ratingText(node).startsWith(counted ? S.ratingUnchangedSmall : `${S.ratingUnchanged} ·`)).toBe(true);
      if (counted && !state.rating.changed) expect(Math.abs(state.rating.alpha * (state.rating.weightedVisibleAverage - state.rating.visibleAverage))).toBeLessThan(0.1);
    });
});

describe('compact layout', () => {
  it('the one-line language summary: counts, singular and plural', () => {
    expect(S.notEnglishShort(2, 11)).toBe('2 not in English, wording checks skipped them');
    expect(S.notEnglishShort(1, 13)).toBe('1 not in English, wording checks skipped it');
    expect(S.notEnglishShort(8, 8)).toBe('All 8 not in English, wording checks skipped them');
    expect(S.notEnglishShort(1, 1)).toBe('Not in English, wording checks skipped it');
  });

  it('the "See more reviews" hint is short', () => {
    expect(S.moreReviewsHint).toBe('Top reviews only. Open "See more reviews" to check more.');
    expect(S.moreReviewsHint.length).toBeLessThanOrEqual(60);
  });

  it('an expanded language note stays open when the panel is redrawn', () => {
    document.getElementById('fivestarsift-host')?.remove();
    const { state } = stateFor('product-page-de.html');
    const p = mountPanel(document);
    p.update(state);
    p.expand();
    p.shadow.querySelector('button.lang-row').click();
    p.update(state);
    expect(p.shadow.querySelector('[data-part="language-detail"]').hidden).toBe(false);
    expect(p.shadow.querySelector('button.lang-row').getAttribute('aria-expanded')).toBe('true');
  });

  it('"visible" sits beside the count in the Reviews tile', () => {
    const { state } = stateFor('product-page-us.html');
    const t = renderContent(state).querySelector('[data-tile="reviews"] .tile-main');
    expect([...t.children].map((c) => c.className)).toEqual(['tile-value', 'tile-sub']);
  });
});
