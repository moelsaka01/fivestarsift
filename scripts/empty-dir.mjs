// Empties a folder without deleting the folder itself.
//
// On Windows, Chrome keeps a handle on an unpacked extension's folder while it
// is loaded, so deleting dist/ fails with EPERM. Removing what's inside works.
// A file that can't be removed (still locked) is reported and left in place;
// the build overwrites it anyway.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export function emptyDir(dir, { rm = rmSync, warn = console.warn } = {}) {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return { removed: [], kept: [] };
  }
  const removed = [];
  const kept = [];
  for (const name of readdirSync(dir)) {
    try {
      rm(join(dir, name), { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      removed.push(name);
    } catch (err) {
      kept.push(name);
      warn(`Couldn't remove ${join(dir, name)} (${err.code || err.message}); it will be overwritten.`);
    }
  }
  return { removed, kept };
}
