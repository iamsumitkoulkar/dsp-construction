/**
 * Zero-dependency smooth SDF PNG generator for DSP Construction PWA icons (192x192 & 512x512).
 * Renders a bold royal blue gradient badge with an amber construction roof chevron,
 * smooth anti-aliased geometric "DSP" vector letterforms, and an amber base bar.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function sdBox(px, py, x0, y0, x1, y1) {
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5;
  return sdRoundedRect(px, py, cx, cy, (x1 - x0) * 0.5, (y1 - y0) * 0.5, 0);
}

function sdSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function sdRingArcRight(px, py, cx, cy, r, halfThickness) {
  if (px < cx) return Math.min(Math.hypot(px - cx, py - (cy - r)), Math.hypot(px - cx, py - (cy + r))) - halfThickness;
  return Math.abs(Math.hypot(px - cx, py - cy) - r) - halfThickness;
}

function sdRingArcLeft(px, py, cx, cy, r, halfThickness) {
  if (px > cx) return Math.min(Math.hypot(px - cx, py - (cy - r)), Math.hypot(px - cx, py - (cy + r))) - halfThickness;
  return Math.abs(Math.hypot(px - cx, py - cy) - r) - halfThickness;
}

// Smooth vector SDF for bold geometric "D" in local [0..94] x [0..146]
function sdLetterD(px, py) {
  const t = 25;
  const stem = sdBox(px, py, 0, 0, t, 146);
  const topBar = sdBox(px, py, 0, 0, 28, t);
  const botBar = sdBox(px, py, 0, 146 - t, 28, 146);
  // Right semicircular bowl centered at (28, 73), outer radius 73, inner radius 48
  const midR = 73 - t * 0.5;
  const bowl = sdRingArcRight(px, py, 28, 73, midR, t * 0.5);
  return Math.min(stem, topBar, botBar, bowl);
}

// Smooth vector SDF for bold geometric "S" in local [0..94] x [0..146]
function sdLetterS(px, py) {
  const t = 24;
  const ht = t * 0.5;
  const r = 30.5;
  const cx = 47;
  // Upper C-arc opening right (with slight right top cap)
  const topArc = sdRingArcLeft(px, py, 44, 42.5, r, ht);
  const topCap = sdSegment(px, py, 44, ht, 75, ht) - ht;
  const topDrop = sdSegment(px, py, 75, ht, 78, 17) - ht;
  // Lower C-arc opening left
  const botArc = sdRingArcRight(px, py, 50, 103.5, r, ht);
  const botCap = sdSegment(px, py, 19, 146 - ht, 50, 146 - ht) - ht;
  const botRise = sdSegment(px, py, 16, 129, 19, 146 - ht) - ht;
  // Smooth diagonal middle bridge connecting top arc bottom (44,73) -> bottom arc top (50,73)
  const mid = sdSegment(px, py, 44, 73, 50, 73) - ht;
  // Slight right & left shoulder rounding
  const topRightTip = sdSegment(px, py, 44, ht, 70, ht + 3) - ht;
  const botLeftTip = sdSegment(px, py, 24, 146 - ht - 3, 50, 146 - ht) - ht;
  void cx;
  return Math.min(topArc, topCap, topDrop, botArc, botCap, botRise, mid, topRightTip, botLeftTip);
}

// Smooth vector SDF for bold geometric "P" in local [0..92] x [0..146]
function sdLetterP(px, py) {
  const t = 25;
  const ht = t * 0.5;
  const stem = sdBox(px, py, 0, 0, t, 146);
  const topBar = sdBox(px, py, 0, 0, 44, t);
  const midBar = sdBox(px, py, 0, 68, 44, 68 + t);
  const r = 46.5 - ht;
  const bowl = sdRingArcRight(px, py, 44, 46.5, r, ht);
  return Math.min(stem, topBar, midBar, bowl);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function blend(dst, idx, r, g, b, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const inv = 1 - a;
  dst[idx] = Math.round(r * a + dst[idx] * inv);
  dst[idx + 1] = Math.round(g * a + dst[idx + 1] * inv);
  dst[idx + 2] = Math.round(b * a + dst[idx + 2] * inv);
  dst[idx + 3] = Math.round(Math.min(255, a * 255 + dst[idx + 3] * inv));
}

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aa = 512 / size * 0.9;

  // Position "DSP" centered vertically and horizontally in 512x512 canvas
  const dX = 96;
  const sX = 212;
  const pX = 328;
  const textY = 204;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 512;
      const v = ((y + 0.5) / size) * 512;
      const idx = (y * size + x) * 4;

      // Full-bleed royal blue gradient (maskable safe)
      const gradT = (u * 0.6 + v * 0.4) / 512;
      rgba[idx] = Math.round(lerp(37, 26, gradT));
      rgba[idx + 1] = Math.round(lerp(99, 64, gradT));
      rgba[idx + 2] = Math.round(lerp(235, 175, gradT));
      rgba[idx + 3] = 255;

      // Subtle inner architectural border
      const innerD = Math.abs(sdRoundedRect(u, v, 256, 256, 214, 214, 72)) - 2.2;
      if (innerD < aa) {
        const a = Math.max(0, Math.min(1, 0.5 - innerD / (aa * 2))) * 0.16;
        blend(rgba, idx, 255, 255, 255, a);
      }

      // Amber construction roof chevron
      const d1 = sdSegment(u, v, 126, 166, 256, 98);
      const d2 = sdSegment(u, v, 256, 98, 386, 166);
      const chevD = Math.min(d1, d2) - 13;
      if (chevD < aa) {
        const a = Math.max(0, Math.min(1, 0.5 - chevD / (aa * 2)));
        const t = (u - 126) / 260;
        blend(rgba, idx, lerp(245, 251, t), lerp(158, 191, t), lerp(11, 36, t), a);
      }

      // Amber base bar
      const barD = sdRoundedRect(u, v, 256, 392, 152, 9.5, 9.5);
      if (barD < aa) {
        const a = Math.max(0, Math.min(1, 0.5 - barD / (aa * 2)));
        const t = (u - 104) / 304;
        blend(rgba, idx, lerp(245, 251, t), lerp(158, 191, t), lerp(11, 36, t), a);
      }

      // Smooth vector "DSP" letters
      const dD = sdLetterD(u - dX, v - textY);
      const dS = sdLetterS(u - sX, v - textY);
      const dP = sdLetterP(u - pX, v - textY);
      const textD = Math.min(dD, dS, dP);
      if (textD < aa) {
        const a = Math.max(0, Math.min(1, 0.5 - textD / (aa * 2)));
        blend(rgba, idx, 255, 255, 255, a);
      }
    }
  }

  return encodePNG(size, size, rgba);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });

for (const sz of [192, 512]) {
  const filePath = path.join(outDir, `icon-${sz}.png`);
  fs.writeFileSync(filePath, drawIcon(sz));
  console.log(`Generated ${filePath}`);
}
