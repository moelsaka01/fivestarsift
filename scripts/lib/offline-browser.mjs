// Shared by scripts/check-release.mjs and scripts/demo.mjs: Playwright's
// Chromium with an unpacked extension loaded, where every request is answered
// locally. A synthetic test page is served for an Amazon-shaped URL (so the
// content script runs on it) and EVERY other request is aborted, so nothing
// reaches Amazon or any other site. Requests are logged for the caller to check.
import { readFileSync, mkdirSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { inflateRawSync } from 'node:zlib';
import { chromium } from 'playwright';

// Unpacks a .zip (as written by scripts/package.mjs, or any plain zip) into a new temp folder.
export function unzipToTemp(zipFile) {
  const buf = readFileSync(zipFile);
  const dir = mkdtempSync(join(tmpdir(), 'fss-unzip-'));
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd -= 1;
  if (eocd < 0) throw new Error(`${zipFile}: not a zip`);
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i += 1) {
    const method = buf.readUInt16LE(p + 10); const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28); const xlen = buf.readUInt16LE(p + 30); const clen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    if (name.includes('..') || name.startsWith('/')) throw new Error(`unsafe path in zip: ${name}`);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + csize);
    const out = join(dir, name);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, method === 8 ? inflateRawSync(raw) : raw);
  }
  return dir;
}

// pages: { 'https://www.amazon.ae/dp/...': '<html>…' }. Returns { context, page, extensionId, requests, close }.
export async function launchOffline(extensionDir, pages, { width = 1280, height = 800, recordVideo = null, headless = true } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'fss-profile-'));
  const context = await chromium.launchPersistentContext(profile, {
    // Playwright's Chromium (branded Chrome no longer loads unpacked extensions
    // from the command line). FSS_CHROMIUM can point at another Chromium build.
    ...(process.env.FSS_CHROMIUM ? { executablePath: process.env.FSS_CHROMIUM } : { channel: 'chromium' }),
    headless,
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    recordVideo: recordVideo ? { dir: recordVideo, size: { width, height } } : undefined,
    args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`, '--no-first-run', '--disable-sync', '--disable-component-update'],
  });
  const requests = [];
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    const key = url.split('#')[0];
    if (pages[key] != null) {
      requests.push({ url, served: true });
      await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: pages[key] });
    } else {
      requests.push({ url, served: false });
      await route.abort('blockedbyclient');
    }
  });
  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 15000 });
  const extensionId = new URL(worker.url()).host;
  const page = context.pages()[0] || await context.newPage();
  return {
    context, page, extensionId, requests, worker,
    async close() {
      await context.close();
      try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may still hold a file */ }
    },
  };
}

// The panel's shadow root, from the page.
export const shadow = (page) => page.locator('#fivestarsift-host');
