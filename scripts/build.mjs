// Bundles src/content.js into dist/ and copies the manifest and icons.
// Load dist/ in chrome://extensions with "Load unpacked".
import { build } from 'esbuild';
import { cpSync, existsSync, copyFileSync } from 'node:fs';
import { emptyDir } from './empty-dir.mjs';

// Empty dist/ rather than delete it: Chrome locks the folder while the
// unpacked extension is loaded (EPERM on Windows).
emptyDir('dist');
await build({
  entryPoints: ['src/content.js'],
  bundle: true,
  format: 'iife',
  target: 'chrome110',
  outfile: 'dist/content.js',
  legalComments: 'eof',
  logLevel: 'warning',
});
copyFileSync('extension/manifest.json', 'dist/manifest.json');
copyFileSync('extension/background.js', 'dist/background.js');
if (existsSync('extension/icons')) cpSync('extension/icons', 'dist/icons', { recursive: true });
copyFileSync('THIRD_PARTY_NOTICES.md', 'dist/THIRD_PARTY_NOTICES.md');
console.log('Built dist/');
