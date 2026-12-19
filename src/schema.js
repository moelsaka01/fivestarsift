// Reads reviews that a page publishes as schema.org structured data, for the
// "any other website" toolbar button. Only two machine-readable formats:
//   - JSON-LD: <script type="application/ld+json"> blocks
//   - microdata: itemscope/itemtype/itemprop attributes
// No layout guessing: if a page doesn't publish reviews this way, the result
// says so ("no-schema"), and nothing is analysed.
//
// Result has the same shape as parser.js's parsePage(), plus:
//   status 'ok'             individual reviews found
//          'aggregate-only' only an overall rating (AggregateRating), no reviews
//          'no-schema'      neither
//   aggregate               { average (1-5 scale), total } or null

import { looksEnglish } from './language.js';

const MAX_REVIEWS = 500;
// Review and its subtypes. ClaimReview (fact-checks) is not a product review.
const REVIEW_TYPES = new Set(['review', 'userreview', 'criticreview', 'employerreview', 'mediareview', 'recommendation']);
const AGGREGATE_TYPES = new Set(['aggregaterating', 'employeraggregaterating']);

const typeName = (t) => String(t || '').replace(/^.*[/#:]/, '').toLowerCase();
const typesOf = (node) => (Array.isArray(node['@type']) ? node['@type'] : [node['@type']]).map(typeName);
const isReview = (node) => typesOf(node).some((t) => REVIEW_TYPES.has(t));
const isAggregate = (node) => typesOf(node).some((t) => AGGREGATE_TYPES.has(t));

function num(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'object') return num(v['@value'] ?? v.value);
  const n = Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function text(v) {
  if (v == null) return '';
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === 'object') return text(v['@value'] ?? v.name ?? v.text ?? '');
  return String(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// A rating on any scale (out of 5, 10, 100...) as stars out of 5, proportionally:
// 8 out of 10 -> 4, 86 out of 100 -> 4.3. Values outside the scale are rejected.
export function toFiveStar(value, best, worst) {
  const v = num(value);
  const b = num(best) ?? 5;
  const w = num(worst) ?? 0;
  if (v == null || b <= 0 || b <= w || v < w || v > b) return null;
  return Math.max(1, (v * 5) / b);
}

export function isoDate(v) {
  const m = String(text(v)).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? d.toISOString().slice(0, 10) : null;
}

// ---- JSON-LD ----------------------------------------------------------------

function walk(node, visit, key = null, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return;
  seen.add(node);
  if (Array.isArray(node)) { node.forEach((n) => walk(n, visit, key, seen)); return; }
  visit(node, key);
  Object.keys(node).forEach((k) => { if (k !== '@context') walk(node[k], visit, k, seen); });
}

// Some sites leave out "@type" on the reviews listed under a product's "review".
const untypedReview = (node, key) => (key === 'review' || key === 'reviews') && !node['@type'] && (node.reviewRating || node.reviewBody);

function ratingFrom(r) {
  if (r == null) return null;
  if (typeof r !== 'object') return toFiveStar(r);
  return toFiveStar(r.ratingValue, r.bestRating, r.worstRating);
}

function fromJsonLd(doc) {
  const reviews = [];
  let aggregate = null;
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    let data;
    try { data = JSON.parse(s.textContent); } catch { return; } // malformed block: skip it, never eval
    walk(data, (node, key) => {
      if (isReview(node) || untypedReview(node, key)) {
        reviews.push({
          stars: ratingFrom(node.reviewRating),
          title: text(node.name || node.headline),
          body: text(node.reviewBody || node.description || node.text),
          date: isoDate(node.datePublished || node.dateCreated),
          author: text(node.author),
          el: null,
        });
      } else if (!aggregate && node.aggregateRating && typeof node.aggregateRating === 'object') {
        aggregate = aggregateFrom(node.aggregateRating);
      } else if (!aggregate && isAggregate(node)) {
        aggregate = aggregateFrom(node);
      }
    });
  });
  return { reviews, aggregate };
}

function aggregateFrom(a) {
  const average = toFiveStar(a.ratingValue, a.bestRating, a.worstRating);
  const total = num(a.reviewCount) ?? num(a.ratingCount);
  return average == null && total == null ? null : { average, total };
}

// ---- microdata --------------------------------------------------------------

const ownProps = (scope, name) => Array.from(scope.querySelectorAll(`[itemprop~="${name}"]`))
  .filter((el) => el.parentElement && el.parentElement.closest('[itemscope]') === scope);

function propValue(el) {
  if (!el) return null;
  if (el.hasAttribute('content')) return el.getAttribute('content');
  if (el.hasAttribute('datetime')) return el.getAttribute('datetime');
  if (el.hasAttribute('value')) return el.getAttribute('value');
  return el.textContent;
}

const prop = (scope, name) => propValue(ownProps(scope, name)[0]);
const itemtypeIs = (el, set) => (el.getAttribute('itemtype') || '').split(/\s+/).some((t) => set.has(typeName(t)));

function fromMicrodata(doc) {
  const reviews = [];
  let aggregate = null;
  doc.querySelectorAll('[itemscope][itemtype]').forEach((scope) => {
    if (itemtypeIs(scope, REVIEW_TYPES)) {
      const ratingScope = ownProps(scope, 'reviewRating')[0];
      const stars = ratingScope && ratingScope.hasAttribute('itemscope')
        ? toFiveStar(prop(ratingScope, 'ratingValue'), prop(ratingScope, 'bestRating'), prop(ratingScope, 'worstRating'))
        : toFiveStar(propValue(ratingScope));
      const authorEl = ownProps(scope, 'author')[0];
      reviews.push({
        stars,
        title: text(prop(scope, 'name') || prop(scope, 'headline')),
        body: text(prop(scope, 'reviewBody') || prop(scope, 'description')),
        date: isoDate(prop(scope, 'datePublished')),
        author: text(authorEl && authorEl.hasAttribute('itemscope') ? prop(authorEl, 'name') : propValue(authorEl)),
        el: scope,
      });
    } else if (!aggregate && itemtypeIs(scope, AGGREGATE_TYPES)) {
      aggregate = aggregateFrom({
        ratingValue: prop(scope, 'ratingValue'), bestRating: prop(scope, 'bestRating'), worstRating: prop(scope, 'worstRating'),
        reviewCount: prop(scope, 'reviewCount'), ratingCount: prop(scope, 'ratingCount'),
      });
    }
  });
  return { reviews, aggregate };
}

// ---- combined ---------------------------------------------------------------

export function parseSchema(doc) {
  const ld = fromJsonLd(doc);
  const md = fromMicrodata(doc);
  const aggregate = ld.aggregate || md.aggregate || null;
  const base = { pageType: 'schema', source: 'schema', aggregate, histogram: aggregate && aggregate.average != null ? { average: aggregate.average, total: aggregate.total, percents: null } : null, reviews: [], problems: [], elements: new Map(), sectionEl: null };

  // The same review can be published both ways; keep the first (microdata has an element to scroll to).
  const seen = new Set();
  const all = [];
  for (const r of [...md.reviews, ...ld.reviews]) {
    const key = `${r.author}|${r.date}|${(r.body || r.title).slice(0, 60)}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    all.push(r);
  }
  const rated = all.filter((r) => r.stars != null).slice(0, MAX_REVIEWS);

  if (!rated.length) {
    if (aggregate) return { ...base, status: 'aggregate-only', reason: null };
    return { ...base, status: 'no-schema', reason: null };
  }

  const reviews = rated.map((r, i) => {
    const id = `fss-schema-${i}`;
    if (r.el) base.elements.set(id, r.el);
    return {
      id,
      index: i,
      stars: Math.min(5, Math.max(1, Math.round(r.stars))),
      title: r.title,
      body: r.body,
      hasBodyEl: true,
      dateText: r.date || '',
      date: r.date,
      verified: false,
      vine: false,
      author: r.author,
      english: looksEnglish(`${r.title} ${r.body}`),
    };
  });
  const problems = [];
  if (all.length > rated.length) problems.push(`Skipped ${all.length - rated.length} review(s) with no star rating in the page's data.`);
  const datesReadable = reviews.filter((r) => !r.date).length / reviews.length <= 0.2;
  // (No problem line for missing dates: the burst check itself says it was skipped and why.)
  if (!aggregate) problems.push("The page publishes no overall rating; using the visible reviews' average as the baseline.");
  return {
    ...base,
    status: 'ok',
    reason: null,
    reviews,
    problems,
    sectionEl: reviews.map((r) => base.elements.get(r.id)).find(Boolean) || null,
    capabilities: { datesReadable, verifiedReadable: false, verifiedReason: 'schema' },
  };
}
