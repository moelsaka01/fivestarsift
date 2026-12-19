// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { fixtureHtml, review } from './helpers.js';
import { parsePage, readOutOf5, readHistogram } from '../src/parser.js';
import { analyze } from '../src/analyze.js';
import { renderContent, pillLabel } from '../src/panel.js';
import { looksEnglish } from '../src/language.js';
import { isAmazonStore, isReviewListPath } from '../src/stores.js';

const PORTAL_URL = 'https://www.amazon.ae/portal/customer-reviews/B0C1GPZXN4/ref=cm_cr_dp_d_show_all_top?_encoding=UTF8&ie=UTF8&reviewerType=all_reviews';
const docAt = (name, url) => new JSDOM(fixtureHtml(name), { url }).window.document;

describe('1. "See more reviews" pages at /portal/customer-reviews/', () => {
  it('recognises both review-list URL styles', () => {
    expect(isReviewListPath(new URL(PORTAL_URL).pathname)).toBe(true);
    expect(isReviewListPath('/Example-Earbuds/product-reviews/B0C1GPZXN4/ref=cm_cr_arp_d_paging_btm')).toBe(true);
    expect(isReviewListPath('/dp/B0C1GPZXN4')).toBe(false);
  });

  it('reads the known all-reviews layout at the portal URL', () => {
    const p = parsePage(docAt('all-reviews-suspicious.html', PORTAL_URL));
    expect(p.status).toBe('ok');
    expect(p.pageType).toBe('all-reviews');
    expect(p.reviews).toHaveLength(20);
  });

  it('on a portal URL, an unrecognised list container still reads the reviews (review items have their own markers)', () => {
    const p = parsePage(docAt('portal-reviews-unknown-container.html', PORTAL_URL));
    expect(p.status).toBe('ok');
    expect(p.pageType).toBe('all-reviews');
    expect(p.reviews).toHaveLength(20);
  });

  it('the same unrecognised page on a product URL still fails visibly (fallback is for review-list URLs only)', () => {
    const p = parsePage(docAt('portal-reviews-unknown-container.html', 'https://www.amazon.ae/dp/B0C1GPZXN4'));
    expect(p.status).toBe('not-found');
  });

  it('a portal page with no review items at all fails visibly', () => {
    const p = parsePage(docAt('layout-changed-no-review-items.html', PORTAL_URL));
    expect(['not-found', 'unreadable']).toContain(p.status);
  });
});

describe('2. every Amazon storefront', () => {
  it('knows the 21 store hostnames, and nothing else', () => {
    for (const h of ['www.amazon.com', 'www.amazon.ae', 'www.amazon.sa', 'www.amazon.eg', 'www.amazon.de', 'www.amazon.fr', 'www.amazon.it', 'www.amazon.es',
      'www.amazon.nl', 'www.amazon.se', 'www.amazon.pl', 'www.amazon.com.tr', 'www.amazon.co.jp', 'www.amazon.com.mx', 'www.amazon.com.br', 'www.amazon.sg', 'www.amazon.com.be']) {
      expect(isAmazonStore(h), h).toBe(true);
    }
    for (const h of ['amazon.example.com', 'www.amazon.cn', 'example.org', 'www.notamazon.de']) expect(isAmazonStore(h), h).toBe(false);
  });

  it('reads star ratings written the way each storefront writes them', () => {
    const cases = {
      '4.0 out of 5 stars': 4, '4,0 von 5 Sternen': 4, '4,0 sur 5 étoiles': 4, '4,0 su 5 stelle': 4, '4,0 de 5 estrellas': 4,
      '4,0 van 5 sterren': 4, '4,0 av 5 stjärnor': 4, '4,0 na 5 gwiazdek': 4, '5 üzerinden 4,0 yıldız': 4, '5つ星のうち4.0': 4, '4,0 de 5 estrelas': 4,
    };
    for (const [text, stars] of Object.entries(cases)) expect(readOutOf5(text), text).toBe(stars);
    // Japanese and Turkish put the 5 first: never read that as the rating.
    expect(readOutOf5('5つ星のうち2.0')).toBe(2);
    expect(readOutOf5('5 üzerinden 1,0')).toBe(1);
  });

  it('reads a German histogram and average', () => {
    const h = readHistogram(docAt('product-page-de.html', 'https://www.amazon.de/dp/B000000000'));
    expect(h.average).toBe(4.4);
    expect(h.percents).toEqual({ 5: 68, 4: 15, 3: 7, 2: 4, 1: 6 });
  });
});

describe('2. non-English reviews: wording checks skip them, and the panel says so', () => {
  it('tells English from the storefront languages', () => {
    for (const t of ['Great product!', 'Works as described', 'Five stars', 'I received this product at a discount in exchange for my honest review.']) expect(looksEnglish(t), t).toBe(true);
    for (const t of ['Sehr gut, schnelle Lieferung', 'Très bon produit, je recommande', 'Ottimo prodotto, molto soddisfatto', 'Muy buen producto', 'Goed product, werkt prima',
      'Bra produkt, fungerar bra', 'Bardzo dobry produkt', 'Çok güzel bir ürün', 'Produto muito bom', 'とても良い商品です', 'جودة عالية وشحن سريع', 'Top Produkt', 'Parfait']) {
      expect(looksEnglish(t), t).toBe(false);
    }
  });

  it('German product page: 7 of 8 reviews skipped by the wording checks, said under the headline', () => {
    const p = parsePage(docAt('product-page-de.html', 'https://www.amazon.de/dp/B000000000'));
    expect(p.status).toBe('ok');
    expect(p.reviews).toHaveLength(8);
    expect(p.reviews.every((r) => r.stars >= 1)).toBe(true);
    const a = analyze(p);
    expect(a.nonEnglish).toBe(7);
    const body = renderContent(a);
    const note = body.querySelector('[data-part="language"]');
    expect(body.querySelector('[data-part="verdict"]').textContent).toBe('Only 8 reviews visible, low confidence: no suspicious signals (wording checked in 1 of 8)');
    // One line up front; the full explanation expands from it.
    expect(note.querySelector('[data-part="language-summary"]').textContent).toBe('7 not in English, wording checks skipped them');
    expect(note.querySelector('[data-part="language-detail"]').textContent).toBe("7 of 8 reviews aren't in English. The wording checks (near-duplicates, incentive phrases, rating vs text, generic reviews) only read English, so they skipped them.");
    // Shown right after the headline/confidence, before any signal or rating.
    expect(body.querySelector('[data-part="verdict"]').compareDocumentPosition(note) & 4).toBeTruthy();
    expect(note.compareDocumentPosition(body.querySelector('[data-part="rating"]')) & 4).toBeTruthy();
    // German dates aren't read: the burst check says so instead of guessing.
    expect(a.signals.find((s) => s.id === 'burst').status).toBe('not-applicable');
  });

  it('wording signals never run on non-English text, even if it contains English-looking phrases', () => {
    const reviews = [
      review({ body: 'Ich habe das Produkt kostenlos erhalten. I received this product free in exchange for my honest review.', english: false }),
      review({ body: 'Das Produkt ist sehr gut und kam schnell an, ich bin zufrieden.', english: false, stars: 1 }),
    ];
    const a = analyze({ status: 'ok', pageType: 'product', reviews, problems: [], histogram: null, capabilities: { datesReadable: true, verifiedReadable: true } });
    for (const id of ['incentive', 'mismatch', 'duplicate', 'shortGeneric']) {
      const s = a.signals.find((x) => x.id === id);
      expect(s.status, id).toBe('not-applicable');
      expect(s.reasonKey, id).toBe('language');
    }
  });

  it('no English reviews at all: headline says wording wasn\'t checked, pill too (never "no signals")', () => {
    const reviews = [1, 2, 3].map(() => review({ body: 'Sehr gut, ich bin zufrieden mit dem Produkt.', english: false }));
    const a = analyze({ status: 'ok', pageType: 'product', reviews, problems: [], histogram: null, capabilities: { datesReadable: true, verifiedReadable: true } });
    const body = renderContent(a);
    expect(body.querySelector('[data-part="verdict"]').textContent).toBe('Wording not checked: none of the 3 visible reviews are in English');
    expect(body.querySelector('[data-part="language-summary"]').textContent).toBe('All 3 not in English, wording checks skipped them');
    expect(body.querySelector('[data-part="language-detail"]').textContent).toMatch(/^None of the 3 visible reviews are in English/);
    expect(pillLabel(a)).toBe('FiveStarSift · wording not checked (not English)');
  });
});
