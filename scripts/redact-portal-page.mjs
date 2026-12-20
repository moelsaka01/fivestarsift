// Builds a small, redacted fixture from an Amazon "See more reviews" page
// (/portal/customer-reviews/) that you saved yourself into the git-ignored
// test/fixtures/real/ folder.
//
//   node scripts/redact-portal-page.mjs <saved page> <output fixture>
//
// It copies only what the parser reads, using an allow-list:
//   kept     the review list's structure (tags, data-testid, role, lang, dir and
//            the layout's own arp-/a-star- class names), each review's star
//            label, date and "Verified Purchase" badge, the review count, and
//            the star breakdown
//   dropped  reviewer names, avatars and profile links, every link target,
//            "Review by <name>" labels, Helpful/Report buttons, images,
//            scripts, styles, comments, tracking attributes, and everything
//            outside the star breakdown and the review list (page header,
//            account name, product details, buy box, ads)
//   replaced Amazon's review ids, with made-up ones (RPORTAL01, RPORTAL02, ...),
//            and every review's title and text, with placeholders
//            ("Invented title 1", ...). Write your own invented text over them
//            before committing: real review text never leaves your machine.
// Then it checks the output contains no profile link, no original review id,
// no reviewer name and no real title or text, and refuses to write the file if it does.
import { JSDOM } from 'jsdom';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('usage: node scripts/redact-portal-page.mjs <saved page> <output fixture>');
  process.exit(2);
}

const src = new JSDOM(readFileSync(input, 'utf8')).window.document;
const out = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>').window.document;

const DROP = [
  'script', 'style', 'noscript', 'svg', 'img', 'iframe', 'form', 'input', 'select',
  '.arp-review-author', '[data-testid="arp-review-author"]', '[data-testid^="arp-review-avatar"]',
  '.arp-review-helpful', '[data-testid="arp-review-actions"]',
  '[data-testid^="ratings-histogram-explanation"]', '[data-testid="arp-controls"]', '#reviews-filter-bar',
].join(', ');
const KEEP_CLASS = /^(arp-[\w-]+|a-icon(-[\w-]+)?|a-star-[\w-]+)$/;
const KEEP_LABEL = /out of 5|represents? \d+% of ratings/i;

// Original review id -> made-up id, in page order.
const ids = new Map();
src.querySelectorAll('[data-testid="arp-review"]').forEach((a) => {
  const id = a.getAttribute('data-review-id') || (a.id || '').replace(/^arp-review-/, '');
  if (id && !ids.has(id)) ids.set(id, `RPORTAL${String(ids.size + 1).padStart(2, '0')}`);
});
const redactIds = (v) => [...ids].reduce((s, [from, to]) => s.split(from).join(to), v);

// Reviewer names, collected only so the final check can prove they are gone.
const names = [...src.querySelectorAll('[data-testid="arp-review-author"], .arp-review-author .a-profile-name')]
  .map((e) => e.textContent.trim()).filter((t) => t.length > 2);

function copy(node) {
  if (node.nodeType === 3) return out.createTextNode(node.textContent);
  if (node.nodeType !== 1 || node.matches(DROP)) return null;
  const tag = node.tagName.toLowerCase();
  // Links stay links (the star-breakdown rows are links) but lose their target:
  // href is not on the attribute allow-list below.
  const el = out.createElement(tag);
  for (const { name, value } of node.attributes) {
    if (name === 'data-testid' || name === 'role' || name === 'lang' || name === 'dir') el.setAttribute(name, redactIds(value));
    else if (name === 'aria-label' && KEEP_LABEL.test(value)) el.setAttribute(name, value);
    else if (name === 'id' && /^(customer_review-|arp-review-)/.test(value)) el.setAttribute(name, redactIds(value));
    else if (name === 'id' && value === 'customerReviews') el.setAttribute(name, value);
    else if (name === 'class') {
      const kept = value.split(/\s+/).filter((c) => KEEP_CLASS.test(c));
      if (kept.length) el.setAttribute('class', kept.join(' '));
    }
  }
  node.childNodes.forEach((c) => { const k = copy(c); if (k) el.appendChild(k); });
  return el;
}

const histogram = src.querySelector('[data-testid="ratings-histogram-view"]');
const list = src.querySelector('[data-testid="arp-reviews"]');
if (!list) throw new Error('No [data-testid="arp-reviews"] list in the saved page.');

out.documentElement.setAttribute('lang', 'en-ae');
out.head.innerHTML = '<meta charset="utf-8"><title>Customer reviews (redacted FiveStarSift fixture)</title>';
out.body.innerHTML = '<div class="arp-desktop-overview"></div><div class="arp-desktop-content"></div>';
if (histogram) out.body.firstChild.appendChild(copy(histogram));
out.body.lastChild.appendChild(copy(list));

// Real titles and text are replaced, never copied.
const realText = [];
out.querySelectorAll('[data-testid="arp-review"]').forEach((a, i) => {
  const n = i + 1;
  const title = a.querySelector('[data-testid="arp-review-title-link"] span, [data-testid="arp-review-title"] span');
  if (title) { realText.push(title.textContent.trim()); title.textContent = `Invented title ${n}`; }
  const body = a.querySelector('[data-testid="arp-review-body"] .arp-rich-review-content, [data-testid="arp-review-body"]');
  if (body) { realText.push(body.textContent.trim()); body.innerHTML = `<div><span>Invented review text ${n}: replace this with your own made-up review before committing.</span><br></div>`; }
});

// Drop the empty wrappers the allow-list leaves behind.
let removed;
do {
  removed = 0;
  out.body.querySelectorAll('div, span').forEach((e) => {
    if (!e.attributes.length && !e.textContent.trim()) { e.remove(); removed += 1; }
  });
} while (removed);

const html = `<!DOCTYPE html>
<!-- Structure from a saved amazon.ae /portal/customer-reviews/ page, redacted by
     scripts/redact-portal-page.mjs: reviewer names, profile links and review ids
     removed, and review titles and text replaced with placeholders. -->
${out.documentElement.outerHTML.replace(/<\/li>/g, '</li>\n')}
`;

const leaks = [
  ...[...ids.keys()].filter((id) => html.includes(id)).map((id) => `review id ${id}`),
  ...names.filter((n) => html.includes(n)).map(() => 'a reviewer name'),
  ...realText.filter((t) => t.length > 12 && html.includes(t)).map(() => 'real review text'),
  ...(/\/gp\/profile\/|amzn1\.account\.|href=/i.test(html) ? ['a link'] : []),
];
if (leaks.length) throw new Error(`Refusing to write: output still contains ${[...new Set(leaks)].join(', ')}.`);

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, html);
console.log(`Wrote ${output}: ${ids.size} reviews, ${html.length} bytes.`);
