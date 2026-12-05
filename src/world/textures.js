import * as THREE from 'three';

const _textureCache = new Map();

function createSeededRandom(seed = 1337) {
  let s = seed >>> 0;
  return function rand() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function finalizeTexture(canvas, { srgb = true, repeat = null, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function getNoisePatternCanvas(seed = 42, size = 256, contrast = 18) {
  const key = `noise_${seed}_${size}_${contrast}`;
  if (_textureCache.has(key)) return _textureCache.get(key);

  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rand = createSeededRandom(seed);

  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 2 * contrast;
    const v = Math.max(0, Math.min(255, Math.round(128 + n)));
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  _textureCache.set(key, canvas);
  return canvas;
}

/**
 * Painted basement cinderblock wall texture + matching bump map.
 * Warm slate/putty tones so the basement reads brightly and cozily while clearly feeling underground.
 */
export function createCinderblockTextures(repeat = [6, 3]) {
  const cacheKey = `cinderblock_${repeat.join('x')}`;
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  const W = 512;
  const H = 512;
  const diffCanvas = makeCanvas(W, H);
  const dCtx = diffCanvas.getContext('2d');

  const bumpCanvas = makeCanvas(W, H);
  const bCtx = bumpCanvas.getContext('2d');

  const rand = createSeededRandom(90210);

  // Mortar base
  dCtx.fillStyle = '#6f6b63';
  dCtx.fillRect(0, 0, W, H);

  bCtx.fillStyle = 'rgb(62,62,62)';
  bCtx.fillRect(0, 0, W, H);

  const rows = 8;
  const cols = 4;
  const rowH = H / rows;
  const colW = W / cols;
  const mortar = 5;

  for (let r = 0; r < rows; r++) {
    const stagger = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + stagger;
      const by = r * rowH;

      const x0 = bx + mortar * 0.5;
      const y0 = by + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;

      // Rich mid-tone basement masonry per block (prevents TV highlight blowout)
      const delta = Math.round((rand() - 0.48) * 12);
      const baseR = 148 + delta;
      const baseG = 144 + delta;
      const baseB = 136 + Math.round(delta * 0.85);

      const grad = dCtx.createLinearGradient(x0, y0, x0, y0 + bh);
      grad.addColorStop(0, `rgb(${baseR + 6}, ${baseG + 6}, ${baseB + 5})`);
      grad.addColorStop(0.15, `rgb(${baseR + 2}, ${baseG + 2}, ${baseB + 2})`);
      grad.addColorStop(0.88, `rgb(${baseR - 2}, ${baseG - 2}, ${baseB - 2})`);
      grad.addColorStop(1, `rgb(${baseR - 9}, ${baseG - 9}, ${baseB - 8})`);

      dCtx.fillStyle = grad;
      dCtx.beginPath();
      dCtx.roundRect(x0, y0, bw, bh, 4);
      dCtx.fill();

      // Top highlight & bottom mortar lip for crisp painted masonry relief
      dCtx.strokeStyle = 'rgba(238, 233, 224, 0.52)';
      dCtx.lineWidth = 2;
      dCtx.beginPath();
      dCtx.moveTo(x0 + 3, y0 + 1.5);
      dCtx.lineTo(x0 + bw - 3, y0 + 1.5);
      dCtx.stroke();

      dCtx.strokeStyle = 'rgba(116, 109, 98, 0.45)';
      dCtx.beginPath();
      dCtx.moveTo(x0 + 3, y0 + bh - 1.5);
      dCtx.lineTo(x0 + bw - 3, y0 + bh - 1.5);
      dCtx.stroke();

      // Porous painted concrete pinholes & subtle aggregate flecks
      for (let p = 0; p < 46; p++) {
        const px = x0 + 6 + rand() * (bw - 12);
        const py = y0 + 6 + rand() * (bh - 12);
        const pr = 0.8 + rand() * 2.1;
        const dark = rand() > 0.35;
        dCtx.fillStyle = dark
          ? `rgba(132, 126, 116, ${0.12 + rand() * 0.18})`
          : `rgba(228, 224, 215, ${0.14 + rand() * 0.18})`;
        dCtx.beginPath();
        dCtx.arc(px, py, pr, 0, Math.PI * 2);
        dCtx.fill();

        bCtx.fillStyle = dark ? 'rgb(155,155,155)' : 'rgb(225,225,225)';
        bCtx.beginPath();
        bCtx.arc(px, py, pr, 0, Math.PI * 2);
        bCtx.fill();
      }

      // Bump block bevel + raised plateau
      bCtx.fillStyle = 'rgb(145,145,145)';
      bCtx.beginPath();
      bCtx.roundRect(x0 - 2, y0 - 2, bw + 4, bh + 4, 6);
      bCtx.fill();

      bCtx.fillStyle = 'rgb(208,208,208)';
      bCtx.beginPath();
      bCtx.roundRect(x0 + 2, y0 + 2, bw - 4, bh - 4, 4);
      bCtx.fill();
    }
  }

  // Overlay subtle fine masonry grain across both diffuse & bump
  const grain = getNoisePatternCanvas(101, 256, 22);
  dCtx.save();
  dCtx.globalAlpha = 0.12;
  dCtx.globalCompositeOperation = 'overlay';
  dCtx.fillStyle = dCtx.createPattern(grain, 'repeat');
  dCtx.fillRect(0, 0, W, H);
  dCtx.restore();

  bCtx.save();
  bCtx.globalAlpha = 0.22;
  bCtx.globalCompositeOperation = 'overlay';
  bCtx.fillStyle = bCtx.createPattern(grain, 'repeat');
  bCtx.fillRect(0, 0, W, H);
  bCtx.restore();

  const result = {
    map: finalizeTexture(diffCanvas, { srgb: true, repeat }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false, repeat }),
  };
  _textureCache.set(cacheKey, result);
  return result;
}

/**
 * Sealed concrete basement floor texture with subtle expansion joints & mineral speckle.
 */
export function createConcreteFloorTextures(repeat = [4, 3.2]) {
  const cacheKey = `concrete_floor_${repeat.join('x')}`;
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  const W = 512;
  const H = 512;
  const diffCanvas = makeCanvas(W, H);
  const dCtx = diffCanvas.getContext('2d');

  const bumpCanvas = makeCanvas(W, H);
  const bCtx = bumpCanvas.getContext('2d');

  const rand = createSeededRandom(55123);

  // Grounded slate-concrete basement slab base so cats & glowing props pop
  dCtx.fillStyle = '#62605b';
  dCtx.fillRect(0, 0, W, H);

  bCtx.fillStyle = 'rgb(192,192,192)';
  bCtx.fillRect(0, 0, W, H);

  // Subtle troweled cloudiness (wrapped across edges for seamlessness)
  for (let i = 0; i < 65; i++) {
    const cx = rand() * W;
    const cy = rand() * H;
    const rad = 35 + rand() * 85;
    const lighter = rand() > 0.5;
    const col = lighter ? 'rgba(124, 120, 114, 0.08)' : 'rgba(72, 69, 64, 0.09)';

    for (const ox of [-W, 0, W]) {
      for (const oy of [-H, 0, H]) {
        if (cx + ox + rad < 0 || cx + ox - rad > W || cy + oy + rad < 0 || cy + oy - rad > H) {
          continue;
        }
        const g = dCtx.createRadialGradient(cx + ox, cy + oy, 4, cx + ox, cy + oy, rad);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(98, 96, 91, 0)');
        dCtx.fillStyle = g;
        dCtx.beginPath();
        dCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        dCtx.fill();
      }
    }
  }

  // Fine mineral aggregate speckle
  for (let i = 0; i < 1400; i++) {
    const sx = rand() * W;
    const sy = rand() * H;
    const sr = 0.6 + rand() * 1.4;
    const pick = rand();
    if (pick < 0.45) {
      dCtx.fillStyle = `rgba(58, 55, 51, ${0.18 + rand() * 0.22})`;
    } else if (pick < 0.8) {
      dCtx.fillStyle = `rgba(136, 132, 124, ${0.16 + rand() * 0.2})`;
    } else {
      dCtx.fillStyle = `rgba(122, 106, 88, ${0.14 + rand() * 0.16})`;
    }
    dCtx.fillRect(sx, sy, sr, sr);
  }

  // Subtle workshop scuff arcs
  dCtx.strokeStyle = 'rgba(72, 68, 63, 0.14)';
  for (let i = 0; i < 12; i++) {
    dCtx.lineWidth = 1.5 + rand() * 3;
    const x = 40 + rand() * (W - 80);
    const y = 40 + rand() * (H - 80);
    dCtx.beginPath();
    dCtx.arc(x, y, 16 + rand() * 36, rand() * Math.PI, rand() * Math.PI + 0.9);
    dCtx.stroke();
  }

  // Saw-cut expansion joints at 0 and 256 in X and Y
  const joints = [0, 256];
  for (const j of joints) {
    // Pale chamfer highlight
    dCtx.strokeStyle = 'rgba(176, 171, 162, 0.38)';
    dCtx.lineWidth = 6;
    dCtx.beginPath();
    dCtx.moveTo(j, 0);
    dCtx.lineTo(j, H);
    dCtx.moveTo(0, j);
    dCtx.lineTo(W, j);
    dCtx.stroke();

    // Dark sealant groove
    dCtx.strokeStyle = 'rgba(78, 74, 69, 0.62)';
    dCtx.lineWidth = 2.5;
    dCtx.beginPath();
    dCtx.moveTo(j, 0);
    dCtx.lineTo(j, H);
    dCtx.moveTo(0, j);
    dCtx.lineTo(W, j);
    dCtx.stroke();

    // Bump groove
    bCtx.strokeStyle = 'rgb(70,70,70)';
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(j, 0);
    bCtx.lineTo(j, H);
    bCtx.moveTo(0, j);
    bCtx.lineTo(W, j);
    bCtx.stroke();
  }

  const grain = getNoisePatternCanvas(202, 256, 20);
  dCtx.save();
  dCtx.globalAlpha = 0.1;
  dCtx.globalCompositeOperation = 'overlay';
  dCtx.fillStyle = dCtx.createPattern(grain, 'repeat');
  dCtx.fillRect(0, 0, W, H);
  dCtx.restore();

  bCtx.save();
  bCtx.globalAlpha = 0.25;
  bCtx.globalCompositeOperation = 'overlay';
  bCtx.fillStyle = bCtx.createPattern(grain, 'repeat');
  bCtx.fillRect(0, 0, W, H);
  bCtx.restore();

  const result = {
    map: finalizeTexture(diffCanvas, { srgb: true, repeat }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false, repeat }),
  };
  _textureCache.set(cacheKey, result);
  return result;
}

/**
 * Warm wood plank / butcher-block texture for stairs, ceiling joists, door, and trim.
 * Variants: 'stair_oak' | 'butcher' | 'dark_joist' | 'door_warm'
 */
export function createWoodTexture(variant = 'stair_oak', repeat = [1, 1]) {
  const cacheKey = `wood_${variant}_${repeat.join('x')}`;
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  const palettes = {
    stair_oak: { base: [168, 114, 64], grain: [122, 76, 38], hi: [196, 142, 88], strips: 6 },
    butcher: { base: [182, 128, 74], grain: [138, 88, 44], hi: [208, 158, 102], strips: 10 },
    dark_joist: { base: [86, 58, 38], grain: [54, 34, 21], hi: [108, 76, 50], strips: 4 },
    door_warm: { base: [148, 96, 54], grain: [104, 62, 32], hi: [174, 118, 70], strips: 5 },
  };
  const pal = palettes[variant] || palettes.stair_oak;

  const W = 512;
  const H = 512;
  const diffCanvas = makeCanvas(W, H);
  const dCtx = diffCanvas.getContext('2d');

  const bumpCanvas = makeCanvas(W, H);
  const bCtx = bumpCanvas.getContext('2d');

  const rand = createSeededRandom(variant.length * 7919 + 31);
  const stripH = H / pal.strips;

  bCtx.fillStyle = 'rgb(185,185,185)';
  bCtx.fillRect(0, 0, W, H);

  for (let s = 0; s < pal.strips; s++) {
    const y0 = s * stripH;
    const shift = Math.round((rand() - 0.5) * 18);
    const r = Math.max(20, Math.min(245, pal.base[0] + shift));
    const g = Math.max(15, Math.min(235, pal.base[1] + Math.round(shift * 0.8)));
    const b = Math.max(10, Math.min(220, pal.base[2] + Math.round(shift * 0.6)));

    dCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    dCtx.fillRect(0, y0, W, stripH + 1);

    // Flowing wood grain fibers along X
    const fiberCount = 26;
    for (let f = 0; f < fiberCount; f++) {
      const fy = y0 + (f + 0.5) * (stripH / fiberCount);
      const amp = 1.2 + rand() * 3.5;
      const freq = 1 + Math.floor(rand() * 3);
      const phase = rand() * Math.PI * 2;
      const isHighlight = f % 3 === 0;

      dCtx.strokeStyle = isHighlight
        ? `rgba(${pal.hi[0]}, ${pal.hi[1]}, ${pal.hi[2]}, ${0.14 + rand() * 0.14})`
        : `rgba(${pal.grain[0]}, ${pal.grain[1]}, ${pal.grain[2]}, ${0.16 + rand() * 0.2})`;
      dCtx.lineWidth = 0.9 + rand() * 1.6;

      bCtx.strokeStyle = isHighlight ? 'rgba(215,215,215,0.28)' : 'rgba(140,140,140,0.3)';
      bCtx.lineWidth = dCtx.lineWidth;

      dCtx.beginPath();
      bCtx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const wy = fy + Math.sin((x / W) * Math.PI * 2 * freq + phase) * amp;
        if (x === 0) {
          dCtx.moveTo(x, wy);
          bCtx.moveTo(x, wy);
        } else {
          dCtx.lineTo(x, wy);
          bCtx.lineTo(x, wy);
        }
      }
      dCtx.stroke();
      bCtx.stroke();
    }

    // Occasional warm wood knot
    if (rand() > 0.45) {
      const kx = 60 + rand() * (W - 120);
      const ky = y0 + stripH * (0.28 + rand() * 0.44);
      const krx = 10 + rand() * 14;
      const kry = 4 + rand() * 5;
      const kg = dCtx.createRadialGradient(kx, ky, 1, kx, ky, krx);
      kg.addColorStop(0, `rgba(${pal.grain[0] - 20}, ${pal.grain[1] - 16}, ${pal.grain[2] - 10}, 0.65)`);
      kg.addColorStop(0.6, `rgba(${pal.grain[0]}, ${pal.grain[1]}, ${pal.grain[2]}, 0.25)`);
      kg.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.save();
      dCtx.translate(kx, ky);
      dCtx.scale(1, kry / krx);
      dCtx.fillStyle = kg;
      dCtx.beginPath();
      dCtx.arc(0, 0, krx, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();
    }

    // Plank seam line
    dCtx.strokeStyle = `rgba(${pal.grain[0] - 18}, ${pal.grain[1] - 14}, ${pal.grain[2] - 10}, 0.55)`;
    dCtx.lineWidth = 1.5;
    dCtx.beginPath();
    dCtx.moveTo(0, y0);
    dCtx.lineTo(W, y0);
    dCtx.stroke();

    bCtx.strokeStyle = 'rgb(95,95,95)';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y0);
    bCtx.lineTo(W, y0);
    bCtx.stroke();
  }

  const result = {
    map: finalizeTexture(diffCanvas, { srgb: true, repeat }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false, repeat }),
  };
  _textureCache.set(cacheKey, result);
  return result;
}

/**
 * Cozy patterned low-pile basement rug texture.
 * Strictly warm terracotta, toasted amber, oatmeal cream, muted sage, and deep charcoal — NO purple!
 */
export function createRugTextures() {
  const cacheKey = 'center_rug_kilim';
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  const W = 1024;
  const H = 768;
  const diffCanvas = makeCanvas(W, H);
  const ctx = diffCanvas.getContext('2d');

  const bumpCanvas = makeCanvas(W, H);
  const bCtx = bumpCanvas.getContext('2d');

  const terracotta = '#b84c2c';
  const deepRust = '#853119';
  const amber = '#cf8324';
  const cream = '#c7b59b';
  const charcoal = '#252422';
  const sage = '#50645b';

  // Warm charcoal-espresso woven ground
  ctx.fillStyle = charcoal;
  ctx.fillRect(0, 0, W, H);

  // Outer terracotta border & oatmeal frame
  ctx.fillStyle = terracotta;
  ctx.fillRect(22, 22, W - 44, H - 44);

  ctx.strokeStyle = cream;
  ctx.lineWidth = 8;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  ctx.fillStyle = '#32302d';
  ctx.fillRect(58, 58, W - 116, H - 116);

  // Geometric sawtooth / Greek-key amber border band
  ctx.fillStyle = amber;
  const step = 32;
  for (let x = 68; x < W - 84; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 66);
    ctx.lineTo(x + step * 0.5, 86);
    ctx.lineTo(x + step, 66);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, H - 66);
    ctx.lineTo(x + step * 0.5, H - 86);
    ctx.lineTo(x + step, H - 66);
    ctx.closePath();
    ctx.fill();
  }
  for (let y = 88; y < H - 96; y += step) {
    ctx.beginPath();
    ctx.moveTo(66, y);
    ctx.lineTo(86, y + step * 0.5);
    ctx.lineTo(66, y + step);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W - 66, y);
    ctx.lineTo(W - 86, y + step * 0.5);
    ctx.lineTo(W - 66, y + step);
    ctx.closePath();
    ctx.fill();
  }

  // Inner field in warm oatmeal-sand with charcoal & terracotta kilim lattice
  ctx.fillStyle = cream;
  ctx.fillRect(98, 98, W - 196, H - 196);

  ctx.strokeStyle = deepRust;
  ctx.lineWidth = 5;
  ctx.strokeRect(108, 108, W - 216, H - 216);

  // Subtle background diamond trellis across inner field
  ctx.strokeStyle = 'rgba(42, 40, 37, 0.14)';
  ctx.lineWidth = 2;
  const grid = 48;
  for (let gx = 120; gx < W - 120; gx += grid) {
    for (let gy = 120; gy < H - 120; gy += grid) {
      ctx.beginPath();
      ctx.moveTo(gx, gy - 18);
      ctx.lineTo(gx + 18, gy);
      ctx.lineTo(gx, gy + 18);
      ctx.lineTo(gx - 18, gy);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Helper to draw stepped geometric medallion
  function drawMedallion(cx, cy, rx, ry, outerCol, midCol, coreCol) {
    const layers = [
      [1.0, charcoal],
      [0.88, outerCol],
      [0.68, cream],
      [0.54, midCol],
      [0.34, charcoal],
      [0.2, coreCol],
    ];
    for (const [scale, col] of layers) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry * scale);
      ctx.lineTo(cx + rx * scale, cy);
      ctx.lineTo(cx, cy + ry * scale);
      ctx.lineTo(cx - rx * scale, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 3 Centerpiece kilim medallions + corner sage/amber accents
  drawMedallion(W * 0.5, H * 0.5, 175, 165, terracotta, amber, cream);
  drawMedallion(W * 0.25, H * 0.5, 105, 110, sage, terracotta, amber);
  drawMedallion(W * 0.75, H * 0.5, 105, 110, sage, terracotta, amber);

  const corners = [
    [168, 165],
    [W - 168, 165],
    [168, H - 165],
    [W - 168, H - 165],
  ];
  for (const [cx, cy] of corners) {
    drawMedallion(cx, cy, 46, 42, amber, terracotta, cream);
  }

  // Tactile low-pile warp & weft weave across the whole rug
  const weaveTile = makeCanvas(16, 16);
  const wCtx = weaveTile.getContext('2d');
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y += 2) {
    for (let x = 0; x < 16; x += 4) {
      const off = (y % 4 === 0) ? 0 : 2;
      wCtx.fillStyle = '#b6b6b6';
      wCtx.fillRect((x + off) % 16, y, 2, 1);
      wCtx.fillStyle = '#525252';
      wCtx.fillRect((x + off + 2) % 16, y, 2, 1);
    }
  }

  bCtx.fillStyle = bCtx.createPattern(weaveTile, 'repeat');
  bCtx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.globalAlpha = 0.17;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(weaveTile, 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const result = {
    map: finalizeTexture(diffCanvas, { srgb: true }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false }),
  };
  _textureCache.set(cacheKey, result);
  return result;
}

/**
 * Framed nerd-cave wall posters:
 * - "3D PRINT TROUBLESHOOTING"
 * - "CTRL+Z DOES NOT WORK ON CATS"
 * - "SERVER UPTIME: 0 DAYS"
 * - "RETRO SCHEMATIC: LAVA LAMP"
 */
export function createPosterTexture(variant = '3D PRINT TROUBLESHOOTING') {
  const cacheKey = `poster_${variant}`;
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  const W = 512;
  const H = 680;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');

  if (variant === '3D PRINT TROUBLESHOOTING') {
    // Crisp cream workshop chart with teal-slate blueprint grid
    ctx.fillStyle = '#f3ead9';
    ctx.fillRect(0, 0, W, H);

    // Header banner
    ctx.fillStyle = '#1f2933';
    ctx.fillRect(24, 24, W - 48, 88);
    ctx.fillStyle = '#e87a24';
    ctx.fillRect(24, 104, W - 48, 8);

    ctx.fillStyle = '#f6efe4';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('3D PRINT GUIDE', W / 2, 62);
    ctx.fillStyle = '#f5b935';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('BASEMENT MAKER LAB // REV 4.2', W / 2, 90);

    // 2x2 diagnostic grid
    const boxes = [
      { x: 34, y: 134, title: '1. BED LEVEL OK', sub: 'Clean squish', kind: 'ok' },
      { x: 266, y: 134, title: '2. NOZZLE HIGH', sub: 'Loose strings', kind: 'high' },
      { x: 34, y: 368, title: '3. WET FILAMENT', sub: 'Popping blobs', kind: 'wet' },
      { x: 266, y: 368, title: '4. CAT ON BED', sub: '99.8% OF FAILS!', kind: 'cat' },
    ];

    for (const b of boxes) {
      const bw = 212;
      const bh = 212;
      ctx.fillStyle = b.kind === 'cat' ? '#2c221e' : '#e6dcc8';
      ctx.fillRect(b.x, b.y, bw, bh);
      ctx.strokeStyle = b.kind === 'cat' ? '#d62828' : '#3d4c5c';
      ctx.lineWidth = b.kind === 'cat' ? 4 : 2.5;
      ctx.strokeRect(b.x, b.y, bw, bh);

      // Bed line
      const bedY = b.y + 132;
      ctx.strokeStyle = b.kind === 'cat' ? '#f59e0b' : '#2d3748';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x + 22, bedY);
      ctx.lineTo(b.x + bw - 22, bedY);
      ctx.stroke();

      if (b.kind === 'ok') {
        // Neat cyan Benchy silhouette
        ctx.fillStyle = '#179c8c';
        ctx.fillRect(b.x + 70, bedY - 26, 72, 24);
        ctx.fillRect(b.x + 88, bedY - 54, 34, 28);
        ctx.fillStyle = '#2d3748';
        ctx.beginPath();
        ctx.moveTo(b.x + 98, b.y + 24);
        ctx.lineTo(b.x + 114, b.y + 24);
        ctx.lineTo(b.x + 106, b.y + 44);
        ctx.closePath();
        ctx.fill();
      } else if (b.kind === 'high') {
        ctx.strokeStyle = '#e87a24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          ctx.moveTo(b.x + 42 + i * 22, bedY - 6 - (i % 2) * 14);
          ctx.lineTo(b.x + 60 + i * 22, bedY - 22 + (i % 2) * 12);
        }
        ctx.stroke();
      } else if (b.kind === 'wet') {
        ctx.fillStyle = '#d97706';
        for (let i = 0; i < 12; i++) {
          ctx.beginPath();
          ctx.arc(b.x + 48 + (i * 29) % 120, bedY - 12 - (i * 17) % 45, 5 + (i % 4), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Loafing orange cat + spaghetti chaos!
        ctx.strokeStyle = '#ff7b24';
        ctx.lineWidth = 3;
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.arc(b.x + 65 + (i * 19) % 95, bedY - 38 - (i * 13) % 36, 16, 0, Math.PI * 1.6);
          ctx.stroke();
        }
        // Cat silhouette sitting proudly on heated bed
        ctx.fillStyle = '#e87a24';
        ctx.beginPath();
        ctx.ellipse(b.x + 108, bedY - 20, 44, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(b.x + 76, bedY - 40, 18, 0, Math.PI * 2);
        ctx.fill();
        // Ears
        ctx.beginPath();
        ctx.moveTo(b.x + 60, bedY - 50);
        ctx.lineTo(b.x + 66, bedY - 68);
        ctx.lineTo(b.x + 76, bedY - 54);
        ctx.moveTo(b.x + 76, bedY - 54);
        ctx.lineTo(b.x + 88, bedY - 68);
        ctx.lineTo(b.x + 92, bedY - 50);
        ctx.fill();
        // Glowing eyes
        ctx.fillStyle = '#fff5d6';
        ctx.fillRect(b.x + 68, bedY - 43, 5, 5);
        ctx.fillRect(b.x + 80, bedY - 43, 5, 5);
      }

      ctx.fillStyle = b.kind === 'cat' ? '#ff9f43' : '#1f2933';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(b.title, b.x + bw / 2, b.y + 168);
      ctx.fillStyle = b.kind === 'cat' ? '#f87171' : '#52606d';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(b.sub, b.x + bw / 2, b.y + 192);
    }

    // Footer bar
    ctx.fillStyle = '#d62828';
    ctx.fillRect(34, 602, W - 68, 46);
    ctx.fillStyle = '#fff8ee';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('WARNING: 60°C HEATED BED = CAT MAGNET', W / 2, 631);
  } else if (variant === 'CTRL+Z DOES NOT WORK ON CATS') {
    // Bold mid-century charcoal & marmalade screenprint poster
    ctx.fillStyle = '#212326';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 6;
    ctx.strokeRect(22, 22, W - 44, H - 44);

    // Keycaps [CTRL] + [Z]
    function drawKeycap(x, y, w, h, label) {
      ctx.fillStyle = '#b5a895';
      ctx.beginPath();
      ctx.roundRect(x, y + 8, w, h, 12);
      ctx.fill();
      ctx.fillStyle = '#f3ead9';
      ctx.beginPath();
      ctx.roundRect(x + 6, y, w - 12, h - 8, 10);
      ctx.fill();
      ctx.fillStyle = '#212326';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + h / 2 + 8);
    }

    drawKeycap(62, 62, 178, 86, 'CTRL');
    ctx.fillStyle = '#e87a24';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('+', 274, 118);
    drawKeycap(308, 62, 138, 86, 'Z');

    // Bold headline
    ctx.fillStyle = '#e87a24';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('DOES NOT WORK', W / 2, 218);
    ctx.fillStyle = '#f6efe4';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('ON CATS.', W / 2, 278);

    // Graphic illustration: sleek Russian Blue pawing a tipping espresso mug off desk edge
    ctx.fillStyle = '#bf5231';
    ctx.beginPath();
    ctx.arc(W / 2, 438, 122, 0, Math.PI * 2);
    ctx.fill();

    // Desk ledge
    ctx.fillStyle = '#eadcc7';
    ctx.fillRect(70, 492, 250, 22);

    // Cat silhouette extending mischievous paw
    ctx.fillStyle = '#3b495c';
    ctx.beginPath();
    ctx.ellipse(165, 452, 56, 40, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(208, 402, 30, 0, Math.PI * 2);
    ctx.fill();
    // Pointed ears
    ctx.beginPath();
    ctx.moveTo(184, 382);
    ctx.lineTo(190, 350);
    ctx.lineTo(206, 376);
    ctx.moveTo(212, 376);
    ctx.lineTo(228, 350);
    ctx.lineTo(234, 384);
    ctx.fill();
    // Bright emerald eyes
    ctx.fillStyle = '#38e58c';
    ctx.beginPath();
    ctx.arc(202, 400, 5, 0, Math.PI * 2);
    ctx.arc(220, 400, 5, 0, Math.PI * 2);
    ctx.fill();
    // Extended swatting arm
    ctx.strokeStyle = '#3b495c';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(212, 446);
    ctx.lineTo(312, 462);
    ctx.stroke();

    // Tipping coffee mug + splash
    ctx.save();
    ctx.translate(358, 474);
    ctx.rotate(0.62);
    ctx.fillStyle = '#f6efe4';
    ctx.fillRect(-22, -28, 44, 52);
    ctx.strokeStyle = '#f6efe4';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(22, -2, 13, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#3a1f10';
    ctx.beginPath();
    ctx.arc(392, 512, 12, 0, Math.PI * 2);
    ctx.arc(412, 538, 9, 0, Math.PI * 2);
    ctx.arc(382, 548, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b5ada2';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('SAVE OFTEN // GUARD YOUR ESPRESSO', W / 2, 622);
  } else if (variant === 'SERVER UPTIME: 0 DAYS') {
    // Homelab industrial safety sign
    ctx.fillStyle = '#f2ede2';
    ctx.fillRect(0, 0, W, H);

    // Hazard stripe top bar
    ctx.save();
    ctx.beginPath();
    ctx.rect(20, 20, W - 40, 44);
    ctx.clip();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(20, 20, W - 40, 44);
    ctx.fillStyle = '#1f2328';
    for (let sx = -40; sx < W + 40; sx += 44) {
      ctx.beginPath();
      ctx.moveTo(sx, 20);
      ctx.lineTo(sx + 22, 20);
      ctx.lineTo(sx - 4, 64);
      ctx.lineTo(sx - 26, 64);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#1f2328';
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    ctx.fillStyle = '#1f2328';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HOMELAB SAFETY NOTICE', W / 2, 108);

    ctx.fillStyle = '#d62828';
    ctx.fillRect(48, 132, W - 96, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('SERVER UPTIME RECORD', W / 2, 168);

    // Giant flip-card zero
    ctx.fillStyle = '#1d2024';
    ctx.beginPath();
    ctx.roundRect(146, 208, 220, 210, 16);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 164px monospace';
    ctx.fillText('0', W / 2, 370);

    // Flip split line
    ctx.strokeStyle = '#111315';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(146, 313);
    ctx.lineTo(366, 313);
    ctx.stroke();

    ctx.fillStyle = '#1f2328';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('CONSECUTIVE DAYS', W / 2, 464);
    ctx.fillStyle = '#525860';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('WITHOUT UNPLUGGED ETHERNET', W / 2, 496);

    // Unplugged power cord graphic
    ctx.strokeStyle = '#212529';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(82, 566);
    ctx.bezierCurveTo(150, 540, 175, 590, 224, 566);
    ctx.stroke();
    ctx.fillStyle = '#d62828';
    ctx.fillRect(222, 550, 32, 32);
    ctx.fillStyle = '#b5ada2';
    ctx.fillRect(254, 555, 14, 6);
    ctx.fillRect(254, 569, 14, 6);

    // Sparks!
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    for (const ang of [-0.6, 0, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(282, 566);
      ctx.lineTo(282 + Math.cos(ang) * 28, 566 + Math.sin(ang) * 28);
      ctx.stroke();
    }

    ctx.fillStyle = '#d62828';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('SUSPECTS: BYTE & ORANGE', W / 2, 632);
  } else {
    // "RETRO SCHEMATIC: LAVA LAMP" — Technical blueprint in deep slate-teal & warm gold
    ctx.fillStyle = '#142834';
    ctx.fillRect(0, 0, W, H);

    // Blueprint grid
    ctx.strokeStyle = 'rgba(138, 196, 218, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x < W; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x, H - 20);
      ctx.stroke();
    }
    for (let y = 20; y < H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(W - 20, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#8ecae6';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.strokeRect(32, 32, W - 64, H - 64);

    ctx.fillStyle = '#f6efe4';
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FIG. 1 // LAVA LAMP APPARATUS', W / 2, 74);
    ctx.fillStyle = '#ffb703';
    ctx.font = '14px monospace';
    ctx.fillText('THERMO-KINETIC WAX CONVECTION — PAT. 1963', W / 2, 98);

    // Lava lamp technical cross-section
    const cx = W * 0.46;
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3.5;

    // Cap
    ctx.beginPath();
    ctx.moveTo(cx - 26, 146);
    ctx.lineTo(cx + 26, 146);
    ctx.lineTo(cx + 36, 196);
    ctx.lineTo(cx - 36, 196);
    ctx.closePath();
    ctx.stroke();

    // Glass bottle
    ctx.beginPath();
    ctx.moveTo(cx - 36, 196);
    ctx.lineTo(cx - 74, 412);
    ctx.lineTo(cx + 74, 412);
    ctx.lineTo(cx + 36, 196);
    ctx.stroke();

    // Spun metal double-cone base
    ctx.beginPath();
    ctx.moveTo(cx - 74, 412);
    ctx.lineTo(cx - 42, 486);
    ctx.lineTo(cx - 68, 548);
    ctx.lineTo(cx + 68, 548);
    ctx.lineTo(cx + 42, 486);
    ctx.lineTo(cx + 74, 412);
    ctx.stroke();

    // Glowing amber/coral wax globules inside schematic
    ctx.fillStyle = 'rgba(255, 159, 28, 0.85)';
    ctx.beginPath();
    ctx.ellipse(cx - 8, 355, 32, 42, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 14, 268, 22, 29, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - 10, 218, 12, 0, Math.PI * 2);
    ctx.fill();

    // Callouts
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#8ecae6';
    const callouts = [
      [cx + 38, 172, 352, 172, 'A. ANODIZED CAP'],
      [cx + 38, 268, 352, 268, 'B. MOLTEN WAX'],
      [cx + 58, 498, 352, 498, 'C. 40W COIL BULB'],
    ];
    for (const [x1, y1, x2, y2, text] of callouts) {
      ctx.strokeStyle = '#ffb703';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2 - 8, y2);
      ctx.stroke();
      ctx.fillText(text, x2, y2 + 4);
    }

    // Bottom blueprint title block
    ctx.strokeStyle = '#8ecae6';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 578, W - 96, 54);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('CAUTION: FRAGILE GLASS — KEEP AWAY FROM PAWS', W / 2, 610);
  }

  // Subtle paper sheen noise
  const grain = getNoisePatternCanvas(777, 128, 14);
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const tex = finalizeTexture(canvas, { srgb: true });
  _textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Corrugated kraft cardboard texture for shipping boxes and moving crates.
 */
export function createCardboardTexture(variant = 'fits_ships') {
  const cacheKey = `cardboard_${variant}`;
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  const W = 512;
  const H = 512;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(variant === 'fits_ships' ? 404 : 808);

  ctx.fillStyle = '#c49662';
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical corrugation ribs
  for (let x = 0; x < W; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(150, 108, 62, 0.14)' : 'rgba(222, 184, 138, 0.1)';
    ctx.fillRect(x, 0, 3, H);
  }

  // Kraft fibers
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(120, 82, 42, 0.2)' : 'rgba(232, 198, 152, 0.16)';
    ctx.fillRect(rand() * W, rand() * H, 2 + rand() * 5, 1.5);
  }

  // Shipping label & stencil
  ctx.fillStyle = '#f5efe4';
  ctx.fillRect(48, 86, 240, 148);
  ctx.strokeStyle = '#2d2926';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 86, 240, 148);

  ctx.fillStyle = '#d62828';
  ctx.fillRect(48, 86, 240, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(variant === 'fits_ships' ? 'PRIORITY CAT PARCEL' : 'HEAVY WORKSHOP GEAR', 168, 108);

  ctx.fillStyle = '#22201e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(variant === 'fits_ships' ? 'DELUXE CAT CONDO' : 'BASEMENT ARCHIVE', 168, 146);
  ctx.font = '15px monospace';
  ctx.fillText(variant === 'fits_ships' ? 'CONTENTS: IGNORED' : 'BOX: CERTIFIED STEP', 168, 172);

  // Barcode stripes
  for (let bx = 76; bx < 256; bx += 7) {
    ctx.fillRect(bx, 188, (bx % 3) + 2, 30);
  }

  // This Side Up arrows
  ctx.strokeStyle = '#3b2b1a';
  ctx.fillStyle = '#3b2b1a';
  ctx.lineWidth = 5;
  for (const ax of [368, 418]) {
    ctx.beginPath();
    ctx.moveTo(ax, 215);
    ctx.lineTo(ax, 138);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax - 14, 154);
    ctx.lineTo(ax, 128);
    ctx.lineTo(ax + 14, 154);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(348, 224, 92, 6);

  const tex = finalizeTexture(canvas, { srgb: true });
  _textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Plush carpet + wound sisal rope textures for the Deluxe 3-Tier Cat Condo.
 */
export function createCatCondoTextures() {
  const cacheKey = 'cat_condo_tex';
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  // Sisal rope texture
  const sCanvas = makeCanvas(256, 256);
  const sCtx = sCanvas.getContext('2d');
  const sBump = makeCanvas(256, 256);
  const sbCtx = sBump.getContext('2d');

  sCtx.fillStyle = '#cbb082';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = 'rgb(128,128,128)';
  sbCtx.fillRect(0, 0, 256, 256);

  const coils = 16;
  const ch = 256 / coils;
  for (let i = 0; i < coils; i++) {
    const y = i * ch;
    const g = sCtx.createLinearGradient(0, y, 0, y + ch);
    g.addColorStop(0, '#a68958');
    g.addColorStop(0.45, '#dec496');
    g.addColorStop(1, '#8f7345');
    sCtx.fillStyle = g;
    sCtx.fillRect(0, y, 256, ch);

    const bg = sbCtx.createLinearGradient(0, y, 0, y + ch);
    bg.addColorStop(0, 'rgb(60,60,60)');
    bg.addColorStop(0.5, 'rgb(235,235,235)');
    bg.addColorStop(1, 'rgb(60,60,60)');
    sbCtx.fillStyle = bg;
    sbCtx.fillRect(0, y, 256, ch);

    // Diagonal hemp twist lines
    sCtx.strokeStyle = 'rgba(112, 88, 48, 0.35)';
    sCtx.lineWidth = 2;
    for (let x = -16; x < 272; x += 14) {
      sCtx.beginPath();
      sCtx.moveTo(x, y);
      sCtx.lineTo(x + 9, y + ch);
      sCtx.stroke();
    }
  }

  // Soft oatmeal-cream plush faux-fur texture
  const pCanvas = makeCanvas(256, 256);
  const pCtx = pCanvas.getContext('2d');
  const rand = createSeededRandom(3030);
  pCtx.fillStyle = '#dfd5c5';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 205 + Math.round((rand() - 0.5) * 32);
    pCtx.fillStyle = `rgb(${v}, ${v - 8}, ${v - 20})`;
    pCtx.fillRect(rand() * 256, rand() * 256, 2, 3);
  }

  const result = {
    sisalMap: finalizeTexture(sCanvas, { srgb: true, repeat: [1, 3] }),
    sisalBump: finalizeTexture(sBump, { srgb: false, repeat: [1, 3] }),
    plushMap: finalizeTexture(pCanvas, { srgb: true, repeat: [2, 2] }),
  };
  _textureCache.set(cacheKey, result);
  return result;
}

/**
 * Starry deep-slate twilight skybox texture behind the high basement egress hopper window.
 * Cool midnight blue-silver palette (no purple).
 */
export function createStarryTwilightTexture() {
  const cacheKey = 'egress_twilight_sky';
  if (_textureCache.has(cacheKey)) return _textureCache.get(cacheKey);

  const W = 512;
  const H = 320;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const rand = createSeededRandom(7171);

  const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, '#081221');
  skyGrad.addColorStop(0.58, '#132946');
  skyGrad.addColorStop(0.86, '#234466');
  skyGrad.addColorStop(1, '#335c7d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Stars
  for (let i = 0; i < 130; i++) {
    const sx = rand() * W;
    const sy = rand() * (H * 0.78);
    const r = 0.6 + rand() * 1.6;
    const alpha = 0.45 + rand() * 0.55;
    ctx.fillStyle = `rgba(226, 240, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing silver-blue crescent moon
  const mx = W * 0.72;
  const my = H * 0.3;
  const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 64);
  moonGlow.addColorStop(0, 'rgba(210, 232, 255, 0.55)');
  moonGlow.addColorStop(1, 'rgba(210, 232, 255, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(mx, my, 64, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#eef6ff';
  ctx.beginPath();
  ctx.arc(mx, my, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e2038';
  ctx.beginPath();
  ctx.arc(mx - 8, my - 5, 19, 0, Math.PI * 2);
  ctx.fill();

  // Subtle backyard pine silhouettes & fence along ground level outside egress well
  ctx.fillStyle = '#07101c';
  ctx.fillRect(0, H - 34, W, 34);
  for (let tx = 18; tx < W; tx += 46) {
    const th = 36 + rand() * 44;
    ctx.beginPath();
    ctx.moveTo(tx - 22, H - 30);
    ctx.lineTo(tx, H - 30 - th);
    ctx.lineTo(tx + 22, H - 30);
    ctx.closePath();
    ctx.fill();
  }

  const tex = finalizeTexture(canvas, { srgb: true });
  _textureCache.set(cacheKey, tex);
  return tex;
}
