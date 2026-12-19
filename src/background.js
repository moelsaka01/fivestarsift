// FiveStarSift background script (Chrome service worker / Firefox event page).
// It does two things and nothing else:
//   1. lets the Amazon content script use storage.session (in memory, cleared
//      when the browser closes) to remember that you pressed "Hide";
//   2. when you click the toolbar button, injects ondemand.js into THAT tab.
//      activeTab grants access to that one tab for that one click; there are
//      no host permissions, so nothing is ever injected without a click.
// No network, no other storage, no messages.
import { ext } from './ext.js';

function allowContentScript() {
  const session = ext.storage && ext.storage.session;
  // Chrome needs this; Firefox may not support it yet (then Hide lasts for the page only).
  if (session && typeof session.setAccessLevel === 'function') {
    Promise.resolve(session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' })).catch(() => {});
  }
}

allowContentScript();
ext.runtime.onStartup.addListener(allowContentScript);
ext.runtime.onInstalled.addListener(allowContentScript);

ext.action.onClicked.addListener(async (tab) => {
  if (!tab || tab.id == null) return;
  try {
    await ext.scripting.executeScript({ target: { tabId: tab.id }, files: ['ondemand.js'] });
  } catch {
    // Browser pages (chrome://, about:, the extension stores) can't be scripted.
    ext.action.setBadgeText({ tabId: tab.id, text: '!' });
    ext.action.setTitle({ tabId: tab.id, title: "FiveStarSift can't run on this page (browser pages and extension stores are off limits)." });
  }
});
