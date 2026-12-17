// Generates a synthetic terrain point cloud (LAS 1.2, point format 2) for the demo.
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/sample.las');
if (existsSync(out) && !process.argv.includes('--force')) process.exit(0);

const N = 300_000;
const SIZE = 200;
const SCALE = 0.001;
const HEADER = 227;
const REC = 26;

const buf = Buffer.alloc(HEADER + N * REC);
buf.write('LASF', 0, 'ascii');
buf.writeUInt8(1, 24);
buf.writeUInt8(2, 25);
buf.writeUInt16LE(HEADER, 94);
buf.writeUInt32LE(HEADER, 96);
buf.writeUInt8(2, 104);
buf.writeUInt16LE(REC, 105);
buf.writeUInt32LE(N, 107);
buf.writeUInt32LE(N, 111);
[SCALE, SCALE, SCALE].forEach((v, i) => buf.writeDoubleLE(v, 131 + i * 8));

const height = (x, y) =>
  8 * Math.sin(x / 18) * Math.cos(y / 24) +
  4 * Math.sin((x + y) / 9) +
  (0.002 * (x * x + y * y)) / 10;

let seed = 42;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;

const pts = [];
let min = [Infinity, Infinity, Infinity];
let max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < N; i++) {
  const x = (rand() - 0.5) * SIZE;
  const y = (rand() - 0.5) * SIZE;
  const z = height(x, y);
  pts.push([x, y, z]);
  [x, y, z].forEach((v, k) => {
    min[k] = Math.min(min[k], v);
    max[k] = Math.max(max[k], v);
  });
}
[0, 1, 2].forEach((k) => buf.writeDoubleLE(min[k], 155 + k * 8));
buf.writeDoubleLE(Math.round((max[0] - min[0]) / SCALE) * SCALE + min[0], 179);
buf.writeDoubleLE(min[0], 187);
buf.writeDoubleLE(Math.round((max[1] - min[1]) / SCALE) * SCALE + min[1], 195);
buf.writeDoubleLE(min[1], 203);
buf.writeDoubleLE(Math.round((max[2] - min[2]) / SCALE) * SCALE + min[2], 211);
buf.writeDoubleLE(min[2], 219);

pts.forEach(([x, y, z], i) => {
  const o = HEADER + i * REC;
  buf.writeInt32LE(Math.round((x - min[0]) / SCALE), o);
  buf.writeInt32LE(Math.round((y - min[1]) / SCALE), o + 4);
  buf.writeInt32LE(Math.round((z - min[2]) / SCALE), o + 8);
  buf.writeUInt8(0b00001001, o + 14);
  const t = (z - min[2]) / (max[2] - min[2] || 1);
  buf.writeUInt16LE(Math.round(65535 * t), o + 20);
  buf.writeUInt16LE(Math.round(65535 * (1 - Math.abs(t - 0.5) * 2)), o + 22);
  buf.writeUInt16LE(Math.round(65535 * (1 - t)), o + 24);
});

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, buf);
console.log(`Wrote ${out} (${N} points)`);
