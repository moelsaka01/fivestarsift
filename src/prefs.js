// Remembers that you pressed "Hide" for the rest of the browser session.
//
// The content script doesn't touch storage itself. It asks FiveStarSift's own
// background script with the single message in messages.js, and the background
// keeps one boolean in storage.session: in memory only, never written to disk,
// cleared when the browser closes, and unreadable by the page. (Firefox doesn't
// give content scripts storage.session at all, so this works in both browsers.)
// If the background can't be reached (tests, screenshots), it falls back to page memory.

import { ext } from './ext.js';
import { hiddenMessage, HIDDEN_KEY } from './messages.js';

export { HIDDEN_KEY };

function backgroundChannel() {
  if (!ext || !ext.runtime || typeof ext.runtime.sendMessage !== 'function') return null;
  return (message) => ext.runtime.sendMessage(message);
}

// `send` delivers a hiddenMessage() and resolves to { hidden: boolean }.
export function createPrefs(send = backgroundChannel()) {
  let memory = false;
  return {
    async getHidden() {
      if (!send) return memory;
      try {
        const r = await send(hiddenMessage());
        return r && typeof r.hidden === 'boolean' ? r.hidden : memory;
      } catch {
        return memory;
      }
    },
    async setHidden(value) {
      memory = Boolean(value);
      if (!send) return;
      try {
        await send(hiddenMessage(memory));
      } catch {
        // Background unreachable: the choice still applies to this page.
      }
    },
  };
}
