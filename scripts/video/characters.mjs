// Flat SVG characters for the FiveStarSift video (docs/video/script.md).
// Pure functions of a pose, so every frame can be rendered from a timeline:
//   sifty({ level, brow, eyes, look, wink, squash })   the icon as a character
//   shopper({ level, brow, mouth, look, lean })         the shopper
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

// The shopper, in a 300×420 box, sitting and facing right (towards the laptop).
//  brow: -1 squint/doubt … 1 hopeful. mouth: 'neutral' | 'smile' | 'doubt'.
//  lean: 0..1 leans in towards the screen.
export function shopper({ level = 0, brow = 0, mouth = 'neutral', look = [1, 0], lean = 0, blink = 0 } = {}) {
  const lv = clamp(level);
  const skin = '#C98E6A'; const skinShade = '#B27A58'; const hair = '#2E2340';
  const hoodie = '#5B6FD6'; const hoodieShade = '#4A5BBE';
  const hx = 160 + lean * 14; const hy = 150 + lean * 6;
  const eyeOpen = clamp(1 - blink) * (brow < 0 ? 0.55 : 1);
  const eye = (cx) => eyeOpen < 0.15
    ? `<path d="M${cx - 6},${hy - 4} Q${cx},${hy} ${cx + 6},${hy - 4}" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${cx + look[0] * 2}" cy="${f(hy - 4 + look[1] * 2)}" rx="4.2" ry="${f(5.5 * eyeOpen)}" fill="${hair}"/>`;
  const by = hy - 20 - brow * 4;
  const brows = `<path d="M${hx - 26},${f(by + (brow < 0 ? -3 : 0))} q9,-5 18,${brow < 0 ? 3 : 0}" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    + `<path d="M${hx + 4},${f(by + (brow < 0 ? 2 : 0))} q9,-5 18,${brow < 0 ? -2 : 0}" stroke="${hair}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  let m;
  const mx = hx + 4; const my = hy + 22;
  if (lv > 0.06) m = `<ellipse cx="${mx}" cy="${f(my + 1)}" rx="${f(8 + lv * 3)}" ry="${f(2 + lv * 8)}" fill="#6B2F3A"/><ellipse cx="${mx}" cy="${f(my + 3 + lv * 4)}" rx="${f(4 + lv * 2)}" ry="${f(1 + lv * 2.5)}" fill="#E06C7A"/>`;
  else if (mouth === 'smile') m = `<path d="M${mx - 13},${my - 2} Q${mx},${my + 12} ${mx + 13},${my - 2}" fill="#6B2F3A"/><path d="M${mx - 10},${my - 1} Q${mx},${my + 3} ${mx + 10},${my - 1}" fill="#fff"/>`;
  else if (mouth === 'doubt') m = `<path d="M${mx - 10},${my + 2} Q${mx},${my - 3} ${mx + 11},${my + 3}" stroke="#6B2F3A" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  else m = `<path d="M${mx - 9},${my} Q${mx},${my + 4} ${mx + 9},${my}" stroke="#6B2F3A" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
  return `<g>
  <path d="M60,420 C60,300 90,232 160,226 C232,232 262,300 262,420 Z" fill="${hoodie}"/>
  <path d="M120,236 Q160,262 200,236 L196,226 Q160,246 124,226 Z" fill="${hoodieShade}"/>
  <path d="M226,300 C262,318 292,330 ${300 + lean * 10},${346 - lean * 4}" stroke="${hoodie}" stroke-width="40" fill="none" stroke-linecap="round"/>
  <circle cx="${f(306 + lean * 10)}" cy="${f(346 - lean * 4)}" r="17" fill="${skin}"/>
  <rect x="${hx - 16}" y="${hy + 34}" width="32" height="50" rx="10" fill="${skinShade}"/>
  <ellipse cx="${hx}" cy="${hy}" rx="56" ry="62" fill="${skin}"/>
  <ellipse cx="${hx - 54}" cy="${hy + 6}" rx="10" ry="14" fill="${skinShade}"/>
  <path d="M${hx - 60},${hy + 8} C${hx - 74},${hy - 74} ${hx + 50},${hy - 96} ${hx + 60},${hy - 14} C${hx + 46},${hy - 44} ${hx + 16},${hy - 50} ${hx - 14},${hy - 40} C${hx - 30},${hy - 34} ${hx - 44},${hy - 18} ${hx - 60},${hy + 8} Z" fill="${hair}"/>
  ${brows}${eye(hx - 17)}${eye(hx + 13)}
  <path d="M${hx + 22},${hy + 2} q8,8 -2,12" stroke="${skinShade}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${m}
</g>`;
}
