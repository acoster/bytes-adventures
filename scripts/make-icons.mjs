// Renders public/icons/icon.svg into the PNG icons the web app manifest and iOS use.
// Needs Playwright with Chromium (not a project dependency): node scripts/make-icons.mjs
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const iconsDir = resolve('public/icons');
const svg = readFileSync(resolve(iconsDir, 'icon.svg'), 'utf8');
const outputs = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  // The artwork already sits inside the maskable safe zone on a full-bleed background
  { file: 'icon-maskable-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

const browser = await chromium.launch();
try {
  for (const { file, size } of outputs) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const sized = svg.replace('width="512" height="512"', `width="${size}" height="${size}"`);
    await page.setContent(`<html><body style="margin:0">${sized}</body></html>`);
    await page.screenshot({ path: resolve(iconsDir, file), omitBackground: false });
    await page.close();
    console.log(`wrote public/icons/${file}`);
  }
} finally {
  await browser.close();
}
