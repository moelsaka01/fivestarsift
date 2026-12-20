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
    expect(text).toContain('Only 8 reviews visible, low confidence: no suspicious signals');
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
    const items = node.querySelectorAll('li.check.hit');
    expect(items).toHaveLength(6);
    items.forEach((li) => expect(li.querySelectorAll('.ex button').length).toBeGreaterThan(0));
    expect(node.textContent).toContain('Bursts of reviews');
    expect(node.textContent).toMatch(/7 of 20 visible reviews were posted within 3 days/);
  });

  it('leads with the stat tiles and the one-line verdict, signals before the rating', () => {
    const { state, parsed } = stateFor('all-reviews-suspicious.html');
    const node = renderContent(state, parsed.elements);
    const parts = Array.from(node.children);
    expect(parts[0].getAttribute('data-part')).toBe('stats');
    expect(parts[1].getAttribute('data-part')).toBe('verdict');
    expect(parts[1].textContent).toBe('6 suspicious signals found');
    const signalsAt = parts.findIndex((e) => e.getAttribute('data-part') === 'checks');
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
  }, 30000); // parses and renders every synthetic page (~2.5 s): room for a cold or busy machine
  it('in every string the extension can show', () => {
    const fake = { detail: { count: 1, n: 2, windowDays: 3, spanDays: 9, pairs: 1, maxSimilarity: 0.9, share5: 0.5, shareOther: 0.1 }, flaggedIds: ['a'] };
    const all = [];
    for (const v of Object.values(S)) {
      if (typeof v === 'function') all.push(v(3, 4));
      else if (v && typeof v === 'object') all.push(...Object.values(v));
      else all.push(v);
    }
    for (const t of Object.values(SIGNAL_TEXT)) {
      all.push(t.label, t.name, t.explain(fake));
      for (const na of Object.values(t.notApplicable)) all.push(typeof na === 'function' ? na(5) : na);
    }
    all.forEach((s) => expect(s).not.toMatch(FORBIDDEN));
  });
});

describe('3. headline: neutral when confidence is low, never green', () => {
  const headline = (state) => renderContent(state).querySelector('[data-part="verdict"]');
  const withConfidence = (name, confidence, n) => ({ ...stateFor(name).state, confidence, n });

  it('low confidence, no signals: confidence is in the headline, neutral styling, no separate badge', () => {
    const { state } = stateFor('product-page-us.html');
    const h = headline(state);
    expect(h.textContent).toBe('Only 8 reviews visible, low confidence: no suspicious signals');
    expect(h.className).toBe('verdict neutral');
    expect(renderContent(state).querySelector('.conf')).toBeNull();
  });

  it('low confidence with signals: still neutral, confidence still in the headline', () => {
    const h = headline(withConfidence('all-reviews-suspicious.html', 'low', 12));
    expect(h.textContent).toBe('Only 12 reviews visible, low confidence: 6 suspicious signals found');
    expect(h.className).toBe('verdict neutral');
  });

  it('medium confidence, no signals: plain headline, neutral (not green), confidence on its own tile', () => {
    const state = withConfidence('all-reviews-clean.html', 'medium', 20);
    expect(headline(state).textContent).toBe('No suspicious signals in 20 visible reviews');
    expect(headline(state).className).toBe('verdict neutral');
    const tile = renderContent(state).querySelector('[data-tile="confidence"]');
    expect(tile.querySelector('.tile-value').textContent).toBe('Medium');
    expect(tile.getAttribute('title')).toBe('Based on 20 visible reviews, medium confidence');
  });

  it('medium confidence with signals: amber headline', () => {
    expect(headline(withConfidence('all-reviews-suspicious.html', 'medium', 20)).className).toBe('verdict some');
  });

  it('the panel stylesheet has no green at all', () => {
    document.body.innerHTML = '';
    const p = mountPanel(document);
    p.expand();
    const css = p.shadow.querySelector('style').textContent;
    expect(css).not.toMatch(/#1e5b24|#edf7ee|\bgreen\b/i);
  });
});

describe('mounting', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  it('mounts once into a shadow root, starts collapsed, Hide collapses and reports it', () => {
    let hidden = 0;
    const p = mountPanel(document, { onHide: () => { hidden += 1; } });
    mountPanel(document);
    expect(document.querySelectorAll('#fivestarsift-host')).toHaveLength(1);
    expect(p.isExpanded()).toBe(false);
    expect(p.shadow.querySelector('.pill').textContent).toBe(S.pillLooking);
    p.expand();
    expect(p.shadow.textContent).toContain(S.looking);
    p.shadow.querySelector('.head button').click();
    expect(p.shadow.querySelector('.pill')).not.toBeNull();
    expect(hidden).toBe(1);
  });
  it('pill sits bottom-left and the expanded panel takes the computed position and width', () => {
    const p = mountPanel(document);
    const css = p.shadow.querySelector('style').textContent;
    expect(css).toMatch(/\.pill \{ position: fixed; left: 16px; bottom: 16px;/);
    p.setPlacement({ side: 'left', left: 150, width: 280 });
    p.expand();
    const panel = p.shadow.querySelector('.panel');
    expect(panel.style.left).toBe('150px');
    expect(panel.style.width).toBe('280px');
    expect(panel.getAttribute('data-side')).toBe('left');
  });
});
