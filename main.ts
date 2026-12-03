// Show Your AgentQuest Badge — entry program.
//
// Takes the entrant's real AgentQuest profile screenshot (pre-scaled raw RGB,
// produced locally from the genuine phone screenshot) and writes one image to
// /output/entry.png: the profile centred on a square canvas with the approved
// first-check-in line drawn into a band at the bottom.
//
// The base pixels are the user's real profile. Nothing here redraws or fakes
// the profile: only the line band is drawn by this program.
import { readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const LINE =
  "First check-in done: badge claimed, streak at 1. One tap a day, that's the whole habit.";

// Pre-scaled profile crop (real screenshot pixels): 621 x 884 RGB.
const IMG_W = 621;
const IMG_H = 884;
const CANVAS = 1024;
const BAND_Y = 884; // image area is rows 0..883, line band is 884..1023
const BG = [11, 17, 41]; // profile navy, sampled from the screenshot
const INK = [255, 255, 255];
const TEAL = [45, 212, 191];

// 5x7 bitmap glyphs, one row per number, bit 4 = leftmost pixel.
const GLYPHS: Record<string, number[]> = {
  " ": [0, 0, 0, 0, 0, 0, 0],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  ",": [0, 0, 0, 0, 0x04, 0x04, 0x08],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ":": [0, 0x04, 0, 0, 0, 0x04, 0],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  F: [0x1f, 0x10, 0x1e, 0x10, 0x10, 0x10, 0x10],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  a: [0, 0, 0x0e, 0x01, 0x0f, 0x11, 0x0f],
  b: [0x10, 0x10, 0x16, 0x19, 0x11, 0x11, 0x1e],
  c: [0, 0, 0x0e, 0x11, 0x10, 0x11, 0x0e],
  d: [0x01, 0x01, 0x0d, 0x13, 0x11, 0x11, 0x0f],
  e: [0, 0, 0x0e, 0x11, 0x1f, 0x10, 0x0e],
  g: [0, 0x0f, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  h: [0x10, 0x10, 0x16, 0x19, 0x11, 0x11, 0x11],
  i: [0x04, 0, 0x0c, 0x04, 0x04, 0x04, 0x0e],
  k: [0x10, 0x10, 0x12, 0x14, 0x18, 0x14, 0x12],
  l: [0x0c, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  m: [0, 0, 0x1a, 0x15, 0x15, 0x15, 0x15],
  n: [0, 0, 0x16, 0x19, 0x11, 0x11, 0x11],
  o: [0, 0, 0x0e, 0x11, 0x11, 0x11, 0x0e],
  p: [0, 0, 0x1e, 0x11, 0x11, 0x1e, 0x10],
  r: [0, 0, 0x16, 0x19, 0x10, 0x10, 0x10],
  s: [0, 0, 0x0f, 0x10, 0x0e, 0x01, 0x1e],
  t: [0x04, 0x04, 0x1f, 0x04, 0x04, 0x04, 0x03],
  w: [0, 0, 0x11, 0x15, 0x15, 0x15, 0x0a],
  y: [0, 0, 0x11, 0x11, 0x0f, 0x01, 0x0e],
};

const SCALE = 4; // glyph pixel -> 4x4 output pixels
const ADVANCE = 6 * SCALE; // 5 glyph columns + 1 blank column, scaled
const GLYPH_H = 7 * SCALE;
const LINE_GAP = 10;

function wrapLine(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur === "" ? w : cur + " " + w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Uint32Array }).t;
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    (crc32 as unknown as { t?: Uint32Array }).t = table;
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 0);
  crc.copy(out, 8 + data.length);
  return out;
}

function encodePng(rgb: Buffer, width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0; // filter: none
    rgb.copy(raw, y * (1 + width * 3) + 1, y * width * 3, (y + 1) * width * 3);
  }
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const pixels = readFileSync(join(here, "profile.rgb"));
  if (pixels.length !== IMG_W * IMG_H * 3) {
    throw new Error(`profile.rgb has ${pixels.length} bytes, expected ${IMG_W * IMG_H * 3}`);
  }

  const canvas = Buffer.alloc(CANVAS * CANVAS * 3);
  for (let i = 0; i < CANVAS * CANVAS; i++) {
    canvas[i * 3] = BG[0];
    canvas[i * 3 + 1] = BG[1];
    canvas[i * 3 + 2] = BG[2];
  }

  // Paste the real profile screenshot, centred.
  const offX = Math.floor((CANVAS - IMG_W) / 2);
  for (let y = 0; y < IMG_H; y++) {
    pixels.copy(canvas, (y * CANVAS + offX) * 3, y * IMG_W * 3, (y + 1) * IMG_W * 3);
  }

  // Teal divider between the profile and the line band.
  for (let y = BAND_Y; y < BAND_Y + 2; y++) {
    for (let x = 0; x < CANVAS; x++) {
      const i = (y * CANVAS + x) * 3;
      canvas[i] = TEAL[0];
      canvas[i + 1] = TEAL[1];
      canvas[i + 2] = TEAL[2];
    }
  }

  // Draw the approved line, wrapped and centred in the band.
  // Validate up front: every character needs a glyph, and the wrapped block
  // must fit the band, so a bad line fails before any pixel is drawn.
  for (const ch of LINE) {
    if (!GLYPHS[ch]) throw new Error(`no glyph for ${JSON.stringify(ch)}`);
  }
  const maxChars = Math.floor((CANVAS - 80) / ADVANCE);
  const lines = wrapLine(LINE, maxChars);
  const blockH = lines.length * GLYPH_H + (lines.length - 1) * LINE_GAP;
  if (blockH > CANVAS - BAND_Y - 2) {
    throw new Error(`wrapped line needs ${blockH}px but the band has ${CANVAS - BAND_Y - 2}px`);
  }
  let y0 = BAND_Y + 2 + Math.floor((CANVAS - BAND_Y - 2 - blockH) / 2);
  for (const line of lines) {
    const lineW = line.length * ADVANCE - SCALE;
    let x0 = Math.floor((CANVAS - lineW) / 2);
    for (const ch of line) {
      const glyph = GLYPHS[ch];
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if ((glyph[r] >> (4 - c)) & 1) {
            for (let dy = 0; dy < SCALE; dy++) {
              for (let dx = 0; dx < SCALE; dx++) {
                const px = x0 + c * SCALE + dx;
                const py = y0 + r * SCALE + dy;
                const i = (py * CANVAS + px) * 3;
                canvas[i] = INK[0];
                canvas[i + 1] = INK[1];
                canvas[i + 2] = INK[2];
              }
            }
          }
        }
      }
      x0 += ADVANCE;
    }
    y0 += GLYPH_H + LINE_GAP;
  }

  const outDir =
    process.env.MAKEFUN_OUTPUT_DIR || process.env.MAKEFUN_BOT_DIR || "output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, encodePng(canvas, CANVAS, CANVAS));
  chmodSync(outPath, 0o644); // only the file we own, never the output dir
  console.log(`wrote ${outPath} (${CANVAS}x${CANVAS})`);
}

main();
