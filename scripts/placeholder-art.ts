// Renders the storefront's line-art placeholders (lib/demo/silhouettes.ts)
// to PNG with nothing but node:zlib: a soft pink diagonal gradient and an
// anti-aliased garment outline, the same picture LingeriePlaceholder draws
// in the browser. Used by scripts/upload-placeholder-images.ts.
//
// Preview one locally:
//   node scripts/placeholder-art.ts set blush /path/to/out.png

import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { deflateSync, crc32 } from "node:zlib";
import {
  SILHOUETTES,
  TONE_STOPS,
  type Silhouette,
  type SilhouettePart,
  type Tone,
} from "../lib/demo/silhouettes.ts";

export const WIDTH = 800;
export const HEIGHT = 1000;

type Point = [number, number];

const hex = (color: string) =>
  [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

/** Parses the SVG path subset used in silhouettes.ts into polylines. */
function pathToPolylines(d: string): Point[][] {
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) ?? [];
  const lines: Point[][] = [];
  let current: Point[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let lastCtrl: Point | null = null;
  let command = "";
  let i = 0;
  const num = () => Number(tokens[i++]);
  const isNumber = (t: string | undefined) => t !== undefined && !/[a-zA-Z]/.test(t);

  const cubic = (c1: Point, c2: Point, end: Point) => {
    const start: Point = [x, y];
    for (let s = 1; s <= 16; s++) {
      const t = s / 16;
      const u = 1 - t;
      current.push([
        u * u * u * start[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
        u * u * u * start[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
      ]);
    }
    lastCtrl = c2;
    [x, y] = end;
  };

  while (i < tokens.length) {
    if (!isNumber(tokens[i])) command = tokens[i++];
    const rel = command === command.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (command.toUpperCase()) {
      case "M": {
        if (current.length > 1) lines.push(current);
        x = ox + num();
        y = oy + num();
        startX = x;
        startY = y;
        current = [[x, y]];
        // Extra coordinate pairs after M are implicit line-tos.
        command = rel ? "l" : "L";
        lastCtrl = null;
        break;
      }
      case "L":
        x = ox + num();
        y = oy + num();
        current.push([x, y]);
        lastCtrl = null;
        break;
      case "H":
        x = ox + num();
        current.push([x, y]);
        lastCtrl = null;
        break;
      case "V":
        y = oy + num();
        current.push([x, y]);
        lastCtrl = null;
        break;
      case "C": {
        const c1: Point = [ox + num(), oy + num()];
        const c2: Point = [ox + num(), oy + num()];
        const end: Point = [ox + num(), oy + num()];
        cubic(c1, c2, end);
        break;
      }
      case "S": {
        const prev = lastCtrl as Point | null;
        const c1: Point = prev ? [2 * x - prev[0], 2 * y - prev[1]] : [x, y];
        const c2: Point = [ox + num(), oy + num()];
        const end: Point = [ox + num(), oy + num()];
        cubic(c1, c2, end);
        break;
      }
      case "Z":
        x = startX;
        y = startY;
        current.push([x, y]);
        lastCtrl = null;
        break;
      default:
        throw new Error(`Unsupported path command "${command}" in ${d}`);
    }
  }
  if (current.length > 1) lines.push(current);
  return lines;
}

function partToPolylines(part: SilhouettePart): Point[][] {
  const scale = part.scale ?? 1;
  return pathToPolylines(part.d).map((line) =>
    line.map(([px, py]) => [px * scale + (part.dx ?? 0), py * scale + (part.dy ?? 0)]),
  );
}

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(rgb: Buffer, width: number, height: number) {
  const row = width * 3 + 1;
  const raw = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    raw[y * row] = 0; // filter: none
    rgb.copy(raw, y * row + 1, y * width * 3, (y + 1) * width * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** PNG of a garment silhouette on its tone's gradient (800×1000, 4:5). */
export function lineArtPng(silhouette: Silhouette, tone: Tone) {
  const stops = TONE_STOPS[tone].map(hex);
  const rgb = Buffer.alloc(WIDTH * HEIGHT * 3);

  // Diagonal three-stop gradient, like Tailwind's bg-gradient-to-br.
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const t = (x / WIDTH + y / HEIGHT) / 2;
      const [a, b, local] = t < 0.5 ? [stops[0], stops[1], t * 2] : [stops[1], stops[2], (t - 0.5) * 2];
      for (let c = 0; c < 3; c++) {
        rgb[(y * WIDTH + x) * 3 + c] = Math.round(a[c] + (b[c] - a[c]) * local);
      }
    }
  }

  // The outline fills the centre 40% of the width, as in the web component.
  const box = WIDTH * 0.4;
  const scale = box / 100;
  const left = (WIDTH - box) / 2;
  const top = (HEIGHT - box) / 2;
  const radius = (1.5 * scale) / 2;
  const coverage = new Float32Array(WIDTH * HEIGHT);

  for (const part of SILHOUETTES[silhouette]) {
    for (const line of partToPolylines(part)) {
      for (let s = 0; s < line.length - 1; s++) {
        const ax = left + line[s][0] * scale;
        const ay = top + line[s][1] * scale;
        const bx = left + line[s + 1][0] * scale;
        const by = top + line[s + 1][1] * scale;
        const dx = bx - ax;
        const dy = by - ay;
        const lengthSq = dx * dx + dy * dy || 1;
        const pad = radius + 1;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - pad));
        const x1 = Math.min(WIDTH - 1, Math.ceil(Math.max(ax, bx) + pad));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by) - pad));
        const y1 = Math.min(HEIGHT - 1, Math.ceil(Math.max(ay, by) + pad));
        for (let py = y0; py <= y1; py++) {
          for (let px = x0; px <= x1; px++) {
            const cx = px + 0.5;
            const cy = py + 0.5;
            const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / lengthSq));
            const dist = Math.hypot(cx - (ax + t * dx), cy - (ay + t * dy));
            const cover = Math.max(0, Math.min(1, radius + 0.5 - dist));
            const index = py * WIDTH + px;
            if (cover > coverage[index]) coverage[index] = cover;
          }
        }
      }
    }
  }

  // Stroke colour: the site's foreground (#2a2420) at 35% opacity.
  const ink = hex("#2a2420");
  for (let index = 0; index < coverage.length; index++) {
    const alpha = coverage[index] * 0.35;
    if (alpha === 0) continue;
    for (let c = 0; c < 3; c++) {
      const o = index * 3 + c;
      rgb[o] = Math.round(rgb[o] * (1 - alpha) + ink[c] * alpha);
    }
  }

  return encodePng(rgb, WIDTH, HEIGHT);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [silhouette = "set", tone = "blush", out = "placeholder-preview.png"] = process.argv.slice(2);
  writeFileSync(out, lineArtPng(silhouette as Silhouette, tone as Tone));
  console.log(`Wrote ${out}`);
}
