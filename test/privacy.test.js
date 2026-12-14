// Guards the privacy promise: no network, no storage, minimal permissions.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.js';

const NETWORK_OR_STORAGE = /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|chrome\.(storage|runtime\.sendMessage|cookies|tabs|history)|browser\.storage|localStorage|sessionStorage|indexedDB|document\.cookie|\beval\s*\(|new Function\s*\(|navigator\.sendBeacon|<script[^>]+src=/;

function filesIn(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? filesIn(p) : [p];
  });
}

describe('privacy', () => {
  it('source code has no network, storage or eval calls', () => {
    for (const f of filesIn(join(ROOT, 'src'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(NETWORK_OR_STORAGE);
    }
  });

  it('the built bundle (including third-party code) has none either', () => {
    const bundle = join(ROOT, 'dist', 'content.js');
    expect(existsSync(bundle), 'run npm run build first').toBe(true);
    expect(readFileSync(bundle, 'utf8')).not.toMatch(NETWORK_OR_STORAGE);
  });

  it('manifest asks for no permissions and runs only on Amazon review pages', () => {
    const m = JSON.parse(readFileSync(join(ROOT, 'extension', 'manifest.json'), 'utf8'));
    expect(m.manifest_version).toBe(3);
    expect(m.permissions).toBeUndefined();
    expect(m.host_permissions).toBeUndefined();
    expect(m.optional_permissions).toBeUndefined();
    expect(m.background).toBeUndefined();
    expect(m.web_accessible_resources).toBeUndefined();
    expect(m.externally_connectable).toBeUndefined();
    const matches = m.content_scripts.flatMap((c) => c.matches);
    matches.forEach((u) => expect(u).toMatch(/^https:\/\/www\.amazon\.(com|co\.uk|ca|com\.au|in|ae)\/(\*dp\/\*|gp\/product\/\*|\*product-reviews\/\*)$/));
    m.content_scripts.forEach((c) => expect(c.js).toEqual(['content.js']));
  });
});
