// Builds the Chrome and Firefox manifests from one description.
//   node scripts/manifest.mjs   rewrites extension/manifest.json (Chrome)
// The build writes dist/manifest.json and dist-firefox/manifest.json.
import { writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MATCHES } from '../src/stores.js';

// One version for both browsers, from package.json.
const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const ICONS = { 16: 'icons/icon16.png', 48: 'icons/icon48.png', 128: 'icons/icon128.png' };

function common() {
  return {
    manifest_version: 3,
    name: 'FiveStarSift',
    version: VERSION,
    description: 'Explains suspicious signals in the reviews you are viewing. Runs locally; sends nothing anywhere.',
    icons: ICONS,
    // storage: remember "Hide" in memory for the session.
    // activeTab + scripting: analyse another site's page ONLY when you click
    // the toolbar button (temporary access to that one tab; no host permissions).
    permissions: ['storage', 'activeTab', 'scripting'],
    action: { default_title: 'FiveStarSift: check the reviews on this page', default_icon: ICONS },
    content_scripts: [{ matches: MATCHES, js: ['content.js'], run_at: 'document_end' }],
  };
}

export function chromeManifest() {
  const m = common();
  return { ...m, background: { service_worker: 'background.js' } };
}

export function firefoxManifest() {
  const m = common();
  return {
    ...m,
    // Firefox runs MV3 background scripts as event pages, not service workers.
    background: { scripts: ['background.js'] },
    browser_specific_settings: {
      gecko: {
        id: 'fivestarsift@extension',
        strict_min_version: '140.0',
        // Firefox's built-in data consent: this extension collects nothing.
        data_collection_permissions: { required: ['none'] },
      },
      gecko_android: { strict_min_version: '142.0' },
    },
  };
}

export const toJson = (m) => `${JSON.stringify(m, null, 2)}\n`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync('extension/manifest.json', toJson(chromeManifest()));
  console.log('Wrote extension/manifest.json');
}
