// Genera los iconos PNG de la PWA (trofeo pixel-art propio) sin dependencias.
// Uso: node web/scripts/gen-icons.mjs
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT = new URL("../public/", import.meta.url);
const BG = [0x0d, 0x24, 0x40]; // azul marino
const FG = [0xcc, 0x99, 0x00]; // ámbar RA

// Trofeo 16x16 (mismo dibujo que LogoIcon). "#" = relleno.
const TROPHY = [
  "................",
  "................",
  "...##########...",
  ".##############.",
  ".#.##########.#.",
  ".#.##########.#.",
  ".##############.",
  "..############..",
  "....########....",
  ".....######.....",
  ".......##.......",
  ".......##.......",
  ".....######.....",
  ".....######.....",
  "................",
  "................",
];

function icon(size, { maskable }) {
  const frac = maskable ? 0.5 : 0.64; // maskable: dentro de la zona segura (círculo del 80%)
  const unit = Math.floor((size * frac) / 16);
  const off = Math.round((size - unit * 16) / 2);
  const radius = maskable ? 0 : size * 0.22;
  const px = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const alpha = radius ? coverage(x, y, size, radius) : 1;
      const gx = Math.floor((x - off) / unit);
      const gy = Math.floor((y - off) / unit);
      const on = gx >= 0 && gx < 16 && gy >= 0 && gy < 16 && TROPHY[gy][gx] === "#";
      const [r, g, b] = on ? FG : BG;
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
      px[i + 3] = Math.round(alpha * 255);
    }
  }
  return png(size, px);
}

// Cobertura de la esquina redondeada con 4x4 submuestras (bordes suaves).
function coverage(x, y, size, r) {
  let hits = 0;
  for (let sy = 0; sy < 4; sy++) {
    for (let sx = 0; sx < 4; sx++) {
      const px = x + (sx + 0.5) / 4;
      const py = y + (sy + 0.5) / 4;
      const cx = Math.min(Math.max(px, r), size - r);
      const cy = Math.min(Math.max(py, r), size - r);
      if ((px - cx) ** 2 + (py - cy) ** 2 <= r * r) hits++;
    }
  }
  return hits / 16;
}

function png(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c;
}

const files = {
  "icon-192.png": icon(192, { maskable: false }),
  "icon-512.png": icon(512, { maskable: false }),
  "icon-maskable-512.png": icon(512, { maskable: true }),
  "apple-touch-icon.png": icon(180, { maskable: true }),
};
for (const [name, data] of Object.entries(files)) {
  writeFileSync(new URL(name, OUT), data);
  console.log(`${name} ${data.length} bytes`);
}
