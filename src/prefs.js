// Remembers that you pressed "Hide" for the rest of the browser session.
//
// Uses chrome.storage.session: Chrome keeps it in memory only, never writes it
// to disk, clears it when Chrome closes, and Amazon's page can't read it (unlike
// the page's own session storage). It holds one boolean and nothing else.
// Where it isn't available (tests, screenshots) it falls back to page memory.

export const HIDDEN_KEY = 'fivestarsiftHidden';

function sessionArea() {
  const c = globalThis.chrome;
  return c && c.storage && c.storage.session ? c.storage.session : null;
}

export function createPrefs(area = sessionArea()) {
  let memory = false;
  return {
    async getHidden() {
      if (!area) return memory;
      try {
        const v = await area.get(HIDDEN_KEY);
        return Boolean(v && v[HIDDEN_KEY]);
      } catch {
        return memory;
      }
    },
    async setHidden(value) {
      memory = Boolean(value);
      if (!area) return;
      try {
        await area.set({ [HIDDEN_KEY]: memory });
      } catch {
        // Session storage unavailable: the choice still applies to this page.
      }
    },
  };
}
