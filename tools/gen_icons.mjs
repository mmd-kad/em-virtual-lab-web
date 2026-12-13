/**
 * Generate PWA icons + og-image with a tiny pure-Node PNG encoder (no deps).
 * Motif: incident (blue) / reflected (red) / transmitted (cyan) waves at an
 * interface — the lab's subject in one glyph.
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function draw(size, { maskable = false, bg = [15, 20, 32] } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const safe = maskable ? 0.72 : 0.92; // content scale inside the canvas
  const cx = size / 2;
  const cy = size / 2;
  const S = size * safe;
  const interfaceY = cy + S * 0.08;
  const put = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    const na = a / 255;
    rgba[i] = Math.round(r * na + rgba[i] * (1 - na));
    rgba[i + 1] = Math.round(g * na + rgba[i + 1] * (1 - na));
    rgba[i + 2] = Math.round(b * na + rgba[i + 2] * (1 - na));
    rgba[i + 3] = Math.max(rgba[i + 3], a);
  };
  // background with subtle vertical gradient
  for (let y = 0; y < size; y++) {
    const t = y / size;
    const r = Math.round(bg[0] + 8 * t);
    const g = Math.round(bg[1] + 10 * t);
    const b = Math.round(bg[2] + 16 * t);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
  }
  const wave = (x, y, color, width) => {
    // distance-based stroke
    const d = Math.abs(y);
    if (d < width) {
      const a = Math.round(255 * Math.min(1, (width - d) / (width * 0.5)));
      put(x, y, color[0], color[1], color[2], a);
    }
  };
  const lw = Math.max(2, size * 0.028);
  for (let px = 0; px < size; px++) {
    const u = (px - cx) / S; // -0.5..0.5 in safe units
    if (Math.abs(u) > 0.5) continue;
    // incident wave (blue), upper region, travelling toward interface
    const yInc = interfaceY - S * 0.22 - S * 0.10 * Math.sin(2 * Math.PI * (u * 2.2));
    wave(px, Math.round(yInc), [77, 163, 255], lw);
    // reflected wave (red), upper region
    const yRef = interfaceY - S * 0.38 + S * 0.055 * Math.sin(2 * Math.PI * (u * 2.2) + 1.1);
    wave(px, Math.round(yRef), [255, 107, 94], lw * 0.8);
    // transmitted wave (cyan), lower region, shorter wavelength
    const yTra = interfaceY + S * 0.2 + S * 0.07 * Math.sin(2 * Math.PI * (u * 3.4));
    wave(px, Math.round(yTra), [94, 234, 212], lw * 0.9);
  }
  // interface line
  for (let px = Math.round(cx - S * 0.5); px <= Math.round(cx + S * 0.5); px++) {
    for (let d = -Math.ceil(lw / 3); d <= Math.ceil(lw / 3); d++) {
      put(px, Math.round(interfaceY) + d, 232, 236, 244, 230);
    }
  }
  // normal (dashed vertical)
  for (let py = Math.round(cy - S * 0.46); py <= Math.round(cy + S * 0.46); py++) {
    if (Math.floor((py - (cy - S * 0.46)) / (size * 0.035)) % 2 === 0) {
      put(Math.round(cx), py, 148, 163, 184, 160);
    }
  }
  return rgba;
}

const targets = [
  ['icon-192.png', 192, {}],
  ['icon-512.png', 512, {}],
  ['icon-maskable-192.png', 192, { maskable: true }],
  ['icon-maskable-512.png', 512, { maskable: true }],
  ['apple-touch-icon.png', 180, {}],
];
for (const [name, size, opts] of targets) {
  writeFileSync(join(outDir, name), encodePNG(size, size, draw(size, opts)));
  console.log('wrote', name);
}
// og-image (1200x630): same motif, wider
{
  const w = 1200, h = 630;
  const rgba = Buffer.alloc(w * h * 4);
  const sq = draw(630, {});
  // tile the square motif centered on a dark field
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const sx = x - (w - 630) / 2;
      if (sx >= 0 && sx < 630) {
        const j = (y * 630 + sx) * 4;
        rgba[i] = sq[j]; rgba[i + 1] = sq[j + 1]; rgba[i + 2] = sq[j + 2]; rgba[i + 3] = 255;
      } else {
        rgba[i] = 15; rgba[i + 1] = 20; rgba[i + 2] = 32; rgba[i + 3] = 255;
      }
    }
  }
  writeFileSync(join(root, 'public', 'og-image.png'), encodePNG(w, h, rgba));
  console.log('wrote og-image.png');
}