// Content script entry. Runs automatically only on the Amazon product and
// review-list URLs listed in the manifest (see stores.js), i.e. pages you
// opened yourself.
import { start } from './app.js';

export { start };

if (typeof window !== 'undefined' && !window.__FIVESTARSIFT_NO_AUTOSTART__) start();
