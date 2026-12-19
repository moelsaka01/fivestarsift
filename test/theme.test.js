// The site-adaptive theme: colour parsing, luminance and contrast, contrast
// fixing, fallbacks, reading the page, and re-checking on a light/dark switch.
import { describe, it, expect, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { fixtureHtml } from './helpers.js';
import {
  parseColor, toCss, luminance, contrast, composite, mix, fixContrast, isGreenish, toHsl, rgb, WHITE, BLACK,
  fontStack, clampRadius, deriveTheme, defaultTheme, textPairs, themeCss, themeKey, sampleSite, siteTheme, watchTheme,
  FIXED, DEFAULTS, AA, DARK_BELOW,
} from '../src/theme.js';

const P = (s) => parseColor(s);
const css = (c) => (c ? toCss(c) : null);

describe('colour parsing', () => {
  it.each([
    ['rgb(255, 0, 0)', 'rgb(255, 0, 0)'],
    ['rgba(0, 0, 0, 0.5)', 'rgba(0, 0, 0, 0.5)'],
    ['rgb(10 20 30)', 'rgb(10, 20, 30)'],
    ['rgb(10 20 30 / 25%)', 'rgba(10, 20, 30, 0.25)'],
    ['rgb(100%, 50%, 0%)', 'rgb(255, 128, 0)'],
    ['#fff', 'rgb(255, 255, 255)'],
    ['#0071857f', 'rgba(0, 113, 133, 0.498)'],
    ['#ABCDEF', 'rgb(171, 205, 239)'],
    ['color(srgb 1 0.5 0 / 0.5)', 'rgba(255, 128, 0, 0.5)'],
    ['transparent', 'rgba(0, 0, 0, 0)'],
    ['  White ', 'rgb(255, 255, 255)'],
  ])('%s', (input, out) => expect(css(P(input))).toBe(out));

  it.each(['oklch(0.7 0.1 200)', 'lab(50 20 30)', 'Canvas', 'red', '#12', 'rgb(a, b, c)', '', null, undefined])('ignores what it can\'t read: %s', (input) => {
    expect(P(input)).toBeNull();
  });

  it('only ever emits numbers it computed', () => {
    expect(toCss({ r: 300, g: -5, b: 12.6, a: 1 })).toBe('rgb(255, 0, 13)');
  });
});

describe('luminance and contrast (WCAG 2)', () => {
  it('relative luminance', () => {
    expect(luminance(WHITE)).toBeCloseTo(1, 5);
    expect(luminance(BLACK)).toBe(0);
    expect(luminance(P('#777777'))).toBeCloseTo(0.1845, 3);
  });
  it('contrast ratio', () => {
    expect(contrast(BLACK, WHITE)).toBeCloseTo(21, 5);
    expect(contrast(WHITE, BLACK)).toBeCloseTo(21, 5);
    expect(contrast(P('#767676'), WHITE)).toBeCloseTo(4.54, 2);
    expect(contrast(P('#777777'), P('#777777'))).toBe(1);
  });
  it('compositing and mixing', () => {
    expect(css(composite(P('rgba(0, 0, 0, 0.5)'), WHITE))).toBe('rgb(128, 128, 128)');
    expect(css(mix(BLACK, WHITE, 0.25))).toBe('rgb(64, 64, 64)');
  });
  it('dark mode switches where white text starts to beat black text', () => {
    const below = fromLum(DARK_BELOW - 0.01); const above = fromLum(DARK_BELOW + 0.01);
    expect(contrast(WHITE, below)).toBeGreaterThan(contrast(BLACK, below));
    expect(contrast(BLACK, above)).toBeGreaterThan(contrast(WHITE, above));
  });
});

// A grey with (about) the given luminance.
function fromLum(L) {
  const s = L <= 0.0031308 ? 12.92 * L : 1.055 * L ** (1 / 2.4) - 0.055;
  const v = Math.round(s * 255);
  return rgb(v, v, v);
}

describe('contrast fixing', () => {
  it('keeps a colour that already passes', () => {
    const teal = P('#007185');
    expect(fixContrast(teal, WHITE)).toBe(teal);
  });
  it('darkens a light accent on a light background, keeping its hue', () => {
    const yellow = P('#ffd814');
    const fixed = fixContrast(yellow, WHITE);
    expect(contrast(fixed, WHITE)).toBeGreaterThanOrEqual(AA);
    expect(contrast(fixed, WHITE)).toBeLessThan(5.5); // just far enough
    expect(Math.abs(toHsl(fixed).h - toHsl(yellow).h)).toBeLessThan(6);
  });
  it('lightens dark text on a dark background', () => {
    const fixed = fixContrast(P('#333333'), P('#121417'));
    expect(luminance(fixed)).toBeGreaterThan(luminance(P('#333333')));
    expect(contrast(fixed, P('#121417'))).toBeGreaterThanOrEqual(AA);
  });
  it('must pass on every background given', () => {
    const fixed = fixContrast(P('#6b6b6b'), [WHITE, P('#ececec')]);
    expect(Math.min(contrast(fixed, WHITE), contrast(fixed, P('#ececec')))).toBeGreaterThanOrEqual(AA);
  });
  it('returns null when no lightness can reach the target', () => {
    expect(fixContrast(P('#777777'), [WHITE, BLACK])).toBeNull();
    expect(fixContrast(P('#777777'), WHITE, 22)).toBeNull();
  });
});

describe('never green', () => {
  it.each(['#22aa44', '#067d62', '#2e7d32', '#3cb371'])('treats %s as green', (c) => expect(isGreenish(P(c))).toBe(true));
  it.each(['#007185', '#0b57d0', '#f76707', '#6741d9', '#ffd814', '#777777'])('does not treat %s as green', (c) => expect(isGreenish(P(c))).toBe(false));

  it('a green site accent is replaced by the neutral default accent', () => {
    const t = deriveTheme({ background: WHITE, text: P('#111'), accent: P('#22aa44') });
    expect(isGreenish(t.colors.accent)).toBe(false);
    expect(css(t.colors.accent)).toBe(css(DEFAULTS.light.accent));
  });

  it('no fixed or default colour is green', () => {
    for (const mode of ['light', 'dark']) {
      for (const c of [...Object.values(FIXED[mode]), ...Object.values(DEFAULTS[mode])]) expect(isGreenish(c), toCss(c)).toBe(false);
    }
  });
});

describe('fonts and corners', () => {
  it('re-quotes the site\'s font names and ends with system-ui', () => {
    expect(fontStack('"Amazon Ember", Arial, sans-serif')).toBe('"Amazon Ember", "Arial", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif');
    expect(fontStack('Georgia, Times New Roman, serif')).toBe('"Georgia", "Times New Roman", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif');
  });
  it('drops generic families, so a missing site font falls back to system-ui', () => {
    expect(fontStack('serif')).toBe('system-ui, -apple-system, "Segoe UI", Roboto, sans-serif');
    expect(fontStack('')).toBe(fontStack(null));
  });
  it('drops anything that could break out of the CSS value', () => {
    const out = fontStack('Inter, "x; } .panel { display: none } ", url(https://example.org/f.woff), a/*b*/');
    expect(out).toBe('"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif');
    expect(fontStack('A, B, C, D, E, F, G').match(/"[A-G]"/g)).toHaveLength(5);
  });
  it('caps the corner radius to 4-16px', () => {
    expect([0, 3, 4, 8, 16, 22, 999].map(clampRadius)).toEqual([4, 4, 4, 8, 16, 16, 16]);
    expect(clampRadius(null)).toBe(10);
    expect(clampRadius(NaN)).toBe(10);
  });
});

const allPass = (t) => textPairs(t).every(([, fg, bg]) => contrast(fg, bg) >= AA);
const failures = (t) => textPairs(t).filter(([, fg, bg]) => contrast(fg, bg) < AA).map(([n, fg, bg]) => `${n} ${contrast(fg, bg).toFixed(2)}`);

describe('deriving the panel theme', () => {
  it('a light store: follows its background, text, font, corners and accent', () => {
    const t = deriveTheme({ background: WHITE, text: P('rgb(15, 17, 17)'), font: '"Amazon Ember", Arial, sans-serif', radius: 8, accent: P('rgb(0, 113, 133)') });
    expect(t).toMatchObject({ mode: 'light', source: 'site', radius: 8 });
    expect(css(t.colors.bg)).toBe('rgb(255, 255, 255)');
    expect(css(t.colors.text)).toBe('rgb(15, 17, 17)');
    expect(css(t.colors.accent)).toBe('rgb(0, 113, 133)');
    expect(t.font.startsWith('"Amazon Ember"')).toBe(true);
    expect(allPass(t)).toBe(true);
  });

  it('a dark store: dark mode, fixed amber/red switch to their dark variants', () => {
    const t = deriveTheme({ background: P('#121417'), text: P('#e7e9ea'), accent: P('#8ab4ff'), radius: 12 });
    expect(t.mode).toBe('dark');
    expect(t.fixed).toBe(FIXED.dark);
    expect(luminance(t.colors.bg)).toBeLessThanOrEqual(0.03);
    expect(allPass(t)).toBe(true);
  });

  it('an orange-accent store: the accent is darkened until it passes, not dropped', () => {
    const t = deriveTheme({ background: P('#fffaf4'), text: P('#2d2418'), accent: P('#f76707'), radius: 3 });
    expect(t.source).toBe('site');
    expect(Math.abs(toHsl(t.colors.accent).h - toHsl(P('#f76707')).h)).toBeLessThan(8);
    expect(contrast(t.colors.accent, t.colors.bg)).toBeGreaterThanOrEqual(AA);
    expect(t.radius).toBe(4);
  });

  it('a site text colour that fails is corrected (white text on a light page)', () => {
    const t = deriveTheme({ background: P('#f4f4f4'), text: WHITE });
    expect(contrast(t.colors.text, t.colors.bg)).toBeGreaterThanOrEqual(7);
    expect(allPass(t)).toBe(true);
  });

  it('a mid-grey page is pushed far enough from grey that every pair passes', () => {
    for (const bg of ['#7a7a7a', '#8a8f99', '#3a3f47', '#5c4033']) {
      const t = deriveTheme({ background: P(bg), text: P('#ffffff'), accent: P('#ff00aa') });
      expect(failures(t), bg).toEqual([]);
    }
  });

  it('every text/background pair reaches AA for 300 random sites', () => {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const color = () => rgb(Math.floor(rand() * 256), Math.floor(rand() * 256), Math.floor(rand() * 256));
    for (let i = 0; i < 300; i += 1) {
      const t = deriveTheme({ background: color(), text: color(), accent: rand() < 0.8 ? color() : null, radius: rand() * 30 });
      expect(failures(t), JSON.stringify(t.colors)).toEqual([]);
      expect(isGreenish(t.colors.accent)).toBe(false);
      expect(t.radius).toBeGreaterThanOrEqual(4);
      expect(t.radius).toBeLessThanOrEqual(16);
    }
  });

  it('fixed amber and red: readable on their tints, and icons visible on any panel surface', () => {
    for (const mode of ['light', 'dark']) {
      const f = FIXED[mode];
      expect(contrast(f.amberText, f.amberTint)).toBeGreaterThanOrEqual(AA);
      expect(contrast(f.dangerText, f.dangerTint)).toBeGreaterThanOrEqual(AA);
      expect(contrast(f.markFg, f.markBg)).toBeGreaterThanOrEqual(AA);
      // deriveTheme keeps light surfaces at luminance >= 0.8 and dark ones <= 0.03.
      for (const L of mode === 'light' ? [0.8, 1] : [0, 0.03]) {
        expect(contrast(f.amberIcon, fromLum(L)), `${mode} amber icon on ${L}`).toBeGreaterThanOrEqual(3);
        expect(contrast(f.dangerIcon, fromLum(L)), `${mode} danger icon on ${L}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('fallback to the neutral default theme', () => {
  it('no page background: the default theme, with the reason', () => {
    const t = deriveTheme({});
    expect(t).toMatchObject({ mode: 'light', source: 'default', reason: 'no page background found' });
    expect(deriveTheme({ prefersDark: true }).mode).toBe('dark');
  });

  it('both defaults pass AA', () => {
    for (const mode of ['light', 'dark']) expect(failures(defaultTheme(mode))).toEqual([]);
  });

  it('colours the sampler could not read are simply not used', () => {
    const t = deriveTheme({ background: WHITE, text: P('oklch(0.2 0 0)'), accent: P('Canvas') });
    expect(t.source).toBe('site');
    expect(css(t.colors.text)).toBe(css(DEFAULTS.light.text));
    expect(css(t.colors.accent)).toBe(css(DEFAULTS.light.accent));
  });

  it('if reading the page throws, the panel still gets the default theme', () => {
    const doc = new JSDOM('<p>x</p>').window.document;
    const win = { getComputedStyle: () => { throw new Error('no'); }, matchMedia: () => ({ matches: false }) };
    expect(siteTheme(doc, win)).toMatchObject({ source: 'default', reason: 'could not read the page styles' });
  });
});

describe('the CSS it produces', () => {
  it('holds only computed colours, the radius and re-quoted font names', () => {
    const t = deriveTheme({ background: WHITE, text: BLACK, font: 'Inter, "x; } :host { display: none } "', radius: 8, accent: P('#0b57d0') });
    const out = themeCss(t);
    expect(out).toMatch(/^:host \{ [^{}]+ \}$/);
    expect(out).toContain('--fss-radius: 8px;');
    expect(out).toContain('--fss-font: "Inter", system-ui');
    expect(out).not.toMatch(/url\(|@import|@font-face|display: none/);
    expect(out).toContain('color-scheme: light;');
  });

  it('themeKey changes when the theme does', () => {
    const a = deriveTheme({ background: WHITE });
    const b = deriveTheme({ background: P('#121417') });
    expect(themeKey(a)).toBe(themeKey(deriveTheme({ background: WHITE })));
    expect(themeKey(a)).not.toBe(themeKey(b));
  });
});

describe('reading the page (read-only)', () => {
  // A fake getComputedStyle: element -> style object; anything unlisted is transparent/black.
  function fakeStyles(map) {
    return (el) => ({ backgroundColor: 'rgba(0, 0, 0, 0)', color: 'rgb(0, 0, 0)', fontFamily: 'serif', borderTopLeftRadius: '0px', colorScheme: 'normal', opacity: '1', ...(map.get(el) || {}) });
  }
  const win = { innerWidth: 1000, innerHeight: 800, matchMedia: () => ({ matches: false }) };

  it('walks up past a transparent <body> to <html>', () => {
    const doc = new JSDOM('<html><body><p>x</p></body></html>').window.document;
    const s = sampleSite(doc, win, fakeStyles(new Map([[doc.documentElement, { backgroundColor: 'rgb(241, 236, 228)' }]])));
    expect(css(s.background)).toBe('rgb(241, 236, 228)');
  });

  it('composites a semi-transparent body over the colour beneath it', () => {
    const doc = new JSDOM('<html><body></body></html>').window.document;
    const s = sampleSite(doc, win, fakeStyles(new Map([[doc.body, { backgroundColor: 'rgba(0, 0, 0, 0.5)' }], [doc.documentElement, { backgroundColor: 'rgb(255, 255, 255)' }]])));
    expect(css(s.background)).toBe('rgb(128, 128, 128)');
  });

  it('everything transparent: what is painted over most of the window, skipping the panel', () => {
    const doc = new JSDOM('<html><body><div id="wrap"><p id="mid">x</p></div><fivestarsift-root id="fivestarsift-host"></fivestarsift-root></body></html>').window.document;
    const wrap = doc.getElementById('wrap'); const host = doc.getElementById('fivestarsift-host');
    doc.elementsFromPoint = () => [host, doc.getElementById('mid'), wrap, doc.body, doc.documentElement];
    const s = sampleSite(doc, win, fakeStyles(new Map([[wrap, { backgroundColor: 'rgb(20, 22, 26)' }], [host, { backgroundColor: 'rgb(255, 0, 0)' }]])));
    expect(css(s.background)).toBe('rgb(20, 22, 26)');
    expect(s.backgroundSource).toBe('most of the window');
  });

  it('a dark banner across the middle of a transparent page does not make it dark', () => {
    const doc = new JSDOM('<html><body><div id="banner"></div><div id="content"></div></body></html>').window.document;
    const banner = doc.getElementById('banner'); const content = doc.getElementById('content');
    // The banner covers the middle row of sample points; elsewhere nothing is painted.
    doc.elementsFromPoint = (x, y) => (Math.abs(y - 440) < 1 ? [banner, doc.body, doc.documentElement] : [content, doc.body, doc.documentElement]);
    const s = sampleSite(doc, win, fakeStyles(new Map([[banner, { backgroundColor: 'rgb(19, 25, 33)' }]])));
    expect(css(s.background)).toBe('rgb(255, 255, 255)');
    expect(deriveTheme(s).mode).toBe('light');
  });

  it('a see-through dimmer over the whole window is skipped; opacity counts towards a layer\'s colour', () => {
    const doc = new JSDOM('<html><body><div id="dim"></div><div id="content"></div></body></html>').window.document;
    const dim = doc.getElementById('dim'); const content = doc.getElementById('content');
    doc.elementsFromPoint = () => [dim, content, doc.body, doc.documentElement];
    const map = new Map([[dim, { backgroundColor: 'rgb(0, 0, 0)', opacity: '0.4' }], [content, { backgroundColor: 'rgb(250, 250, 250)' }]]);
    expect(css(sampleSite(doc, win, fakeStyles(map)).background)).toBe('rgb(250, 250, 250)');
    // On <body> itself, a half-transparent black body over a white <html> is mid-grey.
    const doc2 = new JSDOM('<html><body></body></html>').window.document;
    const map2 = new Map([[doc2.body, { backgroundColor: 'rgb(0, 0, 0)', opacity: '0.5' }], [doc2.documentElement, { backgroundColor: 'rgb(255, 255, 255)' }]]);
    expect(css(sampleSite(doc2, win, fakeStyles(map2)).background)).toBe('rgb(128, 128, 128)');
  });

  it('nothing painted at all: the browser canvas, white unless the page opts into dark', () => {
    const doc = new JSDOM('<html><body></body></html>').window.document;
    expect(css(sampleSite(doc, win, fakeStyles(new Map())).background)).toBe('rgb(255, 255, 255)');
    const dark = fakeStyles(new Map([[doc.documentElement, { colorScheme: 'dark' }]]));
    expect(css(sampleSite(doc, win, dark).background)).toBe('rgb(18, 18, 18)');
    // A browser set to dark mode alone doesn't darken a page that hasn't opted in.
    const prefersDark = { ...win, matchMedia: () => ({ matches: true }) };
    expect(css(sampleSite(doc, prefersDark, fakeStyles(new Map())).background)).toBe('rgb(255, 255, 255)');
  });

  it('accent: the most common coloured link colour, ignoring grey links and the panel; else a primary button', () => {
    const doc = new JSDOM(`<html><body>
      <a href="#" class="o">a</a><a href="#" class="o">b</a><a href="#" class="b">c</a><a href="#" class="g">d</a><a href="#" class="g">e</a><a href="#" class="g">f</a>
      <fivestarsift-root id="fivestarsift-host"><a href="#" class="x">p</a><a href="#" class="x">q</a><a href="#" class="x">r</a></fivestarsift-root>
      <button class="btn-primary">Buy</button></body></html>`).window.document;
    const map = new Map();
    doc.querySelectorAll('a.o').forEach((e) => map.set(e, { color: 'rgb(232, 89, 12)' }));
    doc.querySelectorAll('a.b').forEach((e) => map.set(e, { color: 'rgb(11, 87, 208)' }));
    doc.querySelectorAll('a.g').forEach((e) => map.set(e, { color: 'rgb(90, 90, 90)' }));
    doc.querySelectorAll('a.x').forEach((e) => map.set(e, { color: 'rgb(255, 0, 255)' }));
    map.set(doc.querySelector('button'), { backgroundColor: 'rgb(103, 65, 217)', borderTopLeftRadius: '6px' });
    expect(css(sampleSite(doc, win, fakeStyles(map)).accent)).toBe('rgb(232, 89, 12)');
    doc.querySelectorAll('a.o, a.b').forEach((e) => e.remove());
    expect(css(sampleSite(doc, win, fakeStyles(map)).accent)).toBe('rgb(103, 65, 217)');
  });

  it('radius: the median of the buttons and cards, in px only', () => {
    const doc = new JSDOM('<html><body><button></button><button></button><button></button><div class="card"></div></body></html>').window.document;
    const [a, b, c] = doc.querySelectorAll('button');
    const map = new Map([[a, { borderTopLeftRadius: '4px' }], [b, { borderTopLeftRadius: '12px' }], [c, { borderTopLeftRadius: '50%' }], [doc.querySelector('.card'), { borderTopLeftRadius: '8px' }]]);
    expect(sampleSite(doc, win, fakeStyles(map)).radius).toBe(8);
  });

  it.each([
    ['light', 'light', 'rgb(255, 255, 255)', 8],
    ['dark', 'dark', 'rgb(18, 20, 23)', 12],
    ['orange', 'light', 'rgb(255, 250, 244)', 4],
    ['transparent', 'light', 'rgb(241, 236, 228)', 16],
  ])('the synthetic %s store page (real stylesheet cascade in jsdom)', (name, mode, bg, radius) => {
    const dom = new JSDOM(fixtureHtml(`theme-${name}-store.html`));
    const t = siteTheme(dom.window.document, dom.window);
    expect(t).toMatchObject({ mode, source: 'site', radius });
    expect(css(t.colors.bg)).toBe(bg);
    expect(failures(t)).toEqual([]);
  });
});

describe('re-checking when the page switches light/dark', () => {
  it('a class or theme attribute change on <html> or <body>, debounced', async () => {
    const dom = new JSDOM('<html><body></body></html>');
    if (dom.window.document.readyState !== 'complete') await new Promise((r) => dom.window.addEventListener('load', r));
    vi.useFakeTimers();
    const onChange = vi.fn();
    const stop = watchTheme(dom.window.document, dom.window, onChange, { delay: 50 });
    dom.window.document.documentElement.classList.add('dark');
    dom.window.document.body.setAttribute('data-theme', 'dark');
    await Promise.resolve();
    vi.advanceTimersByTime(60);
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
    dom.window.document.documentElement.classList.remove('dark');
    await Promise.resolve();
    vi.advanceTimersByTime(60);
    expect(onChange).toHaveBeenCalledTimes(1); // stopped
    vi.useRealTimers();
  });

  it('the browser\'s light/dark preference changing', () => {
    vi.useFakeTimers();
    let listener = null;
    const dom = new JSDOM('<html><body></body></html>');
    const win = { MutationObserver: dom.window.MutationObserver, matchMedia: () => ({ matches: false, addEventListener: (t, f) => { listener = f; }, removeEventListener: () => {} }), addEventListener: () => {} };
    const onChange = vi.fn();
    watchTheme(dom.window.document, win, onChange, { delay: 10 });
    listener();
    vi.advanceTimersByTime(20);
    expect(onChange).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
