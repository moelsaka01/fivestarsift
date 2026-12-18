// Bundles src/content.js into dist/ and copies the manifest and icons.
// Load dist/ in chrome://extensions with "Load unpacked".
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, existsSync, copyFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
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
