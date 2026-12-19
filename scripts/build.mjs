// Builds the extension from src/.
//   node scripts/build.mjs            -> dist/          (Chrome, Edge, Brave, Opera)
//   node scripts/build.mjs firefox    -> dist-firefox/  (Firefox desktop and Android)
// Same source and bundles for both; only the manifest differs (scripts/manifest.mjs).
// Load dist/ in chrome://extensions with "Load unpacked"; load
// dist-firefox/manifest.json in Firefox's about:debugging.
import { build } from 'esbuild';
import { cpSync, existsSync, copyFileSync, writeFileSync } from 'node:fs';
import { emptyDir } from './empty-dir.mjs';
import { chromeManifest, firefoxManifest, toJson } from './manifest.mjs';

const target = process.argv[2] === 'firefox' ? 'firefox' : 'chrome';
const out = target === 'firefox' ? 'dist-firefox' : 'dist';

// Empty the folder rather than delete it: the browser locks it while the
// unpacked extension is loaded (EPERM on Windows).
emptyDir(out);
for (const entry of ['content', 'ondemand', 'background']) {
  await build({
    entryPoints: [`src/${entry}.js`],
    bundle: true,
    format: 'iife',
    target: ['chrome110', 'firefox128'],
    outfile: `${out}/${entry}.js`,
    legalComments: 'eof',
    logLevel: 'warning',
  });
}
writeFileSync(`${out}/manifest.json`, toJson(target === 'firefox' ? firefoxManifest() : chromeManifest()));
if (existsSync('extension/icons')) cpSync('extension/icons', `${out}/icons`, { recursive: true });
copyFileSync('THIRD_PARTY_NOTICES.md', `${out}/THIRD_PARTY_NOTICES.md`);
console.log(`Built ${out}/`);
