// Renders the two approval stills for the video (docs/video/script.md):
//   video-out/sample-sifty.png    beat 2, the icon character talking
//   video-out/sample-shopper.png  beat 1, the shopper's hook
// plus a close-up sheet of Sifty's expressions. Headless Chromium, no network.
//   node scripts/video/sample-frames.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { frameHtml } from './scene.mjs';
import { sifty, shopper } from './characters.mjs';

mkdirSync('video-out', { recursive: true });
const browser = await chromium.launch(process.env.FSS_CHROMIUM ? { executablePath: process.env.FSS_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.route('**/*', (r) => (r.request().url().startsWith('data:') ? r.continue() : r.abort()));

const frames = {
  'sample-shopper': {
    shopper: { level: 0.7, brow: -1, look: [1, 0], lean: 0.8 },
    sifty: null,
    laptop: { highlightGeneric: false },
    caption: { who: 'shopper', text: 'This charger has 4.2 stars… but a lot of these reviews just say "great product".' }, // captions show one phrase at a time
  },
  'sample-sifty': {
    shopper: { level: 0, brow: 1, mouth: 'neutral', look: [1, -0.3], lean: 0.2 },
    sifty: { level: 0.75, brow: 1, eyes: 1, look: [-0.7, 0.1], squash: 1.02 },
    siftyAt: [1290, 520, 260],
    laptop: { highlightGeneric: false },
    caption: { who: 'sifty', text: 'Hi! I\'m FiveStarSift. Want me to take a look?' },
  },
};
for (const [name, state] of Object.entries(frames)) {
  await page.setContent(frameHtml(state), { waitUntil: 'load' });
  await page.screenshot({ path: `video-out/${name}.png` });
  console.log(`video-out/${name}.png`);
}

// Expression sheet: how the eyes, brows and the voice-driven dots move.
const poses = [
  ['neutral', {}], ['talking (quiet)', { level: 0.35 }], ['talking (loud)', { level: 1 }], ['eyebrows up', { brow: 1, level: 0.6 }],
  ['frown', { brow: -1, level: 0.3 }], ['blink', { eyes: 0 }], ['wink', { wink: 1, brow: 0.4, level: 0.5 }], ['looking left', { look: [-1, 0] }],
];
const cell = (svg, label) => `<div style="display:inline-block;width:220px;margin:10px;text-align:center;font:600 18px 'Segoe UI',system-ui,sans-serif;color:#333">
  <svg viewBox="-20 -20 140 140" width="200" height="200">${svg}</svg><div>${label}</div></div>`;
await page.setViewportSize({ width: 1000, height: 600 });
await page.setContent(`<body style="margin:0;padding:20px;background:#F1ECE3">${poses.map(([l, p], i) => cell(sifty({ ...p, id: `p${i}` }), l)).join('')}</body>`);
await page.screenshot({ path: 'video-out/sample-sifty-expressions.png', fullPage: true });
console.log('video-out/sample-sifty-expressions.png');
await page.setContent(`<body style="margin:0;padding:20px;background:#F1ECE3">${[['talking', { level: 0.8 }], ['doubtful', { brow: -1, mouth: 'doubt' }], ['hopeful', { brow: 1 }], ['smile', { mouth: 'smile', brow: 0.4 }]]
  .map(([l, p]) => `<div style="display:inline-block;width:230px;text-align:center;font:600 18px 'Segoe UI',system-ui,sans-serif;color:#333"><svg viewBox="40 20 300 420" width="220" height="300">${shopper(p)}</svg><div>${l}</div></div>`).join('')}</body>`);
await page.screenshot({ path: 'video-out/sample-shopper-expressions.png', fullPage: true });
console.log('video-out/sample-shopper-expressions.png');
await browser.close();
