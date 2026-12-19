// FiveStarSift background script (Chrome service worker / Firefox event page).
// It does two things and nothing else:
//   1. answers the one message in messages.js ("is Hide on?" / "set Hide"), from
//      FiveStarSift's own content script only, keeping that one boolean in
//      storage.session (in memory, cleared when the browser closes);
//   2. when you click the toolbar button, injects ondemand.js into THAT tab.
//      activeTab grants access to that one tab for that one click; there are
//      no host permissions, so nothing is ever injected without a click.
// No network, no other storage, no other messages, nothing external.
import { ext } from './ext.js';
import { handleHiddenMessage } from './messages.js';

ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const reply = handleHiddenMessage(message, sender, ext.runtime.id, ext.storage.session);
  if (!reply) return false; // anything else: ignored, no answer
  reply.then(sendResponse, () => sendResponse({ hidden: null }));
  return true; // answer asynchronously
});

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
