// Renders the panel on the SYNTHETIC test pages with your installed Chrome
// (headless, throwaway profile, no network needed) and saves PNGs to docs/.
// Run: npm run screenshots
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(existsSync);
if (!CHROME) throw new Error('Chrome not found; set CHROME_PATH');

const bundles = { content: readFileSync('dist/content.js', 'utf8'), ondemand: readFileSync('dist/ondemand.js', 'utf8') };
// [fixture, output, width, height, { click: click the pill after load, open: expand the first checklist row,
//   ondemand: as if the toolbar button was clicked }]
const shots = [
  ['product-page-us.html', 'screenshot-page-load-pill.png', 1280, 800, {}],
  ['product-page-us.html', 'screenshot-click-at-top.png', 1280, 800, { click: true }],
  ['product-page-us.html', 'screenshot-product-low-confidence.png', 1280, 1500, {}],
  ['all-reviews-suspicious.html', 'screenshot-signals.png', 1400, 1300, { open: true }],
  ['layout-changed-section-renamed.html', 'screenshot-cant-read.png', 1280, 800, {}],
  ['product-no-reviews.html', 'screenshot-no-reviews.png', 1280, 800, { click: true }],
  ['product-page-de.html', 'screenshot-not-english.png', 1280, 1500, {}],
  ['schema-jsonld.html', 'screenshot-other-site.png', 1280, 1000, { ondemand: true }],
  ['schema-none.html', 'screenshot-other-site-none.png', 1280, 700, { ondemand: true }],
  // Headless Chrome won't make a window narrower than ~500px, so the phone shot
  // renders the page in a 380px-wide iframe: a real 380px viewport.
  ['schema-jsonld.html', 'screenshot-phone-380.png', 380, 800, { ondemand: true, frame: true }],
  // The panel taking its look from four invented store styles (scripts/make-theme-pages.mjs).
  ['theme-light-store.html', 'screenshot-theme-light.png', 1400, 1250, { open: true }],
  ['theme-dark-store.html', 'screenshot-theme-dark.png', 1400, 1250, { open: true }],
  ['theme-orange-store.html', 'screenshot-theme-orange.png', 1400, 1250, { open: true }],
  ['theme-transparent-store.html', 'screenshot-theme-transparent.png', 1400, 1250, { open: true }],
];
const clickPill = '<script>setTimeout(() => document.getElementById("fivestarsift-host").shadowRoot.querySelector(".pill").click(), 1500)</script>';
const openRow = '<script>setTimeout(() => document.getElementById("fivestarsift-host").shadowRoot.querySelector("button.check-row")?.click(), 3000)</script>';
mkdirSync('docs', { recursive: true });
const work = join(tmpdir(), `fss-shots-${Date.now()}`);
mkdirSync(work, { recursive: true });
const banner = '<div style="position:fixed;left:16px;top:12px;background:#fff3cd;color:#664d03;border:1px solid #ffe69c;padding:6px 10px;border-radius:6px;font:12px system-ui;z-index:1">Synthetic test page (invented data) for screenshots</div>';

for (const [fixture, out, w, h, opts] of shots) {
  const html = readFileSync(join('test/fixtures/synthetic', fixture), 'utf8')
    .replace('</body>', `${banner}<script>${bundles[opts.ondemand ? 'ondemand' : 'content'].replace(/<\/script/gi, '<\\/script')}</script>${opts.click ? clickPill : ''}${opts.open ? openRow : ''}</body>`);
  let page = join(work, fixture);
  writeFileSync(page, html);
  if (opts.frame) {
    const wrapper = join(work, `frame-${fixture}`);
    writeFileSync(wrapper, `<!doctype html><html><body style="margin:0"><iframe src="${fixture}" style="border:0;width:${w}px;height:${h}px;display:block"></iframe></body></html>`);
    page = wrapper;
  }
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    `--user-data-dir=${join(work, 'profile')}`, `--window-size=${w},${h}`, '--hide-scrollbars',
    // Belt and braces: the pages are local and need nothing from the network.
    '--host-resolver-rules=MAP * ~NOTFOUND',
    '--virtual-time-budget=12000', `--screenshot=${resolve('docs', out)}`, pathToFileURL(page).href,
  ], { stdio: 'ignore' });
  console.log(`docs/${out}`);
}
rmSync(work, { recursive: true, force: true });
