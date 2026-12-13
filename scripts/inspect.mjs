// Prints what FiveStarSift reads and concludes for saved HTML pages.
// Usage: node scripts/inspect.mjs [file-or-folder ...]
// Default: test/fixtures/synthetic and test/fixtures/real
import { JSDOM } from 'jsdom';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parsePage } from '../src/parser.js';
import { analyze } from '../src/analyze.js';

const args = process.argv.slice(2);
const targets = args.length ? args : ['test/fixtures/synthetic', 'test/fixtures/real'];
const files = targets.filter(existsSync).flatMap((t) => (statSync(t).isDirectory()
  ? readdirSync(t).filter((f) => /\.html?$/i.test(f)).map((f) => join(t, f))
  : [t]));

for (const f of files) {
  const doc = new JSDOM(readFileSync(f, 'utf8')).window.document;
  const p = parsePage(doc);
  const a = analyze(p);
  console.log(`\n${f}\n  status: ${p.status}${p.reason ? ` (${p.reason})` : ''}  page: ${p.pageType}  reviews: ${p.reviews.length}`);
  if (p.histogram) console.log(`  amazon average: ${p.histogram.average}  total: ${p.histogram.total}  breakdown: ${JSON.stringify(p.histogram.percents)}`);
  if (a.rating) console.log(`  adjusted: ${a.rating.value}  confidence: ${a.confidence}`);
  for (const s of a.signals || []) console.log(`  - ${s.id.padEnd(12)} ${s.status}${s.reasonKey ? ` (${s.reasonKey})` : ''}${s.flaggedIds.length ? `  flagged: ${s.flaggedIds.length}` : ''}`);
  for (const pr of p.problems) console.log(`  ! ${pr}`);
}
