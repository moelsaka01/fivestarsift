// The extension API object: Firefox provides `browser` (promise-based), Chrome
// provides `chrome` (promise-based in MV3). Firefox also has `chrome`, but
// `browser` is the native one there, so it wins. Null outside an extension.
export const ext = globalThis.browser && globalThis.browser.runtime ? globalThis.browser
  : globalThis.chrome && globalThis.chrome.runtime ? globalThis.chrome
    : null;
