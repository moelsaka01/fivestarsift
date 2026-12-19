// Guards the privacy promise: no network, storage only for "Hide" (in memory),
// minimal permissions, nothing injected into other sites without a click, and
// exactly one internal message (get/set Hide) between FiveStarSift's own scripts.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT } from './helpers.js';
import { MATCHES, STORES } from '../src/stores.js';
import { hiddenMessage, isHiddenMessage, isOwnContentScript, handleHiddenMessage, HIDDEN_MESSAGE, HIDDEN_KEY } from '../src/messages.js';

const NETWORK = /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|RTCPeerConnection|\beval\s*\(|new Function\s*\(|<script[^>]+src=|\.src\s*=\s*['"`]https?:/;
const STORAGE = /\bstorage\.(local|sync|managed)\b|localStorage|sessionStorage|indexedDB|document\.cookie|caches\.open/;
// Extension APIs FiveStarSift must not use anywhere.
const FORBIDDEN_APIS = /\b(chrome|browser|ext)\.(runtime\.connect|cookies|tabs|history|webRequest|declarativeNetRequest|downloads|identity)\b|registerContentScripts|insertCSS/;
// Every other way to send or receive a message: other extensions, native apps,
// tabs, pages, frames, workers. None may appear anywhere.
const OTHER_MESSAGING = /onMessageExternal|onConnectExternal|\bonConnect\b|\bconnect\s*\(|connectNative|sendNativeMessage|tabs\.sendMessage|onUserScriptMessage|\.postMessage\s*\(|BroadcastChannel|MessageChannel|addEventListener\(\s*['"`]message['"`]|\bonmessage\b|externally_connectable/;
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
      expect(code, f).not.toMatch(OTHER_MESSAGING);
      if (!f.endsWith('background.js')) expect(code, f).not.toMatch(SCRIPTING);
    }
  });

  it('the only storage used is storage.session (in memory, cleared when the browser closes), and only by the background script', () => {
    for (const f of filesIn(join(ROOT, 'src'))) {
      const code = stripComments(readFileSync(f, 'utf8'));
      const uses = new Set(code.match(/storage\.\w+/g) || []);
      if (f.endsWith('background.js')) expect(uses, f).toEqual(new Set(['storage.session']));
      else expect(uses, f).toEqual(new Set());
    }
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
        expect(code, `${dir}/${f}`).not.toMatch(OTHER_MESSAGING);
        // One sender (the content side, to the background), one receiver (the background).
        const count = (re) => (code.match(re) || []).length;
        expect(count(/sendMessage\s*\(/g), `${dir}/${f} sendMessage calls`).toBe(f === 'background.js' ? 0 : 1);
        expect(count(/onMessage/g), `${dir}/${f} onMessage`).toBe(f === 'background.js' ? 1 : 0);
      }
    });
  }

  it('the background script uses only these APIs', () => {
    const code = stripComments(read('src', 'background.js')).replace(/from '\.\/ext\.js'/, '');
    const apis = [...new Set(code.match(/\bext\.[\w.]+/g))].sort();
    expect(apis).toEqual([
      'ext.action.onClicked.addListener', 'ext.action.setBadgeText', 'ext.action.setTitle',
      'ext.runtime.id', 'ext.runtime.onMessage.addListener',
      'ext.scripting.executeScript', 'ext.storage.session',
    ]);
  });

  it('the content side uses only runtime.sendMessage, once, and only with hiddenMessage()', () => {
    for (const f of filesIn(join(ROOT, 'src')).filter((x) => !/[\\/](background|ext)\.js$/.test(x))) {
      const code = stripComments(readFileSync(f, 'utf8')).replace(/from '\.\/ext\.js'/g, '');
      const apis = new Set(code.match(/\bext\.[\w.]+/g) || []);
      apis.forEach((a) => expect(['ext.runtime', 'ext.runtime.sendMessage'], `${f}: ${a}`).toContain(a));
      if (!/[\\/]prefs\.js$/.test(f)) {
        expect(code, f).not.toMatch(/sendMessage|onMessage/);
      }
    }
    const prefs = stripComments(read('src', 'prefs.js'));
    // The one call: one argument (no extension id, so it can only reach our own background).
    expect(prefs.match(/sendMessage\([^)]*\)/g)).toEqual(['sendMessage(message)']);
    // Everything passed to that channel is built by hiddenMessage().
    expect(prefs.match(/\bsend\((.*?)\);/g)).toEqual(['send(hiddenMessage());', 'send(hiddenMessage(memory));']);
  });
});

describe('the one message: get/set Hide (a boolean), our own content script to our own background', () => {
  const OWN = 'fivestarsift@extension';
  const own = { id: OWN, tab: { id: 5 }, frameId: 0, url: 'https://www.amazon.ae/dp/X' };

  it('has exactly two forms', () => {
    expect(hiddenMessage()).toEqual({ type: HIDDEN_MESSAGE });
    expect(hiddenMessage(true)).toEqual({ type: HIDDEN_MESSAGE, hidden: true });
    expect(hiddenMessage(false)).toEqual({ type: HIDDEN_MESSAGE, hidden: false });
    expect(hiddenMessage('yes')).toEqual({ type: HIDDEN_MESSAGE, hidden: false });
  });

  const OTHER_MESSAGES = [
    null, undefined, 'fivestarsift:hidden', 42, [], [HIDDEN_MESSAGE],
    {}, { type: 'other' }, { type: HIDDEN_MESSAGE.toUpperCase() }, { hidden: true },
    { type: HIDDEN_MESSAGE, hidden: 'true' }, { type: HIDDEN_MESSAGE, hidden: 1 }, { type: HIDDEN_MESSAGE, hidden: null },
    { type: HIDDEN_MESSAGE, value: true }, { type: HIDDEN_MESSAGE, hidden: true, url: 'https://evil.example' },
    { type: HIDDEN_MESSAGE, key: 'other' }, Object.assign(Object.create({ hidden: true }), { type: HIDDEN_MESSAGE, x: 1 }),
    Object.assign(Object.create(null), { type: HIDDEN_MESSAGE }),
  ];
  const OTHER_SENDERS = [
    undefined, null, {}, { ...own, id: 'another-extension@example' }, { ...own, tab: undefined },
    { ...own, frameId: 3 }, { id: OWN, url: 'moz-extension://x/page.html' }, { ...own, id: undefined },
  ];

  it('accepts only its own message shapes and its own content script', () => {
    [hiddenMessage(), hiddenMessage(true), hiddenMessage(false)].forEach((m) => expect(isHiddenMessage(m)).toBe(true));
    OTHER_MESSAGES.forEach((m) => expect(isHiddenMessage(m), JSON.stringify(m)).toBe(false));
    expect(isOwnContentScript(own, OWN)).toBe(true);
    OTHER_SENDERS.forEach((x) => expect(isOwnContentScript(x, OWN), JSON.stringify(x)).toBe(false));
    expect(isOwnContentScript(own, undefined)).toBe(false);
  });

  it('the handler stores one boolean under one key, and ignores everything else', async () => {
    const data = {};
    const session = { get: vi.fn(async (k) => ({ [k]: data[k] })), set: vi.fn(async (o) => Object.assign(data, o)) };
    for (const m of OTHER_MESSAGES) expect(handleHiddenMessage(m, own, OWN, session)).toBeNull();
    for (const x of OTHER_SENDERS) expect(handleHiddenMessage(hiddenMessage(true), x, OWN, session)).toBeNull();
    expect(session.get).not.toHaveBeenCalled();
    expect(session.set).not.toHaveBeenCalled();
    expect(await handleHiddenMessage(hiddenMessage(), own, OWN, session)).toEqual({ hidden: false });
    expect(await handleHiddenMessage(hiddenMessage(true), own, OWN, session)).toEqual({ hidden: true });
    expect(data).toEqual({ [HIDDEN_KEY]: true });
    expect(await handleHiddenMessage(hiddenMessage(), own, OWN, session)).toEqual({ hidden: true });
  });

  it('the content side sends nothing but hiddenMessage(), with no extension id (so only to our own background)', async () => {
    const sendMessage = vi.fn(async () => ({ hidden: true }));
    vi.stubGlobal('chrome', { runtime: { id: OWN, sendMessage } });
    vi.resetModules();
    try {
      const { createPrefs } = await import('../src/prefs.js');
      const prefs = createPrefs();
      expect(await prefs.getHidden()).toBe(true);
      await prefs.setHidden(false);
      await prefs.setHidden('anything truthy');
      expect(sendMessage.mock.calls).toEqual([[hiddenMessage()], [hiddenMessage(false)], [hiddenMessage(true)]]);
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
});

describe('3. nothing is injected without a click', () => {
  function loadBackground(dir) {
    const listeners = {};
    const on = (name) => ({ addListener: (fn) => { listeners[name] = fn; } });
    const data = {};
    const ext = {
      runtime: { id: 'fivestarsift@extension', onMessage: on('message') },
      storage: { session: { get: vi.fn(async (k) => ({ [k]: data[k] })), set: vi.fn(async (o) => Object.assign(data, o)), data } },
      action: { onClicked: on('clicked'), setBadgeText: vi.fn(), setTitle: vi.fn() },
      scripting: { executeScript: vi.fn(async () => []) },
    };
    const ctx = vm.createContext(dir === 'dist' ? { chrome: ext } : { browser: ext, chrome: ext });
    vm.runInContext(read(dir, 'background.js'), ctx);
    // Browsers deliver a structured clone made in the receiving script's realm.
    const clone = (v) => (v === undefined ? undefined : vm.runInContext(`(${JSON.stringify(v)})`, ctx));
    return { ext, listeners, clone };
  }

  for (const dir of ['dist', 'dist-firefox']) {
    it(`${dir}: loading injects nothing, registers no startup/install work; a toolbar click injects into that tab only`, async () => {
      const { ext, listeners } = loadBackground(dir);
      expect(Object.keys(listeners).sort()).toEqual(['clicked', 'message']);
      expect(ext.scripting.executeScript).not.toHaveBeenCalled();
      await listeners.clicked({ id: 42, url: 'https://example.org/product' });
      expect(ext.scripting.executeScript).toHaveBeenCalledTimes(1);
      expect(ext.scripting.executeScript).toHaveBeenCalledWith({ target: { tabId: 42 }, files: ['ondemand.js'] });
    });

    it(`${dir}: the built background answers only the Hide message from its own content script`, async () => {
      const { ext, listeners, clone } = loadBackground(dir);
      const own = { id: 'fivestarsift@extension', tab: { id: 9 }, frameId: 0 };
      const ask = (m, sender = own) => new Promise((resolve) => {
        const respond = vi.fn((r) => resolve({ kept: true, r }));
        const kept = listeners.message(clone(m), clone(sender), respond);
        if (kept !== true) { expect(respond).not.toHaveBeenCalled(); resolve({ kept, r: undefined }); }
      });
      expect(await ask({ type: 'fivestarsift:hidden', hidden: true })).toEqual({ kept: true, r: { hidden: true } });
      expect(await ask({ type: 'fivestarsift:hidden' })).toEqual({ kept: true, r: { hidden: true } });
      expect(ext.storage.session.data).toEqual({ fivestarsiftHidden: true });
      const setCalls = ext.storage.session.set.mock.calls.length;
      for (const [m, sender] of [
        [{ type: 'other' }], [{ type: 'fivestarsift:hidden', hidden: 'false' }], [{ type: 'fivestarsift:hidden', hidden: false, extra: 1 }],
        ['fivestarsift:hidden'], [null],
        [{ type: 'fivestarsift:hidden', hidden: false }, { ...own, id: 'another@extension' }],
        [{ type: 'fivestarsift:hidden', hidden: false }, { id: 'fivestarsift@extension' }],
        [{ type: 'fivestarsift:hidden', hidden: false }, { ...own, frameId: 2 }],
      ]) {
        expect(await ask(m, sender), JSON.stringify([m, sender])).toEqual({ kept: false, r: undefined });
      }
      expect(ext.storage.session.set.mock.calls.length).toBe(setCalls);
      expect(ext.storage.session.data).toEqual({ fivestarsiftHidden: true });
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
