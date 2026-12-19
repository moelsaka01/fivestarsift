import { describe, it, expect } from 'vitest';
import { analyze } from '../src/analyze.js';
import { parsePage } from '../src/parser.js';
import { parseReviewDate } from '../src/dates.js';
import { loadFixture, fixtureHtml, loadHtml } from './helpers.js';

describe('dates', () => {
  it.each([
    ['Reviewed in the United States on March 3, 2024', '2024-03-03'],
    ['Reviewed in the United Kingdom on 3 March 2024', '2024-03-03'],
    ['Reviewed in India 🇮🇳 on 3 Mar. 2024', '2024-03-03'],
    ['Reviewed in Canada on Sept. 30, 2025', '2025-09-30'],
  ])('parses %s', (text, iso) => expect(parseReviewDate(text)).toBe(iso));

  it.each([
    'Rezension aus Deutschland vom 3. März 2024',
    'Reviewed in the United States on Smarch 3, 2024',
    'Reviewed in the United States on February 30, 2024',
    '',
  ])('returns null instead of guessing: %s', (text) => expect(parseReviewDate(text)).toBeNull());
});

describe('product page', () => {
  const p = parsePage(loadFixture('product-page-us.html'));
  it('reads all visible reviews and their fields', () => {
    expect(p.status).toBe('ok');
    expect(p.pageType).toBe('product');
    expect(p.reviews).toHaveLength(8);
    const r = p.reviews[0];
    expect(r.stars).toBe(5);
    expect(r.title).toBe('Quiet and fast');
    expect(r.body).toMatch(/^Replaced a ten year old kettle/);
    expect(r.body).not.toMatch(/Read more/);
    expect(r.date).toBe('2024-09-14');
    expect(r.verified).toBe(true);
    expect(p.reviews.filter((x) => x.vine)).toHaveLength(1);
    expect(p.reviews.find((x) => x.vine).verified).toBe(false);
  });
  it('reads the star breakdown', () => {
    expect(p.histogram.average).toBe(4.4);
    expect(p.histogram.total).toBe(2318);
    expect(p.histogram.percents).toEqual({ 1: 6, 2: 4, 3: 7, 4: 15, 5: 68 });
  });
  it('keeps a link from each review to its element', () => {
    expect(p.elements.get(p.reviews[0].id).getAttribute('data-hook')).toBe('review');
  });
});

describe('UK page', () => {
  it('parses day-month-year dates', () => {
    const p = parsePage(loadFixture('product-page-uk.html'));
    expect(p.status).toBe('ok');
    expect(p.reviews[0].date).toBe('2024-09-14');
  });
});

describe('all-reviews page', () => {
  it('is recognised and read', () => {
    const p = parsePage(loadFixture('all-reviews-suspicious.html'));
    expect(p.status).toBe('ok');
    expect(p.pageType).toBe('all-reviews');
    expect(p.reviews).toHaveLength(20);
  });
});

describe('fails visibly, never silently', () => {
  it('no reviews on the product is reported as such', () => {
    expect(parsePage(loadFixture('product-no-reviews.html')).status).toBe('no-reviews');
  });
  it('renamed data-hooks -> unreadable', () => {
    const p = parsePage(loadFixture('layout-changed-hooks-renamed.html'));
    expect(p.status).toBe('unreadable');
    expect(p.reviews).toHaveLength(0);
    expect(p.reason).toMatch(/8 of 8/);
  });
  it('review items no longer found -> unreadable', () => {
    const p = parsePage(loadFixture('layout-changed-no-review-items.html'));
    expect(p.status).toBe('unreadable');
    expect(p.reviews).toHaveLength(0);
  });
  it('reviews section renamed -> not-found', () => {
    expect(parsePage(loadFixture('layout-changed-section-renamed.html')).status).toBe('not-found');
  });
  it('"no customer reviews" text elsewhere (e.g. in a script) does not hide a missing section', () => {
    const html = fixtureHtml('layout-changed-section-renamed.html').replace('</body>', '<script>var s="No customer reviews";</script><div class="footer">Be the first to review our app</div></body>');
    expect(parsePage(loadHtml(html)).status).toBe('not-found');
  });
  it('a page with nothing Amazon-like -> not-found', () => {
    expect(parsePage(loadHtml('<html><body><p>hello</p></body></html>')).status).toBe('not-found');
  });
  it('more than 20% of reviews missing stars -> unreadable', () => {
    const html = fixtureHtml('product-page-us.html').replace(/data-hook="cmps-review-star-rating" class="a-icon a-icon-star a-star-5/g, 'class="x');
    const p = parsePage(loadHtml(html));
    expect(p.status).toBe('unreadable');
  });
  it('one review missing stars is skipped and reported, not hidden', () => {
    const html = fixtureHtml('product-page-us.html').replace(/data-hook="cmps-review-star-rating" class="a-icon a-icon-star a-star-4/, 'class="x');
    const p = parsePage(loadHtml(html));
    expect(p.status).toBe('ok');
    expect(p.reviews).toHaveLength(7);
    expect(p.problems.join(' ')).toMatch(/Skipped 1 review/);
  });
  it('unreadable dates disable the burst check instead of faking it', () => {
    const html = fixtureHtml('all-reviews-suspicious.html').replace(/Reviewed in the United States on [A-Za-z]+ \d+, \d{4}/g, 'Rezension vom 3. März 2024');
    const p = parsePage(loadHtml(html));
    expect(p.status).toBe('ok');
    expect(p.capabilities.datesReadable).toBe(false);
    // Said once, by the burst check itself (not twice in "Couldn't check").
    const burst = analyze(p).signals.find((x) => x.id === 'burst');
    expect(burst.status).toBe('not-applicable');
    expect(burst.reasonKey).toBe('dates');
    expect(p.problems.join(' ')).not.toMatch(/dates/);
  });
  it('verified badges are recognised in any language', () => {
    const html = fixtureHtml('product-page-ae.html').replace(/>Verified Purchase</g, '>عملية شراء معتمدة<');
    const p = parsePage(loadHtml(html));
    expect(p.reviews.filter((r) => r.verified)).toHaveLength(8);
  });
  it('zero verified badges on many reviews is treated as a broken selector', () => {
    const html = fixtureHtml('all-reviews-suspicious.html').replace(/data-hook="avp-badge"/g, 'data-hook="avp-badge-v2"');
    const p = parsePage(loadHtml(html));
    expect(p.capabilities.verifiedReadable).toBe(false);
  });
  it('missing star breakdown is reported', () => {
    const html = fixtureHtml('all-reviews-suspicious.html').replace(/id="histogramTable"/, 'id="h2"').replace(/data-hook="rating-out-of-text"/, '').replace(/data-hook="total-review-count"/, '');
    const p = parsePage(loadHtml(html));
    expect(p.histogram).toBeNull();
    expect(p.problems.join(' ')).toMatch(/star breakdown/);
  });
});

describe('amazon.ae markup (synthetic copy of late-2026 structure)', () => {
  const p = parsePage(loadFixture('product-page-ae.html'));
  it('reads local and "other countries" reviews', () => {
    expect(p.status).toBe('ok');
    expect(p.reviews).toHaveLength(9);
    expect(p.reviews.filter((r) => r.id.startsWith('RSYNAE01'))).toHaveLength(3);
  });
  it('reads title and text from the new hooks without helper text', () => {
    const r = p.reviews[0];
    expect(r.title).toBe('Charges laptop and phone together');
    expect(r.body).toMatch(/^Runs my laptop at full speed/);
    expect(r.body).not.toMatch(/Brief content visible|Read more|Read less/);
  });
  it('parses "Reviewed in <country> on D Month YYYY" dates', () => {
    expect(p.reviews.every((r) => r.date)).toBe(true);
    expect(p.reviews.find((r) => r.author === 'Tom').date).toBe('2024-08-09');
  });
  it('says when reviews are not in English instead of skipping them silently', () => {
    expect(p.reviews.filter((r) => !r.english)).toHaveLength(2);
    // The panel says it up front (see panel tests); the signals leave them out.
    expect(p.problems.join(' ')).not.toMatch(/English/);
  });
});
