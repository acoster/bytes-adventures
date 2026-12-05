import * as THREE from 'three';

const _canvasCache = new Map();
const _textureCache = new Map();

function createSeededRandom(seed = 2026) {
  let s = seed >>> 0;
  return function rand() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width, height) {
  const w = Math.min(512, width);
  const h = Math.min(512, height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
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

function getCachedTexturePair(baseKey, repeat, buildCanvasesFn) {
  const repKey = repeat ? `${repeat[0].toFixed(3)}x${repeat[1].toFixed(3)}` : 'clamp';
  const fullKey = `${baseKey}_${repKey}`;
  if (_textureCache.has(fullKey)) {
    return _textureCache.get(fullKey);
  }

  let canvases = _canvasCache.get(baseKey);
  if (!canvases) {
    canvases = buildCanvasesFn();
    _canvasCache.set(baseKey, canvases);
  }

  const pair = {
    map: finalizeTexture(canvases.diffCanvas, { srgb: true, repeat }),
    bumpMap: canvases.bumpCanvas
      ? finalizeTexture(canvases.bumpCanvas, { srgb: false, repeat })
      : null,
  };
  _textureCache.set(fullKey, pair);
  return pair;
}

/**
 * 1. Terrazzofino (L 0.01 Wohnen/Essen/Küche + L 0.09 Entrée)
 * Sleek warm mid-light stone terrazzo (#b4aca0) with subtle mineral aggregate flecks & bump map.
 */
export function createTerrazzoTextures(repeat = [3, 3]) {
  return getCachedTexturePair('terrazzofino', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(4101);

    // Mid-warm stone binder (#b4aca0 = rgb(180, 172, 160)) — never blinding white
    dCtx.fillStyle = '#b4aca0';
    dCtx.fillRect(0, 0, W, H);

    bCtx.fillStyle = 'rgb(132,132,132)';
    bCtx.fillRect(0, 0, W, H);

    // Subtle tonal stone clouding
    for (let i = 0; i < 65; i++) {
      const cx = rand() * W;
      const cy = rand() * H;
      const r = 24 + rand() * 68;
      const warm = rand() > 0.5;
      const g = dCtx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(
        0,
        warm ? 'rgba(192, 184, 171, 0.14)' : 'rgba(166, 158, 146, 0.14)'
      );
      g.addColorStop(1, 'rgba(180, 172, 160, 0)');
      dCtx.fillStyle = g;
      dCtx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    // Fine mineral aggregate flecks (Swiss Terrazzofino fine-grain mix)
    const chipPalette = [
      '#cfc7ba', // warm Dolomite cream
      '#9b9286', // smoked limestone
      '#847c72', // warm basalt grey
      '#c3b29d', // Jura ochre-sand
      '#a89482', // muted sienna stone
      '#6d675f', // dark slate speck
      '#dad3c7', // quartz chip
    ];

    const drawChip = (ctx, x, y, rx, ry, rot, fill) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = fill;
      ctx.beginPath();
      const sides = 5 + Math.floor(rand() * 3);
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const jitter = 0.72 + rand() * 0.42;
        const px = Math.cos(ang) * rx * jitter;
        const py = Math.sin(ang) * ry * jitter;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // Wrap chips across borders for seamless tiling
    for (let i = 0; i < 1350; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const isMedium = rand() < 0.22;
      const rx = isMedium ? 2.4 + rand() * 3.4 : 0.9 + rand() * 2.0;
      const ry = rx * (0.65 + rand() * 0.55);
      const rot = rand() * Math.PI;
      const color = chipPalette[Math.floor(rand() * chipPalette.length)];
      const bumpVal = 126 + Math.floor(rand() * 22);
      const bumpFill = `rgb(${bumpVal},${bumpVal},${bumpVal})`;

      for (const ox of [-W, 0, W]) {
        for (const oy of [-H, 0, H]) {
          if (
            x + ox >= -10 &&
            x + ox <= W + 10 &&
            y + oy >= -10 &&
            y + oy <= H + 10
          ) {
            drawChip(dCtx, x + ox, y + oy, rx, ry, rot, color);
            drawChip(bCtx, x + ox, y + oy, rx, ry, rot, bumpFill);
          }
        }
      }
    }

    // Subtle honed expansion joint hairlines (2x2 slab grid per 512 tile)
    dCtx.strokeStyle = 'rgba(138, 130, 120, 0.35)';
    dCtx.lineWidth = 1.2;
    bCtx.strokeStyle = 'rgb(96,96,96)';
    bCtx.lineWidth = 1.5;
    for (const pos of [256]) {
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
 * 2. Parkett (Zimmer 01, 02, 03, 04)
 * Warm European honey-oak plank/strip parquet with subtle wood grain & plank seams.
 */
export function createParquetTextures(repeat = [3, 3]) {
  return getCachedTexturePair('parkett_oak', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(7704);

    dCtx.fillStyle = '#ad8150';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(135,135,135)';
    bCtx.fillRect(0, 0, W, H);

    const strips = 8; // 8 horizontal oak strips across 512px
    const stripH = H / strips;

    for (let r = 0; r < strips; r++) {
      const y0 = r * stripH;
      const stagger = ((r * 173) % 256);
      const plankLen = 256;

      for (let c = -1; c <= 2; c++) {
        const x0 = c * plankLen + stagger;
        const tone = (rand() - 0.5) * 20;
        const baseR = Math.round(176 + tone);
        const baseG = Math.round(131 + tone * 0.82);
        const baseB = Math.round(82 + tone * 0.58);

        const grad = dCtx.createLinearGradient(x0, y0, x0, y0 + stripH);
        grad.addColorStop(0, `rgb(${baseR + 5}, ${baseG + 4}, ${baseB + 3})`);
        grad.addColorStop(0.5, `rgb(${baseR}, ${baseG}, ${baseB})`);
        grad.addColorStop(1, `rgb(${baseR - 6}, ${baseG - 5}, ${baseB - 4})`);
        dCtx.fillStyle = grad;
        dCtx.fillRect(x0, y0, plankLen, stripH);

        const bVal = Math.round(134 + (rand() - 0.5) * 10);
        bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        bCtx.fillRect(x0, y0, plankLen, stripH);

        // Fine longitudinal oak wood grain fibers
        for (let g = 0; g < 18; g++) {
          const gy = y0 + 2 + rand() * (stripH - 4);
          const wave = (rand() - 0.5) * 4.5;
          const darkGrain = rand() > 0.35;
          dCtx.strokeStyle = darkGrain
            ? `rgba(112, 74, 38, ${0.08 + rand() * 0.12})`
            : `rgba(212, 172, 122, ${0.07 + rand() * 0.09})`;
          dCtx.lineWidth = 0.7 + rand() * 1.2;
          dCtx.beginPath();
          dCtx.moveTo(x0, gy);
          dCtx.quadraticCurveTo(x0 + plankLen * 0.5, gy + wave, x0 + plankLen, gy);
          dCtx.stroke();

          bCtx.strokeStyle = darkGrain ? 'rgba(112,112,112,0.28)' : 'rgba(150,150,150,0.22)';
          bCtx.lineWidth = 0.9;
          bCtx.beginPath();
          bCtx.moveTo(x0, gy);
          bCtx.quadraticCurveTo(x0 + plankLen * 0.5, gy + wave, x0 + plankLen, gy);
          bCtx.stroke();
        }

        // Occasional subtle oak medullary ray / small knot
        if (rand() < 0.32) {
          const kx = x0 + 28 + rand() * (plankLen - 56);
          const ky = y0 + 12 + rand() * (stripH - 24);
          const kg = dCtx.createRadialGradient(kx, ky, 1, kx, ky, 9);
          kg.addColorStop(0, 'rgba(98, 63, 30, 0.38)');
          kg.addColorStop(1, 'rgba(98, 63, 30, 0)');
          dCtx.fillStyle = kg;
          dCtx.fillRect(kx - 10, ky - 10, 20, 20);
        }

        // Vertical plank end-seam
        dCtx.strokeStyle = 'rgba(86, 56, 28, 0.55)';
        dCtx.lineWidth = 1.4;
        dCtx.beginPath();
        dCtx.moveTo(x0, y0);
        dCtx.lineTo(x0, y0 + stripH);
        dCtx.stroke();

        bCtx.strokeStyle = 'rgb(76,76,76)';
        bCtx.lineWidth = 1.8;
        bCtx.beginPath();
        bCtx.moveTo(x0, y0);
        bCtx.lineTo(x0, y0 + stripH);
        bCtx.stroke();
      }

      // Horizontal strip bevel seam
      dCtx.strokeStyle = 'rgba(82, 53, 26, 0.62)';
      dCtx.lineWidth = 1.4;
      dCtx.beginPath();
      dCtx.moveTo(0, y0);
      dCtx.lineTo(W, y0);
      dCtx.stroke();

      bCtx.strokeStyle = 'rgb(74,74,74)';
      bCtx.lineWidth = 2.0;
      bCtx.beginPath();
      bCtx.moveTo(0, y0);
      bCtx.lineTo(W, y0);
      bCtx.stroke();
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 3. Platten Ceramic Bath Tile (Bad/WC, Dusche/WC, Abstellraum)
 * Modern warm grey-sand architectural porcelain floor/wall grid tiles.
 */
export function createPlattenTileTextures(repeat = [3, 3]) {
  return getCachedTexturePair('platten_bath', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(3082);

    // Grout base
    dCtx.fillStyle = '#807b72';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(70,70,70)';
    bCtx.fillRect(0, 0, W, H);

    const cols = 4;
    const rows = 4;
    const cw = W / cols;
    const rh = H / rows;
    const grout = 3.5;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = c * cw + grout * 0.5;
        const y0 = r * rh + grout * 0.5;
        const tw = cw - grout;
        const th = rh - grout;

        const delta = Math.round((rand() - 0.5) * 7);
        const tr = 169 + delta;
        const tg = 163 + delta;
        const tb = 153 + delta;

        const grad = dCtx.createLinearGradient(x0, y0, x0 + tw, y0 + th);
        grad.addColorStop(0, `rgb(${tr + 4}, ${tg + 4}, ${tb + 3})`);
        grad.addColorStop(0.5, `rgb(${tr}, ${tg}, ${tb})`);
        grad.addColorStop(1, `rgb(${tr - 4}, ${tg - 4}, ${tb - 3})`);
        dCtx.fillStyle = grad;
        dCtx.fillRect(x0, y0, tw, th);

        bCtx.fillStyle = 'rgb(148,148,148)';
        bCtx.fillRect(x0, y0, tw, th);

        // Subtle stone-vein clouding inside each porcelain tile
        for (let v = 0; v < 7; v++) {
          const vx = x0 + rand() * tw;
          const vy = y0 + rand() * th;
          const vr = 12 + rand() * 28;
          const vg = dCtx.createRadialGradient(vx, vy, 1, vx, vy, vr);
          vg.addColorStop(
            0,
            rand() > 0.5 ? 'rgba(190,185,175,0.13)' : 'rgba(142,136,126,0.12)'
          );
          vg.addColorStop(1, 'rgba(169,163,153,0)');
          dCtx.fillStyle = vg;
          dCtx.fillRect(x0, y0, tw, th);
        }

        // Crisp bevel highlight
        dCtx.strokeStyle = 'rgba(205, 200, 190, 0.35)';
        dCtx.lineWidth = 1;
        dCtx.strokeRect(x0 + 0.5, y0 + 0.5, tw - 1, th - 1);
      }
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 4. Sitzplatz Outdoor Pavers (L 0.10 Sitzplatz)
 * Large-format Swiss granite/concrete patio slabs (60x60cm grid).
 */
export function createSitzplatzPaverTextures(repeat = [4, 3]) {
  return getCachedTexturePair('sitzplatz_pavers', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(6060);

    // Joint sand/mortar base
    dCtx.fillStyle = '#5e5b55';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(52,52,52)';
    bCtx.fillRect(0, 0, W, H);

    // 2x2 large 60x60cm slabs per 512x512 tile (1 repeat = 1.20m)
    const grid = 2;
    const sw = W / grid;
    const sh = H / grid;
    const joint = 5;

    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const x0 = c * sw + joint * 0.5;
        const y0 = r * sh + joint * 0.5;
        const w = sw - joint;
        const h = sh - joint;

        const shift = Math.round((rand() - 0.5) * 9);
        const br = 152 + shift;
        const bg = 149 + shift;
        const bb = 142 + shift;

        const g = dCtx.createLinearGradient(x0, y0, x0 + w, y0 + h);
        g.addColorStop(0, `rgb(${br + 5}, ${bg + 5}, ${bb + 4})`);
        g.addColorStop(1, `rgb(${br - 5}, ${bg - 5}, ${bb - 4})`);
        dCtx.fillStyle = g;
        dCtx.fillRect(x0, y0, w, h);

        bCtx.fillStyle = 'rgb(146,146,146)';
        bCtx.fillRect(x0, y0, w, h);

        // Bush-hammered Swiss granite salt-and-pepper mineral flecks
        for (let s = 0; s < 420; s++) {
          const sx = x0 + 2 + rand() * (w - 4);
          const sy = y0 + 2 + rand() * (h - 4);
          const sz = 1 + rand() * 2.1;
          const light = rand() > 0.48;
          dCtx.fillStyle = light
            ? `rgba(202, 198, 190, ${0.18 + rand() * 0.2})`
            : `rgba(98, 95, 89, ${0.18 + rand() * 0.22})`;
          dCtx.fillRect(sx, sy, sz, sz);

          const bv = light ? 160 : 126;
          bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bCtx.fillRect(sx, sy, sz, sz);
        }

        // Chamfered slab rim
        dCtx.strokeStyle = 'rgba(192, 188, 180, 0.42)';
        dCtx.lineWidth = 1.5;
        dCtx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
      }
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 5. Sichtbeton Ceiling (Decke: Sichtbeton)
 * Exposed architectural concrete ceiling texture with formwork panel seams & tie-hole grid.
 */
export function createSichtbetonTextures(repeat = [3, 3]) {
  return getCachedTexturePair('sichtbeton', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(8812);

    dCtx.fillStyle = '#a9a69f';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(136,136,136)';
    bCtx.fillRect(0, 0, W, H);

    // 2x4 formwork shuttering boards
    const rows = 4;
    const cols = 2;
    const pw = W / cols;
    const ph = H / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = c * pw;
        const y0 = r * ph;
        const delta = Math.round((rand() - 0.5) * 8);
        dCtx.fillStyle = `rgb(${169 + delta}, ${166 + delta}, ${159 + delta})`;
        dCtx.fillRect(x0, y0, pw, ph);

        // Soft concrete pour clouding
        for (let m = 0; m < 12; m++) {
          const mx = x0 + rand() * pw;
          const my = y0 + rand() * ph;
          const mr = 18 + rand() * 44;
          const mg = dCtx.createRadialGradient(mx, my, 2, mx, my, mr);
          mg.addColorStop(
            0,
            rand() > 0.5 ? 'rgba(186,183,176,0.15)' : 'rgba(145,142,135,0.14)'
          );
          mg.addColorStop(1, 'rgba(169,166,159,0)');
          dCtx.fillStyle = mg;
          dCtx.fillRect(x0, y0, pw, ph);
        }

        // Formwork panel seam
        dCtx.strokeStyle = 'rgba(124, 121, 115, 0.55)';
        dCtx.lineWidth = 1.5;
        dCtx.strokeRect(x0 + 0.5, y0 + 0.5, pw - 1, ph - 1);

        bCtx.strokeStyle = 'rgb(98,98,98)';
        bCtx.lineWidth = 2.0;
        bCtx.strokeRect(x0 + 0.5, y0 + 0.5, pw - 1, ph - 1);

        // Authentic Swiss formwork tie-holes (Schalungskonen) at panel corners
        for (const tx of [x0 + 38, x0 + pw - 38]) {
          const ty = y0 + ph * 0.5;
          dCtx.fillStyle = 'rgba(118, 115, 109, 0.78)';
          dCtx.beginPath();
          dCtx.arc(tx, ty, 5.2, 0, Math.PI * 2);
          dCtx.fill();

          dCtx.strokeStyle = 'rgba(186, 183, 176, 0.5)';
          dCtx.lineWidth = 1.1;
          dCtx.stroke();

          bCtx.fillStyle = 'rgb(78,78,78)';
          bCtx.beginPath();
          bCtx.arc(tx, ty, 5.2, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 6. Abrieb Plaster Wall (Wand: Abrieb)
 * Crisp warm Swiss off-white stucco plaster (#dedad2, warm mid-light tone so sunlit walls never clip).
 */
export function createAbriebPlasterTextures(repeat = [3, 2]) {
  return getCachedTexturePair('abrieb_plaster', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(1509);

    // Warm mid-light Swiss Abrieb off-white (#dedad2 = rgb(222, 218, 210))
    const dImg = dCtx.createImageData(W, H);
    const bImg = bCtx.createImageData(W, H);
    const dd = dImg.data;
    const bd = bImg.data;

    for (let i = 0; i < dd.length; i += 4) {
      const grain = (rand() - 0.5) * 11;
      dd[i] = Math.max(0, Math.min(242, Math.round(220 + grain)));
      dd[i + 1] = Math.max(0, Math.min(238, Math.round(216 + grain)));
      dd[i + 2] = Math.max(0, Math.min(232, Math.round(208 + grain * 0.92)));
      dd[i + 3] = 255;

      const bv = Math.max(85, Math.min(175, Math.round(128 + grain * 3.2)));
      bd[i] = bv;
      bd[i + 1] = bv;
      bd[i + 2] = bv;
      bd[i + 3] = 255;
    }

    dCtx.putImageData(dImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    // Subtle circular trowel swirl micro-relief (1.5mm Vollabrieb)
    for (let i = 0; i < 420; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 4 + rand() * 11;
      const a0 = rand() * Math.PI * 2;
      bCtx.strokeStyle = rand() > 0.5 ? 'rgba(155,155,155,0.22)' : 'rgba(102,102,102,0.22)';
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.arc(x, y, r, a0, a0 + 1.8);
      bCtx.stroke();
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 7. Lush Sunny Grassy Lawn
 * Vibrant emerald/meadow green grass with subtle mowing stripes, clover & tiny daisy flecks.
 */
export function createLawnGrassTextures(repeat = [12, 12]) {
  return getCachedTexturePair('sunny_lawn_grass', repeat, () => {
    const W = 512;
    const H = 512;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(5521);

    // Base rich meadow green
    dCtx.fillStyle = '#4e8f38';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(122,122,122)';
    bCtx.fillRect(0, 0, W, H);

    // Subtle alternating lawn-mowing stripes (2 pairs across 512px)
    for (let s = 0; s < 4; s++) {
      const sx = (s * W) / 4;
      const sw = W / 4;
      const g = dCtx.createLinearGradient(sx, 0, sx + sw, 0);
      if (s % 2 === 0) {
        g.addColorStop(0, 'rgba(116, 184, 72, 0.22)');
        g.addColorStop(0.5, 'rgba(128, 196, 80, 0.28)');
        g.addColorStop(1, 'rgba(116, 184, 72, 0.22)');
      } else {
        g.addColorStop(0, 'rgba(52, 108, 38, 0.16)');
        g.addColorStop(0.5, 'rgba(46, 98, 34, 0.22)');
        g.addColorStop(1, 'rgba(52, 108, 38, 0.16)');
      }
      dCtx.fillStyle = g;
      dCtx.fillRect(sx, 0, sw, H);
    }

    // Organic lush clover / moss patches
    for (let p = 0; p < 55; p++) {
      const px = rand() * W;
      const py = rand() * H;
      const pr = 18 + rand() * 46;
      const pg = dCtx.createRadialGradient(px, py, 2, px, py, pr);
      pg.addColorStop(
        0,
        rand() > 0.45 ? 'rgba(98, 168, 58, 0.22)' : 'rgba(58, 118, 40, 0.20)'
      );
      pg.addColorStop(1, 'rgba(78, 143, 56, 0)');
      dCtx.fillStyle = pg;
      dCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }

    // Thousands of crisp grass blades (wrapped seamlessly)
    const bladeColors = [
      '#63aa44',
      '#74ba50',
      '#478433',
      '#3b7329',
      '#84c65c',
      '#55993d',
    ];
    for (let b = 0; b < 3200; b++) {
      const bx = rand() * W;
      const by = rand() * H;
      const dx = (rand() - 0.5) * 4.5;
      const dy = -3.0 - rand() * 5.0;
      const col = bladeColors[Math.floor(rand() * bladeColors.length)];
      const bv = 112 + Math.floor(rand() * 48);

      dCtx.strokeStyle = col;
      dCtx.lineWidth = 1.1;
      dCtx.beginPath();
      dCtx.moveTo(bx, by);
      dCtx.lineTo(bx + dx, by + dy);
      dCtx.stroke();

      bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.lineWidth = 1.1;
      bCtx.beginPath();
      bCtx.moveTo(bx, by);
      bCtx.lineTo(bx + dx, by + dy);
      bCtx.stroke();
    }

    // Tiny wild Swiss meadow daisies & white clover flecks
    for (let f = 0; f < 46; f++) {
      const fx = 6 + rand() * (W - 12);
      const fy = 6 + rand() * (H - 12);
      const r = 1.4 + rand() * 1.4;
      dCtx.fillStyle = 'rgba(246, 244, 232, 0.86)';
      dCtx.beginPath();
      dCtx.arc(fx, fy, r, 0, Math.PI * 2);
      dCtx.fill();

      if (rand() > 0.35) {
        dCtx.fillStyle = '#eab308';
        dCtx.beginPath();
        dCtx.arc(fx, fy, r * 0.45, 0, Math.PI * 2);
        dCtx.fill();
      }
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 8. Rich Garden Soil & Bark Mulch Texture (for flowerbeds & terracotta pots)
 */
export function createMulchSoilTextures(repeat = [4, 2]) {
  return getCachedTexturePair('garden_mulch_soil', repeat, () => {
    const W = 256;
    const H = 256;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(9142);

    dCtx.fillStyle = '#473222';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(118,118,118)';
    bCtx.fillRect(0, 0, W, H);

    const tones = ['#5a3f2b', '#382619', '#6b4c34', '#4e3726', '#78583e'];
    for (let i = 0; i < 900; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const w = 2 + rand() * 7;
      const h = 1.5 + rand() * 3.5;
      const rot = rand() * Math.PI;

      dCtx.save();
      dCtx.translate(x, y);
      dCtx.rotate(rot);
      dCtx.fillStyle = tones[Math.floor(rand() * tones.length)];
      dCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
      dCtx.restore();

      const bv = 95 + Math.floor(rand() * 68);
      bCtx.save();
      bCtx.translate(x, y);
      bCtx.rotate(rot);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
      bCtx.restore();
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 9. Manicured Privet Hedge Foliage Texture
 */
export function createHedgeFoliageTextures(repeat = [4, 1.5]) {
  return getCachedTexturePair('privet_hedge', repeat, () => {
    const W = 256;
    const H = 256;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(6319);

    dCtx.fillStyle = '#255223';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(90,90,90)';
    bCtx.fillRect(0, 0, W, H);

    const leafPalette = ['#2f682b', '#3c7d35', '#4b9240', '#21491e', '#5ca64c'];
    for (let i = 0; i < 1400; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const rx = 2.5 + rand() * 4.2;
      const ry = 1.6 + rand() * 2.6;
      const rot = rand() * Math.PI;
      const col = leafPalette[Math.floor(rand() * leafPalette.length)];
      const bv = 100 + Math.floor(rand() * 68);

      dCtx.save();
      dCtx.translate(x, y);
      dCtx.rotate(rot);
      dCtx.fillStyle = col;
      dCtx.beginPath();
      dCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.restore();

      bCtx.save();
      bCtx.translate(x, y);
      bCtx.rotate(rot);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.beginPath();
      bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.restore();
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 10. Wood Veneer / Outdoor Teak / Larch Slats Texture
 */
export function createWoodVeneerTextures(variant = 'teak', repeat = [2, 2]) {
  return getCachedTexturePair(`wood_veneer_${variant}`, repeat, () => {
    const W = 256;
    const H = 256;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(variant === 'walnut' ? 3109 : 4208);

    const base =
      variant === 'walnut'
        ? [106, 74, 52]
        : variant === 'larch'
          ? [164, 122, 78]
          : [168, 116, 68]; // warm golden teak

    dCtx.fillStyle = `rgb(${base[0]}, ${base[1]}, ${base[2]})`;
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(132,132,132)';
    bCtx.fillRect(0, 0, W, H);

    for (let i = 0; i < 160; i++) {
      const y = rand() * H;
      const dark = rand() > 0.4;
      dCtx.strokeStyle = dark
        ? `rgba(58, 36, 18, ${0.1 + rand() * 0.14})`
        : `rgba(218, 178, 130, ${0.08 + rand() * 0.1})`;
      dCtx.lineWidth = 0.8 + rand() * 1.6;
      dCtx.beginPath();
      dCtx.moveTo(0, y);
      dCtx.bezierCurveTo(W * 0.33, y + (rand() - 0.5) * 6, W * 0.66, y + (rand() - 0.5) * 6, W, y);
      dCtx.stroke();
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 11. Striped Terracotta / Warm-Cream El-Sonnenstoren Sun Awning Texture
 */
export function createAwningStripeTexture(repeat = [5, 1]) {
  return getCachedTexturePair('el_sonnenstoren_awning', repeat, () => {
    const W = 256;
    const H = 256;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');

    // Warm sun-cream & Swiss terracotta architectural awning stripes
    const stripes = [
      { x: 0, w: 116, color: '#c45b3b' }, // terracotta
      { x: 116, w: 12, color: '#9e4328' }, // deep rust accent stripe
      { x: 128, w: 116, color: '#e6decb' }, // warm woven linen cream
      { x: 244, w: 12, color: '#cfc4ad' }, // sand accent
    ];

    for (const st of stripes) {
      dCtx.fillStyle = st.color;
      dCtx.fillRect(st.x, 0, st.w, H);
    }

    // Subtle canvas weave lines
    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, W, H);
    dCtx.strokeStyle = 'rgba(60, 42, 28, 0.07)';
    bCtx.strokeStyle = 'rgb(144,144,144)';
    for (let y = 0; y < H; y += 4) {
      dCtx.beginPath();
      dCtx.moveTo(0, y);
      dCtx.lineTo(W, y);
      dCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.lineTo(W, y);
      bCtx.stroke();
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 12. Dark Ribbed Schmutzschleuse Entrance Doormat Texture
 */
export function createDoormatTextures(repeat = [2, 1]) {
  return getCachedTexturePair('schmutzschleuse_mat', repeat, () => {
    const W = 256;
    const H = 256;
    const diffCanvas = makeCanvas(W, H);
    const dCtx = diffCanvas.getContext('2d');
    const bumpCanvas = makeCanvas(W, H);
    const bCtx = bumpCanvas.getContext('2d');
    const rand = createSeededRandom(1988);

    dCtx.fillStyle = '#2d3035';
    dCtx.fillRect(0, 0, W, H);
    bCtx.fillStyle = 'rgb(96,96,96)';
    bCtx.fillRect(0, 0, W, H);

    // Ribbed heavy-duty Swiss architectural entrance carpet channels + aluminum scraper strips
    for (let y = 0; y < H; y += 10) {
      dCtx.fillStyle = '#3b3f46';
      dCtx.fillRect(0, y, W, 6);
      dCtx.fillStyle = '#5c616a';
      dCtx.fillRect(0, y + 6, W, 1.5);

      bCtx.fillStyle = 'rgb(156,156,156)';
      bCtx.fillRect(0, y, W, 6);
    }

    for (let i = 0; i < 600; i++) {
      const x = rand() * W;
      const y = rand() * H;
      dCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
      dCtx.fillRect(x, y, 2, 2);
    }

    return { diffCanvas, bumpCanvas };
  });
}

/**
 * 13. Classic Black & White Garden Soccer Ball Texture
 */
export function createSoccerBallTexture() {
  const key = 'soccer_ball_single';
  if (_textureCache.has(key)) return _textureCache.get(key);

  const W = 256;
  const H = 128;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#eceae2';
  ctx.fillRect(0, 0, W, H);

  // Subtle hex seams
  ctx.strokeStyle = '#686a70';
  ctx.lineWidth = 2;
  const spots = [
    [32, 34],
    [96, 30],
    [160, 34],
    [224, 30],
    [64, 94],
    [128, 96],
    [192, 94],
    [250, 96],
  ];

  for (const [cx, cy] of spots) {
    ctx.fillStyle = '#23262c';
    ctx.beginPath();
    for (let s = 0; s < 5; s++) {
      const a = -Math.PI * 0.5 + (s / 5) * Math.PI * 2;
      const px = cx + Math.cos(a) * 16;
      const py = cy + Math.sin(a) * 15;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (let s = 0; s < 5; s++) {
      const a = -Math.PI * 0.5 + (s / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 15);
      ctx.lineTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 28);
      ctx.stroke();
    }
  }

  const tex = finalizeTexture(canvas, { srgb: true, repeat: null });
  _textureCache.set(key, tex);
  return tex;
}
