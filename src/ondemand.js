// Injected into the current tab ONLY when you click the FiveStarSift toolbar
// button (background.js, activeTab + scripting). Never injected otherwise.
//   - Amazon page where FiveStarSift is already running: open its panel.
//   - other Amazon storefront page: read it as an Amazon page.
//   - any other site: read the page's schema.org review data, or say there is none.
import { start } from './app.js';
import { isAmazonStore } from './stores.js';

export function onDemand(doc = document, win = window) {
  if (win.__fivestarsiftApp) {
    win.__fivestarsiftApp.open();
    return 'opened';
  }
  const source = isAmazonStore(win.location && win.location.hostname) ? 'amazon' : 'schema';
  start(doc, win, { source, openNow: true });
  return source;
}

if (typeof window !== 'undefined' && !window.__FIVESTARSIFT_NO_AUTOSTART__) onDemand();
