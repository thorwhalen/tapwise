// Draw the app icons and the share image from one SVG, with the Playwright browser the e2e tests
// already use. Run `npm run icons` after changing the drawing; the PNGs are committed.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const TEAL = '#0f766e';
const AMBER = '#f0a14a';

/** The mark: a phone outline with a fingertip touching its screen. `pad` shrinks it for maskable icons. */
function mark(size, { pad = 0.14, background = TEAL } = {}) {
  const s = size;
  const p = s * pad;
  const w = s - 2 * p;
  const phoneW = w * 0.52;
  const phoneH = w * 0.86;
  const x = (s - phoneW) / 2;
  const y = (s - phoneH) / 2;
  const r = phoneW * 0.16;
  const stroke = w * 0.055;
  const cx = s / 2;
  const cy = y + phoneH * 0.52;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="${background}"/>
  <rect x="${x}" y="${y}" width="${phoneW}" height="${phoneH}" rx="${r}" fill="none" stroke="#fff" stroke-width="${stroke}"/>
  <rect x="${cx - phoneW * 0.16}" y="${y + phoneH - stroke * 2.2}" width="${phoneW * 0.32}" height="${stroke * 0.7}" rx="${stroke * 0.35}" fill="#fff"/>
  <circle cx="${cx}" cy="${cy}" r="${w * 0.16}" fill="none" stroke="${AMBER}" stroke-width="${stroke * 0.6}" opacity="0.6"/>
  <circle cx="${cx}" cy="${cy}" r="${w * 0.085}" fill="${AMBER}"/>
</svg>`;
}

function share(width, height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#fbfaf7"/>
  <g transform="translate(90 ${(height - 360) / 2})">${mark(360, { pad: 0 }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
  <text x="520" y="${height / 2 - 10}" font-family="sans-serif" font-weight="800" font-size="96" fill="#1f1d1a">tapwise</text>
  <text x="522" y="${height / 2 + 60}" font-family="sans-serif" font-size="38" fill="#4a4740">Practise using a phone, safely.</text>
</svg>`;
}

function splash(width, height, background = '#fbfaf7') {
  const size = 640;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="${background}"/>
  <g transform="translate(${(width - size) / 2} ${(height - size) / 2})">${mark(size, { pad: 0 }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
</svg>`;
}

const jobs = [
  ['public/favicon-32.png', mark(32, { pad: 0 })],
  ['public/icon-180.png', mark(180, { pad: 0 })],
  ['public/icon-192.png', mark(192, { pad: 0 })],
  ['public/icon-512.png', mark(512, { pad: 0 })],
  ['public/icon-512-maskable.png', mark(512, { pad: 0.2 })],
  ['public/og-image.png', share(1200, 630)],
  // sources for the native app icons and splash screens (`npx @capacitor/assets generate`)
  ['assets/icon-only.png', mark(1024, { pad: 0 })],
  ['assets/icon-foreground.png', mark(1024, { pad: 0.22, background: 'transparent' })],
  ['assets/icon-background.png', `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${TEAL}"/></svg>`],
  ['assets/splash.png', splash(2732, 2732)],
  ['assets/splash-dark.png', splash(2732, 2732, '#191918')],
];

const browser = await chromium.launch();
const page = await browser.newPage();
await mkdir('assets', { recursive: true });
for (const [file, svg] of jobs) {
  const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/);
  await page.setViewportSize({ width: Number(w), height: Number(h) });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  const omitBackground = file.includes('foreground');
  await writeFile(file, await page.screenshot({ omitBackground, clip: { x: 0, y: 0, width: Number(w), height: Number(h) } }));
  console.log('wrote', file);
}
await browser.close();
