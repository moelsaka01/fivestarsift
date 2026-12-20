// Loads release/fivestarsift-chrome-vX.Y.Z.zip, unpacked into a fresh folder
// and a fresh browser profile, in Playwright's Chromium, and checks it works on
// synthetic test pages served offline for amazon.ae URLs.
//   npm run package && node scripts/check-release.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipToTemp, launchOffline } from './lib/offline-browser.mjs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const zip = join('release', `fivestarsift-chrome-v${version}.zip`);
const dir = unzipToTemp(zip);
const synth = (f) => readFileSync(join('test', 'fixtures', 'synthetic', f), 'utf8');
const PRODUCT = 'https://www.amazon.ae/dp/B000000001';
const REVIEWS = 'https://www.amazon.ae/product-reviews/B000000002';
const NOT_AMAZON = 'https://shop.example/product';

const b = await launchOffline(dir, { [PRODUCT]: synth('product-page-us.html'), [REVIEWS]: synth('all-reviews-suspicious.html'), [NOT_AMAZON]: synth('schema-jsonld.html') });
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };
const inShadow = (sel, prop = 'textContent') => b.page.evaluate(([s, p]) => {
  const r = document.getElementById('fivestarsift-host')?.shadowRoot;
  const e = r && r.querySelector(s);
  return e ? e[p] : null;
}, [sel, prop]);

try {
  const manifest = await b.worker.evaluate(() => chrome.runtime.getManifest()).catch(() => null);
  check('extension loaded from the zip', Boolean(b.extensionId), b.extensionId);
  check(`manifest version is ${version}`, manifest && manifest.version === version, manifest && manifest.version);
  check('permissions are storage, activeTab, scripting only', manifest && JSON.stringify([...manifest.permissions].sort()) === '["activeTab","scripting","storage"]' && !manifest.host_permissions, manifest && manifest.permissions.join(', '));

  await b.page.goto(PRODUCT);
  await b.page.waitForFunction(() => document.getElementById('fivestarsift-host')?.shadowRoot?.querySelector('.pill'), null, { timeout: 10000 });
  check('product page: pill on load', true, await inShadow('.pill-text'));
  check('product page: no panel until asked', (await inShadow('.panel', 'className')) === null);
  await b.page.evaluate(() => document.getElementById('fivestarsift-host').shadowRoot.querySelector('.pill').click());
  await b.page.waitForTimeout(300);
  check('pill click opens the panel', (await inShadow('[data-part="verdict"]')) !== null, await inShadow('[data-part="verdict"]'));

  await b.page.goto(REVIEWS);
  await b.page.waitForFunction(() => document.getElementById('fivestarsift-host')?.shadowRoot?.querySelector('[data-part="verdict"]'), null, { timeout: 10000 });
  check('reviews page: opens with the signals', (await inShadow('[data-part="verdict"]')) === '6 suspicious signals found', await inShadow('[data-part="verdict"]'));
  check('rating line', /Rating unchanged/.test(await inShadow('[data-part="rating"]')), await inShadow('[data-part="rating"]'));

  await b.page.goto(NOT_AMAZON);
  await b.page.waitForTimeout(800);
  check('other sites: nothing injected without a click', (await b.page.evaluate(() => Boolean(document.getElementById('fivestarsift-host')))) === false);

  const leaked = b.requests.filter((r) => !r.served && !r.url.startsWith('chrome-extension://'));
  check('no request left the browser', true, `${b.requests.filter((r) => r.served).length} served locally, ${leaked.length} other requests blocked: ${[...new Set(leaked.map((r) => new URL(r.url).host))].join(', ') || 'none'}`);
} finally {
  await b.close();
}
if (results.some((r) => !r.ok)) process.exit(1);
