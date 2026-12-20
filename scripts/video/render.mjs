// Renders the FiveStarSift video (docs/video/script.md):
//   video-out/fivestarsift-youtube.mp4   1920×1080, 16:9
//   video-out/fivestarsift-shorts.mp4    1080×1920, 9:16, under 60 s
//   video-out/thumbnail.png              1280×720 (also copied to docs/video/)
//
//   npm run video                    everything
//   node scripts/video/render.mjs --only=wide|tall|thumb
//   node scripts/video/render.mjs --stills=2,10.5,31   PNG stills of both layouts (video-out/stills/)
//
// Needs ffmpeg and Python with llama-cpp-python, torch (CPU), snac and soundfile.
// Downloads once, into the git-ignored video-out/ (about 2.4 GB), then runs offline:
//   Orpheus 3B voice model (Apache-2.0, built on Llama 3.2), SNAC decoder (MIT),
//   music: "Carefree" by Kevin MacLeod (incompetech.com), CC BY 4.0.
// Frames: HTML/SVG from scene.mjs, screenshotted in headless Chromium with every
// network request blocked. Demo footage: docs/demo.mp4 (synthetic page).
// Sound effects are synthesised here (no samples).
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, copyFileSync, statSync, readdirSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { LINES, VOICES, DEMO, layout, stateAt } from './timeline.mjs';

// Orpheus speaks slowly; a little faster (pitch kept) fits the Shorts limit.
const TEMPO = { wide: 1.07, tall: 1.12 };
import { frameBody, stageHtml, SIZES } from './scene.mjs';
import { sifty } from './characters.mjs';

const FPS = 30;
const OUT = 'video-out';
const WORK = join(OUT, 'render');
const MODELS = join(OUT, 'models');
const DOWNLOADS = [
  [join(MODELS, 'orpheus', 'Orpheus-3b-FT-Q4_K_M.gguf'), 'https://huggingface.co/lex-au/Orpheus-3b-FT-Q4_K_M.gguf/resolve/main/Orpheus-3b-FT-Q4_K_M.gguf'],
  [join(MODELS, 'snac', 'config.json'), 'https://huggingface.co/hubertsiuzdak/snac_24khz/resolve/main/config.json'],
  [join(MODELS, 'snac', 'pytorch_model.bin'), 'https://huggingface.co/hubertsiuzdak/snac_24khz/resolve/main/pytorch_model.bin'],
  [join(OUT, 'music', 'Carefree.mp3'), 'https://incompetech.com/music/royalty-free/mp3-royaltyfree/Carefree.mp3'],
];
const MUSIC = DOWNLOADS[3][0];
const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').slice(name.length + 3);
const only = arg('only');
const stills = arg('stills') ? arg('stills').split(',').map(Number) : null;

mkdirSync(WORK, { recursive: true });
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28, ...opts });
try { run('ffmpeg', ['-version']); } catch { console.error('ffmpeg is needed (free): winget install Gyan.FFmpeg'); process.exit(1); }

// ---- 1. downloads (once) and voices ----
for (const [file, url] of DOWNLOADS) {
  if (existsSync(file)) continue;
  mkdirSync(join(file, '..'), { recursive: true });
  console.log(`Downloading ${url} …`);
  run('curl', ['-sSL', '--fail', '-o', `${file}.part`, url]);
  renameSync(`${file}.part`, file);
}
const audioDir = join(WORK, 'voice-orpheus');
const linesJson = join(WORK, 'lines.json');
writeFileSync(linesJson, JSON.stringify(LINES.map((l) => ({ id: l.id, say: l.say, voice: VOICES[l.who] })), null, 1));
console.log('Voicing lines with Orpheus (cached per line) …');
run('python', [join('scripts', 'video', 'tts_orpheus.py'), linesJson, audioDir, MODELS]);

// ---- 2. trimmed speech, loudness per frame ----
function readWav(file) {
  const b = readFileSync(file);
  let p = 12; let rate = 24000; let data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4); const size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') rate = b.readUInt32LE(p + 12);
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + size); break; }
    p += 8 + size + (size % 2);
  }
  const s = new Float32Array(data.length / 2);
  for (let i = 0; i < s.length; i += 1) s[i] = data.readInt16LE(i * 2) / 32768;
  return { rate, s };
}
function trim(s, rate) {
  const win = Math.round(rate * 0.01); const thr = 10 ** (-38 / 20);
  const loud = (i) => { let m = 0; for (let j = i; j < Math.min(s.length, i + win); j += 1) m = Math.max(m, Math.abs(s[j])); return m > thr; };
  let a = 0; while (a < s.length && !loud(a)) a += win;
  let b = s.length - win; while (b > a && !loud(b)) b -= win;
  const pad = Math.round(rate * 0.05);
  return s.subarray(Math.max(0, a - pad), Math.min(s.length, b + win + pad));
}
// Shorten pauses inside a line to at most `keep` seconds (Orpheus sometimes leaves long ones).
function tighten(s, rate, keep = 0.3) {
  const win = Math.round(rate * 0.01); const thr = 10 ** (-42 / 20);
  const quiet = []; for (let i = 0; i < s.length; i += win) { let m = 0; for (let j = i; j < Math.min(s.length, i + win); j += 1) m = Math.max(m, Math.abs(s[j])); quiet.push(m < thr); }
  const out = []; let i = 0;
  while (i < quiet.length) {
    let j = i; while (j < quiet.length && quiet[j] === quiet[i]) j += 1;
    const a = i * win; const b = Math.min(s.length, j * win);
    if (quiet[i] && (j - i) * 0.01 > keep) { const half = Math.round((keep / 2) * rate); out.push(s.subarray(a, a + half), s.subarray(b - half, b)); } else out.push(s.subarray(a, b));
    i = j;
  }
  const r = new Float32Array(out.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of out) { r.set(x, o); o += x.length; }
  return r;
}
// Speech per cut: sped up, trimmed, pauses tightened; loudness per frame drives the mouths.
function speechFor(lay) {
  const dir = join(WORK, `voice-${lay}`); mkdirSync(dir, { recursive: true });
  const wavs = {}; const env = {}; const durations = {};
  for (const l of LINES) {
    const fast = join(dir, `${l.id}.wav`);
    run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', join(audioDir, `${l.id}.wav`), '-af', `atempo=${TEMPO[lay]}`, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', fast]);
    const w = readWav(fast); const s = tighten(trim(w.s, w.rate), w.rate);
    wavs[l.id] = { rate: w.rate, s }; durations[l.id] = s.length / w.rate;
    const per = w.rate / FPS; const n = Math.ceil(s.length / per);
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      let sum = 0; let c = 0;
      for (let j = Math.floor(i * per); j < Math.min(s.length, (i + 1) * per); j += 1) { sum += s[j] * s[j]; c += 1; }
      raw[i] = Math.sqrt(sum / Math.max(1, c));
    }
    const ref = [...raw].sort((a, b) => a - b)[Math.floor(n * 0.95)] || 1;
    const e = new Float32Array(n); let v = 0;
    for (let i = 0; i < n; i += 1) {
      const x = Math.min(1, Math.max(0, (raw[i] / ref - 0.12) / 0.88));
      v = x > v ? v + (x - v) * 0.65 : v + (x - v) * 0.35; // fast attack, slower release
      e[i] = v;
    }
    env[l.id] = e;
  }
  return { wavs, env, plan: layout(durations, env, FPS, lay) };
}
const RATE = 24000;
const speech = { wide: speechFor('wide'), tall: speechFor('tall') };
const plans = { wide: speech.wide.plan, tall: speech.tall.plan };
for (const [lay, plan] of Object.entries(plans)) {
  console.log(`Timeline ${lay}: ${plan.total.toFixed(1)} s, ${plan.lines.length} lines`);
  writeFileSync(join(WORK, `plan-${lay}.json`), JSON.stringify({ total: plan.total, lines: plan.lines.map(({ id, who, start, end }) => ({ id, who, start: +start.toFixed(2), end: +end.toFixed(2) })) }, null, 1));
}
if (plans.tall.total > 59.5) console.warn(`WARNING: the Shorts cut is ${plans.tall.total.toFixed(1)} s; keep it under 60 s.`);

// ---- 3. sound: voices + synthesised effects, music ducked under the voices ----
function writeWav(file, samples, rate) {
  const n = samples.length; const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2);
  writeFileSync(file, b);
}
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed / 2147483648) * 2 - 1; };
function sfxSound(kind, pitch = 0) {
  const len = Math.round(RATE * ({ pop: 0.16, whoosh: 0.45, ding: 0.6, click: 0.05, sparkle: 0.7 }[kind]));
  const out = new Float32Array(len);
  let lp = 0; let ph = 0;
  for (let i = 0; i < len; i += 1) {
    const t = i / RATE; const k = i / len;
    if (kind === 'pop') { const fq = 380 + 900 * (1 - Math.exp(-t * 40)); ph += (2 * Math.PI * fq) / RATE; out[i] = Math.sin(ph) * Math.exp(-t * 30) * 0.9; }
    else if (kind === 'whoosh') { const a = Math.sin(Math.PI * k) ** 2; const c = 0.02 + 0.25 * Math.sin(Math.PI * k); lp += (rnd() - lp) * c; out[i] = lp * a * 2.2; }
    else if (kind === 'ding') { const fq = 880 * 2 ** ([0, 2, 4, 7, 9, 12, 16][pitch % 7] / 12); out[i] = (Math.sin(2 * Math.PI * fq * t) + 0.35 * Math.sin(4 * Math.PI * fq * t)) * Math.exp(-t * 7) * 0.5 * Math.min(1, t * 400); }
    else if (kind === 'click') { out[i] = rnd() * Math.exp(-t * 300) * 0.8 + Math.sin(2 * Math.PI * 2200 * t) * Math.exp(-t * 200) * 0.4; }
    else if (kind === 'sparkle') { let v = 0; for (let j = 0; j < 5; j += 1) { const t0 = j * 0.09; if (t > t0) v += Math.sin(2 * Math.PI * (1568 * 2 ** ((j * 2) / 12)) * (t - t0)) * Math.exp(-(t - t0) * 14); } out[i] = v * 0.28; }
  }
  return out;
}

// One soundtrack per cut: voices, effects, and the music ducked under the voices.
function mixFor(lay, plan) {
  seed = 7;
  const total = Math.ceil(plan.total * RATE);
  const voice = new Float32Array(total); const fx = new Float32Array(total);
  for (const l of plan.lines) {
    const { s } = speech[lay].wavs[l.id]; const at = Math.round(l.start * RATE);
    for (let i = 0; i < s.length && at + i < total; i += 1) voice[at + i] += s[i] * 0.9;
  }
  for (const e of plan.sfx) {
    const snd = sfxSound(e.kind, e.pitch); const at = Math.round(e.t * RATE);
    for (let i = 0; i < snd.length && at + i < total; i += 1) if (at + i >= 0) fx[at + i] += snd[i] * e.gain;
  }
  writeWav(join(WORK, `voice-${lay}.wav`), voice, RATE);
  writeWav(join(WORK, `fx-${lay}.wav`), fx, RATE);
  const file = join(WORK, `mix-${lay}.m4a`);
  const T = plan.total.toFixed(2);
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', join(WORK, `voice-${lay}.wav`), '-i', join(WORK, `fx-${lay}.wav`), '-i', MUSIC, '-filter_complex',
    '[0:a]aresample=48000,pan=stereo|c0=c0|c1=c0,asplit=2[v][key];'
    + '[1:a]aresample=48000,pan=stereo|c0=c0|c1=c0,volume=0.8[x];'
    + `[2:a]aresample=48000,atrim=0:${T},asetpts=N/SR/TB,volume=0.5,afade=t=in:d=0.8,afade=t=out:st=${(plan.total - 2.5).toFixed(2)}:d=2.5[m];`
    + '[m][key]sidechaincompress=threshold=0.05:ratio=3:attack=15:release=350:makeup=1[md];'
    + '[v][x][md]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]',
    '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', T, file]);
  return file;
}
const mixes = stills ? {} : Object.fromEntries(['wide', 'tall'].filter((l) => !only || only === l).map((l) => [l, mixFor(l, plans[l])]));

// ---- 4. demo footage as frames ----
const demoDir = join(WORK, 'demo');
rmSync(demoDir, { recursive: true, force: true }); mkdirSync(demoDir, { recursive: true });
run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(DEMO.from), '-t', String(DEMO.until - DEMO.from + 1), '-i', join('docs', 'demo.mp4'), '-vf', `fps=${FPS}`, '-q:v', '2', join(demoDir, 'f%05d.jpg')]);
const demoCount = readdirSync(demoDir).filter((x) => x.endsWith('.jpg')).length;

// ---- 5. frames ----
const browser = await chromium.launch(process.env.FSS_CHROMIUM ? { executablePath: process.env.FSS_CHROMIUM } : {});
async function stagePage(lay) {
  const [W, H] = SIZES[lay];
  const stage = join(WORK, `stage-${lay}.html`);
  writeFileSync(stage, stageHtml(lay));
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await page.goto(pathToFileURL(resolve(stage)).href);
  return page;
}
async function drawFrame(page, lay, t) {
  const st = stateAt(t, plans[lay], speech[lay].env, FPS, lay);
  if (st.demoMix > 0) st.demoFrame = `demo/f${String(Math.min(demoCount, Math.max(1, Math.round((st.demoTime - DEMO.from) * FPS) + 1))).padStart(5, '0')}.jpg`; // frames of the clip at its own rate
  await page.evaluate(async (html) => {
    document.body.innerHTML = html;
    const img = document.querySelector('img');
    if (img) await img.decode().catch(() => {});
  }, frameBody(st));
}
async function renderLayout(lay, file) {
  const page = await stagePage(lay);
  const frames = Math.ceil(plans[lay].total * FPS);
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-i', mixes[lay], '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'copy', '-shortest', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, fail) => ff.on('close', (c) => (c === 0 ? ok() : fail(new Error(`ffmpeg exited ${c}`)))));
  const t0 = Date.now();
  for (let i = 0; i < frames; i += 1) {
    await drawFrame(page, lay, i / FPS);
    const shot = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(shot)) await new Promise((ok) => ff.stdin.once('drain', ok));
    if (i % 150 === 0) process.stdout.write(`\r${lay}: ${i}/${frames} frames (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await done;
  process.stdout.write(`\r${lay}: ${frames}/${frames} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
  await page.close();
}

// ---- 6. thumbnail ----
async function thumbnail() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route('**/*', (r) => (/^(data|about):/.test(r.request().url()) ? r.continue() : r.abort()));
  const font = "'Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif";
  await page.setContent(`<!DOCTYPE html><html><body style="margin:0;width:1280px;height:720px;overflow:hidden;background:#1F3A5F">
    <svg width="1280" height="720" viewBox="0 0 1280 720" style="display:block;font-family:${font}">
      <circle cx="330" cy="380" r="330" fill="#28497A"/><circle cx="1180" cy="80" r="160" fill="#24426E"/>
      <g transform="translate(56 150) scale(4.3)">${sifty({ brow: 1.6, eyes: 1, level: 0.85, look: [0.6, -0.2], id: 'th' })}</g>
      <text x="1236" y="410" font-size="116" font-weight="800" text-anchor="end" fill="#fff">★★★★★<tspan fill="#FFC42E">?</tspan></text>
      <text x="1228" y="510" font-size="54" font-weight="700" text-anchor="end" fill="#FFC42E">FiveStarSift</text>
    </svg></body></html>`);
  await page.screenshot({ path: join(OUT, 'thumbnail.png') });
  mkdirSync(join('docs', 'video'), { recursive: true });
  copyFileSync(join(OUT, 'thumbnail.png'), join('docs', 'video', 'thumbnail.png'));
  await page.close();
}

const outputs = [];
if (stills) {
  mkdirSync(join(OUT, 'stills'), { recursive: true });
  for (const lay of ['wide', 'tall']) {
    const page = await stagePage(lay);
    for (const t of stills) {
      await drawFrame(page, lay, t);
      const file = join(OUT, 'stills', `${lay}-${t.toFixed(1)}.png`);
      await page.screenshot({ path: file }); outputs.push(file);
    }
    await page.close();
  }
} else {
  if (!only || only === 'thumb') { await thumbnail(); outputs.push(join(OUT, 'thumbnail.png'), join('docs', 'video', 'thumbnail.png')); }
  if (!only || only === 'wide') { await renderLayout('wide', join(OUT, 'fivestarsift-youtube.mp4')); outputs.push(join(OUT, 'fivestarsift-youtube.mp4')); }
  if (!only || only === 'tall') { await renderLayout('tall', join(OUT, 'fivestarsift-shorts.mp4')); outputs.push(join(OUT, 'fivestarsift-shorts.mp4')); }
}
await browser.close();
for (const f of outputs) console.log(`${f}  ${(statSync(f).size / 1024 / 1024).toFixed(1)} MB`);
