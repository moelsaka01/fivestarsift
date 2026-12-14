// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readdirSync } from 'node:fs';
import { renderContent, mountPanel } from '../src/panel.js';
import { analyze } from '../src/analyze.js';
import { parsePage } from '../src/parser.js';
import { S, SIGNAL_TEXT } from '../src/strings.js';
import { loadFixture, SYNTH } from './helpers.js';

const FORBIDDEN = /\bfakes?\b|\bdetect(ed|s|ion)?\b/i;

function stateFor(name) {
  const parsed = parsePage(loadFixture(name));
  return { parsed, state: analyze(parsed) };
}

describe('panel content', () => {
  it('shows the low-confidence line on a product page', () => {
    const { state } = stateFor('product-page-us.html');
    const text = renderContent(state).textContent;
    expect(text).toContain('Only 8 reviews visible, low confidence');
    expect(text).toContain('No suspicious signals in 8 visible reviews');
    expect(text).toContain('Rating unchanged');
    expect(text).toContain('Amazon shows 4.4');
    expect(text).not.toContain('Adjusted rating');
    expect(text).toMatch(/Vine Customer Review of Free Product/);
    expect(text).toMatch(/See more reviews/);
  });

  it('lists each fired signal with an explanation and example links', () => {
    const { state, parsed } = stateFor('all-reviews-suspicious.html');
    const node = renderContent(state, parsed.elements);
    expect(node.textContent).toContain('6 suspicious signals found');
    const items = node.querySelectorAll('li.sig');
    expect(items).toHaveLength(6);
    items.forEach((li) => expect(li.querySelectorAll('.ex button').length).toBeGreaterThan(0));
    expect(node.textContent).toContain('Burst of reviews');
    expect(node.textContent).toMatch(/7 of 20 visible reviews were posted within 3 days/);
  });

  it('leads with the one-line verdict, signals before the rating', () => {
    const { state, parsed } = stateFor('all-reviews-suspicious.html');
    const node = renderContent(state, parsed.elements);
    const parts = Array.from(node.children);
    expect(parts[0].getAttribute('data-part')).toBe('verdict');
    expect(parts[0].textContent).toBe('6 suspicious signals found');
    const signalsAt = parts.findIndex((e) => e.classList.contains('signals'));
    const ratingAt = parts.findIndex((e) => e.getAttribute('data-part') === 'rating');
    expect(signalsAt).toBeGreaterThan(0);
    expect(ratingAt).toBeGreaterThan(signalsAt);
  });

  it('one signal reads "1 suspicious signal found"', () => {
    expect(S.verdictSome(1)).toBe('1 suspicious signal found');
    expect(S.verdictNone(1)).toBe('No suspicious signals in 1 visible review');
  });

  it('shows the adjusted rating only when it differs from Amazon\'s by 0.1 or more', () => {
    const { state, parsed } = stateFor('all-reviews-suspicious.html');
    expect(state.rating.value).toBe(4.6);
    expect(renderContent(state, parsed.elements).textContent).toContain('Rating unchanged');
    const changed = { ...state, rating: { ...state.rating, value: 4.5, changed: true } };
    const text = renderContent(changed, parsed.elements).textContent;
    expect(text).toContain('Adjusted rating (visible reviews only)');
    expect(text).toContain('4.5 ★');
    expect(text).toContain('Amazon shows 4.6');
    expect(text).not.toContain('Rating unchanged');
  });

  it('marks which signals lower the rating and which are information only', () => {
    const { state, parsed } = stateFor('all-reviews-suspicious.html');
    const node = renderContent(state, parsed.elements);
    const tag = (id) => node.querySelector(`li[data-signal="${id}"] .tag`).textContent;
    expect(tag('duplicate')).toBe(S.lowersRating);
    expect(tag('incentive')).toBe(S.lowersRating);
    for (const id of ['burst', 'mismatch', 'unverified', 'shortGeneric']) expect(tag(id), id).toBe(S.infoOnly);
  });

  it('example buttons scroll to and highlight the review', () => {
    const { state, parsed } = stateFor('all-reviews-suspicious.html');
    const target = parsed.elements.get(state.signals.find((s) => s.id === 'incentive').flaggedIds[0]);
    let scrolled = false;
    target.scrollIntoView = () => { scrolled = true; };
    const node = renderContent(state, parsed.elements);
    node.querySelector('li[data-signal="incentive"] .ex button').click();
    expect(scrolled).toBe(true);
    expect(target.style.outline).toMatch(/3px solid/);
  });

  it.each(['layout-changed-hooks-renamed.html', 'layout-changed-no-review-items.html', 'layout-changed-section-renamed.html'])('layout change shows a visible failure and no rating: %s', (f) => {
    const { state } = stateFor(f);
    const node = renderContent(state);
    expect(node.textContent).toContain("Couldn't read reviews on this page");
    expect(node.querySelector('[role="alert"]')).not.toBeNull();
    expect(node.textContent).not.toMatch(/Adjusted rating|★/);
  });

  it('no-reviews page says so', () => {
    expect(renderContent(stateFor('product-no-reviews.html').state).textContent).toContain(S.noReviews);
  });
});

describe('wording rule: never says "fake" or "detected"', () => {
  it('in any rendered fixture', () => {
    for (const f of readdirSync(SYNTH).filter((x) => x.endsWith('.html'))) {
      const { state } = stateFor(f);
      // Strip quoted review snippets (user content) from the check: only our own words count.
      const node = renderContent(state);
      node.querySelectorAll('.ex button').forEach((b) => b.remove());
      expect(node.textContent, f).not.toMatch(FORBIDDEN);
    }
  });
  it('in every string the extension can show', () => {
    const fake = { detail: { count: 1, n: 2, windowDays: 3, spanDays: 9, pairs: 1, maxSimilarity: 0.9, share5: 0.5, shareOther: 0.1 }, flaggedIds: ['a'] };
    const all = [];
    for (const v of Object.values(S)) all.push(typeof v === 'function' ? v(3) : v);
    for (const t of Object.values(SIGNAL_TEXT)) {
      all.push(t.name, t.explain(fake));
      for (const na of Object.values(t.notApplicable)) all.push(typeof na === 'function' ? na(5) : na);
    }
    all.forEach((s) => expect(s).not.toMatch(FORBIDDEN));
  });
});

describe('mounting', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  it('mounts once into a shadow root and can collapse', () => {
    const p = mountPanel(document);
    mountPanel(document);
    expect(document.querySelectorAll('#fivestarsift-host')).toHaveLength(1);
    expect(p.shadow.textContent).toContain(S.looking);
    p.shadow.querySelector('.head button').click();
    expect(p.shadow.querySelector('.pill')).not.toBeNull();
  });
});
