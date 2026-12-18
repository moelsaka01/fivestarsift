import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emptyDir } from '../scripts/empty-dir.mjs';

describe('3. build empties dist/ instead of deleting it (Chrome locks the folder on Windows)', () => {
  it('removes everything inside and keeps the folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fss-dist-'));
    mkdirSync(join(dir, 'icons'));
    writeFileSync(join(dir, 'icons', 'a.png'), 'x');
    writeFileSync(join(dir, 'content.js'), 'x');
    const res = emptyDir(dir);
    expect(existsSync(dir)).toBe(true);
    expect(readdirSync(dir)).toEqual([]);
    expect(res.removed.sort()).toEqual(['content.js', 'icons']);
    rmSync(dir, { recursive: true, force: true });
  });

  it('a locked file is reported and left for the build to overwrite, not fatal', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fss-dist-'));
    writeFileSync(join(dir, 'manifest.json'), 'x');
    writeFileSync(join(dir, 'content.js'), 'x');
    const warnings = [];
    const lockedRm = (p, o) => {
      if (p.endsWith('manifest.json')) throw Object.assign(new Error('locked'), { code: 'EPERM' });
      return rmSync(p, o);
    };
    const res = emptyDir(dir, { rm: lockedRm, warn: (m) => warnings.push(m) });
    expect(res.kept).toEqual(['manifest.json']);
    expect(res.removed).toEqual(['content.js']);
    expect(warnings[0]).toMatch(/EPERM/);
    rmSync(dir, { recursive: true, force: true });
  });

  it('creates the folder if it does not exist', () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'fss-')), 'dist');
    emptyDir(dir);
    expect(existsSync(dir)).toBe(true);
  });

  it('the build script never deletes dist/ itself', () => {
    const src = readFileSync('scripts/build.mjs', 'utf8');
    expect(src).not.toMatch(/rmSync\(\s*['"]dist['"]/);
    expect(src).toMatch(/emptyDir\('dist'\)/);
  });
});

describe('4. package-lock.json matches package.json', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  const root = lock.packages[''];

  it('same name, version and licence', () => {
    expect(lock.name).toBe(pkg.name);
    expect(lock.version).toBe(pkg.version);
    expect(root.version).toBe(pkg.version);
    expect(root.license).toBe(pkg.license);
  });

  it('same dependencies and devDependencies', () => {
    expect(root.dependencies || {}).toEqual(pkg.dependencies || {});
    expect(root.devDependencies || {}).toEqual(pkg.devDependencies || {});
  });

  it('runtime dependencies are not marked dev-only', () => {
    for (const name of Object.keys(pkg.dependencies || {})) {
      expect(lock.packages[`node_modules/${name}`].dev).toBeUndefined();
    }
  });
});
