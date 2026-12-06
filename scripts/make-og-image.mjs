// Renders public/og-image.jpg, the 1200x630 picture that link previews (OpenGraph and
// Twitter cards) show for the game. It plays a few seconds of sandbox mode in headless
// Chromium, captures the flat with the HUD hidden, then lays the title and both cat
// portraits from public/icons/icon.svg over it.
// Needs Playwright with Chromium (not a project dependency) and the built game served by
//   npm run build && npm run preview
// then: node scripts/make-og-image.mjs [url]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const WIDTH = 1200;
const HEIGHT = 630;
// The scene is captured wider than the card and cropped from the left, so Byte (whom the
// camera keeps centred) ends up to the right of the title instead of behind it.
const SCENE_WIDTH = 1700;
const SCENE_OFFSET = 60;

// The icon holds both portraits; crop each one out by its group.
const iconSvg = readFileSync(resolve('public/icons/icon.svg'), 'utf8');
const groups = [...iconSvg.matchAll(/<g transform="[^"]*">([\s\S]*?)<\/g>/g)].map((m) => m[1]);
const [orangeSvg, byteSvg] = groups.map(
  (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 6 72 72" width="112" height="112">${inner}</svg>`,
);

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const game = await browser.newPage({ viewport: { width: SCENE_WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  await game.goto(url);
  await game.waitForTimeout(5000);
  await game.getByText('Endless Sandbox Mode').click();
  await game.waitForTimeout(4000);
  // Walk Byte forward out from behind the window frame so the living room fills the shot
  await game.locator('#game-viewport').click({ position: { x: SCENE_WIDTH / 2, y: HEIGHT / 2 } });
  await game.keyboard.down('KeyW');
  await game.waitForTimeout(1500);
  await game.keyboard.up('KeyW');
  await game.waitForTimeout(3000);
  await game.addStyleTag({ content: '#hud-root{display:none!important}' });
  const scene = (await game.screenshot()).toString('base64');
  await game.close();

  const card = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  await card.setContent(`<!DOCTYPE html>
<html><head>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&family=Space+Grotesk:wght@500;600&display=swap" rel="stylesheet">
<style>
  html, body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body { position: relative; background: #17191e url(data:image/png;base64,${scene}) -${SCENE_OFFSET}px 0 / ${SCENE_WIDTH}px ${HEIGHT}px no-repeat; }
  .shade { position: absolute; inset: 0;
    background: linear-gradient(90deg, rgba(23,25,30,0.96) 0%, rgba(23,25,30,0.9) 38%, rgba(23,25,30,0.35) 62%, rgba(23,25,30,0) 78%); }
  .text { position: absolute; left: 64px; top: 0; bottom: 0; width: 560px;
    display: flex; flex-direction: column; justify-content: center; color: #f6efe4; }
  .cats { display: flex; gap: 14px; margin-bottom: 30px; }
  h1 { font: 700 76px/0.98 Fredoka, sans-serif; margin: 0 0 22px; letter-spacing: -0.5px; }
  h1 span { display: block; color: #e87a24; }
  p { font: 500 27px/1.35 'Space Grotesk', sans-serif; margin: 0; color: #c9cdd4; }
  .url { margin-top: 30px; font: 600 21px 'Space Grotesk', sans-serif; color: #9ed670; }
</style></head>
<body>
  <div class="shade"></div>
  <div class="text">
    <div class="cats">${byteSvg}${orangeSvg}</div>
    <h1>Byte &amp; Orange<span>Cat Catastrophe</span></h1>
    <p>Two cats, one empty flat. Knock over everything in a 3D chaos game that runs right in your browser.</p>
    <div class="url">alex.coster.ch/bytes-adventures</div>
  </div>
</body></html>`);
  await card.evaluate(() => document.fonts.ready);
  // JPEG keeps it small enough for WhatsApp, which skips preview images over about 300 KB
  await card.screenshot({ path: resolve('public/og-image.jpg'), type: 'jpeg', quality: 82 });
  console.log('wrote public/og-image.jpg');
} finally {
  await browser.close();
}
