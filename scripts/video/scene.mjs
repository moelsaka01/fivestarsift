// One 1920×1080 frame of the "two characters" scenes, as an HTML string.
// The full renderer (scripts/video/render.mjs) calls this per frame from a
// timeline; scripts/video/sample-frames.mjs renders the approval stills.
// System fonts only: no web fonts, no network.
import { sifty, shopper, NAVY, STAR, SHOPPER_CAPTION, SIFTY_CAPTION } from './characters.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The laptop screen: an invented product card, no store name or logo.
function laptopScreen({ highlightGeneric = false } = {}) {
  const reviews = [
    ['★★★★★', 'Great product.', true],
    ['★★★★☆', 'Charges my laptop and phone at the same time; the brick stays warm, not hot.', false],
    ['★★★★★', 'Good product. Recommended.', true],
    ['★★★☆☆', 'Fast for phones, slow for my older tablet.', false],
    ['★★★★★', 'Nice, love it.', true],
  ];
  const cards = reviews.map(([stars, text, generic], i) => {
    const y = 150 + i * 62;
    const hl = highlightGeneric && generic;
    return `<g><rect x="24" y="${y}" width="552" height="52" rx="8" fill="#fff" stroke="${hl ? STAR : '#DCD6CC'}" stroke-width="${hl ? 3 : 1.5}"/>
      <text x="40" y="${y + 21}" font-size="15" fill="#C77700">${stars}</text>
      <text x="40" y="${y + 41}" font-size="16" fill="#2A2A2A">${esc(text.length > 62 ? `${text.slice(0, 60)}…` : text)}</text></g>`;
  }).join('');
  return `<rect x="0" y="0" width="600" height="470" rx="6" fill="#F7F5F1"/>
    <rect x="24" y="22" width="110" height="110" rx="10" fill="#E4E0D8"/>
    <rect x="52" y="48" width="54" height="40" rx="6" fill="#CFC9BE"/><rect x="66" y="88" width="26" height="22" rx="3" fill="#CFC9BE"/>
    <text x="154" y="50" font-size="22" font-weight="700" fill="#222">Example 65W USB-C Charger</text>
    <text x="154" y="84" font-size="24" fill="#C77700">★★★★☆</text>
    <text x="276" y="84" font-size="24" font-weight="700" fill="#222">4.2</text>
    <text x="154" y="114" font-size="15" fill="#6A6458">1,873 ratings · invented example</text>
    ${cards}`;
}

function laptop(opts) {
  return `<g>
    <rect x="-16" y="-16" width="632" height="502" rx="22" fill="#2B2F3A"/>
    <g>${laptopScreen(opts)}</g>
    <path d="M-80,486 L680,486 L720,522 L-120,522 Z" fill="#3A3F4C"/>
    <rect x="230" y="486" width="140" height="10" rx="4" fill="#545A69"/>
  </g>`;
}

// state: { shopper: pose, sifty: pose|null, siftyAt: [x,y,size], caption: {who, text}, laptop: {...} }
export function frameHtml(state, { width = 1920, height = 1080 } = {}) {
  const s = state;
  const [sx, sy, size] = s.siftyAt || [1330, 560, 230];
  const cap = s.caption;
  const capColour = cap && cap.who === 'sifty' ? SIFTY_CAPTION : SHOPPER_CAPTION;
  const capName = cap && cap.who === 'sifty' ? 'FIVESTARSIFT' : 'SHOPPER';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:#F1ECE3}
  svg{display:block;font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif}
  .cap{position:absolute;left:50%;bottom:54px;transform:translateX(-50%);max-width:1500px;padding:18px 34px 22px;border-radius:22px;
    background:rgba(17,24,39,.86);text-align:center;font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif}
  .who{font-size:22px;letter-spacing:.14em;font-weight:700;opacity:.85;margin-bottom:4px}
  .line{font-size:54px;line-height:1.18;font-weight:700}
  </style></head><body>
  <svg width="${width}" height="${height}" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
    <circle cx="1650" cy="170" r="260" fill="#E8DFD0"/>
    <circle cx="210" cy="120" r="150" fill="#ECE4D6"/>
    <rect x="0" y="800" width="1920" height="280" fill="#D9CBB5"/>
    <rect x="0" y="800" width="1920" height="14" fill="#C9B89E"/>
    <g transform="translate(96 254) scale(1.3)">${shopper(s.shopper || {})}</g>
    <g transform="translate(700 300)">${laptop(s.laptop || {})}</g>
    ${s.sifty ? `<g transform="translate(${sx} ${sy}) scale(${size / 100})">${sifty({ ...s.sifty, id: 'sf' })}</g>` : ''}
  </svg>
  ${cap ? `<div class="cap"><div class="who" style="color:${capColour}">${capName}</div><div class="line" style="color:${capColour}">${esc(cap.text)}</div></div>` : ''}
  </body></html>`;
}

export { NAVY, STAR };
