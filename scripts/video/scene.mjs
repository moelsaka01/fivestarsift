// One frame of the FiveStarSift video as HTML: the room (under a moving camera),
// the browser view that zooms out of the laptop screen, the end card, captions.
// Pure function of a state object, so every frame comes from the timeline in
// scripts/video/timeline.mjs. Two layouts: 'wide' (1920×1080, YouTube) and
// 'tall' (1080×1920, Shorts). System fonts only: no web fonts, no network.
// Everything on screen is invented: no store names, logos or real reviews.
import { sifty, shopper, burst, NAVY, STAR, SHOPPER_CAPTION, SIFTY_CAPTION } from './characters.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f = (n) => Number(n.toFixed(2));
const FONT = "'Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif"; // single quotes: it goes inside style="…"
const INK = '#2A2A2A';
const STARC = '#C77700';
const HL = '#FFE08A'; // highlight (yellow, never green)

// ---- the laptop screen (600×470), one invented page per mode ----
function card(y, stars, text, { hl = false, h = 52, under = null } = {}) {
  let body;
  if (under) {
    const [before, phrase, after = ''] = under;
    body = `<text x="40" y="${y + 41}" font-size="16" fill="${INK}">${esc(before)}<tspan font-weight="700" fill="#8A4F00" text-decoration="underline">${esc(phrase)}</tspan>${esc(after)}</text>`;
  } else {
    body = `<text x="40" y="${y + 41}" font-size="16" fill="${INK}" font-weight="${hl ? 700 : 400}">${esc(text)}</text>`;
  }
  const mark = hl || under;
  return `<g><rect x="24" y="${y}" width="552" height="${h}" rx="8" fill="${mark ? '#FFF1C2' : '#fff'}" stroke="${mark ? STAR : '#DCD6CC'}" stroke-width="${mark ? 3 : 1.5}"/>
    <text x="40" y="${y + 21}" font-size="15" fill="${STARC}">${stars}</text>${body}</g>`;
}

function header() {
  return `<rect x="0" y="0" width="600" height="470" rx="6" fill="#F7F5F1"/>
    <rect x="24" y="22" width="110" height="110" rx="10" fill="#E4E0D8"/>
    <rect x="52" y="48" width="54" height="40" rx="6" fill="#CFC9BE"/><rect x="66" y="88" width="26" height="22" rx="3" fill="#CFC9BE"/>
    <text x="154" y="50" font-size="22" font-weight="700" fill="#222">Example 65W USB-C Charger</text>
    <text x="154" y="84" font-size="24" fill="${STARC}">★★★★☆</text>
    <text x="276" y="84" font-size="24" font-weight="700" fill="#222">4.2</text>
    <text x="154" y="114" font-size="15" fill="#6A6458">1,873 ratings · invented example</text>`;
}

export function laptopScreen(mode = 'product') {
  const top = header();
  switch (mode) {
    case 'dup': {
      const s = 'Charges fast and works great, best charger I have ever owned.';
      return `${top}${card(150, '★★★★★', s, { hl: true })}${card(212, '★★★★★', 'Matches the listing and the cable feels strong.')}${card(274, '★★★★★', s, { hl: true })}
        <text x="300" y="370" font-size="17" font-weight="700" fill="#7A4B00" text-anchor="middle">Same sentence in two reviews</text>`;
    }
    case 'incentive':
      return `${top}${card(150, '★★★★★', '', { under: ['I got a ', 'free product for review', '. It works well.'] })}${card(212, '★★★★☆', 'Charges my phone quickly; the brick stays cool.')}${card(274, '★★★★★', 'Bought it with my own money, happy so far.')}`;
    case 'mismatch':
      return `${top}${card(150, '★★★★★', 'Broke after two days.', { hl: true })}${card(212, '★★★★☆', 'Charges my phone quickly; the brick stays cool.')}${card(274, '★☆☆☆☆', 'Love it, works perfectly every day!', { hl: true })}
        <text x="300" y="370" font-size="17" font-weight="700" fill="#7A4B00" text-anchor="middle">Stars and words disagree</text>`;
    case 'burst': {
      const days = [1, 0, 1, 2, 0, 1, 0, 1, 9, 11, 8, 1, 0, 1, 2, 0, 1, 0, 1, 1];
      const bars = days.map((n, i) => `<rect x="${44 + i * 26}" y="${f(400 - n * 20)}" width="18" height="${f(Math.max(3, n * 20))}" rx="3" fill="${n > 4 ? STAR : '#BFB6A8'}"/>`).join('');
      return `${top}<text x="40" y="172" font-size="17" font-weight="700" fill="${INK}">Reviews per day</text>${bars}
        <line x1="36" y1="402" x2="564" y2="402" stroke="#9A9184" stroke-width="2"/>
        <text x="300" y="440" font-size="17" font-weight="700" fill="#7A4B00" text-anchor="middle">Most reviews landed on the same three days</text>`;
    }
    case 'generic':
      return `${top}${card(150, '★★★★★', 'Great product.', { hl: true })}${card(212, '★★★★☆', 'Charges my laptop and phone at once; stays warm, not hot.')}${card(274, '★★★★★', 'Good product. Recommended.', { hl: true })}${card(336, '★★★☆☆', 'Fast for phones, slow for my older tablet.')}${card(398, '★★★★★', 'Nice, love it.', { hl: true })}`;
    default: {
      const rows = [['★★★★★', 'Great product.'], ['★★★★☆', 'Charges my laptop and phone at the same time; the brick stay…'], ['★★★★★', 'Good product. Recommended.'], ['★★★☆☆', 'Fast for phones, slow for my older tablet.'], ['★★★★★', 'Nice, love it.']];
      return top + rows.map(([s, t], i) => card(150 + i * 62, s, t)).join('');
    }
  }
}


// ---- layouts: positions in world coordinates (the room) or frame coordinates (overlays) ----
// spots: where Sifty can be, [x, y, size]. shots: camera targets [x, y, zoom],
// centred on `centre` in the frame. Captions sit below `safeBottom`, which every
// shot keeps the laptop above.
export const LAYOUTS = {
  wide: {
    size: [1920, 1080], centre: [960, 430], deskY: 700, shopperAt: [250, 160, 1.3], laptopAt: [700, 190], laptopScale: 1,
    pointAt: [352, 222], outline: [650, 140, 700, 600], captionTop: 900, cardAt: [1660, 120],
    spots: {
      hidden: [1060, 420, 230], peek: [1252, 300, 230], desk: [1350, 470, 230], shoulder: [545, 392, 160], hero: [810, 250, 300],
      demoOff: [-320, 420, 230], demoSide: [110, 430, 230], toolbar: [1394, 103, 38],
    },
    shots: {
      wide: [960, 430, 1], laptop: [1000, 420, 1.3], shopper: [520, 430, 1.35], sifty: [1250, 470, 1.4],
      two: [900, 430, 1.12], screen: [1060, 420, 1.45], end: [960, 420, 1.04],
    },
    demo: { win: [430, 96, 1040, 649] },
  },
  tall: {
    size: [1080, 1920], centre: [540, 760], deskY: 1440, shopperAt: [30, 1010, 1.3], laptopAt: [60, 150], laptopScale: 1.6,
    pointAt: [330, 40], outline: [24, 96, 1032, 850], captionTop: 1540, cardAt: [540, 1045],
    spots: {
      hidden: [690, 1470, 300], peek: [690, 1255, 300], desk: [680, 1140, 300], shoulder: [322, 1232, 170], hero: [390, 1000, 300],
      demoOff: [390, 2000, 300], demoSide: [390, 1110, 300], toolbar: [1004, 307, 38],
    },
    shots: {
      wide: [540, 760, 1], laptop: [540, 640, 1.06], shopper: [380, 1060, 1.2], sifty: [700, 1060, 1.2],
      two: [540, 820, 1.03], screen: [540, 700, 1.03], end: [540, 820, 1.04],
    },
    demo: { win: [40, 300, 1000, 624] },
  },
};
export const SIZES = { wide: LAYOUTS.wide.size, tall: LAYOUTS.tall.size };

// ---- pieces ----
function laptop(mode, { prev = null, k = 1, id = 'scr', withBase = true } = {}) {
  const screen = prev && k < 1
    ? `<clipPath id="${id}"><rect x="0" y="0" width="600" height="470" rx="6"/></clipPath><g clip-path="url(#${id})">
       <g transform="translate(${f(-600 * k)} 0)">${laptopScreen(prev)}</g><g transform="translate(${f(600 * (1 - k))} 0)">${laptopScreen(mode)}</g></g>`
    : laptopScreen(mode);
  return `<g><rect x="-16" y="-16" width="632" height="502" rx="22" fill="#2B2F3A"/><g>${screen}</g>
    ${withBase ? '<path d="M-80,486 L680,486 L720,522 L-120,522 Z" fill="#3A3F4C"/><rect x="230" y="486" width="140" height="10" rx="4" fill="#545A69"/>' : ''}</g>`;
}

function siftyAt([x, y, size], pose, { dx = 0, dy = 0, spin = 0 } = {}, id = 'sf') {
  const c = size / 2;
  return `<g transform="translate(${f(x + dx)} ${f(y + dy)})"><g transform="rotate(${f(spin)} ${f(c)} ${f(c)}) scale(${f(size / 100)})">${sifty({ ...pose, id })}</g></g>`;
}

function signCard(card, x, y, tall) {
  if (!card) return '';
  const pop = Math.min(1.08, 1 - (1 - Math.min(1, card.age / 0.28)) ** 3 * 1.0 + Math.sin(Math.min(1, card.age / 0.28) * Math.PI) * 0.08);
  const alpha = 1 - (card.out || 0);
  if (alpha <= 0) return '';
  const fs = tall ? 40 : 34; const w = card.text.length * fs * 0.54 + fs * 3.2; const h = fs * 2.2;
  const dots = Array.from({ length: card.of }, (_, i) => `<circle cx="${f(w / 2 - (card.of - 1) * 9 + i * 18)}" cy="${f(h + 16)}" r="5" fill="${i < card.n ? STAR : '#fff'}" opacity="${i < card.n ? 1 : 0.5}"/>`).join('');
  return `<g opacity="${f(alpha)}" transform="translate(${x} ${y}) scale(${f(pop)}) translate(${f(-w / 2)} ${f(-h / 2)})">
    <rect x="0" y="6" width="${f(w)}" height="${f(h)}" rx="${f(h / 2)}" fill="#000" opacity="0.15"/>
    <rect x="0" y="0" width="${f(w)}" height="${f(h)}" rx="${f(h / 2)}" fill="${NAVY}"/>
    <circle cx="${f(h / 2)}" cy="${f(h / 2)}" r="${f(h / 2 - 9)}" fill="${STAR}"/>
    <text x="${f(h / 2)}" y="${f(h / 2 + fs * 0.36)}" font-size="${fs}" font-weight="800" fill="${NAVY}" text-anchor="middle">${card.n}</text>
    <text x="${f(h + 10)}" y="${f(h / 2 + fs * 0.36)}" font-size="${fs}" font-weight="700" fill="#fff">${esc(card.text)}</text>${dots}</g>`;
}

function privacyOutline([x, y, w, h], alpha, lock, t, size = 30) {
  if (alpha <= 0) return '';
  const len = 2 * (w + h);
  const lk = lock > 0 ? `<g transform="translate(${f(x + w / 2)} ${y}) scale(${f(lock)})">
      <rect x="-150" y="-34" width="300" height="68" rx="34" fill="${NAVY}"/>
      <rect x="-124" y="-12" width="26" height="22" rx="4" fill="${STAR}"/><path d="M-120,-12 v-7 a7,7 0 0 1 18,0 v7" stroke="${STAR}" stroke-width="5" fill="none"/>
      <text x="16" y="11" font-size="${size}" font-weight="700" fill="#fff" text-anchor="middle">your browser</text></g>` : '';
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="none" stroke="${NAVY}" stroke-width="6" stroke-dasharray="18 12" stroke-dashoffset="${f(-t * 40)}" opacity="${f(alpha)}"
    pathLength="${len}"/>${lk}</g>`;
}

function browserWindow(x, y, w, h, inner) {
  return `<g transform="translate(${f(x)} ${y})">
    <rect x="-3" y="2" width="${w + 6}" height="${h + 52 + 6}" rx="16" fill="#1E2330" opacity="0.18"/>
    <rect x="0" y="0" width="${w}" height="${h + 52}" rx="14" fill="#DAD5CC"/>
    <circle cx="26" cy="26" r="8" fill="#E8A598"/><circle cx="52" cy="26" r="8" fill="#EDD08A"/><circle cx="78" cy="26" r="8" fill="#B9C3D6"/>
    <rect x="110" y="13" width="${w - 230}" height="26" rx="13" fill="#F2EFEA"/>
    <g transform="translate(0 52)">${inner}</g></g>`;
}

function otherShop(w, h, panel) {
  const pnl = panel > 0 ? `<g opacity="${f(panel)}" transform="translate(${f(w - 340)} ${f(6 + (1 - panel) * 10)})">
      <rect x="0" y="0" width="320" height="168" rx="14" fill="#fff" stroke="${NAVY}" stroke-width="2"/>
      <rect x="0" y="0" width="320" height="44" rx="14" fill="${NAVY}"/><rect x="0" y="30" width="320" height="14" fill="${NAVY}"/>
      <text x="18" y="29" font-size="18" font-weight="700" fill="#fff">FiveStarSift</text>
      <rect x="18" y="64" width="230" height="14" rx="7" fill="#E4E0D8"/><rect x="18" y="92" width="270" height="14" rx="7" fill="#E4E0D8"/><rect x="18" y="120" width="190" height="14" rx="7" fill="#E4E0D8"/></g>` : '';
  return `<rect x="0" y="0" width="${w}" height="${h}" fill="#FBFAF7"/>
    <rect x="0" y="0" width="${w}" height="64" fill="#3C4A63"/><text x="28" y="42" font-size="26" font-weight="700" fill="#fff">Other shop</text>
    <rect x="40" y="100" width="${w * 0.32}" height="${w * 0.24}" rx="12" fill="#E7E2D9"/>
    <rect x="${w * 0.4}" y="104" width="${w * 0.42}" height="24" rx="6" fill="#D9D3C8"/><rect x="${w * 0.4}" y="144" width="${w * 0.3}" height="18" rx="6" fill="#E6E1D8"/>
    <rect x="${w * 0.4}" y="180" width="${w * 0.36}" height="18" rx="6" fill="#E6E1D8"/>
    ${[0, 1, 2].map((i) => `<rect x="40" y="${f(130 + w * 0.24 + i * 62)}" width="${w - 80}" height="48" rx="8" fill="#fff" stroke="#E1DBD0"/>`).join('')}${pnl}`;
}

function cursor(x, y, down = false) {
  return `<g transform="translate(${f(x)} ${f(y)})">${down ? '<circle cx="0" cy="0" r="18" fill="rgba(40,90,200,.28)"/>' : ''}
    <path d="M0 0 L0 26 L6.5 20 L11 29.6 L15 27.8 L10.6 18.4 L19.4 18.2 Z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></g>`;
}

function arrow(x1, y1, x2, y2, alpha) {
  if (alpha <= 0) return '';
  const a = Math.atan2(y2 - y1, x2 - x1); const h = 24;
  const xe = x1 + (x2 - x1) * alpha; const ye = y1 + (y2 - y1) * alpha;
  return `<g><line x1="${f(x1)}" y1="${f(y1)}" x2="${f(xe - Math.cos(a) * 10)}" y2="${f(ye - Math.sin(a) * 10)}" stroke="${STAR}" stroke-width="10" stroke-linecap="round"/>
    <path d="M${f(xe)},${f(ye)} L${f(xe - h * Math.cos(a - 0.5))},${f(ye - h * Math.sin(a - 0.5))} L${f(xe - h * Math.cos(a + 0.5))},${f(ye - h * Math.sin(a + 0.5))} Z" fill="${STAR}" stroke="${STAR}" stroke-width="6" stroke-linejoin="round"/></g>`;
}

function background(W, H, cam, centre, par = 0.4) {
  // Parallax: the wall moves less than the room.
  const z = 1 + (cam.z - 1) * par; const tx = centre[0] - (centre[0] + (cam.x - centre[0]) * par) * z; const ty = centre[1] - (centre[1] + (cam.y - centre[1]) * par) * z;
  return `<rect x="0" y="0" width="${W}" height="${H}" fill="#F1ECE3"/><g transform="translate(${f(tx)} ${f(ty)}) scale(${f(z)})">
    <circle cx="${W * 0.86}" cy="${H * 0.16}" r="${W * 0.135}" fill="#E8DFD0"/><circle cx="${W * 0.11}" cy="${H * 0.11}" r="${W * 0.078}" fill="#ECE4D6"/>
    <circle cx="${W * 0.5}" cy="${H * 0.05}" r="${W * 0.03}" fill="#ECE4D6"/></g>`;
}

const camTransform = (cam, centre) => `translate(${f(centre[0] - cam.x * cam.z)} ${f(centre[1] - cam.y * cam.z)}) scale(${f(cam.z)})`;

// The room's camera during the zoom into the laptop screen (demoMix 0..1).
function roomCam(s, Lo) {
  const [lx, ly] = Lo.laptopAt; const ls = Lo.laptopScale;
  const scr = [lx + 300 * ls, ly + 235 * ls];
  const k = s.demoMix;
  return { x: s.cam.x + (scr[0] - s.cam.x) * k, y: s.cam.y + (scr[1] - s.cam.y) * k, z: s.cam.z * (1 + 1.6 * k * k) };
}

function roomSvg(s, Lo) {
  const tall = s.layout === 'tall';
  const [W, H] = Lo.size;
  const cam = roomCam(s, Lo);
  const [lx, ly] = Lo.laptopAt; const ls = Lo.laptopScale;
  const sh = s.shopper;
  const [tx, ty, sc] = Lo.shopperAt;
  const shopperG = (clip = '') => `<g ${clip}><g transform="translate(${f(tx + sh.dx)} ${f(ty + sh.dy)}) scale(${sc})">${shopper({ ...sh, pointAt: Lo.pointAt })}</g></g>`;
  const lap = `<g transform="translate(${lx} ${ly}) scale(${ls})">${laptop(s.laptop.mode, { prev: s.laptop.prevMode, k: s.laptop.k, withBase: !tall })}</g>`;
  const desk = `<rect x="-2000" y="${Lo.deskY}" width="${W + 4000}" height="2000" fill="#D9CBB5"/><rect x="-2000" y="${Lo.deskY}" width="${W + 4000}" height="12" fill="#C9B89E"/>`;
  const sf = s.sifty ? siftyAt(s.sifty.pos, s.sifty.pose, s.sifty, 'room') : '';
  const behind = s.sifty?.behind;
  const parts = [];
  if (tall) {
    parts.push(lap, shopperG(), behind ? sf : '', desk, behind ? '' : sf);
  } else {
    parts.push(shopperG(), desk, behind ? sf : '', lap);
    // The pointing hand goes in front of the laptop: redraw what reaches past its left edge.
    parts.push(`<clipPath id="over-laptop"><rect x="${lx - 20}" y="-500" width="${W + 2000}" height="${Lo.deskY + 500}"/></clipPath>${shopperG('clip-path="url(#over-laptop)"')}`);
    if (!behind) parts.push(sf);
  }
  parts.push(privacyOutline(Lo.outline, s.outline, s.lock, s.t, tall ? 36 : 30));
  for (const b of s.bursts.filter((x) => x.view === 'room')) parts.push(burst(b.x, b.y, b.age, b.size));
  return `${background(W, H, cam, Lo.centre)}<g transform="${camTransform(cam, Lo.centre)}">${parts.join('\n')}</g>`
    + signCard(s.card, Lo.cardAt[0], Lo.cardAt[1], tall);
}

// The browser view (demo footage, then the toolbar), in frame coordinates.
function browserBase(s, Lo) {
  const tall = s.layout === 'tall';
  const [W, H] = Lo.size;
  const [x, y, w, h] = Lo.demo.win;
  const off = (tall ? 1100 : 1500) * s.swap;
  const parts = [`<rect x="0" y="0" width="${W}" height="${H}" fill="#F1ECE3"/><circle cx="${W * 0.86}" cy="${H * 0.16}" r="${W * 0.135}" fill="#E8DFD0"/><circle cx="${W * 0.11}" cy="${H * 0.11}" r="${W * 0.078}" fill="#ECE4D6"/>`];
  if (s.swap < 1) {
    parts.push(browserWindow(x - off, y, w, h, `<rect width="${w}" height="${h}" fill="#fff"/>`));
    parts.push(`<text x="${f(x - off + w / 2)}" y="${y + h + 52 + (tall ? 50 : 40)}" font-size="${tall ? 30 : 26}" fill="#6A6458" text-anchor="middle">Synthetic test page: invented product and reviews</text>`);
  }
  if (s.swap > 0) {
    const bx = x + (tall ? 1100 : 1500) - off;
    parts.push(browserWindow(bx, y, w, h, otherShop(w, h, s.toolbar.panel)));
    parts.push(`<rect x="${f(bx + w - 76)}" y="${y + 7}" width="38" height="38" rx="8" fill="none" stroke="#B8B1A5" stroke-width="2" stroke-dasharray="4 4"/>`);
  }
  return parts.join('\n');
}

// What goes above the footage: the arrow, Sifty, sparkles and the cursor.
function browserTop(s, Lo) {
  const tall = s.layout === 'tall';
  const [x, y, w, h] = Lo.demo.win;
  const parts = [];
  const sd = s.siftyDemo;
  if (s.arrow > 0 && sd) {
    const [sx, sy, ss] = sd.pos;
    const [ax1, ay1, ax2, ay2] = tall ? [sx + ss * 0.5, sy - 24, x + w * 0.16, y + h * 0.78 + 52] : [sx + ss + 18, sy + ss * 0.4, x + w * 0.11, y + h * 0.62 + 52];
    parts.push(arrow(ax1, ay1, ax2, ay2, s.arrow));
  }
  if (sd) {
    const pressed = s.toolbar.press ? 0.85 : 1;
    parts.push(siftyAt(sd.pos, { ...sd.pose, squash: sd.pose.squash * pressed }, sd, 'demo'));
  }
  for (const b of s.bursts.filter((q) => q.view === 'demo')) parts.push(burst(b.x, b.y, b.age, b.size));
  if (s.swap > 0.99 && s.toolbar.cursorK > 0) {
    const from = [x + w * 0.5, y + h * 0.6]; const to = [x + w - 57, y + 30];
    const k = s.toolbar.cursorK;
    parts.push(cursor(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, s.toolbar.press > 0));
  }
  return parts.join('\n');
}

function endCardSvg(s, Lo) {
  if (s.endCard <= 0) return '';
  const tall = s.layout === 'tall';
  const [W, H] = Lo.size; const cx = W / 2;
  const cam = s.cam; const hero = Lo.spots.hero;
  const ox = Lo.centre[0] + (hero[0] + hero[2] / 2 - cam.x) * cam.z; const oy = Lo.centre[1] + (hero[1] + hero[2] / 2 - cam.y) * cam.z;
  const r = Math.hypot(W, H) * s.endCard;
  const iconSize = tall ? 360 : 280; const iy = tall ? 380 : 100;
  const ty = iy + iconSize + (tall ? 120 : 92);
  const small = ['Signals are hints, not proof. Wording checks: English only.', 'Amazon pages automatically; other sites when you click.', 'Demo on a synthetic test page (invented product and reviews).', 'Not affiliated with, endorsed by, or sponsored by Amazon or any store.', 'Music: "Carefree" by Kevin MacLeod (incompetech.com), CC BY 4.0.'];
  const fs = tall ? 28 : 25;
  return `<clipPath id="endc"><circle cx="${f(ox)}" cy="${f(oy)}" r="${f(r)}"/></clipPath><g clip-path="url(#endc)"><rect x="0" y="0" width="${W}" height="${H}" fill="${NAVY}"/>
    <g transform="translate(${f(cx - iconSize / 2)} ${iy}) scale(${iconSize / 100})">${sifty({ ...s.endPose, id: 'end' })}</g>
    <text x="${cx}" y="${ty}" font-size="${tall ? 96 : 92}" font-weight="800" fill="#fff" text-anchor="middle">FiveStarSift</text>
    <text x="${cx}" y="${ty + (tall ? 80 : 70)}" font-size="${tall ? 44 : 42}" font-weight="600" fill="${STAR}" text-anchor="middle">Free · open source · runs in your browser</text>
    ${small.map((q, i) => `<text x="${cx}" y="${f(ty + (tall ? 190 : 145) + i * (fs * 1.55))}" font-size="${fs}" fill="#C9D4E5" text-anchor="middle">${esc(q)}</text>`).join('')}</g>`;
}

// Where the demo footage goes inside the browser layer, in layer pixels.
export function demoRect(layout) {
  const [x, y, w, h] = LAYOUTS[layout].demo.win;
  return { left: x, top: y + 52, width: w, height: h };
}

// The browser layer grows out of the laptop screen: map its content rect onto
// the screen's rect in the frame, easing to the identity as demoMix goes 0 → 1.
function browserTransform(s, Lo) {
  const cam = roomCam(s, Lo);
  const [lx, ly] = Lo.laptopAt; const ls = Lo.laptopScale;
  const sx = Lo.centre[0] + (lx - cam.x) * cam.z; const sy = Lo.centre[1] + (ly - cam.y) * cam.z; const sw = 600 * ls * cam.z;
  const r = demoRect(s.layout);
  const e = s.demoMix;
  const s0 = sw / r.width; const sc = s0 + (1 - s0) * e;
  const tx = (sx + (r.left - sx) * e) - r.left * sc; const ty = (sy + (r.top - sy) * e) - r.top * sc;
  return `transform-origin:0 0;transform:translate(${f(tx)}px,${f(ty)}px) scale(${f(sc)});opacity:${f(Math.min(1, e * 3))}`;
}

export function captionHtml(s) {
  const cap = s.caption;
  if (!cap || s.endCard > 0.5 || !cap.words.length) return '';
  const tall = s.layout === 'tall'; const Lo = LAYOUTS[s.layout];
  const colour = cap.who === 'sifty' ? SIFTY_CAPTION : SHOPPER_CAPTION;
  const pop = 0.86 + 0.14 * Math.min(1, cap.age / 0.12);
  const fs = tall ? 76 : 68;
  const outline = '0 0 2px #111,0 0 2px #111,3px 3px 0 #111,-3px 3px 0 #111,3px -3px 0 #111,-3px -3px 0 #111,0 4px 0 #111,0 -4px 0 #111,4px 0 0 #111,-4px 0 0 #111,0 8px 18px rgba(0,0,0,.35)';
  const words = cap.words.map((w, i) => `<span style="display:inline-block;margin:0 .14em;color:${i <= cap.active ? (i === cap.active ? colour : '#fff') : 'rgba(255,255,255,.55)'};transform:scale(${i === cap.active ? 1.08 : 1})">${esc(w)}</span>`).join('');
  const name = cap.who === 'sifty' ? 'FiveStarSift' : 'Shopper';
  return `<div style="position:absolute;left:40px;right:40px;top:${Lo.captionTop}px;text-align:center;font-family:${FONT};transform:scale(${f(pop)});transform-origin:50% 30%">
    <div style="display:inline-block;font-size:${tall ? 26 : 22}px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#111;background:${colour};border-radius:999px;padding:3px 14px;margin-bottom:8px">${name}</div>
    <div style="font-size:${fs}px;line-height:1.12;font-weight:800;text-shadow:${outline}">${words}</div></div>`;
}

export function frameBody(s) {
  const Lo = LAYOUTS[s.layout];
  const [W, H] = Lo.size;
  const svg = (inner) => `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:0;top:0;display:block;font-family:${FONT}">${inner}</svg>`;
  let html = '';
  if (s.demoMix < 1) html += svg(roomSvg(s, Lo));
  if (s.demoMix > 0) {
    const r = demoRect(s.layout); const off = (s.layout === 'tall' ? 1100 : 1500) * s.swap;
    const img = s.demoFrame && s.swap < 1 ? `<img src="${s.demoFrame}" style="position:absolute;left:${f(r.left - off)}px;top:${r.top}px;width:${r.width}px;height:${r.height}px">` : '';
    // The footage sits under the SVG's Sifty/arrow: split the layer into window, image, overlay.
    html += `<div style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;${browserTransform(s, Lo)}">${svg(browserBase(s, Lo))}${img}${svg(browserTop(s, Lo))}</div>`;
  }
  if (s.endCard > 0) html += svg(endCardSvg(s, Lo));
  return html + captionHtml(s);
}

export function stageHtml(layout) {
  const [W, H] = SIZES[layout];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#F1ECE3;position:relative}</style></head><body></body></html>`;
}

export { NAVY, STAR };
