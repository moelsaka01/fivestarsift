// Flat SVG characters for the FiveStarSift video (docs/video/script.md).
// Pure functions of a pose, so every frame can be rendered from a timeline:
//   sifty({ level, brow, eyes, look, wink, squash })   the icon as a character
//   shopper({ level, brow, mouth, look, lean, tilt, arms })  the shopper
//   armsFor(from, to, k)  blends two gestures; burst(x, y, age) pop-in sparkles
// level = voice loudness 0..1 (drives the mouth / glowing sieve dots).
// Colours come from the extension icon (scripts/make-icons.mjs). No green.

export const NAVY = '#1F3A5F';
export const STAR = '#FFC42E';
export const SHOPPER_CAPTION = '#9CC8FF';
export const SIFTY_CAPTION = STAR;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const f = (n) => Number(n.toFixed(2));

// The icon's star, same geometry as make-icons.mjs, in a 100-unit box.
const STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 ? 17.5 : 37; // a little smaller than on the icon, so the dots below can be a mouth
  return `${f(50 + r * Math.cos(a))},${f(46 + r * Math.sin(a))}`;
}).join(' ');

// The plain extension icon (no face), as on the toolbar, in a 100×100 box.
export function icon() {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 20 : 42;
    return `${f(50 + r * Math.cos(a))},${f(44 + r * Math.sin(a))}`;
  }).join(' ');
  return `<rect x="4" y="4" width="92" height="92" rx="16" fill="${NAVY}"/><polygon points="${pts}" fill="${STAR}"/>`
    + [0, 1, 2, 3].map((i) => `<rect x="${20 + 15 * i}" y="77" width="7.5" height="9" fill="#fff" opacity="0.9"/>`).join('');
}

// Sifty, in a 100×100 box (scale it with the <g> you put it in).
//  brow: -1 frown … 0 neutral … 1 raised.  eyes: 0 shut … 1 open.
//  look: [-1..1, -1..1] pupil direction.   wink: 0..1 (the eye on the viewer's right closes).
//  squash: >1 squashes (landing), <1 stretches (jump).
export function sifty({ level = 0, brow = 0, eyes = 1, look = [0, 0], wink = 0, squash = 1, id = 's' } = {}) {
  const lv = clamp(level);
  const sx = f(1 / Math.sqrt(squash)); const sy = f(squash < 1 ? 1 / squash : 1 / squash);
  const eye = (cx, closed) => {
    const open = clamp(eyes * (1 - closed));
    if (open < 0.12) return `<path d="M${cx - 5.2},47 Q${cx},${50.5} ${cx + 5.2},47" fill="none" stroke="${NAVY}" stroke-width="2.2" stroke-linecap="round"/>`;
    const ry = 6.4 * open;
    return `<ellipse cx="${cx}" cy="47" rx="5.2" ry="${f(ry)}" fill="#fff" stroke="${NAVY}" stroke-width="1.2"/>`
      + `<circle cx="${f(cx + look[0] * 1.9)}" cy="${f(47 + look[1] * 1.9 * open)}" r="${f(Math.min(2.7, ry * 0.6))}" fill="${NAVY}"/>`
      + `<circle cx="${f(cx + look[0] * 1.9 + 0.9)}" cy="${f(47 + look[1] * 1.9 * open - 1)}" r="0.8" fill="#fff"/>`;
  };
  const browY = 38.6 - brow * 5;
  const tilt = brow < 0 ? -brow * 2.4 : -brow * 0.8; // frown: inner ends down
  const browL = `<path d="M${36.8},${f(browY - tilt)} Q42,${f(browY - 1.6 - brow)} ${47.2},${f(browY + tilt)}" fill="none" stroke="${NAVY}" stroke-width="2.3" stroke-linecap="round"/>`;
  const dip = clamp(wink) * 2.2; // the winking eye's brow dips
  const browR = `<path d="M${52.8},${f(browY + tilt + dip)} Q58,${f(browY - 1.6 - brow + dip)} ${63.2},${f(browY - tilt + dip * 0.4)}" fill="none" stroke="${NAVY}" stroke-width="2.3" stroke-linecap="round"/>`;
  // The sieve dots are the mouth: they brighten and grow with the voice.
  const dots = [0, 1, 2, 3].map((i) => {
    const x = 27.5 + 15 * i; // four dots centred under the star
    const wob = Math.sin((i + 1) * 1.7) * 0.25 + 0.75;
    const h = 6 + lv * 8 * wob; const w = 7 + lv * 2;
    return `<rect x="${f(x - w / 2)}" y="${f(85 - h / 2)}" width="${f(w)}" height="${f(h)}" rx="1.6" fill="${lv > 0.05 ? STAR : '#fff'}" fill-opacity="${f(0.78 + lv * 0.22)}"/>`;
  }).join('');
  return `<g transform="translate(50 96) scale(${sx} ${sy}) translate(-50 -96)">
  <defs><radialGradient id="${id}-glow"><stop offset="0" stop-color="${STAR}" stop-opacity="0.75"/><stop offset="1" stop-color="${STAR}" stop-opacity="0"/></radialGradient></defs>
  <circle cx="50" cy="50" r="${f(62 + lv * 10)}" fill="url(#${id}-glow)" opacity="${f(0.15 + lv * 0.7)}"/>
  <rect x="4" y="4" width="92" height="92" rx="16" fill="${NAVY}"/>
  <rect x="4" y="4" width="92" height="46" rx="16" fill="#fff" opacity="0.06"/>
  <polygon points="${STAR_POINTS}" fill="${STAR}" stroke="#E5A800" stroke-width="1.2" stroke-linejoin="round"/>
  ${eye(42, 0)}${eye(58, clamp(wink))}
  ${browL}${browR}
  ${dots}
</g>`;
}

// ---- the shopper ----
// Hand targets for each gesture, in the shopper's 300×420 box. r = the near
// (right) arm, l = the far arm; null hangs it down by the body. Shapes: fist,
// point, thumb, open.
export const GESTURES = {
  rest: { r: [300, 372, 'fist'], l: null },
  point: { r: 'pointAt', l: null },
  chin: { r: [204, 230, 'fist', -1], l: null },
  cross: { r: [104, 330, 'fist', -1], l: [218, 322, 'fist', 1] },
  shrug: { r: [296, 258, 'open', 1], l: [34, 262, 'open', -1] },
  thumb: { r: [290, 236, 'thumb', 1], l: null },
  wave: { r: [292, 140, 'open', 1], l: null },
};
const HANG_L = [100, 430, 'fist', 1]; // hidden behind the desk

// A rubber-hose arm from shoulder S to hand H; bend picks the elbow side.
function limb(S, H, bend, colour) {
  const dx = H[0] - S[0]; const dy = H[1] - S[1]; const L = Math.hypot(dx, dy) || 1;
  const sag = Math.sqrt(Math.max(0, 100 * 100 - (L / 2) ** 2)) * 0.95;
  const n = [(-dy / L) * bend, (dx / L) * bend];
  const E = [(S[0] + H[0]) / 2 + n[0] * sag, (S[1] + H[1]) / 2 + n[1] * sag];
  return { E, svg: `<path d="M${f(S[0])},${f(S[1])} Q${f(E[0])},${f(E[1])} ${f(H[0])},${f(H[1])}" stroke="${colour}" stroke-width="40" fill="none" stroke-linecap="round"/>` };
}

function hand(H, E, shape, k, skin, skinShade) {
  const dx = H[0] - E[0]; const dy = H[1] - E[1]; const len = Math.hypot(dx, dy) || 1;
  const d = [dx / len, dy / len];
  const line = (x1, y1, x2, y2, w, c) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  let extra = '';
  if (shape === 'point' && k > 0.25) {
    extra = line(H[0] + d[0] * 8, H[1] + d[1] * 8, H[0] + d[0] * (8 + 26 * k), H[1] + d[1] * (8 + 26 * k), 10, skin)
      + line(H[0] - d[1] * 9, H[1] + d[0] * 9, H[0] - d[1] * 9 + d[0] * 9, H[1] + d[0] * 9 + d[1] * 9, 8, skinShade);
  } else if (shape === 'thumb') {
    extra = line(H[0] + 2, H[1] - 10, H[0] + 2, H[1] - 10 - 18 * k, 11, skin);
  } else if (shape === 'open') {
    extra = [-0.55, -0.18, 0.18, 0.55].map((a) => {
      const ux = d[0] * Math.cos(a) - d[1] * Math.sin(a); const uy = d[0] * Math.sin(a) + d[1] * Math.cos(a);
      return line(H[0] + ux * 10, H[1] + uy * 10, H[0] + ux * (10 + 13 * k), H[1] + uy * (10 + 13 * k), 7, skin);
    }).join('');
  }
  return extra + `<circle cx="${f(H[0])}" cy="${f(H[1])}" r="17" fill="${skin}"/>`;
}

// The shopper, in a 300×420 box, sitting and facing right (towards the laptop).
//  brow: -1 squint/doubt … 1 hopeful. mouth: 'neutral' | 'smile' | 'doubt'.
//  lean: -1 leans back … 1 leans in towards the screen. tilt: head tilt (degrees).
//  arms: { r: [x, y, shape, bend, k], l: same or null } from armsFor(); see GESTURES.
export function shopper({ level = 0, brow = 0, mouth = 'neutral', look = [1, 0], lean = 0, blink = 0, tilt = 0, arms = null, chair = true, point = 0, pointAt = [340, 215] } = {}) {
  const lv = clamp(level);
  const skin = '#C98E6A'; const skinShade = '#B27A58'; const hair = '#2E2340';
  const hoodie = '#5B6FD6'; const hoodieShade = '#4A5BBE'; const farArm = '#4C5FC4';
  const hx = 160 + lean * 14; const hy = 150 + lean * 6 + Math.max(0, -lean) * 4;
  const eyeOpen = clamp(1 - blink) * (brow < 0 ? 0.55 : 1);
  const eye = (cx) => eyeOpen < 0.15
    ? `<path d="M${cx - 6},${hy - 4} Q${cx},${hy} ${cx + 6},${hy - 4}" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${f(cx + look[0] * 2)}" cy="${f(hy - 4 + look[1] * 2)}" rx="4.2" ry="${f(5.5 * eyeOpen)}" fill="${hair}"/>`;
  const by = hy - 20 - brow * 4;
  const brows = `<path d="M${hx - 26},${f(by + (brow < 0 ? -3 : 0))} q9,-5 18,${brow < 0 ? 3 : 0}" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    + `<path d="M${hx + 4},${f(by + (brow < 0 ? 2 : 0))} q9,-5 18,${brow < 0 ? -2 : 0}" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  let m;
  const mx = hx + 4; const my = hy + 22;
  if (lv > 0.06) m = `<ellipse cx="${mx}" cy="${f(my + 1)}" rx="${f(8 + lv * 3)}" ry="${f(2 + lv * 8)}" fill="#6B2F3A"/><ellipse cx="${mx}" cy="${f(my + 3 + lv * 4)}" rx="${f(4 + lv * 2)}" ry="${f(1 + lv * 2.5)}" fill="#E06C7A"/>`;
  else if (mouth === 'smile') m = `<path d="M${mx - 13},${my - 2} Q${mx},${my + 12} ${mx + 13},${my - 2}" fill="#6B2F3A"/><path d="M${mx - 10},${my - 1} Q${mx},${my + 3} ${mx + 10},${my - 1}" fill="#fff"/>`;
  else if (mouth === 'doubt') m = `<path d="M${mx - 10},${my + 2} Q${mx},${my - 3} ${mx + 11},${my + 3}" stroke="#6B2F3A" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  else m = `<path d="M${mx - 9},${my} Q${mx},${my + 4} ${mx + 9},${my}" stroke="#6B2F3A" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;

  // Arms: the old single-arm `point` still works when no `arms` are given.
  const A = arms || { r: point > 0 ? [...lerp2([300, 372], pointAt, smooth(clamp(point))), 'point', 1, smooth(clamp(point))] : [300, 372, 'fist', 1, 1], l: null };
  const Sr = [226 + lean * 8, 300]; const Sl = [96 + lean * 8, 302];
  const L = A.l || [...HANG_L, 1];
  const far = limb(Sl, L, L[3] ?? -1, farArm);
  const near = limb(Sr, A.r, A.r[3] ?? 1, hoodie);
  const farSvg = A.l ? far.svg + hand(L, far.E, L[2], L[4] ?? 1, skin, skinShade) : '';
  const nearSvg = near.svg + hand(A.r, near.E, A.r[2], A.r[4] ?? 1, skin, skinShade);
  const chin = A.r[2] === 'fist' && A.r[1] < 260; // hand at the chin goes in front of the face
  const head = `<g transform="rotate(${f(tilt)} ${f(hx)} ${f(hy + 50)})">
  <rect x="${hx - 16}" y="${hy + 34}" width="32" height="50" rx="10" fill="${skinShade}"/>
  <ellipse cx="${hx}" cy="${hy}" rx="56" ry="62" fill="${skin}"/>
  <ellipse cx="${hx - 54}" cy="${hy + 6}" rx="10" ry="14" fill="${skinShade}"/>
  <path d="M${hx - 60},${hy + 8} C${hx - 74},${hy - 74} ${hx + 50},${hy - 96} ${hx + 60},${hy - 14} C${hx + 46},${hy - 44} ${hx + 16},${hy - 50} ${hx - 14},${hy - 40} C${hx - 30},${hy - 34} ${hx - 44},${hy - 18} ${hx - 60},${hy + 8} Z" fill="${hair}"/>
  ${brows}${eye(hx - 17)}${eye(hx + 13)}
  <path d="M${hx + 22},${hy + 2} q8,8 -2,12" stroke="${skinShade}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${m}</g>`;
  return `<g>
  ${chair ? '<rect x="30" y="236" width="262" height="230" rx="44" fill="#3A3F4C"/><rect x="146" y="440" width="30" height="40" fill="#2B2F3A"/>' : ''}
  <path d="M60,420 C60,300 90,232 160,226 C232,232 262,300 262,420 Z" fill="${hoodie}"/>
  <path d="M120,236 Q160,262 200,236 L196,226 Q160,246 124,226 Z" fill="${hoodieShade}"/>
  ${farSvg}
  ${chin ? head + nearSvg : nearSvg + head}
</g>`;
}

const smooth = (x) => x * x * (3 - 2 * x);
const lerp2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

// Blend two gestures (names from GESTURES) by k in 0..1; the hand shape
// switches halfway, and fingers/thumbs grow in as the hand arrives.
export function armsFor(from, to, k, pointAt = [340, 215]) {
  const resolve = (g, side) => {
    const v = GESTURES[g]?.[side];
    if (v === 'pointAt') return [pointAt[0], pointAt[1], 'point', 1];
    return v || (side === 'l' ? HANG_L : GESTURES.rest.r);
  };
  const e = smooth(clamp(k));
  const mix = (side) => {
    const a = resolve(from, side); const b = resolve(to, side);
    const shape = e < 0.5 ? a[2] : b[2];
    const grow = e < 0.5 ? 1 - e * 2 : e * 2 - 1;
    return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, shape, e < 0.5 ? (a[3] ?? 1) : (b[3] ?? 1), clamp(grow)];
  };
  const lFrom = GESTURES[from]?.l; const lTo = GESTURES[to]?.l;
  return { r: mix('r'), l: lFrom || lTo ? mix('l') : null };
}

// A small burst of stars (Sifty popping in), age 0..1.
export function burst(x, y, age, size = 1) {
  if (age < 0 || age > 1) return '';
  const e = 1 - (1 - age) ** 3;
  return `<g opacity="${f(1 - age)}">` + Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.3; const r = (30 + 90 * e) * size;
    const s = (9 - 5 * age) * size;
    const cx = x + Math.cos(a) * r; const cy = y + Math.sin(a) * r;
    const pts = Array.from({ length: 10 }, (_, j) => { const b = -Math.PI / 2 + (j * Math.PI) / 5; const rr = j % 2 ? s * 0.45 : s; return `${f(cx + rr * Math.cos(b))},${f(cy + rr * Math.sin(b))}`; }).join(' ');
    return `<polygon points="${pts}" fill="${i % 2 ? STAR : '#fff'}"/>`;
  }).join('') + '</g>';
}
