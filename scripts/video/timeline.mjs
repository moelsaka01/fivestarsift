// The video's script as data (docs/video/script.md is the readable version),
// and the state of every frame as a function of time. Line timing comes from
// the spoken audio; mouths, glow, bounce and eyebrows follow each voice's
// loudness. Positions come from the layout tables in scene.mjs.
import { LAYOUTS } from './scene.mjs';
import { armsFor } from './characters.mjs';

// Orpheus voices (built-in speakers of the model, not clones of anyone).
export const VOICES = { shopper: 'leo', sifty: 'tara' };

// cap: the caption. say: what the voice reads (spelled for speech; <sigh>
// and <chuckle> are Orpheus sound tags and are never shown).
export const LINES = [
  { id: 'b1a', beat: 1, who: 'shopper', cap: 'Okay… this charger has 4.2 stars.', say: 'Okay... this charger has four point two stars.' },
  { id: 'b1b', beat: 1, who: 'shopper', cap: 'But a lot of these just say "great product"?', say: 'But a lot of these just say... great product?' },
  { id: 'b1c', beat: 1, who: 'shopper', cap: 'Can I actually trust them?', say: '<sigh> Can I actually trust them?' },
  { id: 'b2', beat: 2, who: 'sifty', cap: "Hi! I'm FiveStarSift. Want me to take a look?", say: "Hi! I'm Five Star Sift! Want me to take a look?" },
  { id: 'b3', beat: 3, who: 'shopper', cap: 'Whoa. Wait, you can tell which reviews are fake?', say: 'Whoa! Wait... you can tell which reviews are fake?' },
  { id: 'b4a', beat: 4, who: 'sifty', cap: 'Not "fake". I can\'t prove that.', say: "Not fake. I can't prove that." },
  { id: 'b4b', beat: 4, who: 'sifty', cap: 'But I can spot warning signs:', say: 'But I can spot warning signs:' },
  { id: 'b4c', only: 'wide', beat: 4, who: 'sifty', cap: 'reviews with nearly the same wording,', say: 'reviews with nearly the same wording,', mode: 'dup', chip: 'Near-duplicate wording' },
  { id: 'b4d', only: 'wide', beat: 4, who: 'sifty', cap: 'phrases like "free product for review",', say: 'phrases like, free product for review,', mode: 'incentive', chip: 'Incentive phrases' },
  { id: 'b4e', only: 'wide', beat: 4, who: 'sifty', cap: "star ratings that don't match the text,", say: "star ratings that don't match the text,", mode: 'mismatch', chip: 'Rating vs text' },
  { id: 'b4f', only: 'wide', beat: 4, who: 'sifty', cap: 'bursts of reviews on the same days,', say: 'bursts of reviews on the same days,', mode: 'burst', chip: 'Bursts of reviews' },
  { id: 'b4g', only: 'wide', beat: 4, who: 'sifty', cap: 'and very short, generic reviews.', say: 'and very short, generic reviews.', mode: 'generic', chip: 'Generic reviews' },
  // The Shorts cut says the five signs in one line; the cards pop on these words.
  { id: 'b4all', only: 'tall', beat: 4, who: 'sifty', cap: 'copied wording, "free product" mentions, stars that don\'t match the text, review bursts, and short, generic reviews.', say: "copied wording, free product mentions, stars that don't match the text, review bursts, and short, generic reviews.",
    items: [['copied', 'dup', 'Near-duplicate wording'], ['free', 'incentive', 'Incentive phrases'], ['stars', 'mismatch', 'Rating vs text'], ['review', 'burst', 'Bursts of reviews'], ['short', 'generic', 'Generic reviews']] },
  { id: 'b5a', beat: 5, who: 'sifty', cap: 'Look: 3 of 11 reviews here are generic.', say: 'Look! Three of eleven reviews here are generic.' },
  { id: 'b5b', beat: 5, who: 'sifty', cap: "Worth a look, but the rating doesn't change.", say: "Worth a look, but the rating doesn't change." },
  { id: 'b5c', beat: 5, who: 'sifty', cap: 'On Amazon I start by myself. On other sites? Just click me.', say: 'On Amazon, I start by myself. On other sites? Just click me!' },
  { id: 'b6a', beat: 6, who: 'shopper', cap: 'Okay, but… do you send my browsing anywhere?', say: 'Okay, but... do you send my browsing anywhere?' },
  { id: 'b6b', beat: 6, who: 'sifty', cap: 'Nope! Everything happens right in your browser.', say: '<chuckle> Nope! Everything happens right in your browser.' },
  { id: 'b6c', beat: 6, who: 'sifty', cap: 'Nothing leaves your computer.', say: 'Nothing leaves your computer.' },
  { id: 'b6d', only: 'wide', beat: 6, who: 'shopper', cap: "Huh. Okay, that's actually nice.", say: "Huh. Okay... that's actually nice." },
  { id: 'b7', beat: 7, who: 'sifty', cap: 'FiveStarSift: free and open source. Link below!', say: 'Five Star Sift. Free and open source. Link below!' },
];

// Demo footage (docs/demo.mp4) played during beat 5.
export const DEMO = { from: 2.3, lead: 0.9, until: 11.0, speed: 1.25 }; // footage plays a little fast
const GAP_SAME = 0.1; // same speaker, same beat
const GAP_TURN = 0.2; // the other speaker answers
const GAP_BEAT = 0.35;
const START = 0.9; // the shopper rolls in first
const PEEK = 0.95; // Sifty peeks out, then hops out, before its first line
export const ZOOM_IN = 0.55; // into the laptop screen (demo) and back out
const END_FADE = 0.7;
const END_HOLD = 3.1;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => x * x * (3 - 2 * x);
const easeOut = (x) => 1 - (1 - x) ** 3;
const backOut = (x) => { const c = 1.70158; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const lerp = (a, b, k) => a + (b - a) * k;

// The lines of one cut: 'wide' (YouTube) or 'tall' (Shorts).
export const linesFor = (lay) => LINES.filter((l) => !l.only || l.only === lay);

// durations: { id: seconds } (trimmed speech); env: { id: loudness per frame }.
export function layout(durations, env, fps, lay = 'wide') {
  let t = START;
  const lines = [];
  let demoIn = null; let demoStart = null; let toolbarStart = null; let demoOut = null;
  const cut = linesFor(lay);
  cut.forEach((line, i) => {
    const prev = cut[i - 1];
    if (prev) t += prev.beat !== line.beat ? GAP_BEAT : (prev.who === line.who ? GAP_SAME : GAP_TURN);
    if (line.id === 'b2') t += PEEK;
    if (line.id === 'b5a') { demoIn = t; t += ZOOM_IN; demoStart = t; t += DEMO.lead * DEMO.speed; }
    if (line.id === 'b5c') {
      const clipEnd = demoStart + (DEMO.until - DEMO.from) / DEMO.speed;
      t = Math.max(t, clipEnd); toolbarStart = t; t += 0.4;
    }
    if (line.id === 'b6a') { demoOut = t; t += ZOOM_IN; }
    const d = durations[line.id];
    if (!d) throw new Error(`no audio for ${line.id}`);
    lines.push({ ...line, start: t, end: t + d, words: wordTimes(line.cap, t, d, env[line.id], fps) });
    t += d;
  });
  const endCardAt = lines.at(-1).end + 0.4;
  const plan = { lines, signs: signsOf(lines), demoIn, demoStart, toolbarStart, demoOut, endCardAt, total: endCardAt + END_FADE + END_HOLD };
  plan.sfx = sfxFor(plan);
  return plan;
}

// The five warning signs: one line each (YouTube) or cued by words in one line (Shorts).
function signsOf(lines) {
  const signs = lines.filter((l) => l.mode).map((l) => ({ start: l.start, end: l.end, mode: l.mode, chip: l.chip }));
  for (const l of lines.filter((x) => x.items)) {
    const bare = (w) => w.text.toLowerCase().replace(/[^\p{L}]/gu, '');
    let from = 0;
    l.items.forEach(([word, mode, chip]) => {
      const i = l.words.findIndex((w, j) => j >= from && bare(w) === word);
      from = i + 1;
      signs.push({ start: l.words[i].start, mode, chip });
    });
    signs.forEach((sg, i) => { if (sg.end === undefined) sg.end = i + 1 < signs.length ? signs[i + 1].start - 0.05 : l.end; });
  }
  return signs;
}

// Spread the caption's words over the voiced part of the line, by length.
function wordTimes(cap, start, dur, e, fps) {
  const words = cap.split(/\s+/).filter(Boolean);
  let a = 0; let b = dur;
  if (e) {
    const on = (v) => v > 0.12;
    const i0 = e.findIndex(on); let i1 = e.length - 1; while (i1 > 0 && !on(e[i1])) i1 -= 1;
    if (i0 >= 0) { a = i0 / fps; b = Math.max(a + 0.3, (i1 + 1) / fps); }
  }
  const w = words.map((x) => x.replace(/[^\p{L}\p{N}]/gu, '').length + 2);
  const total = w.reduce((s, x) => s + x, 0);
  let acc = 0;
  return words.map((text, i) => { const ws = start + a + ((b - a) * acc) / total; acc += w[i]; return { text, start: ws }; });
}

// Caption chunks of up to 3 words, broken after punctuation.
function chunks(words) {
  const out = []; let cur = [];
  for (const w of words) {
    cur.push(w);
    const chars = cur.reduce((s, x) => s + x.text.length + 1, 0);
    if (cur.length >= 3 || chars > 18 || /[,.?!…:]["”]?$/.test(w.text)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}

const get = (plan, id) => plan.lines.find((l) => l.id === id);
const lastLine = (plan, ...ids) => ids.map((id) => get(plan, id)).find(Boolean);

// Sifty's moves from spot to spot (spots are in scene.mjs LAYOUTS).
function siftyMoves(plan) {
  if (plan._moves) return plan._moves;
  const L = (id) => get(plan, id);
  const b2 = L('b2'); const b4b = L('b4b'); const b5c = L('b5c'); const b6b = L('b6b'); const b7 = L('b7');
  const peekAt = b2.start - PEEK;
  const oi = b5c.words.findIndex((w) => /^other/i.test(w.text));
  const onOther = oi > 0 ? b5c.words[oi - 1].start : (b5c.start + b5c.end) / 2;
  plan._moves = [
    { at: peekAt, dur: 0.4, from: 'hidden', to: 'peek', kind: 'slide' },
    { at: peekAt + 0.8, dur: 0.45, from: 'peek', to: 'desk', kind: 'hop', h: 120, pop: true },
    { at: b4b.start + 0.1, dur: 0.55, from: 'desk', to: 'desk', kind: 'hop', h: 150, spin: 360 },
    { at: plan.demoIn + 0.25, dur: 0.5, from: 'demoOff', to: 'demoSide', kind: 'hop', h: 90, view: 'demo' },
    { at: onOther - 0.15, dur: 0.55, from: 'demoSide', to: 'toolbar', kind: 'hop', h: 220, view: 'demo', pop: true },
    { at: b6b.start - 0.05, dur: 0.6, from: 'desk', to: 'shoulder', kind: 'hop', h: 200, pop: true },
    { at: b7.start - 0.1, dur: 0.6, from: 'shoulder', to: 'hero', kind: 'hop', h: 160, spin: 360, pop: true },
  ];
  return plan._moves;
}

function shopperGestures(plan) {
  const L = (id) => get(plan, id);
  return [
    { at: 0, g: 'rest' },
    { at: L('b1a').start + 0.5, g: 'point' },
    { at: L('b1c').start - 0.1, g: 'chin' },
    { at: L('b2').start - PEEK + 0.1, g: 'rest' },
    { at: L('b3').start, g: 'shrug' },
    { at: L('b4a').start + 0.2, g: 'cross' },
    { at: plan.signs[0].start, g: 'chin' },
    { at: plan.signs[3].start, g: 'point' },
    { at: plan.signs[4].end + 0.2, g: 'rest' },
    { at: L('b6a').start, g: 'shrug' },
    { at: L('b6b').start + 0.3, g: 'cross' },
    { at: lastLine(plan, 'b6d', 'b6c').start + (get(plan, 'b6d') ? 0 : 0.6), g: 'thumb' },
    { at: L('b7').start + 0.6, g: 'wave' },
  ];
}

function cameraShots(plan) {
  const L = (id) => get(plan, id);
  return [
    { at: 0, shot: 'wide', dur: 0.01 },
    { at: L('b1a').start, shot: 'laptop', dur: 2.4 },
    { at: L('b1c').start - 0.1, shot: 'shopper', dur: 0.6 },
    { at: L('b2').start - PEEK, shot: 'two', dur: 0.5 },
    { at: L('b2').start - 0.1, shot: 'sifty', dur: 0.5 },
    { at: L('b3').start - 0.1, shot: 'shopper', dur: 0.45 },
    { at: L('b4a').start - 0.1, shot: 'two', dur: 0.5 },
    { at: plan.signs[0].start - 0.25, shot: 'screen', dur: 0.6 },
    { at: plan.demoOut - 0.01, shot: 'shopper', dur: 0.01 },
    { at: L('b6b').start, shot: 'wide', dur: 0.7 },
    ...(get(plan, 'b6d') ? [{ at: L('b6d').start - 0.1, shot: 'shopper', dur: 0.45 }] : []),
    { at: L('b7').start - 0.1, shot: 'end', dur: 0.6 },
  ];
}

const clickTime = (plan) => { const m = siftyMoves(plan).find((x) => x.to === 'toolbar'); return m.at + m.dur + 0.45; };

function sfxFor(plan) {
  const out = [{ t: 0.05, kind: 'whoosh', gain: 0.5 }];
  for (const m of siftyMoves(plan)) {
    if (m.kind === 'hop' && m.from !== m.to) out.push({ t: m.at, kind: 'whoosh', gain: 0.22 });
    if (m.pop || m.kind === 'slide') out.push({ t: m.at + m.dur, kind: 'pop', gain: m.kind === 'slide' ? 0.3 : 0.45 });
    if (m.spin) out.push({ t: m.at, kind: 'sparkle', gain: 0.3 });
  }
  plan.signs.forEach((sg, i) => out.push({ t: sg.start - 0.12, kind: 'ding', gain: 0.35, pitch: i }));
  out.push({ t: plan.demoIn, kind: 'whoosh', gain: 0.45 });
  out.push({ t: plan.toolbarStart, kind: 'whoosh', gain: 0.4 });
  out.push({ t: plan.demoOut, kind: 'whoosh', gain: 0.45 });
  out.push({ t: clickTime(plan), kind: 'click', gain: 0.6 });
  out.push({ t: get(plan, 'b6b').start + 0.3, kind: 'ding', gain: 0.25, pitch: 6 });
  out.push({ t: plan.endCardAt, kind: 'sparkle', gain: 0.45 });
  return out;
}

function blink(t, seed) {
  const period = 3.1 + seed * 0.9;
  const ph = (t + seed * 1.7) % period;
  return ph < 0.13 ? Math.sin((ph / 0.13) * Math.PI) : 0;
}

// Where Sifty is in one view: [x, y, size], squash, spin, and whether it is behind the laptop.
function siftyPlace(lay, plan, t, view) {
  const moves = siftyMoves(plan).filter((m) => (m.view || 'room') === view);
  const S = LAYOUTS[lay].spots;
  let cur = null;
  for (const m of moves) if (t >= m.at) cur = m;
  if (!cur) { const first = moves[0]; return { pos: S[first.from], squash: 1, spin: 0, behind: true }; }
  const A = S[cur.from]; const B = S[cur.to];
  const p = clamp((t - cur.at) / cur.dur);
  const e = cur.kind === 'slide' ? easeOut(p) : p;
  const x = lerp(A[0], B[0], e); let y = lerp(A[1], B[1], e); const size = lerp(A[2], B[2], smooth(p));
  if (cur.kind === 'hop') y -= (cur.h || 100) * 4 * p * (1 - p);
  // Squash and stretch: stretch while flying, squash on landing, then settle.
  let squash = 1;
  if (cur.kind === 'hop' && p < 1) squash = p < 0.12 ? 1 + 0.25 * Math.sin((p / 0.12) * Math.PI) : 0.86;
  const since = t - (cur.at + cur.dur);
  if (since >= 0 && since < 0.45) squash = 1 + 0.22 * Math.exp(-since * 9) * Math.cos(since * 28);
  const spin = cur.spin && p < 1 ? cur.spin * smooth(p) : 0;
  const behind = cur.to === 'peek' || (cur.from === 'peek' && p < 0.3);
  return { pos: [x, y, size], squash, spin, behind };
}

function cameraAt(lay, plan, t) {
  const shots = LAYOUTS[lay].shots;
  let pos = shots.wide;
  for (const k of cameraShots(plan)) {
    if (t < k.at) break;
    const target = shots[k.shot];
    const p = smooth(clamp((t - k.at) / k.dur));
    pos = [lerp(pos[0], target[0], p), lerp(pos[1], target[1], p), lerp(pos[2], target[2], p)];
  }
  // A gentle drift, so the frame is never quite still.
  return { x: pos[0] + 6 * Math.sin(t * 0.31), y: pos[1] + 4 * Math.sin(t * 0.37 + 1), z: pos[2] * (1 + 0.012 * Math.sin(t * 0.45)) };
}

export function stateAt(t, plan, env, fps, lay = 'wide') {
  const { lines, demoIn, demoStart, toolbarStart, demoOut, endCardAt } = plan;
  const Lo = LAYOUTS[lay];
  const L = (id) => get(plan, id);
  const levelOf = (who) => {
    let v = 0;
    for (const l of lines) {
      if (l.who !== who || t < l.start || t >= l.end) continue;
      const e = env[l.id]; const i = Math.floor((t - l.start) * fps);
      v = Math.max(v, e[Math.min(i, e.length - 1)] || 0);
    }
    return v;
  };
  const beat = (() => { let b = 1; for (const l of lines) if (t >= l.start - 0.4) b = l.beat; return b; })();
  const shopLv = levelOf('shopper'); const sifLv = levelOf('sifty');

  // ---- room, or the browser (demo, then toolbar), with zoom transitions ----
  let demoMix = 0;
  if (t >= demoIn && t < demoOut + ZOOM_IN) {
    if (t < demoIn + ZOOM_IN) demoMix = smooth(ramp(t, demoIn, demoIn + ZOOM_IN));
    else if (t >= demoOut) demoMix = 1 - smooth(ramp(t, demoOut, demoOut + ZOOM_IN));
    else demoMix = 1;
  }
  const swap = smooth(ramp(t, toolbarStart, toolbarStart + 0.45));

  // ---- laptop screen and the numbered sign cards ----
  let mode = 'product'; let prevMode = 'product'; let modeK = 1; let card = null;
  const signs = plan.signs;
  signs.forEach((l, i) => {
    if (t >= l.start - 0.15) {
      prevMode = i === 0 ? 'product' : signs[i - 1].mode; mode = l.mode;
      modeK = easeOut(ramp(t, l.start - 0.15, l.start + 0.15));
      card = { n: i + 1, of: signs.length, text: l.chip, age: t - (l.start - 0.15) };
    }
  });
  const lastSign = signs.at(-1);
  if (card) card.out = ramp(t, lastSign.end + 0.25, lastSign.end + 0.55);
  if (beat >= 5) { mode = 'product'; prevMode = 'product'; modeK = 1; card = null; }

  // ---- Sifty ----
  const b4a = L('b4a'); const b2 = L('b2'); const b3 = L('b3'); const b4c = signs[0];
  const wink = smooth(ramp(t, endCardAt - 0.9, endCardAt - 0.7));
  let browBase = 0.15;
  if (t >= b2.start - PEEK && t < b2.end) browBase = 0.9;
  else if (t >= b3.start && t < b4a.start) browBase = 0.6;
  else if (t >= b4a.start && t < b4a.start + 1.0) browBase = -0.7;
  const shake = t >= b4a.start && t < b4a.start + 0.8 ? Math.sin((t - b4a.start) * 26) * 12 * (1 - (t - b4a.start) / 0.8) : 0;
  let look = [-0.7, 0];
  if (beat === 5) look = [1, 0.1];
  else if (beat <= 3 || beat === 6) look = [-0.85, 0.05];
  else if (beat === 4 && t > b4c.start) look = [-0.7, -0.3];
  if (beat >= 7) look = [0, 0.2];
  const siftyPose = { level: sifLv, brow: clamp(browBase + sifLv * 0.5 + wink * 0.3, -1, 1.2), eyes: 1 - blink(t, 0.37) * (wink ? 0 : 1), wink, look };
  const pack = (P) => (P ? { ...P, pose: { ...siftyPose, squash: P.squash * (1 - sifLv * 0.05) }, dx: shake, dy: Math.sin(t * 2.3) * 5 - sifLv * 10 } : null);
  const sifty = t >= b2.start - PEEK - 0.01 ? pack(siftyPlace(lay, plan, t, 'room')) : null;
  const siftyDemo = demoMix > 0 ? pack(siftyPlace(lay, plan, t, 'demo')) : null;

  // ---- shopper ----
  const keys = shopperGestures(plan);
  let gi = 0; for (let i = 0; i < keys.length; i += 1) if (t >= keys[i].at) gi = i;
  const g = keys[gi]; const gPrev = keys[Math.max(0, gi - 1)];
  const k = clamp((t - g.at) / 0.38);
  let arms = armsFor(gi === 0 ? g.g : gPrev.g, g.g, k, Lo.pointAt);
  if (g.g === 'wave') { const w = Math.sin((t - g.at) * 9) * 22 * k; arms = { ...arms, r: [arms.r[0] + w, arms.r[1] - Math.abs(w) * 0.3, ...arms.r.slice(2)] }; }
  const b6b = L('b6b'); const b1c = L('b1c');
  let brow = 0.2; let mouth = 'neutral'; let lean = 0.2; let tilt = 0;
  if (t < b2.start - PEEK) { brow = t < b1c.start ? -0.6 : -1; lean = t < b1c.start ? 0.7 : 0.3; tilt = t >= b1c.start ? -7 : 0; }
  else if (beat <= 2) { brow = 1; lean = -0.2; tilt = 4; }
  else if (beat === 3) { brow = 1; lean = -0.6; tilt = 6; }
  else if (beat === 4) { const early = t < b4c.start; brow = early ? -0.6 : 0.4; lean = early ? -0.4 : 0.6; mouth = early ? 'doubt' : 'neutral'; tilt = early ? -3 : 3; }
  else if (beat === 6) { const early = t < b6b.start; brow = early ? -1 : 0.6; mouth = early ? 'doubt' : 'smile'; lean = early ? 0.5 : -0.2; tilt = early ? -5 : 5; }
  else if (beat >= 7) { brow = 0.6; mouth = 'smile'; tilt = 4; }
  const rollIn = 1 - backOut(clamp(t / 0.9));
  const lookAtSifty = t >= b2.start - PEEK && beat !== 4 && beat !== 5;
  const shopper = {
    level: shopLv, brow: clamp(brow + shopLv * 0.3, -1, 1), mouth, lean,
    tilt: tilt + Math.sin(t * 1.3) * 1.5 + shopLv * 3 * Math.sin(t * 7),
    blink: blink(t, 0.11), look: lookAtSifty ? [1, -0.3] : [1, 0], arms,
    dx: -620 * rollIn, dy: Math.sin(t * 1.7) * 2.5 - shopLv * 4,
  };

  // ---- the rest ----
  const cam = cameraAt(lay, plan, t);
  const outline = beat === 6 ? smooth(ramp(t, b6b.start + 0.15, b6b.start + 0.6)) : 0;
  const lock = beat === 6 ? clamp(backOut(clamp((t - (b6b.start + 0.25)) / 0.35)), 0, 1.2) : 0;
  const endCard = smooth(ramp(t, endCardAt, endCardAt + END_FADE));

  const bursts = [];
  for (const m of siftyMoves(plan)) {
    if (!m.pop) continue;
    const age = (t - (m.at + m.dur)) / 0.6;
    if (age >= 0 && age <= 1) { const p = Lo.spots[m.to]; bursts.push({ view: m.view || 'room', x: p[0] + p[2] / 2, y: p[1] + p[2] / 2, age, size: p[2] / 230 }); }
  }

  const click = clickTime(plan);
  const toolbar = { cursorK: smooth(ramp(t, click - 0.75, click - 0.05)), press: t >= click && t < click + 0.18 ? 1 : 0, panel: smooth(ramp(t, click + 0.15, click + 0.45)) };

  let caption = null;
  for (const l of lines) {
    if (t < l.start - 0.05 || t >= l.end + 0.3) continue;
    const ch = chunks(l.words);
    let ci = 0; for (let i = 0; i < ch.length; i += 1) if (t >= ch[i][0].start - 0.05) ci = i;
    const c = ch[ci]; let wi = 0; c.forEach((w, i) => { if (t >= w.start) wi = i; });
    caption = { who: l.who, words: c.map((w) => w.text), active: wi, age: t - (c[0].start - 0.05) };
  }

  const arrow = smooth(ramp(t, demoStart + DEMO.lead - 0.3, demoStart + DEMO.lead)) * (1 - ramp(t, toolbarStart - 0.4, toolbarStart));
  return {
    layout: lay, t, cam, demoMix, swap, demoTime: DEMO.from + clamp((t - demoStart) * DEMO.speed, 0, DEMO.until - DEMO.from + 0.9),
    laptop: { mode, prevMode, k: modeK }, card, sifty, siftyDemo, shopper, outline, lock, endCard, bursts, toolbar, caption, arrow,
    endPose: { brow: 0.6, wink: 1, level: 0.2 },
  };
}
