// Zips the built extensions for a GitHub Release:
//   release/fivestarsift-chrome-vX.Y.Z.zip   (from dist/)
//   release/fivestarsift-firefox-vX.Y.Z.zip  (from dist-firefox/)
// with the version from package.json, and prints a sha256 for each.
// Run with `npm run package` (which builds both first).
//
// The zips are reproducible: files in sorted order, fixed timestamps, so the
// same build gives the same sha256. manifest.json sits at the top of each zip.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { deflateRawSync, crc32 } from 'node:zlib';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const OUT = 'release';

function filesIn(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesIn(p) : [p];
  });
}

// DOS date/time for 2026-01-01 00:00:00, used for every entry.
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

function zip(entries) {
  const locals = []; const centrals = []; let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(data, { level: 9 });
    const stored = deflated.length >= data.length;
    const body = stored ? data : deflated;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(stored ? 0 : 8, 8); local.writeUInt16LE(DOS_TIME, 10); local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(stored ? 0 : 8, 10); central.writeUInt16LE(DOS_TIME, 12); central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(body.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, body);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
}

mkdirSync(OUT, { recursive: true });
for (const [browser, dir] of [['chrome', 'dist'], ['firefox', 'dist-firefox']]) {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  if (manifest.version !== version) throw new Error(`${dir}/manifest.json is ${manifest.version}, package.json is ${version}: rebuild first`);
  const entries = filesIn(dir).map((p) => ({ name: relative(dir, p).split('\\').join('/'), data: readFileSync(p) }));
  entries.push({ name: 'LICENSE', data: readFileSync('LICENSE') });
  entries.sort((a, b) => (a.name < b.name ? -1 : 1));
  const file = join(OUT, `fivestarsift-${browser}-v${version}.zip`);
  const buf = zip(entries);
  writeFileSync(file, buf);
  console.log(`${createHash('sha256').update(buf).digest('hex')}  ${file}  (${entries.length} files, ${(buf.length / 1024).toFixed(0)} KB)`);
}
