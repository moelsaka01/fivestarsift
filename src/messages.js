// The one message FiveStarSift ever sends: "is Hide on?" / "set Hide to true|false",
// from its own content script (top frame of a tab) to its own background script.
// Nothing else is ever sent or accepted. There is no externally_connectable, no
// onMessageExternal and no window.postMessage, so web pages can't send or read it.
// test/privacy.test.js fails the build if any other message appears.

export const HIDDEN_MESSAGE = 'fivestarsift:hidden';
export const HIDDEN_KEY = 'fivestarsiftHidden';

// { type } asks; { type, hidden: boolean } sets.
export function hiddenMessage(hidden) {
  return hidden === undefined ? { type: HIDDEN_MESSAGE } : { type: HIDDEN_MESSAGE, hidden: hidden === true };
}

export function isHiddenMessage(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || Object.getPrototypeOf(m) !== Object.prototype) return false;
  const keys = Object.keys(m);
  if (m.type !== HIDDEN_MESSAGE) return false;
  if (keys.length === 1) return true;
  return keys.length === 2 && keys.includes('hidden') && typeof m.hidden === 'boolean';
}

// Our own content script, in the top frame of a tab: not another extension, not
// an extension page, not a frame inside a page.
export function isOwnContentScript(sender, ownId) {
  return Boolean(sender && ownId && sender.id === ownId && sender.tab && sender.tab.id != null && sender.frameId === 0);
}

// Background side. Returns a promise of { hidden: boolean }, or null to ignore the message.
// `session` is storage.session: in memory only, cleared when the browser closes.
export function handleHiddenMessage(message, sender, ownId, session) {
  if (!isHiddenMessage(message) || !isOwnContentScript(sender, ownId) || !session) return null;
  if ('hidden' in message) {
    return Promise.resolve(session.set({ [HIDDEN_KEY]: message.hidden })).then(() => ({ hidden: message.hidden }));
  }
  return Promise.resolve(session.get(HIDDEN_KEY)).then((v) => ({ hidden: Boolean(v && v[HIDDEN_KEY] === true) }));
}
