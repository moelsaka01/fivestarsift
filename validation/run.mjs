// Runs FiveStarSift's signals on labelled public datasets and writes numbers
// only (no review text) to validation/RESULTS.md and validation/results.json.
//
// Datasets are read from validation/data/ (git-ignored). Missing datasets are
// reported as "not run". See validation/README.md for how to obtain each one.
//
// Positive class = the dataset's "fake" label (Salminen: computer-generated;
// Ott: deceptive; Yelp: filtered by Yelp). Thresholds come from
// src/signals/config.js and were fixed before this script was first run.

import { readFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  incentivePhrase, shortGeneric, ratingMismatch, duplicatePairs, burst, duplicate, mismatch, shortGenericSignal, incentive,
} from '../src/signals/signals.js';

const DATA = 'validation/data';
const PAGE = 10; // the extension usually sees about 8-10 reviews at a time
const SEED = 20261214;

// ---------- helpers
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function groupBy(arr, key) {
  const m = new Map();
  arr.forEach((x) => { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
  return m;
}
function wilson(k, n, z = 1.96) {
  if (!n) return [null, null];
  const p = k / n;
  const d = 1 + z * z / n;
  const c = p + z * z / (2 * n);
  const r = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [(c - r) / d, (c + r) / d];
}
function metrics(items, flagged) {
  // items: [{id, fake:boolean}], flagged: Set of ids (only judged items count)
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const it of items) {
    const f = flagged.has(it.id);
    if (f && it.fake) tp++; else if (f) fp++; else if (it.fake) fn++; else tn++;
  }
  const nFake = tp + fn, nReal = fp + tn;
  const precision = tp + fp ? tp / (tp + fp) : null;
  const recall = nFake ? tp / nFake : null;
  const rateFake = nFake ? tp / nFake : null;
  const rateReal = nReal ? fp / nReal : null;
  return {
    n: items.length, nFake, nReal, flagged: tp + fp, tp, fp, fn, tn,
    precision, precisionCI: wilson(tp, tp + fp), recall, recallCI: wilson(tp, nFake),
    flagRateFake: rateFake, flagRateGenuine: rateReal,
    lift: rateReal ? rateFake / rateReal : (rateFake ? Infinity : null),
  };
}

// Run a page-level signal over simulated pages of PAGE reviews per group.
function pageSim(groups, signal, rnd, ctx = {}) {
  const flagged = new Set();
  const judged = [];
  let pagesFired = 0, pages = 0, pagesNA = 0;
  for (const g of groups.values()) {
    const s = shuffle(g, rnd);
    for (let i = 0; i + PAGE <= s.length; i += PAGE) {
      const page = s.slice(i, i + PAGE);
      const r = signal.evaluate(page, ctx);
      pages++;
      if (r.status === 'not-applicable') { pagesNA++; continue; }
      judged.push(...page);
      if (r.status === 'fired') { pagesFired++; r.flaggedIds.forEach((id) => flagged.add(id)); }
    }
  }
  return { judged, flagged, pages, pagesFired, pagesNA };
}

// ---------- loaders (each returns null if the data is not present)
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function loadSalminen() {
  const f = join(DATA, 'salminen', 'fake reviews dataset.csv');
  if (!existsSync(f)) return null;
  const [header, ...rows] = parseCsv(readFileSync(f, 'utf8'));
  const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]));
  return rows.map((r, i) => ({
    id: `s${i}`, group: r[idx.category], stars: Math.round(Number(r[idx.rating])), text: r[idx.text_],
    fake: r[idx.label] === 'CG', date: null, verified: true, vine: false,
  }));
}

function loadOtt() {
  const f = join(DATA, 'ott', 'ott.jsonl');
  if (!existsSync(f)) return null;
  return readFileSync(f, 'utf8').trim().split('\n').map((l, i) => {
    const r = JSON.parse(l);
    // Ott has no star ratings. Polarity is used as a proxy: positive -> 5, negative -> 1.
    return { id: `o${i}`, group: `${r.hotel}-${r.polarity}`, stars: r.polarity === 'positive' ? 5 : 1, text: r.text, fake: r.label === 'deceptive', date: null, verified: true, vine: false };
  });
}

// Rayana & Akoglu Yelp data (YelpChi / YelpNYC / YelpZip), as distributed by the
// authors on request: a folder with `metadata` (user_id prod_id rating label date)
// and `reviewContent` (user_id prod_id date text), tab-separated; label -1 = filtered.
// NOTE: this loader is written from the published description and has NOT been run
// on the real files yet. Check it when the data arrives.
function loadYelp() {
  const base = join(DATA, 'yelp');
  if (!existsSync(base)) return null;
  const sets = readdirSync(base).filter((d) => existsSync(join(base, d, 'metadata')) && existsSync(join(base, d, 'reviewContent')));
  if (!sets.length) return null;
  const out = [];
  for (const s of sets) {
    const meta = readFileSync(join(base, s, 'metadata'), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t'));
    const content = readFileSync(join(base, s, 'reviewContent'), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t'));
    const text = new Map(content.map(([u, p, d, ...t]) => [`${u}|${p}|${d}`, t.join('\t')]));
    meta.forEach(([u, p, rating, label, d], i) => {
      out.push({ id: `y${s}${i}`, set: s, group: `${s}:${p}`, stars: Math.round(Number(rating)), text: text.get(`${u}|${p}|${d}`) || '', fake: Number(label) === -1, date: d, verified: true, vine: false });
    });
  }
  return out;
}

// ---------- evaluation
function asReviews(items) {
  return items.map((x) => ({ id: x.id, stars: x.stars, title: '', body: x.text, date: x.date, verified: x.verified, vine: x.vine }));
}

function evaluateDataset(name, items, { withBurst = false } = {}) {
  const rnd = mulberry32(SEED);
  const out = { dataset: name, n: items.length, nFake: items.filter((x) => x.fake).length, signals: {} };
  const byId = new Map(items.map((x) => [x.id, x]));
  const reviewsByGroup = groupBy(asReviews(items), (r) => byId.get(r.id).group);

  // Per-review predicates (what each signal flags on a single review)
  out.signals.incentive_perReview = metrics(items, new Set(items.filter((x) => incentivePhrase(x.text)).map((x) => x.id)));
  out.signals.shortGeneric_perReview = metrics(items, new Set(items.filter((x) => shortGeneric(x.text)).map((x) => x.id)));
  const judgedMismatch = items.filter((x) => ratingMismatch(x.stars, x.text) !== null);
  out.signals.mismatch_perReview = { ...metrics(judgedMismatch, new Set(judgedMismatch.filter((x) => ratingMismatch(x.stars, x.text)).map((x) => x.id))), judgedShare: judgedMismatch.length / items.length };

  // Near-duplicate across the whole group (category / hotel / product)
  const dupAll = new Set();
  for (const g of groupBy(items, (x) => x.group).values()) {
    duplicatePairs(g.map((x) => ({ id: x.id, text: x.text }))).pairs.forEach((p) => { dupAll.add(p.a); dupAll.add(p.b); });
  }
  out.signals.duplicate_wholeGroup = metrics(items, dupAll);

  // Page simulation: what the extension would flag seeing PAGE reviews at a time,
  // with each signal's page-level firing rule applied.
  for (const [key, sig] of [['duplicate', duplicate], ['mismatch', mismatch], ['shortGeneric', shortGenericSignal], ['incentive', incentive]]) {
    const sim = pageSim(reviewsByGroup, sig, rnd);
    const judged = sim.judged.map((r) => byId.get(r.id));
    out.signals[`${key}_pageSim`] = { ...metrics(judged, sim.flagged), pages: sim.pages, pagesFired: sim.pagesFired, pagesNotApplicable: sim.pagesNA };
  }
  if (withBurst) {
    const sim = pageSim(reviewsByGroup, burst, rnd);
    const judged = sim.judged.map((r) => byId.get(r.id));
    out.signals.burst_pageSim = { ...metrics(judged, sim.flagged), pages: sim.pages, pagesFired: sim.pagesFired, pagesNotApplicable: sim.pagesNA };
  }
  return out;
}

// ---------- report
const pct = (x) => (x == null ? 'n/a' : `${(x * 100).toFixed(1)}%`);
const ci = (c) => (c[0] == null ? '' : ` (${(c[0] * 100).toFixed(1)}–${(c[1] * 100).toFixed(1)})`);
const LABELS = {
  incentive_perReview: 'Incentivised phrases (per review)',
  incentive_pageSim: 'Incentivised phrases (pages of 10)',
  shortGeneric_perReview: 'Short generic (per review)',
  shortGeneric_pageSim: 'Short generic (pages of 10, fires at ≥25%)',
  mismatch_perReview: 'Rating vs text (per review)',
  mismatch_pageSim: 'Rating vs text (pages of 10)',
  duplicate_wholeGroup: 'Near-duplicate (whole category/hotel)',
  duplicate_pageSim: 'Near-duplicate (pages of 10)',
  burst_pageSim: 'Burst (pages of 10)',
};

function table(res) {
  const lines = [
    `### ${res.dataset}`, '',
    `${res.n.toLocaleString('en-US')} reviews, ${res.nFake.toLocaleString('en-US')} labelled fake (${pct(res.nFake / res.n)}).`, '',
    '| Signal | Judged | Flagged | Precision (95% CI) | Recall (95% CI) | Flag rate: fake / genuine | Lift |',
    '|---|---:|---:|---:|---:|---:|---:|',
  ];
  for (const [k, m] of Object.entries(res.signals)) {
    lines.push(`| ${LABELS[k] || k} | ${m.n.toLocaleString('en-US')} | ${m.flagged.toLocaleString('en-US')} | ${pct(m.precision)}${ci(m.precisionCI)} | ${pct(m.recall)}${ci(m.recallCI)} | ${pct(m.flagRateFake)} / ${pct(m.flagRateGenuine)} | ${m.lift == null ? 'n/a' : m.lift === Infinity ? '∞' : m.lift.toFixed(2)} |`);
  }
  return lines.join('\n');
}

const results = [];
const notRun = [];
const sal = loadSalminen();
if (sal) results.push(evaluateDataset('Salminen et al. 2022: GPT-2 generated vs. real Amazon reviews (CC BY 4.0)', sal)); else notRun.push('Salminen et al. (validation/data/salminen/fake reviews dataset.csv not found)');
const ott = loadOtt();
if (ott) results.push(evaluateDataset('Ott et al. 2011/2013: crowdsourced deceptive vs. truthful hotel reviews (CC BY-NC-SA 3.0, used locally only)', ott)); else notRun.push('Ott et al. (validation/data/ott/ott.jsonl not found; run validation/prepare_ott.py)');
const yelp = loadYelp();
if (yelp) results.push(evaluateDataset('Rayana & Akoglu 2015: Yelp filtered vs. recommended reviews (used locally only)', yelp, { withBurst: true })); else notRun.push('Yelp (Rayana & Akoglu) — data not present in validation/data/yelp/');

const md = [
  '# Validation results', '',
  `Generated by \`npm run validate\` on ${new Date().toISOString().slice(0, 10)}. Numbers only; no review text from any dataset is stored here.`,
  `Simulated pages contain ${PAGE} reviews drawn at random (seed ${SEED}) from the same category, hotel or product.`, '',
  'Precision depends on how common fakes are. These datasets are about 50% fake (Yelp: whatever share Yelp filtered), far more than a typical Amazon page, so precision on a real page would be lower. **Lift** (flag rate on fakes ÷ flag rate on genuine reviews) does not depend on that share: 1.0 means the signal is no better than chance.', '',
  ...results.map(table).flatMap((t) => [t, '']),
  ...(notRun.length ? ['## Not run', '', ...notRun.map((x) => `- ${x}`), ''] : []),
].join('\n');

writeFileSync('validation/RESULTS.md', md);
writeFileSync('validation/results.json', JSON.stringify({ generated: new Date().toISOString(), page: PAGE, seed: SEED, results, notRun }, null, 2));
console.log(md);
