// Runs the toolbar button's schema.org reader on pages saved in the git-ignored
// test/fixtures/real-web/ folder (never committed: they contain other people's
// reviews). Page scripts are not executed.
//   node scripts/check-schema-sites.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { parseSchema } from '../src/schema.js';
import { analyze } from '../src/analyze.js';

const DIR = 'test/fixtures/real-web';
if (!existsSync(DIR)) { console.log(`No ${DIR}/ folder.`); process.exit(0); }
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.html')).sort()) {
  const html = readFileSync(`${DIR}/${f}`, 'utf8');
  const doc = new JSDOM(html).window.document;
  const types = new Set();
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try { JSON.stringify(JSON.parse(s.textContent)).replace(/"@type":\s*("[^"]+"|\[[^\]]*\])/g, (_, t) => { types.add(t.replace(/["[\]]/g, '')); return _; }); } catch { types.add('(invalid JSON-LD)'); }
  });
  const micro = new Set(Array.from(doc.querySelectorAll('[itemscope][itemtype]')).map((e) => e.getAttribute('itemtype').replace(/^.*\//, '')));
  const p = parseSchema(doc);
  const a = analyze(p);
  const fired = a.signals ? a.signals.filter((s) => s.status === 'fired').map((s) => s.id) : [];
  console.log(`${f}: ${p.status}; reviews ${p.reviews.length}${p.aggregate ? `; overall ${p.aggregate.average?.toFixed(2)} from ${p.aggregate.total}` : ''}; non-English ${a.nonEnglish ?? 0}; fired [${fired}]`);
  console.log(`   JSON-LD types: ${[...types].join(', ') || 'none'} | microdata: ${[...micro].join(', ') || 'none'}`);
}
