import {
  createSeededRandom,
  makeCanvas,
  finalizeCanvasTexture,
} from '../../core/gfxUtils.js';

const _canvasCache = new Map();
const _textureCache = new Map();

function getCachedTexturePair(baseKey, repeat, buildCanvasesFn) {
  const repKey = repeat ? `${repeat[0].toFixed(3)}x${repeat[1].toFixed(3)}` : 'clamp';
  const fullKey = `${baseKey}_${repKey}`;
  if (_textureCache.has(fullKey)) {
    return _textureCache.get(fullKey);
  }

  let canvases = _canvasCache.get(baseKey);
  if (!canvases) {
    if (typeof document === 'undefined') {
      return { map: null, bumpMap: null };
    }
    canvases = buildCanvasesFn();
    _canvasCache.set(baseKey, canvases);
  }

  const pair = {
    map: finalizeCanvasTexture(canvases.diffCanvas, {
      srgb: true,
      repeat,
      shared: true,
    }),
    bumpMap: canvases.bumpCanvas
      ? finalizeCanvasTexture(canvases.bumpCanvas, {
          srgb: false,
          repeat,
          shared: true,
        })
      : null,
  };
  _textureCache.set(fullKey, pair);
  return pair;
}

/**
 * Neutral high-value woven commercial carpet-tile texture designed to be tinted
 * with any vibrant tech-office color via `MeshStandardMaterial({ color, map, bumpMap })`.
 * One shared canvas upload serves all 4 colored carpet seating zones.
 */
export function createCarpetTileTextures(repeat = [4, 4]) {
  return getCachedTexturePair('office_carpet_tile', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(8401);

    // 2x2 grid of 50cm carpet tiles with subtle alternating nap direction
    const tile = W / 2;
    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < 2; tx++) {
        const checker = (tx + ty) % 2 === 0;
        const base = checker ? 236 : 226;
        dCtx.fillStyle = `rgb(${base},${base},${base})`;
        dCtx.fillRect(tx * tile, ty * tile, tile, tile);

        bCtx.fillStyle = 'rgb(128,128,128)';
        bCtx.fillRect(tx * tile, ty * tile, tile, tile);

        // Woven ribbed nap lines (alternating horizontal / vertical per tile)
        const step = 4;
        for (let i = 0; i < tile; i += step) {
          const shade = base + (rand() - 0.5) * 16;
          const v = Math.max(195, Math.min(252, Math.round(shade)));
          dCtx.fillStyle = `rgba(${v},${v},${v},0.45)`;
          const bVal = 118 + Math.floor(rand() * 20);
          bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          if (checker) {
            dCtx.fillRect(tx * tile, ty * tile + i, tile, 2);
            bCtx.fillRect(tx * tile, ty * tile + i, tile, 2);
          } else {
            dCtx.fillRect(tx * tile + i, ty * tile, 2, tile);
            bCtx.fillRect(tx * tile + i, ty * tile, 2, tile);
          }
        }
      }
    }

    // Fine commercial loop-pile speckle
    for (let i = 0; i < 3200; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const lum = rand() > 0.5 ? 248 : 204;
      dCtx.fillStyle = `rgba(${lum},${lum},${lum},0.28)`;
      dCtx.fillRect(x, y, 2, 2);

      const bv = rand() > 0.5 ? 144 : 112;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }

    // Crisp subtle carpet-tile seam lines
    dCtx.strokeStyle = 'rgba(130, 130, 130, 0.35)';
    dCtx.lineWidth = 2;
    bCtx.strokeStyle = 'rgb(88, 88, 88)';
    bCtx.lineWidth = 2;
    for (const pos of [0, tile]) {
      dCtx.beginPath();
      dCtx.moveTo(pos, 0);
      dCtx.lineTo(pos, H);
      dCtx.moveTo(0, pos);
      dCtx.lineTo(W, pos);
      dCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(pos, 0);
      bCtx.lineTo(pos, H);
      bCtx.moveTo(0, pos);
      bCtx.lineTo(W, pos);
      bCtx.stroke();
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * Light architectural office concrete/terrazzo walkway floor texture.
 */
export function createOfficeWalkwayTextures(repeat = [8, 8]) {
  return getCachedTexturePair('office_walkway', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(8402);

    dCtx.fillStyle = '#e4e2dc';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, W, H);

    // Subtle mineral variation
    for (let i = 0; i < 60; i++) {
      const cx = rand() * W;
      const cy = rand() * H;
      const r = 30 + rand() * 80;
      const g = dCtx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(
        0,
        rand() > 0.5 ? 'rgba(244, 242, 236, 0.22)' : 'rgba(206, 203, 196, 0.18)'
      );
      g.addColorStop(1, 'rgba(228, 226, 220, 0)');
      dCtx.fillStyle = g;
      dCtx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // Fine aggregate flecks
    const flecks = ['#d4d1c9', '#c7c4bc', '#efede8', '#bebbb3'];
    for (let i = 0; i < 1400; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const s = 1 + rand() * 1.8;
      dCtx.fillStyle = flecks[Math.floor(rand() * flecks.length)];
      dCtx.fillRect(x, y, s, s);
      const bv = 123 + Math.floor(rand() * 10);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, s, s);
    }

    return { diffCanvas, bumpCanvas };
  });
}

const _signCache = new Map();

/**
 * Crisp architectural room/directory sign plaque texture (cached & shared).
 */
export function createOfficeSignTexture(
  title,
  { subtitle = '', bg = '#ffffff', fg = '#202124', accent = '#4285f4' } = {}
) {
  const key = `${title}|${subtitle}|${bg}|${fg}|${accent}`;
  if (_signCache.has(key)) return _signCache.get(key);
  const canvas = makeCanvas(512, 160);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);

  // Left color bar accent
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 20, 160);

  // Subtle border
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 156);

  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (subtitle) {
    ctx.font = '700 54px system-ui, -apple-system, sans-serif';
    ctx.fillText(title, 44, 62);
    ctx.fillStyle = '#5f6368';
    ctx.font = '600 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(subtitle, 44, 116);
  } else {
    ctx.font = '700 64px system-ui, -apple-system, sans-serif';
    ctx.fillText(title, 44, 82);
  }

  const tex = finalizeCanvasTexture(canvas, { srgb: true, shared: true });
  _signCache.set(key, tex);
  return tex;
}
