/**
 * Generates the app icon set from the Tabyl mark:
 * white mark on a rounded #0E6E6E square (radius 22%).
 *   npm run icons
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const MARK = `
  <path d="M100 198C100 198 28 132 28 90a72 72 0 0 1 144 0c0 42-72 108-72 108Z" fill="#FFFFFF"/>
  <path d="M100 54 137 85v34H63V85Z" fill="#0E6E6E" stroke="#0E6E6E" stroke-width="9" stroke-linejoin="round"/>
  <rect x="91" y="97" width="18" height="22" rx="4" fill="#FFFFFF"/>`;

function iconSvg(size: number, { radius = 0.22, markScale = 0.62 } = {}) {
  const r = size * radius;
  const mh = size * markScale;
  const mw = (mh * 200) / 210;
  const x = (size - mw) / 2;
  const y = (size - mh) / 2 + size * 0.01;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="#0E6E6E"/>
  <svg x="${x}" y="${y}" width="${mw}" height="${mh}" viewBox="0 0 200 210">${MARK}</svg>
</svg>`;
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/favicon.svg', iconSvg(64));

const jobs: [string, string][] = [
  ['public/icons/icon-192.png', iconSvg(192)],
  ['public/icons/icon-512.png', iconSvg(512)],
  // maskable: full-bleed background, mark inside the 80% safe zone
  ['public/icons/icon-maskable-512.png', iconSvg(512, { radius: 0, markScale: 0.5 })],
  ['public/apple-touch-icon.png', iconSvg(180, { radius: 0, markScale: 0.6 })],
  ['public/favicon-32.png', iconSvg(32)],
];
for (const [file, svg] of jobs) {
  await sharp(Buffer.from(svg)).png().toFile(file);
  console.log('wrote', file);
}
