// Records the demo (docs/demo.gif, docs/demo.mp4) in Playwright's Chromium
// with the built extension (dist/), on a SYNTHETIC test page only
// (test/fixtures/synthetic/demo-product-page.html: an invented charger and
// invented reviews). The page is served offline for an amazon.ae URL so the
// content script runs; every other request is blocked. Nothing real is shown.
//
//   npm run demo          (builds first; needs ffmpeg on PATH)
//
// Raw recording and frames go to recordings/ (git-ignored).
import { readFileSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { launchOffline } from './lib/offline-browser.mjs';

const W = 1000; const H = 624; // recorded viewport; the GIF is scaled to 800px wide
const FPS = 25;
const END_HOLD = 2; // seconds on the final frame (the pill, after Hide)
const OUT_DIR = 'recordings';
const URL = 'https://www.amazon.ae/dp/B000DEMO01';
const html = readFileSync(join('test', 'fixtures', 'synthetic', 'demo-product-page.html'), 'utf8');

try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch {
  console.error('ffmpeg not found on PATH. Install it (free), e.g. `winget install Gyan.FFmpeg`, then run again.');
  process.exit(1);
}

// A visible cursor (headless video has none) and the "synthetic" banner. Page-side
// only, for the recording; not part of the extension.
const OVERLAY = `(() => {
  const css = '#demo-cursor{position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-3px,-2px);transition:none}'
    + '#demo-cursor.down::after{content:"";position:absolute;left:-12px;top:-12px;width:28px;height:28px;border-radius:50%;background:rgba(40,90,200,.28)}'
    + '#demo-banner{position:fixed;right:14px;top:10px;z-index:2147483646;background:#fff3cd;color:#664d03;border:1px solid #ffe69c;padding:5px 9px;border-radius:6px;font:12px system-ui,sans-serif;pointer-events:none}';
  const add = () => {
    if (document.getElementById('demo-cursor')) return;
    const st = document.createElement('style'); st.textContent = css; document.documentElement.appendChild(st);
    const c = document.createElement('div'); c.id = 'demo-cursor';
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2 L3 18 L7.5 13.8 L10.6 20.5 L13.4 19.2 L10.3 12.6 L16.5 12.4 Z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    const b = document.createElement('div'); b.id = 'demo-banner'; b.textContent = 'Synthetic test page: invented product and reviews';
    document.documentElement.appendChild(b);
    const top = () => { if (document.documentElement.lastElementChild !== c) document.documentElement.appendChild(c); };
    addEventListener('pointermove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; top(); }, true);
    addEventListener('pointerdown', () => c.classList.add('down'), true);
    addEventListener('pointerup', () => c.classList.remove('down'), true);
    c.style.left = (innerWidth * 0.62) + 'px'; c.style.top = (innerHeight * 0.45) + 'px';
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();`;

mkdirSync(OUT_DIR, { recursive: true });
const framesDir = join(OUT_DIR, 'demo-frames');
rmSync(framesDir, { recursive: true, force: true });
mkdirSync(framesDir, { recursive: true });

const b = await launchOffline(resolve('dist'), { [URL]: html }, { width: W, height: H });
const { page } = b;
await page.addInitScript(OVERLAY);

// Frames via the DevTools screencast (sharper than the built-in video recorder),
// then re-timed to a constant frame rate by ffmpeg.
const cdp = await page.context().newCDPSession(page);
const frames = [];
cdp.on('Page.screencastFrame', async (f) => {
  frames.push({ t: f.metadata.timestamp, data: f.data });
  await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});

const sleep = (ms) => page.waitForTimeout(ms);
let mouse = { x: W * 0.62, y: H * 0.45 };
async function moveTo(x, y, ms = 600) {
  const steps = Math.max(8, Math.round(ms / 16));
  await page.mouse.move(x, y, { steps });
  mouse = { x, y };
}
const box = async (locator) => { const bb = await locator.boundingBox(); if (!bb) throw new Error(`not on screen: ${locator}`); return bb; };
const centre = (bb, dx = 0.5, dy = 0.5) => [bb.x + bb.width * dx, bb.y + bb.height * dy];
const inPanel = (sel) => page.locator('#fivestarsift-host').locator(sel); // Playwright's CSS pierces the open shadow root

await page.goto(URL);
await page.locator('#fivestarsift-host').locator('.pill').waitFor();
await page.mouse.move(mouse.x, mouse.y);
await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1, maxWidth: W, maxHeight: H });
await sleep(1800); // 1. the page loads; the pill sits at the bottom left

// 2. scroll down to the reviews: the panel opens by itself beside them
for (let i = 0; i < 16; i += 1) { await page.mouse.wheel(0, 70); await sleep(45); }
await inPanel('.panel').waitFor();
await sleep(1600);

// 3. expand the flagged row
const row = inPanel('button.check-row');
await moveTo(...centre(await box(row), 0.45), 700);
await sleep(250);
await page.mouse.down(); await page.mouse.up();
await sleep(1500);

// 4. an example chip scrolls the page to that review and highlights it
const chip = inPanel('.check-detail:not([hidden]) .ex button').first();
// The panel scrolls inside: bring the chip into view first, as a user would.
await chip.evaluate((e) => e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
await sleep(700);
await moveTo(...centre(await box(chip)), 600);
await sleep(250);
await page.mouse.down(); await page.mouse.up();
await sleep(1800);

// 5. drag the panel by its title bar
const head = inPanel('.head');
const [hx, hy] = centre(await box(head), 0.3);
await moveTo(hx, hy, 500);
await page.mouse.down();
await sleep(120);
const target = { x: Math.min(W - 230, hx + 420), y: Math.max(90, hy - 40) };
await page.mouse.move(target.x, target.y, { steps: 45 });
await page.mouse.up();
await sleep(1300);

// 6. Hide: back to the pill
await moveTo(...centre(await box(inPanel('button.hide'))), 600);
await sleep(250);
await page.mouse.down(); await page.mouse.up();
await sleep(1800);

await cdp.send('Page.stopScreencast');
await b.close();
const leaked = b.requests.filter((r) => !r.served && !r.url.startsWith('chrome-extension://'));
console.log(`requests: ${b.requests.filter((r) => r.served).length} served locally, ${leaked.length} blocked (${[...new Set(leaked.map((r) => new URL(r.url).host))].join(', ') || 'none'})`);

// Write frames with an ffconcat file that keeps the real timing.
const list = ['ffconcat version 1.0'];
frames.forEach((f, i) => {
  const name = `f${String(i).padStart(5, '0')}.png`;
  writeFileSync(join(framesDir, name), Buffer.from(f.data, 'base64'));
  const next = frames[i + 1];
  // The screencast sends no frames while the page is still, so hold the last one for the closing pause.
  list.push(`file ${name}`, `duration ${(next ? next.t - f.t : END_HOLD).toFixed(4)}`);
});
list.push(`file f${String(frames.length - 1).padStart(5, '0')}.png`);
writeFileSync(join(framesDir, 'frames.ffconcat'), list.join('\n'));
const seconds = frames.at(-1).t - frames[0].t + END_HOLD;
console.log(`${frames.length} frames over ${seconds.toFixed(1)} s`);

const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
const input = ['-f', 'concat', '-safe', '0', '-i', join(framesDir, 'frames.ffconcat')];
ff([...input, '-vf', `fps=${FPS},scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', join('docs', 'demo.mp4')]);
ff([...input, '-vf', 'fps=12,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle', '-loop', '0', join('docs', 'demo.gif')]);
for (const f of ['docs/demo.gif', 'docs/demo.mp4']) console.log(`${f}  ${(statSync(f).size / 1024 / 1024).toFixed(2)} MB`);
