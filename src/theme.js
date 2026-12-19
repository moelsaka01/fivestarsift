// A panel theme that fits the site it's on, without pretending to be the site.
//
// sampleSite() reads a handful of computed styles from the page (locally and
// read-only: nothing is stored or sent): the page background, the main text
// colour, the font-family, a typical button/card corner radius and one accent
// colour from links or primary buttons. deriveTheme() turns that into the
// panel's colours, then checks every text/background pair against WCAG AA
// (4.5:1). A colour that fails has its lightness adjusted; if that still
// isn't enough, the whole theme falls back to a neutral default.
//
// Never themed: the amber used for signals and the red used for "couldn't
// read" (each with a dark-mode variant), and the FiveStarSift mark. Never
// green, and never an accent that is green, so nothing reads as an endorsement.
// The panel always keeps its own mark, border and shadow, so it can't be
// mistaken for the store's own widget. No web fonts: the site's font stack is
// used by name only, followed by system-ui.

export const AA = 4.5;
export const RADIUS_MIN = 4;
export const RADIUS_MAX = 16;
// Below this background luminance white text reads better than black: dark mode.
export const DARK_BELOW = 0.18;

// ---------------------------------------------------------------------------
// Colours: { r, g, b, a } with r/g/b 0-255 and a 0-1.

const NAMED = { transparent: [0, 0, 0, 0], white: [255, 255, 255, 1], black: [0, 0, 0, 1] };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function channel(s, scale) {
  const t = String(s).trim();
  if (t.endsWith('%')) return clamp(parseFloat(t) / 100 * scale, 0, scale);
  return clamp(parseFloat(t), 0, scale);
}
function alpha(s) {
  if (s === undefined || s === null || s === '') return 1;
  const t = String(s).trim();
  return clamp(t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t), 0, 1);
}

// Parses what getComputedStyle returns for colours: rgb()/rgba() in comma or
// space syntax, #hex, color(srgb ...), and transparent/white/black. Anything
// else (oklch(), lab(), system colours) returns null and is ignored.
export function parseColor(input) {
  if (input == null) return null;
  const s = String(input).trim().toLowerCase();
  if (NAMED[s]) { const [r, g, b, a] = NAMED[s]; return { r, g, b, a }; }
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? Math.round(n(6) / 255 * 1000) / 1000 : 1 };
  }
  m = s.match(/^rgba?\(\s*([^)]*)\)$/);
  if (m) {
    const parts = m[1].includes(',') ? m[1].split(',') : m[1].replace(/\s*\/\s*/, ' / ').split(/\s+/).filter((p) => p && p !== '/');
    if (parts.length < 3 || parts.slice(0, 3).some((p) => Number.isNaN(parseFloat(p)))) return null;
    const a = alpha(parts[3]);
    if (Number.isNaN(a)) return null;
    return { r: Math.round(channel(parts[0], 255)), g: Math.round(channel(parts[1], 255)), b: Math.round(channel(parts[2], 255)), a };
  }
  m = s.match(/^color\(\s*srgb\s+([^)]*)\)$/);
  if (m) {
    const [rgb, a] = m[1].split('/');
    const p = rgb.trim().split(/\s+/).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v)));
    if (p.length < 3 || p.some(Number.isNaN)) return null;
    return { r: Math.round(clamp(p[0], 0, 1) * 255), g: Math.round(clamp(p[1], 0, 1) * 255), b: Math.round(clamp(p[2], 0, 1) * 255), a: alpha(a) };
  }
  return null;
}

export const rgb = (r, g, b) => ({ r, g, b, a: 1 });
export const WHITE = rgb(255, 255, 255);
export const BLACK = rgb(0, 0, 0);

// Always emits numbers we computed ourselves, never text from the page.
export function toCss(c) {
  const [r, g, b] = [c.r, c.g, c.b].map((v) => Math.round(clamp(v, 0, 255)));
  return c.a === undefined || c.a >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Math.round(c.a * 1000) / 1000})`;
}

// WCAG 2 relative luminance and contrast ratio.
export function luminance(c) {
  const lin = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}
export function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

// `top` painted over the opaque `bottom`.
export function composite(top, bottom) {
  const a = top.a === undefined ? 1 : top.a;
  return rgb(top.r * a + bottom.r * (1 - a), top.g * a + bottom.g * (1 - a), top.b * a + bottom.b * (1 - a));
}
// t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  return rgb(Math.round(a.r + (b.r - a.r) * t), Math.round(a.g + (b.g - a.g) * t), Math.round(a.b + (b.b - a.b) * t));
}

export function toHsl({ r, g, b }) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B); const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === R) h = (G - B) / d + (G < B ? 6 : 0);
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  return { h: h * 60, s, l };
}
export function fromHsl({ h, s, l }) {
  if (s === 0) { const v = Math.round(l * 255); return rgb(v, v, v); }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  const hh = h / 360;
  return rgb(Math.round(f(hh + 1 / 3) * 255), Math.round(f(hh) * 255), Math.round(f(hh - 1 / 3) * 255));
}

const minContrast = (fg, bgs) => Math.min(...bgs.map((b) => contrast(fg, b)));

// Returns `fg` if it reaches `ratio` against every background in `bgs`,
// otherwise the same hue with its lightness moved away from the backgrounds
// (darker on light backgrounds, lighter on dark ones) just far enough.
// Null if no lightness reaches it.
export function fixContrast(fg, bgs, ratio = AA) {
  const list = Array.isArray(bgs) ? bgs : [bgs];
  if (minContrast(fg, list) >= ratio) return fg;
  const lightBg = list.every((b) => luminance(b) >= DARK_BELOW);
  const hsl = toHsl(fg);
  for (let i = 1; i <= 100; i += 1) {
    const l = lightBg ? hsl.l - i / 100 : hsl.l + i / 100;
    if (l < 0 || l > 1) break;
    const c = fromHsl({ ...hsl, l });
    if (minContrast(c, list) >= ratio) return c;
  }
  return null;
}

// Green (and green-leaning teal) accents could read as "good" / "safe".
export function isGreenish(c) {
  const { h, s, l } = toHsl(c);
  return s >= 0.2 && l > 0.08 && l < 0.92 && h >= 75 && h <= 170;
}
const isChromatic = (c) => { const { s, l } = toHsl(c); return s >= 0.3 && l >= 0.12 && l <= 0.88; };

// ---------------------------------------------------------------------------
// Fixed colours (never sampled). Text colours are only ever used on their own
// tint, so their contrast doesn't depend on the site; icons need 3:1 on the
// panel surface, which the surface limits in deriveTheme guarantee.
export const FIXED = {
  light: {
    amberText: rgb(122, 65, 0), amberTint: rgb(255, 243, 220), amberIcon: rgb(184, 110, 0), amberEdge: rgb(230, 180, 90),
    dangerText: rgb(163, 32, 32), dangerTint: rgb(253, 236, 236), dangerIcon: rgb(196, 43, 43), dangerEdge: rgb(230, 150, 150),
    markBg: rgb(61, 79, 124), markFg: rgb(255, 255, 255),
  },
  dark: {
    amberText: rgb(255, 199, 102), amberTint: rgb(59, 42, 14), amberIcon: rgb(240, 168, 48), amberEdge: rgb(130, 92, 30),
    dangerText: rgb(255, 155, 155), dangerTint: rgb(61, 23, 23), dangerIcon: rgb(255, 110, 110), dangerEdge: rgb(140, 60, 60),
    markBg: rgb(169, 184, 232), markFg: rgb(24, 28, 40),
  },
};

const FONT_FALLBACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const DEFAULTS = {
  light: { bg: rgb(255, 255, 255), bg2: rgb(245, 246, 247), text: rgb(29, 35, 39), muted: rgb(80, 87, 94), border: rgb(201, 205, 210), accent: rgb(34, 113, 177) },
  dark: { bg: rgb(30, 33, 37), bg2: rgb(42, 46, 51), text: rgb(236, 238, 240), muted: rgb(167, 170, 173), border: rgb(84, 90, 97), accent: rgb(138, 180, 248) },
};
const DEFAULT_RADIUS = 10;

const GENERIC_FAMILIES = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif',
  'ui-monospace', 'ui-rounded', 'math', 'emoji', 'fangsong', '-apple-system', 'blinkmacsystemfont', 'inherit', 'initial', 'unset']);

// The site's font names, re-quoted by us, then system-ui. Generic families
// are dropped so a missing site font falls back to system-ui, not to serif.
export function fontStack(fontFamily) {
  const names = [];
  for (const raw of String(fontFamily || '').split(',')) {
    const name = raw.trim().replace(/^["']|["']$/g, '').trim();
    if (!name || GENERIC_FAMILIES.has(name.toLowerCase())) continue;
    if (!/^[A-Za-z0-9 _.-]{1,60}$/.test(name)) continue;
    if (!names.includes(name)) names.push(name);
    if (names.length === 5) break;
  }
  return [...names.map((n) => `"${n}"`), FONT_FALLBACK].join(', ');
}

export function clampRadius(px) {
  if (px == null || Number.isNaN(px)) return DEFAULT_RADIUS;
  return Math.round(clamp(px, RADIUS_MIN, RADIUS_MAX));
}

function defaultTheme(mode, reason, sample = {}) {
  return finish(mode, { ...DEFAULTS[mode] }, sample.radius == null ? DEFAULT_RADIUS : clampRadius(sample.radius), FONT_FALLBACK, 'default', reason);
}

function finish(mode, c, radius, font, source, reason) {
  return { mode, source, reason: reason || null, radius, font, colors: c, fixed: FIXED[mode] };
}

// Every text/background pair the panel uses, for the AA check (and tests).
export function textPairs(theme) {
  const { colors: c, fixed: f } = theme;
  return [
    ['text on panel', c.text, c.bg], ['text on tiles', c.text, c.bg2],
    ['muted on panel', c.muted, c.bg], ['muted on tiles', c.muted, c.bg2],
    ['accent on panel', c.accent, c.bg], ['accent on tiles', c.accent, c.bg2],
    ['amber text on amber tint', f.amberText, f.amberTint], ['danger text on danger tint', f.dangerText, f.dangerTint],
    ['mark', f.markFg, f.markBg],
  ];
}

// sample: { background, text, accent: colours or null; font: string or null; radius: px or null }
export function deriveTheme(sample = {}) {
  const page = sample.background;
  if (!page) return defaultTheme(sample.prefersDark ? 'dark' : 'light', 'no page background found', sample);
  const mode = luminance(page) < DARK_BELOW ? 'dark' : 'light';
  // The panel surface follows the page, pushed far enough towards white (or
  // black) that the fixed amber and red stay readable on it.
  let bg = page;
  for (let i = 0; i < 40 && (mode === 'light' ? luminance(bg) < 0.8 : luminance(bg) > 0.03); i += 1) bg = mix(bg, mode === 'light' ? WHITE : BLACK, 0.1);
  if (mode === 'dark' && luminance(bg) < 0.006) bg = mix(bg, WHITE, 0.07); // lift pure black a little
  const bg2 = mode === 'light' ? mix(bg, BLACK, 0.035) : mix(bg, WHITE, 0.07);
  const surfaces = [bg, bg2];

  // A site text colour that already passes is kept; one that has to be
  // corrected goes to 7:1 where it can, so secondary text has room below it.
  const sampledText = sample.text ? composite(sample.text, page) : DEFAULTS[mode].text;
  const text = minContrast(sampledText, surfaces) >= AA ? sampledText : fixContrast(sampledText, surfaces, 7) || fixContrast(sampledText, surfaces);
  if (!text) return defaultTheme(mode, 'text colour could not reach AA', sample);
  const muted = fixContrast(mix(text, bg, 0.38), surfaces);
  if (!muted) return defaultTheme(mode, 'secondary text could not reach AA', sample);
  let border = mix(text, bg, 0.7);
  for (let i = 0; i < 10 && contrast(border, bg) < 1.8; i += 1) border = mix(border, text, 0.15);

  let accent = null;
  if (sample.accent && !isGreenish(sample.accent)) accent = fixContrast(composite(sample.accent, bg), surfaces);
  if (!accent) accent = fixContrast(DEFAULTS[mode].accent, surfaces);
  if (!accent) return defaultTheme(mode, 'accent could not reach AA', sample);

  const theme = finish(mode, { bg, bg2, text, muted, border, accent }, clampRadius(sample.radius), fontStack(sample.font), 'site');
  const failing = textPairs(theme).filter(([, fg, b]) => contrast(fg, b) < AA);
  return failing.length ? defaultTheme(mode, `${failing[0][0]} below AA`, sample) : theme;
}

// The CSS custom properties for the panel. Only numbers we computed and the
// re-quoted font names go in, so nothing from the page can inject CSS.
export function themeCss(theme) {
  const { colors: c, fixed: f } = theme;
  const v = {
    bg: c.bg, bg2: c.bg2, text: c.text, muted: c.muted, border: c.border, accent: c.accent,
    'amber-text': f.amberText, 'amber-tint': f.amberTint, 'amber-icon': f.amberIcon, 'amber-edge': f.amberEdge,
    'danger-text': f.dangerText, 'danger-tint': f.dangerTint, 'danger-icon': f.dangerIcon, 'danger-edge': f.dangerEdge,
    'mark-bg': f.markBg, 'mark-fg': f.markFg,
  };
  const props = Object.entries(v).map(([k, col]) => `--fss-${k}: ${toCss(col)};`);
  props.push(`--fss-radius: ${theme.radius}px;`, `--fss-font: ${theme.font};`,
    `--fss-shadow: ${theme.mode === 'dark' ? '0 8px 28px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06)' : '0 8px 28px rgba(0, 0, 0, 0.16), 0 1px 3px rgba(0, 0, 0, 0.08)'};`,
    `color-scheme: ${theme.mode};`);
  return `:host { ${props.join(' ')} }`;
}

// A short key, to tell whether a re-check changed anything.
export const themeKey = (t) => `${t.mode}|${t.source}|${t.radius}|${t.font}|${Object.values(t.colors).map(toCss).join('|')}`;

// ---------------------------------------------------------------------------
// Reading the page (read-only).

const isOurs = (el) => Boolean(el && el.closest && el.closest('#fivestarsift-host'));

// The first opaque background walking up from `start`, with any
// semi-transparent layers on the way composited over it. Null if everything
// up to <html> is transparent.
// CSS opacity of one element (1 when unset or unreadable).
function opacityOf(st) {
  const o = parseFloat(st && st.opacity);
  return Number.isFinite(o) ? Math.min(1, Math.max(0, o)) : 1;
}

function backgroundFrom(start, style) {
  const layers = [];
  for (let el = start; el && el.nodeType === 1; el = el.parentElement) {
    const st = style(el);
    const raw = parseColor(st.backgroundColor);
    const c = raw && { ...raw, a: raw.a * opacityOf(st) };
    if (!c || c.a < 0.02) continue;
    if (c.a >= 0.98) return layers.reduceRight((under, top) => composite(top, under), rgb(c.r, c.g, c.b));
    layers.push(c);
  }
  return layers.length ? layers.reduceRight((under, top) => composite(top, under), WHITE) : null;
}

function mostCommon(colors) {
  const counts = new Map();
  for (const c of colors) { const k = toCss(c); counts.set(k, { c, n: (counts.get(k) || { n: 0 }).n + 1 }); }
  return [...counts.values()].sort((a, b) => b.n - a.n)[0]?.c || null;
}

const RADIUS_SELECTOR = 'button, input[type="submit"], input[type="button"], [role="button"], .a-button, .btn, [class*="card"], [class*="Card"]';
const PRIMARY_SELECTOR = '.a-button-primary, #add-to-cart-button, .btn-primary, [class*="primary"], button[type="submit"], input[type="submit"]';

export function sampleSite(doc = document, win = window, getStyle = null) {
  const style = getStyle || ((el) => win.getComputedStyle(el));
  const sample = { background: null, text: null, font: null, radius: null, accent: null, prefersDark: false };
  try { sample.prefersDark = Boolean(win.matchMedia && win.matchMedia('(prefers-color-scheme: dark)').matches); } catch { /* no matchMedia */ }
  const body = doc.body || doc.documentElement;

  // Background: <body>, then up to <html>. If both are transparent, look at
  // what is painted at nine points spread over the window (skipping the panel
  // itself) and take the most common, so a dark header or banner at one spot
  // doesn't decide it. Where nothing is painted, the browser's canvas shows:
  // white unless the page opts into dark mode with color-scheme (a browser set
  // to dark mode alone doesn't darken a page that hasn't opted in).
  const scheme = String(style(doc.documentElement).colorScheme || '').toLowerCase();
  const canvas = /\bdark\b/.test(scheme) && (!/\blight\b/.test(scheme) || sample.prefersDark) ? rgb(18, 18, 18) : WHITE;
  sample.background = backgroundFrom(body, style);
  sample.backgroundSource = sample.background ? 'page' : null;
  if (!sample.background && typeof doc.elementsFromPoint === 'function') {
    const w = win.innerWidth || 0; const h = win.innerHeight || 0;
    const seen = [];
    for (const fy of [0.3, 0.55, 0.8]) {
      for (const fx of [0.25, 0.5, 0.75]) {
        // Skip see-through layers such as a dimmed modal backdrop: they tint
        // the page, they aren't its surface.
        const under = (doc.elementsFromPoint(w * fx, h * fy) || [])
          .find((e) => !isOurs(e) && e !== doc.documentElement && opacityOf(style(e)) >= 0.98);
        seen.push((under && backgroundFrom(under, style)) || canvas);
      }
    }
    sample.background = mostCommon(seen);
    sample.backgroundSource = 'most of the window';
  }
  if (!sample.background) {
    sample.background = canvas;
    sample.backgroundSource = 'browser canvas';
  }

  const bs = style(body);
  const text = parseColor(bs.color);
  if (text && text.a > 0) sample.text = text;
  sample.font = bs.fontFamily || null;

  const radii = Array.from(doc.querySelectorAll(RADIUS_SELECTOR)).filter((e) => !isOurs(e)).slice(0, 60)
    .map((e) => style(e).borderTopLeftRadius).filter((r) => /^\d+(\.\d+)?px$/.test(String(r).trim())).map((r) => parseFloat(r))
    .sort((a, b) => a - b);
  if (radii.length) sample.radius = radii[Math.floor(radii.length / 2)];

  // Accent: the most common coloured link colour, else a primary button's background.
  const links = Array.from(doc.querySelectorAll('a[href]')).filter((e) => !isOurs(e)).slice(0, 300)
    .map((e) => parseColor(style(e).color)).filter((c) => c && c.a > 0.5 && isChromatic(c));
  sample.accent = mostCommon(links);
  if (!sample.accent) {
    const buttons = Array.from(doc.querySelectorAll(PRIMARY_SELECTOR)).filter((e) => !isOurs(e)).slice(0, 40)
      .map((e) => parseColor(style(e).backgroundColor)).filter((c) => c && c.a > 0.5 && isChromatic(c));
    sample.accent = mostCommon(buttons);
  }
  return sample;
}

export function siteTheme(doc = document, win = window) {
  try {
    return deriveTheme(sampleSite(doc, win));
  } catch {
    return defaultTheme('light', 'could not read the page styles');
  }
}

export { defaultTheme };

// Calls onChange (debounced) when the page may have switched between light
// and dark: the OS/browser preference changes, the page finishes loading its
// styles, or <html>/<body> change class, style or a theme attribute.
export function watchTheme(doc, win, onChange, { delay = 200 } = {}) {
  let timer = null;
  const recheck = () => { clearTimeout(timer); timer = setTimeout(onChange, delay); };
  let mq = null;
  try { mq = win.matchMedia ? win.matchMedia('(prefers-color-scheme: dark)') : null; } catch { mq = null; }
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', recheck); else if (mq.addListener) mq.addListener(recheck); }
  let mo = null;
  if (typeof win.MutationObserver === 'function') {
    mo = new win.MutationObserver(recheck);
    const opts = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode', 'data-color-scheme', 'data-bs-theme', 'data-mode', 'theme'] };
    mo.observe(doc.documentElement, opts);
    if (doc.body) mo.observe(doc.body, opts);
  }
  if (doc.readyState !== 'complete') win.addEventListener('load', recheck, { once: true });
  return () => {
    clearTimeout(timer);
    if (mo) mo.disconnect();
    if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', recheck); else if (mq.removeListener) mq.removeListener(recheck); }
  };
}
