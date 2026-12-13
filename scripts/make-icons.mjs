// Draws the extension icon (a star over sieve lines) as PNGs with no
// dependencies: tiny rasteriser + zlib. Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const star = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 ? 0.2 : 0.42;
  return [0.5 + r * Math.cos(a), 0.44 + r * Math.sin(a)];
});
function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function colourAt(x, y) {
  const dx = x - 0.5, dy = y - 0.5;
  const inRound = Math.max(Math.abs(dx), Math.abs(dy)) < 0.46 || Math.hypot(Math.abs(dx) - 0.3, Math.abs(dy) - 0.3) < 0.16;
  if (!inRound || Math.abs(dx) > 0.46 || Math.abs(dy) > 0.46) return [0, 0, 0, 0];
  if (inPoly(x, y, star)) return [255, 196, 46, 255];
  if (y > 0.76 && y < 0.86 && Math.abs(dx) < 0.3 && Math.floor((x - 0.2) / 0.075) % 2 === 0) return [255, 255, 255, 230];
  return [31, 58, 95, 255];
}
mkdirSync('extension/icons', { recursive: true });
for (const size of [16, 48, 128]) {
  const buf = Buffer.alloc(size * size * 4);
  const ss = 4;
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const acc = [0, 0, 0, 0];
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const c = colourAt((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size);
      acc[0] += c[0] * c[3]; acc[1] += c[1] * c[3]; acc[2] += c[2] * c[3]; acc[3] += c[3];
    }
    const o = (py * size + px) * 4;
    const a = acc[3] / (ss * ss);
    buf[o] = acc[3] ? acc[0] / acc[3] : 0; buf[o + 1] = acc[3] ? acc[1] / acc[3] : 0; buf[o + 2] = acc[3] ? acc[2] / acc[3] : 0; buf[o + 3] = a;
  }
  writeFileSync(`extension/icons/icon${size}.png`, png(size, buf));
}
console.log('Wrote extension/icons/icon{16,48,128}.png');
