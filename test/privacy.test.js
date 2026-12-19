// Guards the privacy promise: no network, storage only for "Hide" (in memory),
// minimal permissions, and nothing injected into other sites without a click.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from './helpers.js';
import { MATCHES, STORES } from '../src/stores.js';

const NETWORK = /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|RTCPeerConnection|\beval\s*\(|new Function\s*\(|<script[^>]+src=|\.src\s*=\s*['"`]https?:/;
const STORAGE = /\bstorage\.(local|sync|managed)\b|localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open/;
// Extension APIs FiveStarSift must not use anywhere.
const FORBIDDEN_APIS = /\b(chrome|browser|ext)\.(runtime\.sendMessage|runtime\.connect|cookies|tabs|history|webRequest|declarativeNetRequest|downloads|identity)\b|registerContentScripts|insertCSS/;
// Only the background script may inject, and only via scripting.executeScript.
const SCRIPTING = /\bscripting\b/;

function filesIn(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? filesIn(p) : [p];
  });
}
const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');
const stripComments = (s) => s.replace(/^\s*\/\/.*$/gm, '');

describe('no network, no persistent storage', () => {
  it('source code has no network, storage, eval or forbidden extension calls', () => {
    for (const f of filesIn(join(ROOT, 'src'))) {
      const code = stripComments(readFileSync(f, 'utf8'));
      expect(code, f).not.toMatch(NETWORK);
      expect(code, f).not.toMatch(STORAGE);
      expect(code, f).not.toMatch(FORBIDDEN_APIS);
      if (!f.endsWith('background.js')) expect(code, f).not.toMatch(SCRIPTING);
    }
  });

  it('the only storage used is storage.session (in memory, cleared when the browser closes)', () => {
    const src = filesIn(join(ROOT, 'src')).map((f) => stripComments(readFileSync(f, 'utf8'))).join('\n');
    expect(new Set(src.match(/storage\.\w+/g) || [])).toEqual(new Set(['storage.session']));
  });

  for (const dir of ['dist', 'dist-firefox']) {
    it(`the built bundles in ${dir}/ (including third-party code) have none either`, () => {
      for (const f of ['content.js', 'ondemand.js', 'background.js']) {
        const p = join(ROOT, dir, f);
        expect(existsSync(p), `run npm run build and npm run build:firefox first (${dir}/${f})`).toBe(true);
        const code = readFileSync(p, 'utf8');
        expect(code, `${dir}/${f}`).not.toMatch(NETWORK);
        expect(code, `${dir}/${f}`).not.toMatch(STORAGE);
        expect(code, `${dir}/${f}`).not.toMatch(FORBIDDEN_APIS);
      }
    });
  }

  it('the background script uses only these APIs', () => {
    const code = stripComments(read('src', 'background.js')).replace(/from '\.\/ext\.js'/, '');
    const apis = [...new Set(code.match(/\bext\.[\w.]+/g))].sort();
    expect(apis).toEqual([
      'ext.action.onClicked.addListener', 'ext.action.setBadgeText', 'ext.action.setTitle',
      'ext.runtime.onInstalled.addListener', 'ext.runtime.onStartup.addListener',
      'ext.scripting.executeScript', 'ext.storage', 'ext.storage.session',
    ]);
  });
});

describe('3. nothing is injected without a click', () => {
  function loadBackground(dir) {
    const listeners = {};
    const on = (name) => ({ addListener: (fn) => { listeners[name] = fn; } });
    const ext = {
      runtime: { onStartup: on('startup'), onInstalled: on('installed') },
      storage: { session: { setAccessLevel: vi.fn(async () => {}) } },
      action: { onClicked: on('clicked'), setBadgeText: vi.fn(), setTitle: vi.fn() },
      scripting: { executeScript: vi.fn(async () => []) },
    };
    vm.runInNewContext(read(dir, 'background.js'), dir === 'dist' ? { chrome: ext } : { browser: ext, chrome: ext });
    return { ext, listeners };
  }

  for (const dir of ['dist', 'dist-firefox']) {
    it(`${dir}: loading, starting and installing inject nothing; a toolbar click injects into that tab only`, async () => {
      const { ext, listeners } = loadBackground(dir);
      await listeners.startup();
      await listeners.installed();
      expect(ext.scripting.executeScript).not.toHaveBeenCalled();
      await listeners.clicked({ id: 42, url: 'https://example.org/product' });
      expect(ext.scripting.executeScript).toHaveBeenCalledTimes(1);
      expect(ext.scripting.executeScript).toHaveBeenCalledWith({ target: { tabId: 42 }, files: ['ondemand.js'] });
      expect(ext.storage.session.setAccessLevel).toHaveBeenCalledWith({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });
    });
  }

  it('a page that can\'t be scripted (e.g. chrome://) gets a "!" badge, not an error', async () => {
    const { ext, listeners } = loadBackground('dist');
    ext.scripting.executeScript.mockRejectedValueOnce(new Error('Cannot access a chrome:// URL'));
    await listeners.clicked({ id: 7 });
    expect(ext.action.setBadgeText).toHaveBeenCalledWith({ tabId: 7, text: '!' });
  });
});

describe('4. permissions: no "read and change all your data" warning', () => {
  const manifests = {
    chrome: JSON.parse(read('extension', 'manifest.json')),
    'dist (Chrome)': JSON.parse(read('dist', 'manifest.json')),
    'dist-firefox': JSON.parse(read('dist-firefox', 'manifest.json')),
  };
  const ALL_SITES = /<all_urls>|^\*:\/\/\*\/|^https?:\/\/\*\/|:\/\/\*\.[^/]*\/|:\/\/\*\//;

  for (const [name, m] of Object.entries(manifests)) {
    it(`${name}: only storage, activeTab and scripting; no host permissions`, () => {
      expect(m.manifest_version).toBe(3);
      // None of these three shows an install warning on its own: storage (Hide),
      // activeTab (one tab, one click), scripting (needs host access, which is
      // only granted by activeTab's click).
      expect(m.permissions).toEqual(['storage', 'activeTab', 'scripting']);
      expect(m.host_permissions).toBeUndefined();
      expect(m.optional_permissions).toBeUndefined();
      expect(m.optional_host_permissions).toBeUndefined();
      expect(m.web_accessible_resources).toBeUndefined();
      expect(m.externally_connectable).toBeUndefined();
      expect(JSON.stringify(m)).not.toMatch(/<all_urls>/);
    });

    it(`${name}: content script runs automatically only on Amazon product and review pages`, () => {
      expect(m.content_scripts).toHaveLength(1);
      const [cs] = m.content_scripts;
      expect(cs.js).toEqual(['content.js']);
      expect(cs.matches).toEqual(MATCHES);
      cs.matches.forEach((u) => {
        expect(u).not.toMatch(ALL_SITES);
        expect(u).toMatch(/^https:\/\/www\.amazon\.[a-z.]+\/(\*dp\/\*|gp\/product\/\*|\*product-reviews\/\*|portal\/customer-reviews\/\*)$/);
      });
    });
  }

  it('Chrome uses a service worker, Firefox an event page with gecko settings', () => {
    expect(manifests.chrome.background).toEqual({ service_worker: 'background.js' });
    const ff = manifests['dist-firefox'];
    expect(ff.background).toEqual({ scripts: ['background.js'] });
    expect(ff.browser_specific_settings.gecko.id).toMatch(/@/);
    expect(ff.browser_specific_settings.gecko.data_collection_permissions).toEqual({ required: ['none'] });
    expect(ff.browser_specific_settings.gecko_android).toBeDefined();
  });

  it('the committed Chrome manifest is the generated one (run npm run build to refresh)', async () => {
    const { chromeManifest, toJson } = await import('../scripts/manifest.mjs');
    expect(read('extension', 'manifest.json')).toBe(toJson(chromeManifest()));
  });
});

describe('2. every Amazon storefront', () => {
  it('lists the 21 stores, each with product, review-list and portal review pages', () => {
    expect(STORES).toEqual(['amazon.com', 'amazon.co.uk', 'amazon.ca', 'amazon.com.au', 'amazon.in', 'amazon.ae',
      'amazon.sa', 'amazon.eg', 'amazon.de', 'amazon.fr', 'amazon.it', 'amazon.es', 'amazon.nl', 'amazon.se', 'amazon.pl',
      'amazon.com.tr', 'amazon.co.jp', 'amazon.com.mx', 'amazon.com.br', 'amazon.sg', 'amazon.com.be']);
    for (const s of STORES) {
      for (const p of ['/*dp/*', '/gp/product/*', '/*product-reviews/*', '/portal/customer-reviews/*']) {
        expect(MATCHES).toContain(`https://www.${s}${p}`);
      }
    }
  });
});
