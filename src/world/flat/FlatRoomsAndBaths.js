import * as THREE from 'three';
import {
  makeCanvas,
  finalizeCanvasTexture,
  enableSmartShadows,
} from '../../core/gfxUtils.js';
import { createLavaLampProp } from '../shared/LavaLampProp.js';
import './FlatShellAndGarden.js';
import {
  registerPropType,
  getLabelTexture,
  sharedGeometry,
  sharedStandardMaterial,
} from '../props/PropLibrary.js';
import { spawnProps } from '../props/spawnProps.js';

const _tmpVec = new THREE.Vector3();
const _roomsTexCache = new Map();

function createOakTexture() {
  const key = 'oak_grain';
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ba8d5b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 64; i++) {
    const y = i * 4;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(142, 98, 52, 0.22)' : 'rgba(222, 184, 135, 0.16)';
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 18; k++) {
    const by = (k * 15 + 5) % 256;
    ctx.strokeStyle = k % 2 === 0 ? 'rgba(116, 76, 38, 0.28)' : 'rgba(235, 200, 152, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.bezierCurveTo(85, by + ((k % 5) - 2) * 5, 170, by - ((k % 3) - 1) * 5, 256, by + 1);
    ctx.stroke();
  }
  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: [1, 1],
    shared: true,
  });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createFabricTexture(baseHex = '#dcd4c6', weaveHex = '#c5bba9') {
  const key = `fabric_${baseHex}_${weaveHex}`;
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(128, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = weaveHex;
  for (let y = 0; y < 128; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < 128; x += 4) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: [4, 4],
    shared: true,
  });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createHobbyRugTexture() {
  const key = 'hobby_rug';
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#efe4d2';
  ctx.fillRect(0, 0, 512, 512);

  // Border frame
  ctx.strokeStyle = '#c85a32';
  ctx.lineWidth = 18;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.strokeStyle = '#2d6a64';
  ctx.lineWidth = 8;
  ctx.strokeRect(38, 38, 436, 436);

  // Mid-century geometric blocks & sunlit arcs
  const blocks = [
    { x: 64, y: 64, w: 180, h: 180, col: '#e59f3c' },
    { x: 268, y: 64, w: 180, h: 180, col: '#2d6a64' },
    { x: 64, y: 268, w: 180, h: 180, col: '#d4623a' },
    { x: 268, y: 268, w: 180, h: 180, col: '#40566b' },
  ];
  for (const b of blocks) {
    ctx.fillStyle = b.col;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.5, 58, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c85a32';
  ctx.beginPath();
  ctx.arc(256, 256, 52, 0, Math.PI * 2);
  ctx.fill();

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: true,
  });
  _roomsTexCache.set(key, tex);
  return tex;
}

const createLabelTexture = ({
  bg = '#f8f5ee',
  border = '#d97706',
  title = 'CATNIP',
  sub = 'SWISS RESERVE',
  textColor = '#1e293b',
}) => getLabelTexture('tag', { bg, border, text: title, subtext: sub, textColor });

function createOfficeScreenTexture(mode = 'cad') {
  const canvas = makeCanvas(512, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  if (mode === 'nosignal') {
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.fillStyle = '#111827';
    ctx.fillRect(116, 76, 280, 104);
    ctx.strokeRect(116, 76, 280, 104);
    ctx.fillStyle = '#ef4444';
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('NO SIGNAL', 256, 122);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('HDMI / DP UNPLUGGED', 256, 152);
  } else if (mode === 'cracked') {
    ctx.fillStyle = '#080b10';
    ctx.fillRect(0, 0, 512, 256);
    const cols = ['#22d3ee', '#f59e0b', '#ef4444', '#34d399', '#f8fafc'];
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.4;
      ctx.fillRect(110 + ((i * 27) % 260), 0, 4 + (i % 4), 256);
    }
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.8;
    for (let r = 0; r < 14; r++) {
      const a = (r / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(240, 120);
      ctx.lineTo(240 + Math.cos(a) * 190, 120 + Math.sin(a) * 120);
      ctx.stroke();
    }
  } else if (mode === 'code') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('WOHNUNG_1_BIM // cat_treat_budget.ts', 16, 16);
    const lines = [
      ['const flatRooms = ["Zimmer01", "Zimmer02", "Zimmer03", "Zimmer04"];', '#93c5fd'],
      ['export function auditFelineChaos(cat) {', '#f59e0b'],
      ['  if (cat.onDesk) lockMechanicalKeyboard();', '#34d399'],
      ['  if (cat.nearRouter) alert("FIBER LINK AT RISK!");', '#fca5a5'],
      ['  return { treatsRemaining: 0, zoomies: "MAX" };', '#fde047'],
      ['}', '#f59e0b'],
    ];
    ctx.font = '12px monospace';
    lines.forEach(([txt, col], idx) => {
      ctx.fillStyle = col;
      ctx.fillText(txt, 18, 54 + idx * 24);
    });
    // Bottom CPU/Net bars
    for (let b = 0; b < 18; b++) {
      const h = 16 + ((b * 19) % 44);
      ctx.fillStyle = b > 13 ? '#f59e0b' : '#22d3ee';
      ctx.fillRect(22 + b * 24, 236 - h, 16, h);
    }
  } else {
    // Swiss architectural floorplan CAD screen
    ctx.fillStyle = '#0c1926';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y < 256; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(56, 36, 396, 184);
    ctx.strokeRect(56, 36, 150, 88);
    ctx.strokeRect(206, 36, 118, 72);
    ctx.strokeRect(324, 36, 128, 92);
    ctx.strokeRect(190, 140, 86, 80);
    ctx.strokeRect(276, 140, 86, 80);
    ctx.strokeRect(362, 140, 90, 80);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('ARCHICAD // WOHNUNG 1 — FB ±0.00', 66, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('CAT TRACKER: 2 INTRUDERS DETECTED', 235, 244);
  }

  return finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: false,
  });
}

function createPhotoCanvasTexture(variant = 0) {
  const key = `photo_${variant}`;
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(128, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = variant === 0 ? '#dbeafe' : '#fef3c7';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = variant === 0 ? '#4b586e' : '#e67e22';
  // Cute cat portrait silhouette
  ctx.beginPath();
  ctx.arc(64, 74, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(40, 58);
  ctx.lineTo(44, 30);
  ctx.lineTo(60, 48);
  ctx.moveTo(68, 48);
  ctx.lineTo(84, 30);
  ctx.lineTo(88, 58);
  ctx.fill();
  ctx.fillStyle = variant === 0 ? '#38e58c' : '#f5b935';
  ctx.beginPath();
  ctx.arc(54, 70, 5, 0, Math.PI * 2);
  ctx.arc(74, 70, 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: true,
  });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createCreeperBlanketTexture() {
  const key = 'z02_creeper_blanket';
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const greens = ['#22c55e', '#16a34a', '#4ade80', '#15803d', '#34d399', '#14532d'];
  const cell = 16;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const idx = ((x / cell) * 7 + (y / cell) * 13 + ((x * y) % 5)) % greens.length;
      ctx.fillStyle = greens[idx];
      ctx.fillRect(x, y, cell, cell);
    }
  }
  // Iconic black Creeper face motif centered in the blanket
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(64, 64, 40, 40);
  ctx.fillRect(152, 64, 40, 40);
  ctx.fillRect(104, 104, 48, 40);
  ctx.fillRect(84, 124, 24, 64);
  ctx.fillRect(148, 124, 24, 64);
  ctx.fillRect(104, 144, 48, 28);
  // Subtle white pixel accents like the printed fleece throw
  ctx.fillStyle = 'rgba(240, 253, 244, 0.55)';
  for (let i = 0; i < 18; i++) {
    ctx.fillRect(((i * 53) % 15) * cell, ((i * 37) % 15) * cell, cell * 0.5, cell * 0.5);
  }

  const tex = finalizeCanvasTexture(canvas, { srgb: true, repeat: null, shared: true });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createTntCrateTexture() {
  const key = 'z02_tnt_crate';
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const reds = ['#b91c1c', '#dc2626', '#991b1b', '#ef4444'];
  const cell = 16;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      ctx.fillStyle = reds[((x / cell) * 3 + (y / cell) * 5) % reds.length];
      ctx.fillRect(x, y, cell, cell);
    }
  }
  // Dark vertical dynamite-stick seams
  ctx.fillStyle = 'rgba(45, 10, 10, 0.35)';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 3, 256);
  }
  // White center label band with bold black blocky TNT
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 88, 256, 80);
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(0, 88, 256, 10);
  ctx.fillRect(0, 158, 256, 10);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TNT', 128, 130);

  const tex = finalizeCanvasTexture(canvas, { srgb: true, repeat: null, shared: true });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createKidsPlayRugTexture() {
  const key = 'z02_kids_play_rug';
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c9e0d4';
  ctx.fillRect(0, 0, 512, 512);

  // Soft mint-green & warm-cream checkerboard tiles (IMG_6021)
  const cols = 4;
  const rows = 5;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#cfe4d8' : '#e8e3d5';
      ctx.fillRect(c * cw + 4, r * ch + 4, cw - 8, ch - 8);
      // Cute minimal illustrated icons (little houses, pine trees, tracks, stars)
      const cx = c * cw + cw * 0.5;
      const cy = r * ch + ch * 0.5;
      const motif = (r * 3 + c) % 4;
      ctx.strokeStyle = '#6b7f75';
      ctx.lineWidth = 3;
      if (motif === 0) {
        ctx.fillStyle = '#a4bfa9';
        ctx.fillRect(cx - 18, cy - 6, 36, 24);
        ctx.beginPath();
        ctx.moveTo(cx - 22, cy - 6);
        ctx.lineTo(cx, cy - 26);
        ctx.lineTo(cx + 22, cy - 6);
        ctx.closePath();
        ctx.fill();
      } else if (motif === 1) {
        ctx.fillStyle = '#7ba68c';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 24);
        ctx.lineTo(cx - 16, cy + 16);
        ctx.lineTo(cx + 16, cy + 16);
        ctx.closePath();
        ctx.fill();
      } else if (motif === 2) {
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#d4b886';
        ctx.fillRect(cx - 16, cy - 10, 32, 20);
        ctx.strokeRect(cx - 16, cy - 10, 32, 20);
      }
    }
  }
  ctx.strokeStyle = '#9bb7a8';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 500);

  const tex = finalizeCanvasTexture(canvas, { srgb: true, repeat: null, shared: true });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createZ02PosterTexture(kind) {
  const key = `z02_poster_${kind}`;
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(256, 320);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  if (kind === 'nexo') {
    // Blue LEGO NEXO KNIGHTS poster (IMG_6021)
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.55, '#1d4ed8');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NEXO KNIGHTS', 128, 42);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(18, 14, 42, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('LEGO', 39, 32);
    // Armored knight silhouette & glowing cyan energy shield
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(128, 162, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(92, 118, 72, 118);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(102, 132, 52, 18);
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(128, 186);
    ctx.lineTo(166, 206);
    ctx.lineTo(156, 266);
    ctx.lineTo(128, 286);
    ctx.lineTo(100, 266);
    ctx.lineTo(90, 206);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.stroke();
  } else if (kind === 'control') {
    // White "THINGS YOU CAN CONTROL" gamepad poster (IMG_6021)
    ctx.fillStyle = '#f8f7f2';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#1f2937';
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('THINGS YOU', 128, 46);
    ctx.fillText('CAN CONTROL', 128, 72);
    // Gamepad outline in center
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(62, 132, 132, 74, 28);
    ctx.stroke();
    ctx.fillStyle = '#374151';
    ctx.fillRect(84, 162, 24, 8);
    ctx.fillRect(92, 154, 8, 24);
    for (const [bx, by] of [[158, 156], [172, 166], [158, 176], [144, 166]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Callout lines & short labels
    ctx.lineWidth = 2;
    const rays = [
      [88, 132, 52, 102], [168, 132, 204, 102],
      [74, 198, 44, 246], [182, 198, 212, 246],
      [128, 206, 128, 268],
    ];
    for (const [x1, y1, x2, y2] of rays) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('MY ATTITUDE', 58, 96);
    ctx.fillText('MY EFFORT', 198, 96);
    ctx.fillText('MY WORDS', 54, 262);
    ctx.fillText('MY ACTIONS', 202, 262);
    ctx.fillText('BEING KIND', 128, 286);
  } else if (kind === 'game_zone') {
    // Bold black "GAME ZONE / LOADING [green bar]" wall decal (IMG_6021)
    ctx.fillStyle = '#f7f7f5';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('GAME ZONE', 128, 98);
    // Segmented green progress bar
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 126, 216, 54);
    for (let s = 0; s < 10; s++) {
      ctx.fillStyle = s < 8 ? '#65a30d' : '#d1d5db';
      ctx.fillRect(28 + s * 20, 134, 15, 38);
    }
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 30px monospace';
    ctx.fillText('LOADING', 128, 224);
  } else if (kind === 'train_main') {
    // Golden-hour Swiss/Märklin green locomotive poster (IMG_6021)
    const sky = ctx.createLinearGradient(0, 0, 0, 160);
    sky.addColorStop(0, '#f5d08a');
    sky.addColorStop(1, '#fef3c7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 256, 170);
    ctx.fillStyle = '#c49a52';
    ctx.fillRect(0, 160, 256, 160);
    // Diagonal tracks & Swiss green locomotive
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 255);
    ctx.lineTo(256, 195);
    ctx.stroke();
    ctx.fillStyle = '#166534';
    ctx.fillRect(52, 132, 154, 72);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(72, 118, 112, 18);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(68, 148, 28, 24);
    ctx.fillRect(108, 148, 28, 24);
    ctx.fillRect(148, 148, 28, 24);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(12, 12, 68, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('märklin', 46, 27);
  } else {
    // Small Swiss alpine train photo print
    ctx.fillStyle = kind === 'train_small_a' ? '#bae6fd' : '#e2e8f0';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#4d7c0f';
    ctx.fillRect(0, 160, 256, 160);
    ctx.fillStyle = kind === 'train_small_a' ? '#be123c' : '#1d4ed8';
    ctx.fillRect(40, 136, 176, 62);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(54, 148, 36, 22);
    ctx.fillRect(104, 148, 36, 22);
    ctx.fillRect(154, 148, 36, 22);
  }

  const tex = finalizeCanvasTexture(canvas, { srgb: true, repeat: null, shared: true });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createZ03PosterTexture(kind) {
  const key = `z03_poster_${kind}`;
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(256, 340);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  if (kind === 'jl_emblems') {
    // Stacked Justice League stripes poster (IMG_6022 far left)
    const bands = ['#dc2626', '#16a34a', '#ea580c', '#1e293b', '#b91c1c'];
    const bh = 340 / bands.length;
    bands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * bh, 256, bh);
    });
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(128, 102, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(24, 176, 208, 66);
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('JUSTICE', 128, 206);
    ctx.fillText('LEAGUE', 128, 234);
  } else if (kind === 'jl_grid') {
    // Colorful superhero comic grid scroll (IMG_6022)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 340);
    const palette = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#f97316', '#a855f7'];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = palette[(r * 3 + c * 2) % palette.length];
        ctx.fillRect(14 + c * 58, 16 + r * 62, 50, 54);
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(39 + c * 58, 36 + r * 62, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(58, 142, 140, 48);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JUSTICE LEAGUE', 128, 172);
  } else if (kind === 'batman') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 340);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(10, 10, 236, 48);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('BATMAN', 128, 46);
    // Cowl silhouette
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(76, 170);
    ctx.lineTo(84, 86);
    ctx.lineTo(106, 120);
    ctx.lineTo(150, 120);
    ctx.lineTo(172, 86);
    ctx.lineTo(180, 170);
    ctx.closePath();
    ctx.fill();
    // Yellow oval bat emblem
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(128, 250, 68, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(82, 250);
    ctx.lineTo(110, 234);
    ctx.lineTo(128, 246);
    ctx.lineTo(146, 234);
    ctx.lineTo(174, 250);
    ctx.lineTo(144, 266);
    ctx.lineTo(128, 256);
    ctx.lineTo(112, 266);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'superman') {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 340);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 10, 236, 48);
    ctx.fillStyle = '#1d4ed8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('SUPERMAN', 128, 44);
    // Iconic diamond S-shield
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(128, 274);
    ctx.lineTo(44, 166);
    ctx.lineTo(74, 122);
    ctx.lineTo(182, 122);
    ctx.lineTo(212, 166);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 92px serif';
    ctx.fillText('S', 128, 224);
  } else if (kind === 'flash') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 340);
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('FLASH', 128, 52);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(128, 190, 68, 0, Math.PI * 2);
    ctx.fill();
    // Lightning bolt
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(148, 114);
    ctx.lineTo(96, 194);
    ctx.lineTo(132, 194);
    ctx.lineTo(108, 270);
    ctx.lineTo(164, 182);
    ctx.lineTo(128, 182);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'hero_green') {
    ctx.fillStyle = '#0b1c14';
    ctx.fillRect(0, 0, 256, 340);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 232, 316);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(128, 175, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1c14';
    ctx.beginPath();
    ctx.arc(128, 175, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HEROES', 128, 54);
  } else if (kind === 'hulk_fist') {
    // Green Hulk-fist smashing out of cracked plaster wall decal (IMG_6022 right foreground)
    ctx.fillStyle = '#f4f3ee';
    ctx.fillRect(0, 0, 256, 340);
    // Radial plaster cracks
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(128, 170);
      ctx.lineTo(128 + Math.cos(ang) * 112, 170 + Math.sin(ang) * 112);
      ctx.stroke();
    }
    // Bright green Hulk fist
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(128, 170, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(96 + k * 21, 146, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 170, 56, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Accent comic mini-poster
    ctx.fillStyle = kind === 'comic_mini_a' ? '#9f1239' : '#4c1d95';
    ctx.fillRect(0, 0, 256, 340);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(128, 170, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POW!', 128, 180);
  }

  const tex = finalizeCanvasTexture(canvas, { srgb: true, repeat: null, shared: true });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createLatticeDoorTexture() {
  const key = 'z03_lattice_door';
  if (_roomsTexCache.has(key)) return _roomsTexCache.get(key);

  const canvas = makeCanvas(128, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#94a3b8';
  for (let y = 12; y < 118; y += 16) {
    for (let x = 12; x < 118; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#d6d3cb';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);

  const tex = finalizeCanvasTexture(canvas, { srgb: true, repeat: [2, 1], shared: true });
  _roomsTexCache.set(key, tex);
  return tex;
}

function createSharedMaterials() {
  const oakTex = createOakTexture();
  const linenTex = createFabricTexture('#e5dfd3', '#d4ccc0');
  const duvetTex = createFabricTexture('#d9e2ec', '#c5d1de');
  const velvetTex = createFabricTexture('#235d54', '#1b4b43');
  const loungeTex = createFabricTexture('#c8643b', '#b3532c');

  return {
    oak: new THREE.MeshStandardMaterial({
      color: oakTex ? 0xf2e8dc : 0xba8d5b,
      map: oakTex,
      roughness: 0.52,
      metalness: 0.05,
    }),
    darkOak: new THREE.MeshStandardMaterial({
      color: oakTex ? 0xb58d67 : 0x7c5836,
      map: oakTex,
      roughness: 0.48,
      metalness: 0.06,
    }),
    matteWhite: new THREE.MeshStandardMaterial({
      color: 0xf2efe9,
      roughness: 0.42,
      metalness: 0.04,
    }),
    ceramicWhite: new THREE.MeshStandardMaterial({
      color: 0xf7f8fa,
      roughness: 0.16,
      metalness: 0.06,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.88,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.32,
      metalness: 0.76,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x242933,
      roughness: 0.4,
      metalness: 0.68,
    }),
    charcoalPlastic: new THREE.MeshStandardMaterial({
      color: 0x1b1f27,
      roughness: 0.52,
      metalness: 0.14,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      roughness: 0.24,
      metalness: 0.84,
    }),
    linen: new THREE.MeshStandardMaterial({
      color: 0xf3efe8,
      map: linenTex,
      roughness: 0.86,
      metalness: 0.02,
    }),
    duvet: new THREE.MeshStandardMaterial({
      color: 0xe6eef6,
      map: duvetTex,
      roughness: 0.84,
      metalness: 0.02,
    }),
    velvet: new THREE.MeshStandardMaterial({
      color: 0x2a6f64,
      map: velvetTex,
      roughness: 0.72,
      metalness: 0.06,
    }),
    daybedFabric: new THREE.MeshStandardMaterial({
      color: 0xd66b40,
      map: loungeTex,
      roughness: 0.82,
      metalness: 0.03,
    }),
    glassClear: new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.12,
      depthWrite: false,
    }),
    mirror: new THREE.MeshStandardMaterial({
      color: 0xdbe7f3,
      roughness: 0.07,
      metalness: 0.9,
    }),
    tpWhite: new THREE.MeshStandardMaterial({
      color: 0xfaf8f5,
      roughness: 0.88,
      metalness: 0.0,
    }),
    cardboard: new THREE.MeshStandardMaterial({
      color: 0xb08968,
      roughness: 0.85,
      metalness: 0.02,
    }),
    seagrass: new THREE.MeshStandardMaterial({
      color: 0xc59b63,
      roughness: 0.86,
      metalness: 0.02,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: 0xb85d3b,
      roughness: 0.68,
      metalness: 0.04,
    }),
  };
}

// ─── Shared Flat Room Prop Types (cached & shared across level switches) ─────

registerPropType('flatRoomTpRoll', () => {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(
      sharedGeometry.cyl(0.056, 0.056, 0.112, 16),
      sharedStandardMaterial({ color: 0xfaf8f5, roughness: 0.88, metalness: 0.0 })
    ),
    new THREE.Mesh(
      sharedGeometry.cyl(0.022, 0.022, 0.115, 12),
      sharedStandardMaterial({ color: 0xb08968, roughness: 0.85, metalness: 0.02 })
    )
  );
  enableSmartShadows(g);
  return {
    mesh: g,
    physics: { cylinder: { radiusTop: 0.056, radiusBottom: 0.056, height: 0.112, segments: 12 } },
    defaults: {
      mass: 0.16,
      material: 'plastic',
      scoreValue: 65,
      label: 'Toppled Extra Toilet Paper Roll!',
      soundMaterial: 'cardboard',
    },
  };
});

registerPropType('flatRoomMiniCactus', () => {
  const terracotta = sharedStandardMaterial({ color: 0xb85d3b, roughness: 0.68, metalness: 0.04 });
  const foliage = sharedStandardMaterial({ color: 0x2f7d44, roughness: 0.65, metalness: 0.02 });
  const g = new THREE.Group();
  const pot = new THREE.Mesh(sharedGeometry.cyl(0.055, 0.042, 0.09, 12), terracotta);
  pot.position.y = -0.045;
  const cactus = new THREE.Mesh(sharedGeometry.cyl(0.032, 0.036, 0.10, 10), foliage);
  cactus.position.y = 0.04;
  const cactusTop = new THREE.Mesh(sharedGeometry.sphere(0.032, 10, 8), foliage);
  cactusTop.position.y = 0.09;
  g.add(pot, cactus, cactusTop);
  enableSmartShadows(g);
  return {
    mesh: g,
    physics: { cylinder: { radiusTop: 0.055, radiusBottom: 0.045, height: 0.18, segments: 10 } },
    defaults: {
      mass: 0.32,
      material: 'glass',
      scoreValue: 90,
      label: 'Smashed Mini Terracotta Cactus Pot!',
      fragile: true,
      breakBonus: 65,
      breakLabel: 'Shattered Mini Cactus Pot!',
      breakEffect: 'screws',
      breakColor: 0x6b4423,
      soundMaterial: 'ceramic',
    },
  };
});

registerPropType('flatRoomFramedPhoto', ({ variant = 0 }) => {
  const g = new THREE.Group();
  const oakTex = createOakTexture();
  const frameMat =
    variant === 0
      ? sharedStandardMaterial({ color: 0xd9a441, roughness: 0.24, metalness: 0.84 })
      : sharedStandardMaterial({
          color: oakTex ? 0xb58d67 : 0x7c5836,
          map: oakTex,
          roughness: 0.48,
          metalness: 0.06,
        });
  const frameBorder = new THREE.Mesh(sharedGeometry.box(0.024, 0.18, 0.15), frameMat);
  const photoTex = createPhotoCanvasTexture(variant);
  const photoArt = new THREE.Mesh(
    sharedGeometry.plane(0.12, 0.15),
    sharedStandardMaterial(photoTex ? { map: photoTex, roughness: 0.4 } : { color: 0xdbeafe, roughness: 0.4 })
  );
  photoArt.rotation.y = Math.PI * 0.5;
  photoArt.position.x = 0.013;
  g.add(frameBorder, photoArt);
  enableSmartShadows(g);
  return {
    mesh: g,
    physics: { boxSize: [0.04, 0.18, 0.15] },
    defaults: {
      mass: 0.22,
      material: 'glass',
      scoreValue: 80,
      label: 'Toppled Framed Cat Portrait!',
      soundMaterial: 'glass',
    },
  };
});

/**
 * Builds a sleek Swiss wall-hung ceramic WC with concealed flush plate (topY = 0.44, climbable: true).
 * Local +Z faces outward from wall before rotY.
 */
function buildWallHungWc(registry, rootGroup, mats, { x, z, rotY = 0, tag = 'wall_wc' }) {
  const wcGroup = new THREE.Group();
  wcGroup.position.set(x, 0, z);
  wcGroup.rotation.y = rotY;

  // Ceramic bowl body cantilevered off wall (y = 0.10 .. 0.42)
  const bowlRear = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.31, 0.26),
    mats.ceramicWhite
  );
  bowlRear.position.set(0, 0.265, -0.11);
  wcGroup.add(bowlRear);

  const bowlFront = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.145, 0.31, 18),
    mats.ceramicWhite
  );
  bowlFront.position.set(0, 0.265, 0.08);
  wcGroup.add(bowlFront);

  // Closed soft-close lid (top surface at y = 0.44)
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.185, 0.024, 18),
    mats.matteWhite
  );
  lid.scale.set(1, 1, 1.32);
  lid.position.set(0, 0.428, 0.01);
  wcGroup.add(lid);

  // Dual-flush Swiss Geberit-style chrome actuator plate on wall behind
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.16, 0.016),
    mats.chrome
  );
  plate.position.set(0, 0.96, -0.23);
  const btnBig = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 14), mats.brushedSteel);
  btnBig.rotation.x = Math.PI * 0.5;
  btnBig.position.set(-0.045, 0.96, -0.225);
  const btnSmall = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.022, 14), mats.brushedSteel);
  btnSmall.rotation.x = Math.PI * 0.5;
  btnSmall.position.set(0.048, 0.96, -0.225);
  wcGroup.add(plate, btnBig, btnSmall);

  enableSmartShadows(wcGroup);
  rootGroup.add(wcGroup);

  registry.addStaticBox({
    size: [0.38, 0.44, 0.52],
    pos: [x, 0.22, z],
    rot: [0, rotY, 0],
    material: registry.materials.plastic,
    climbable: true,
    tag,
  });
}

// ============================================================================
// 1. L 0.02 ABSTELLRAUM (x: -1.92..-0.31, z: -5.80..-3.29, category: 'bathroom')
// ============================================================================
const DETERGENT_JUG_PRESET = {
  type: 'jug',
  height: 0.24,
  radius: 0.068,
  boxSize: [0.13, 0.25, 0.16],
  mass: 0.65,
  material: 'plastic',
  scoreValue: 75,
  soundMaterial: 'plastic',
  fragile: false,
  breakBonus: 80,
  breakLabel: null,
  breakEffect: null,
  breakColor: 0xffaa33,
};

const CLEAN_SPRAY_PRESET = {
  type: 'bottle',
  style: 'spray',
  radiusTop: 0.035,
  radiusBottom: 0.04,
  height: 0.16,
  cylinder: { radiusTop: 0.035, radiusBottom: 0.04, height: 0.21, segments: 10 },
  mass: 0.35,
  material: 'plastic',
  scoreValue: 70,
  label: 'Knocked Cleaning Spray Bottle!',
  soundMaterial: 'plastic',
};

const ABSTELLRAUM_PROPS = [
  { ...DETERGENT_JUG_PRESET, id: 'laundry_jug_1', pos: [-0.58, 0.64 + 0.13, -4.38], color: 0x2563eb, label: 'Spilled Laundry Detergent Jug!' },
  { ...DETERGENT_JUG_PRESET, id: 'laundry_jug_2', pos: [-0.56, 0.64 + 0.13, -4.08], color: 0x16a34a, label: 'Toppled Eco Detergent Jug!' },
  { ...DETERGENT_JUG_PRESET, id: 'softener_jug_1', pos: [-0.60, 1.10 + 0.12, -4.36], color: 0xec4899, label: 'Knocked Fabric Softener Bottle!' },
  { ...DETERGENT_JUG_PRESET, id: 'softener_jug_2', pos: [-0.56, 1.10 + 0.12, -4.12], color: 0x38bdf8, label: 'Batted Alpine Fresh Softener!' },
  { ...CLEAN_SPRAY_PRESET, id: 'clean_spray_1', pos: [-0.62, 1.10 + 0.105, -3.82], color: 0xfacc15, capColor: 0x1e293b, neckColor: 0x1e293b },
  { ...CLEAN_SPRAY_PRESET, id: 'clean_spray_2', pos: [-0.55, 1.10 + 0.105, -3.60], color: 0x06b6d4, capColor: 0xf8fafc, neckColor: 0xf8fafc },
  { ...CLEAN_SPRAY_PRESET, id: 'clean_spray_sink', pos: [-0.92, 0.86 + 0.105, -5.18], color: 0x22c55e, capColor: 0xf8fafc, neckColor: 0xf8fafc },
  { type: 'flatRoomTpRoll', id: 'abstell_tp_roll_0', pos: [-0.58, 1.56 + 0.056, -4.34] },
  { type: 'flatRoomTpRoll', id: 'abstell_tp_roll_1', pos: [-0.58, 1.56 + 0.056, -4.18] },
  { type: 'flatRoomTpRoll', id: 'abstell_tp_roll_2', pos: [-0.58, 1.56 + 0.056, -4.02] },
  { type: 'flatRoomTpRoll', id: 'abstell_tp_roll_3', pos: [-0.58, 1.56 + 0.168, -4.26] },
  { type: 'flatRoomTpRoll', id: 'abstell_tp_roll_4', pos: [-0.58, 1.56 + 0.168, -4.10] },
  { type: 'flatRoomTpRoll', id: 'abstell_tp_roll_5', pos: [-0.58, 0.64 + 0.056, -3.66] },
];

function buildAbstellraum(registry, rootGroup, mats) {
  // 1A. WM/T Stacked Washer & Tumble Dryer Tower (x = -1.42, z = -5.25, size: [0.64, 1.72, 0.64])
  const wmtPos = [-1.42, 0.86, -5.25];
  const wmtSize = [0.64, 1.72, 0.64];
  const wmtGroup = new THREE.Group();

  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 1.72, 0.62),
    mats.matteWhite
  );
  housing.position.z = -0.01;
  wmtGroup.add(housing);

  // Stacking trim frame between washer (bottom) and dryer (top)
  const midTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.648, 0.032, 0.635),
    mats.brushedSteel
  );
  midTrim.position.set(0, 0.0, 0);
  wmtGroup.add(midTrim);

  const portholeGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.72,
  });
  const ledGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22ee66,
    emissive: 0x22ee66,
    emissiveIntensity: 1.75,
    roughness: 0.25,
  });
  const ledAmberMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });

  // Build front details for bottom Washer (cy = -0.43) & top Dryer (cy = +0.43), facing +Z
  for (const [idx, cy] of [[0, -0.43], [1, 0.43]]) {
    // Control fascia panel
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.13, 0.025),
      mats.matteWhite
    );
    fascia.position.set(0, cy + 0.34, 0.305);
    wmtGroup.add(fascia);

    // Detergent drawer on left
    const drawerLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.085, 0.03),
      mats.brushedSteel
    );
    drawerLine.position.set(-0.2, cy + 0.34, 0.306);
    wmtGroup.add(drawerLine);

    // Rotary program dial in center
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.028, 16),
      mats.chrome
    );
    dial.rotation.x = Math.PI * 0.5;
    dial.position.set(0.0, cy + 0.34, 0.318);
    wmtGroup.add(dial);

    // OLED black display window + glowing green cycle LEDs on right
    const oled = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.058, 0.028),
      mats.charcoalPlastic
    );
    oled.position.set(0.18, cy + 0.34, 0.308);
    wmtGroup.add(oled);

    for (let d = 0; d < 3; d++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.0075, 8, 8),
        d === 2 && idx === 1 ? ledAmberMat : ledGreenMat
      );
      dot.position.set(0.13 + d * 0.032, cy + 0.34, 0.324);
      wmtGroup.add(dot);
    }

    const cycleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.012, 0.006),
      ledGreenMat
    );
    cycleBar.position.set(0.21, cy + 0.325, 0.323);
    wmtGroup.add(cycleBar);

    // Porthole drum door ring + inner stainless drum + recessed dark glass dome
    const doorRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.034, 12, 24),
      idx === 0 ? mats.chrome : mats.darkMetal
    );
    doorRing.position.set(0, cy - 0.06, 0.312);
    wmtGroup.add(doorRing);

    const drumBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.175, 0.06, 20),
      mats.brushedSteel
    );
    drumBack.rotation.x = Math.PI * 0.5;
    drumBack.position.set(0, cy - 0.06, 0.28);
    wmtGroup.add(drumBack);

    const glassWindow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.15, 0.03, 20),
      portholeGlassMat
    );
    glassWindow.rotation.x = Math.PI * 0.5;
    glassWindow.position.set(0, cy - 0.06, 0.31);
    glassWindow.userData.noShadow = true;
    wmtGroup.add(glassWindow);
  }

  enableSmartShadows(wmtGroup);
  registry.addStaticBox({
    size: wmtSize,
    pos: wmtPos,
    mesh: wmtGroup,
    material: registry.materials.metal,
    climbable: true,
    tag: 'abstellraum_wmt_tower',
  });

  // Subtle green cycle LED pulse
  registry.registerUpdatable((_dt, elapsed) => {
    ledGreenMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 3.2) * 0.35;
  });

  // 1B. Utility Sink right beside WM/T (x = -0.72, z = -5.32, topY = 0.86, climbable: true)
  const sinkGroup = new THREE.Group();
  const sinkCab = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.82, 0.54),
    mats.matteWhite
  );
  sinkCab.position.y = -0.02;
  const sinkBasinRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.60, 0.06, 0.56),
    mats.ceramicWhite
  );
  sinkBasinRim.position.y = 0.40;
  const sinkWell = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.02, 0.38),
    mats.brushedSteel
  );
  sinkWell.position.set(0, 0.425, 0.02);
  const tapStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 0.18, 12),
    mats.chrome
  );
  tapStem.position.set(0, 0.52, -0.2);
  const tapSpout = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.022, 0.15),
    mats.chrome
  );
  tapSpout.position.set(0, 0.6, -0.13);
  sinkGroup.add(sinkCab, sinkBasinRim, sinkWell, tapStem, tapSpout);
  enableSmartShadows(sinkGroup);

  registry.addStaticBox({
    size: [0.60, 0.86, 0.56],
    pos: [-0.72, 0.43, -5.32],
    mesh: sinkGroup,
    material: registry.materials.plastic,
    climbable: true,
    tag: 'utility_sink',
  });

  // Low step-stool / laundry crate in front of utility sink so cats hop 0 -> 0.44 -> 0.86 -> 1.72!
  // Positioned at [-0.72, 0.22, -4.82] leaving Abstellraum door (x=-1.92, z=-4.05) 100% open.
  const stepCrate = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.44, 0.34),
    mats.oak
  );
  enableSmartShadows(stepCrate);
  registry.addStaticBox({
    size: [0.42, 0.44, 0.34],
    pos: [-0.72, 0.22, -4.82],
    mesh: stepCrate,
    material: registry.materials.wood,
    climbable: true,
    tag: 'utility_step_stool',
  });

  // 1C. Metal Utility Shelving along East wall (x = -0.58, z = -4.02, climbable: true tiers)
  const shelfX = -0.58;
  const shelfZ = -3.98;
  const shelfW = 0.44;
  const shelfD = 1.24;
  const tierTopYs = [0.18, 0.64, 1.10, 1.56];

  const rackFrame = new THREE.Group();
  rackFrame.position.set(shelfX, 0, shelfZ);
  const postGeo = new THREE.BoxGeometry(0.03, 1.66, 0.03);
  for (const px of [-shelfW * 0.5 + 0.02, shelfW * 0.5 - 0.02]) {
    for (const pz of [-shelfD * 0.5 + 0.02, shelfD * 0.5 - 0.02]) {
      const post = new THREE.Mesh(postGeo, mats.brushedSteel);
      post.position.set(px, 0.83, pz);
      rackFrame.add(post);
    }
  }
  enableSmartShadows(rackFrame);
  rootGroup.add(rackFrame);

  for (let t = 0; t < tierTopYs.length; t++) {
    const ty = tierTopYs[t];
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(shelfW, 0.032, shelfD),
      mats.darkMetal
    );
    enableSmartShadows(deck);
    registry.addStaticBox({
      size: [shelfW, 0.032, shelfD],
      pos: [shelfX, ty - 0.016, shelfZ],
      mesh: deck,
      material: registry.materials.metal,
      climbable: true,
      tag: `abstellraum_shelf_tier_${t}`,
    });
  }

  // Stock shelves & utility sink with declarative utility props
  spawnProps(registry, ABSTELLRAUM_PROPS, { defaults: { category: 'bathroom' } });
}

// ============================================================================
// 2. L 0.08 BAD / WC (x: -1.92..+1.07, z: -3.14..-1.42, category: 'bathroom')
// ============================================================================
const TUB_BOTTLE_PRESET = {
  type: 'bottle',
  radiusTop: 0.032,
  radiusBottom: 0.035,
  height: 0.125,
  capColor: 0xf8fafc,
  neckColor: 0xf8fafc,
  cylinder: { radiusTop: 0.032, radiusBottom: 0.035, height: 0.175, segments: 10 },
  mass: 0.26,
  material: 'plastic',
  scoreValue: 75,
  soundMaterial: 'plastic',
};

const BAD_WC_PROPS = [
  // 4 Shampoo / Bubble-Bath Bottles perched along the tub rim (rimY = 0.56)
  { ...TUB_BOTTLE_PRESET, id: 'tub_shampoo_1', pos: [-1.13, 0.56 + 0.09, -2.65], color: 0x06b6d4, style: 'spray', label: 'Knocked Bubble-Bath Bottle!' },
  { ...TUB_BOTTLE_PRESET, id: 'tub_shampoo_2', pos: [-1.13, 0.56 + 0.085, -2.02], color: 0xf472b6, style: 'cap', label: 'Swiped Herbal Shampoo!' },
  { ...TUB_BOTTLE_PRESET, id: 'tub_shampoo_3', pos: [-1.46, 0.56 + 0.09, -3.02], color: 0xa3e635, style: 'spray', label: 'Toppled Aloe Conditioner!' },
  { ...TUB_BOTTLE_PRESET, id: 'tub_shampoo_4', pos: [-1.46, 0.56 + 0.085, -1.54], color: 0xfbbf24, style: 'cap', label: 'Dumped Honey Body Wash!' },
  // Dynamic TP Roll on WC back ledge (also launched across tile floor when unroll_tp_bad is swiped!)
  {
    type: 'flatRoomTpRoll',
    id: 'bad_wc_launched_tp',
    pos: [-0.55, 0.44 + 0.056, -2.96],
    cylinder: { radiusTop: 0.054, radiusBottom: 0.054, height: 0.11, segments: 12 },
    mass: 0.18,
    label: 'Batted Bathroom TP Roll!',
  },
  // Ceramic Toothbrush Cup + 2 Toothbrushes on Vanity
  {
    type: 'penCup',
    id: 'bad_toothbrush_cup',
    pos: [0.10, 0.84 + 0.075, -2.92],
    cupColor: 0xf7f8fa,
    penColors: [0xef4444, 0x10b981],
    scale: 0.9,
    cylinder: { radiusTop: 0.038, radiusBottom: 0.032, height: 0.15, segments: 10 },
    mass: 0.25,
    material: 'glass',
    scoreValue: 90,
    label: 'Knocked Over Toothbrush Cup!',
    fragile: true,
    breakBonus: 60,
    breakLabel: 'Smashed Ceramic Toothbrush Cup!',
    soundMaterial: 'ceramic',
  },
  // Soap Pump on Vanity
  {
    type: 'bottle',
    style: 'spray',
    id: 'bad_soap_pump',
    pos: [0.68, 0.84 + 0.075, -2.92],
    radiusTop: 0.034,
    radiusBottom: 0.036,
    height: 0.10,
    color: 0x2dd4bf,
    capColor: 0xe2e8f0,
    neckColor: 0xf8fafc,
    cylinder: { radiusTop: 0.034, radiusBottom: 0.036, height: 0.15, segments: 10 },
    mass: 0.24,
    material: 'plastic',
    scoreValue: 70,
    label: 'Swiped Bathroom Soap Dispenser!',
    soundMaterial: 'plastic',
  },
  // Folded Spa Towels on Vanity edge
  {
    type: 'flatShapes',
    id: 'bad_folded_towels',
    pos: [0.74, 0.84 + 0.042, -2.72],
    parts: [
      { g: ['box', 0.20, 0.042, 0.15], m: { color: 0xf3efe8, roughness: 0.86, metalness: 0.02 }, p: [0, -0.021, 0] },
      { g: ['box', 0.19, 0.042, 0.14], m: { color: 0xe6eef6, roughness: 0.84, metalness: 0.02 }, p: [0, 0.021, 0] },
    ],
    boxSize: [0.20, 0.084, 0.15],
    mass: 0.28,
    material: 'plastic',
    scoreValue: 65,
    label: 'Dumped Folded Spa Towels!',
    soundMaterial: 'cardboard',
  },
];

function buildBadWc(registry, rootGroup, mats) {
  // 2A. Built-in White Acrylic Bathtub (1.72m) along West wall (x = -1.48, z = -2.28, rimY = 0.56)
  const tubX = -1.48;
  const tubZ = -2.28;
  const tubW = 0.82;
  const tubD = 1.66;
  const rimY = 0.56;

  const tubGroup = new THREE.Group();
  tubGroup.position.set(tubX, 0, tubZ);

  // Outer tiled/acrylic apron walls forming hollow basin
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, rimY, tubD), mats.ceramicWhite);
  eastWall.position.set(tubW * 0.5 - 0.06, rimY * 0.5, 0);
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, rimY, tubD), mats.ceramicWhite);
  westWall.position.set(-tubW * 0.5 + 0.06, rimY * 0.5, 0);
  const northDeck = new THREE.Mesh(new THREE.BoxGeometry(tubW, rimY, 0.18), mats.ceramicWhite);
  northDeck.position.set(0, rimY * 0.5, -tubD * 0.5 + 0.09);
  const southDeck = new THREE.Mesh(new THREE.BoxGeometry(tubW, rimY, 0.18), mats.ceramicWhite);
  southDeck.position.set(0, rimY * 0.5, tubD * 0.5 - 0.09);
  const tubFloor = new THREE.Mesh(new THREE.BoxGeometry(tubW - 0.2, 0.22, tubD - 0.32), mats.ceramicWhite);
  tubFloor.position.set(0, 0.11, 0);
  tubGroup.add(eastWall, westWall, northDeck, southDeck, tubFloor);

  // Translucent sky-aqua bathwater plane + foam ring (MeshStandardMaterial ONLY!)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x5cc8e8,
    emissive: 0x0e7490,
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.58,
    roughness: 0.09,
    metalness: 0.1,
    depthWrite: false,
  });
  const waterPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(tubW - 0.24, tubD - 0.36),
    waterMat
  );
  waterPlane.rotation.x = -Math.PI * 0.5;
  waterPlane.position.set(0, 0.44, 0);
  waterPlane.userData.noShadow = true;
  tubGroup.add(waterPlane);

  // Chrome mixer tap & handheld shower wand on West tub deck
  const mixerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), mats.chrome);
  mixerBar.rotation.x = Math.PI * 0.5;
  mixerBar.position.set(-tubW * 0.5 + 0.09, rimY + 0.09, 0);
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.032), mats.chrome);
  spout.position.set(-tubW * 0.5 + 0.14, rimY + 0.09, 0);
  tubGroup.add(mixerBar, spout);

  enableSmartShadows(tubGroup);
  rootGroup.add(tubGroup);

  // Climbable perimeter rim colliders + water buoyancy floor collider (y = 0.43)
  registry.addStaticBox({
    size: [0.13, rimY, tubD],
    pos: [tubX + tubW * 0.5 - 0.065, rimY * 0.5, tubZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_east',
  });
  registry.addStaticBox({
    size: [0.13, rimY, tubD],
    pos: [tubX - tubW * 0.5 + 0.065, rimY * 0.5, tubZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_west',
  });
  registry.addStaticBox({
    size: [tubW, rimY, 0.19],
    pos: [tubX, rimY * 0.5, tubZ - tubD * 0.5 + 0.095],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_north',
  });
  registry.addStaticBox({
    size: [tubW, rimY, 0.19],
    pos: [tubX, rimY * 0.5, tubZ + tubD * 0.5 - 0.095],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_south',
  });
  registry.addStaticBox({
    size: [tubW - 0.24, 0.43, tubD - 0.36],
    pos: [tubX, 0.215, tubZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_basin',
  });

  // Bright Yellow Rubber Ducky floating in tub (scoreValue: 80, label: 'Evicted Rubber Ducky!')
  const duckGroup = new THREE.Group();
  const duckYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.04 });
  const beakOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.36 });
  const eyeDark = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), duckYellow);
  duckBody.scale.set(1.22, 0.85, 0.96);
  duckBody.position.y = -0.012;
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), duckYellow);
  duckHead.position.set(0.036, 0.036, 0);
  const duckBeak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.032, 10), beakOrange);
  duckBeak.rotation.z = -Math.PI * 0.5;
  duckBeak.position.set(0.072, 0.034, 0);
  const duckTail = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.032, 8), duckYellow);
  duckTail.rotation.z = 0.8;
  duckTail.position.set(-0.06, 0.01, 0);
  for (const ez of [-0.022, 0.022]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), eyeDark);
    eye.position.set(0.055, 0.046, ez);
    duckGroup.add(eye);
  }
  duckGroup.add(duckBody, duckHead, duckBeak, duckTail);
  enableSmartShadows(duckGroup);

  registry.addDynamicProp({
    id: 'bad_rubber_ducky',
    mesh: duckGroup,
    boxSize: [0.13, 0.11, 0.10],
    mass: 0.18,
    pos: [-1.42, 0.43 + 0.055, -2.18],
    rot: [0, 0.45, 0],
    material: registry.materials.rubber,
    category: 'bathroom',
    scoreValue: 80,
    label: 'Evicted Rubber Ducky!',
    soundMaterial: 'plastic',
    fallDropThreshold: 0.22,
  });

  const badProps = spawnProps(registry, BAD_WC_PROPS, { defaults: { category: 'bathroom' } });
  const launchedTpRecord = badProps.byId.bad_wc_launched_tp;

  // 2B. Wall-Hung Ceramic WC along North wall (x = -0.55, z = -2.86, topY = 0.44, facing +Z)
  buildWallHungWc(registry, rootGroup, mats, {
    x: -0.55,
    z: -2.86,
    rotY: 0,
    tag: 'bad_wc_toilet',
  });

  // 2C. Interactive Toilet Paper Holder (id: 'unroll_tp_bad', type: 'swipeable')
  const tpHolderPos = new THREE.Vector3(-0.16, 0.64, -3.05);
  const holderGroup = new THREE.Group();
  holderGroup.position.copy(tpHolderPos);

  const wallMount = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), mats.chrome);
  const holderArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.075), mats.chrome);
  holderArm.position.set(0.04, 0, 0.035);
  const mountedFullRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.11, 16),
    mats.tpWhite
  );
  mountedFullRoll.rotation.z = Math.PI * 0.5;
  mountedFullRoll.position.set(0.04, -0.01, 0.065);

  const mountedEmptyCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.112, 12),
    mats.cardboard
  );
  mountedEmptyCore.rotation.z = Math.PI * 0.5;
  mountedEmptyCore.position.set(0.04, -0.01, 0.065);
  mountedEmptyCore.visible = false;

  holderGroup.add(wallMount, holderArm, mountedFullRoll, mountedEmptyCore);
  enableSmartShadows(holderGroup);
  rootGroup.add(holderGroup);

  // Hilarious unrolled white paper pile + ribbon strip on the bathroom tile floor (hidden until shredded!)
  const unrolledPileGroup = new THREE.Group();
  unrolledPileGroup.position.set(-0.18, 0.012, -2.56);
  unrolledPileGroup.visible = false;

  const trailingStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.62, 0.006),
    mats.tpWhite
  );
  trailingStrip.position.set(0.04, 0.31, -0.44);
  trailingStrip.rotation.x = 0.25;
  unrolledPileGroup.add(trailingStrip);

  for (let s = 0; s < 14; s++) {
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.012 + (s % 3) * 0.006, 0.16),
      mats.tpWhite
    );
    const a = s * 0.72;
    const rad = 0.05 + (s % 5) * 0.055;
    sheet.position.set(Math.cos(a) * rad, 0.01 + s * 0.005, Math.sin(a) * rad);
    sheet.rotation.set((s % 3 - 1) * 0.12, a * 0.9, ((s + 1) % 3 - 1) * 0.14);
    unrolledPileGroup.add(sheet);
  }
  enableSmartShadows(unrolledPileGroup);
  rootGroup.add(unrolledPileGroup);

  let tpUnrolled = false;
  registry.registerInteractable({
    id: 'unroll_tp_bad',
    type: 'swipeable',
    radius: 1.2,
    prompt: 'Shred & Unroll Toilet Paper!',
    getWorldPos: (out = new THREE.Vector3()) => out.copy(tpHolderPos),
    canInteract: () => !tpUnrolled,
    onInteract: () => {
      tpUnrolled = true;
      mountedFullRoll.visible = false;
      mountedEmptyCore.visible = true;
      unrolledPileGroup.visible = true;

      // Launch the dynamic TP roll across the tile floor!
      launchedTpRecord.body.wakeUp();
      launchedTpRecord.body.position.set(-0.14, 0.56, -2.88);
      launchedTpRecord.body.velocity.set(0.45, 2.2, 2.4);
      launchedTpRecord.body.angularVelocity.set(9.5, 4.0, -6.5);

      const worldPos = { x: tpHolderPos.x, y: tpHolderPos.y, z: tpHolderPos.z };
      registry.events.emit('impact:sound', {
        material: 'cardboard',
        intensity: 0.7,
        worldPos,
      });
      registry.events.emit('chaos:score', {
        points: 150,
        label: 'Shredded & Unrolled Toilet Paper!',
        category: 'bathroom',
        worldPos,
        itemId: 'unroll_tp_bad',
      });
    },
    onReset: () => {
      tpUnrolled = false;
      mountedFullRoll.visible = true;
      mountedEmptyCore.visible = false;
      unrolledPileGroup.visible = false;
    },
  });

  // 2D. Vanity Washbasin & Mirror Cabinet along North wall (x = 0.42, z = -2.84, topY = 0.84)
  const vanityPos = [0.42, 0.42, -2.84];
  const vanityGroup = new THREE.Group();
  const vanCab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.48), mats.oak);
  vanCab.position.y = 0.08;
  const vanTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.50), mats.ceramicWhite);
  vanTop.position.y = 0.39;
  const vanSinkRim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.32), mats.matteWhite);
  vanSinkRim.position.set(0, 0.425, 0.02);
  const vanTap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.14, 12), mats.chrome);
  vanTap.position.set(0, 0.49, -0.15);
  const vanSpout = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.11), mats.chrome);
  vanSpout.position.set(0, 0.55, -0.10);
  vanityGroup.add(vanCab, vanTop, vanSinkRim, vanTap, vanSpout);
  enableSmartShadows(vanityGroup);

  registry.addStaticBox({
    size: [0.88, 0.84, 0.50],
    pos: vanityPos,
    mesh: vanityGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'bad_wc_vanity',
  });

  // Wall Mirror Cabinet above Vanity
  const mirrorCab = new THREE.Group();
  mirrorCab.position.set(0.42, 1.56, -3.05);
  const mcBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.64, 0.14), mats.matteWhite);
  const mcGlass = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.61, 0.015), mats.mirror);
  mcGlass.position.z = 0.072;
  const mcLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.02, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffe4a8,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    })
  );
  mcLed.position.set(0, 0.335, 0.055);
  mirrorCab.add(mcBox, mcGlass, mcLed);
  enableSmartShadows(mirrorCab);
  rootGroup.add(mirrorCab);
}

// ============================================================================
// 3. L 0.03 DUSCHE / WC (x: -0.16..+1.79, z: -5.80..-3.29, category: 'bathroom')
// ============================================================================
const glassVanityBottle = (id, pos, h, color, label) => ({
  type: 'bottle',
  style: 'cap',
  id,
  pos,
  radiusTop: 0.03,
  radiusBottom: 0.033,
  height: h - 0.05,
  color,
  opacity: 0.78,
  capColor: 0xd9a441,
  neckColor: 0xd9a441,
  cylinder: { radiusTop: 0.03, radiusBottom: 0.033, height: h, segments: 10 },
  mass: 0.24,
  material: 'glass',
  scoreValue: 95,
  label,
  fragile: true,
  breakBonus: 65,
  breakLabel: label,
  breakEffect: 'screws',
  breakColor: color,
  soundMaterial: 'glass',
});

const DUSCHE_WC_PROPS = [
  glassVanityBottle('dusche_perfume_1', [0.92, 0.84 + 0.075, -3.55], 0.15, 0xf9a8d4, 'Smashed Rose Eau de Parfum!'),
  glassVanityBottle('dusche_perfume_2', [1.04, 0.84 + 0.08, -3.68], 0.16, 0xfde047, 'Shattered Bergamot Cologne!'),
  glassVanityBottle('dusche_skincare_1', [1.44, 0.84 + 0.07, -3.54], 0.14, 0x93c5fd, 'Smashed Hyaluronic Glass Serum!'),
  glassVanityBottle('dusche_skincare_2', [1.54, 0.84 + 0.065, -3.68], 0.13, 0x6ee7b7, 'Broken Botanical Toner Bottle!'),
];

function buildDuscheWc(registry, rootGroup, mats) {
  // 3A. Walk-in Frameless Glass Shower (x = 0.35, z = -5.15)
  const showerGroup = new THREE.Group();
  showerGroup.position.set(0.32, 0, -5.16);

  // Low walk-in porcelain shower tray + stainless linear drain
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.032, 1.22), mats.ceramicWhite);
  tray.position.y = 0.016;
  const drain = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.036, 0.05), mats.brushedSteel);
  drain.position.set(0, 0.017, -0.5);
  showerGroup.add(tray, drain);

  // Chrome wall riser pipe + square overhead rain showerhead on West wall (x = -0.16)
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 10), mats.chrome);
  riser.position.set(-0.42, 1.56, 0);
  const topArm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.024), mats.chrome);
  topArm.position.set(-0.24, 2.12, 0);
  const rainHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.24), mats.chrome);
  rainHead.position.set(-0.08, 2.09, 0);
  const mixer = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.20, 12), mats.chrome);
  mixer.rotation.x = Math.PI * 0.5;
  mixer.position.set(-0.41, 1.08, 0);
  showerGroup.add(riser, topArm, rainHead, mixer);
  enableSmartShadows(showerGroup);
  rootGroup.add(showerGroup);

  // Frameless Glass Partition at x = 0.78, z = -5.78 .. -4.64 (MeshStandardMaterial, tag: 'window_glass')
  const partGroup = new THREE.Group();
  const glassPane = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 2.04, 1.12),
    mats.glassClear
  );
  glassPane.userData.noShadow = true;
  const wallChannel = new THREE.Mesh(new THREE.BoxGeometry(0.028, 2.04, 0.03), mats.chrome);
  wallChannel.position.z = -0.55;
  const supportBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 0.02), mats.chrome);
  supportBar.position.set(-0.45, 1.0, 0.52);
  partGroup.add(glassPane, wallChannel, supportBar);

  registry.addStaticBox({
    size: [0.03, 2.04, 1.12],
    pos: [0.78, 1.02, -5.22],
    mesh: partGroup,
    material: registry.materials.glass,
    climbable: false,
    tag: 'window_glass',
  });

  // 3B. Wall-Hung WC along South wall (x = 0.35, z = -3.65, facing North -Z -> rotY = Math.PI)
  buildWallHungWc(registry, rootGroup, mats, {
    x: 0.35,
    z: -3.64,
    rotY: Math.PI,
    tag: 'dusche_wc_toilet',
  });

  // 3C. Sink Vanity along South wall (x = 1.22, z = -3.60, topY = 0.84, climbable: true)
  // Leaves East wall Dusche/WC door (x = 1.79, z = -4.77..-3.93) completely unobstructed!
  const dVanGroup = new THREE.Group();
  const dvCab = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.52, 0.46), mats.oak);
  dvCab.position.y = 0.08;
  const dvTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.48), mats.ceramicWhite);
  dvTop.position.y = 0.39;
  const dvTap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.14, 12), mats.chrome);
  dvTap.position.set(0, 0.49, 0.14);
  const dvSpout = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.10), mats.chrome);
  dvSpout.position.set(0, 0.55, 0.09);
  dVanGroup.add(dvCab, dvTop, dvTap, dvSpout);
  enableSmartShadows(dVanGroup);

  registry.addStaticBox({
    size: [0.84, 0.84, 0.48],
    pos: [1.22, 0.42, -3.60],
    mesh: dVanGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'dusche_wc_vanity',
  });

  // Backlit round mirror on South wall above Dusche/WC vanity
  const roundMirror = new THREE.Group();
  roundMirror.position.set(1.22, 1.48, -3.34);
  const halo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.012, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffdf9e,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    })
  );
  halo.rotation.x = Math.PI * 0.5;
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.305, 0.018, 24),
    mats.mirror
  );
  disc.rotation.x = Math.PI * 0.5;
  disc.position.z = -0.008;
  roundMirror.add(halo, disc);
  rootGroup.add(roundMirror);

  // Fragile Glass Perfume & Skincare Bottles on Dusche/WC Vanity
  spawnProps(registry, DUSCHE_WC_PROPS, { defaults: { category: 'bathroom' } });

  // Bathroom Laundry Stool in NE corner (x = 1.36, z = -5.35, topY = 0.46, climbable: true)
  const stoolGroup = new THREE.Group();
  const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 16), mats.oak);
  stoolTop.position.y = 0.205;
  stoolGroup.add(stoolTop);
  for (let l = 0; l < 4; l++) {
    const a = (l / 4) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.42, 10), mats.oak);
    leg.position.set(Math.cos(a) * 0.13, -0.01, Math.sin(a) * 0.13);
    stoolGroup.add(leg);
  }
  enableSmartShadows(stoolGroup);
  registry.addStaticBox({
    size: [0.40, 0.46, 0.40],
    pos: [1.36, 0.23, -5.35],
    mesh: stoolGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'dusche_laundry_stool',
  });
}

// ============================================================================
// 4. L 0.04 ZIMMER 01 — MASTER BEDROOM (x: 1.94..5.35, z: -5.80..-0.74, 'bedroom')
// ============================================================================
const ZIMMER01_PROPS = [
  // Digital Alarm Clock on North Nightstand
  {
    type: 'flatShapes',
    id: 'z01_alarm_clock',
    pos: [4.76, 0.54 + 0.033, -4.70],
    parts: [
      { g: ['box', 0.075, 0.065, 0.13], m: { color: 0x1b1f27, roughness: 0.52, metalness: 0.14 } },
      {
        g: ['plane', 0.11, 0.045],
        m: { color: 0xff5533, emissive: 0xff3b1f, emissiveIntensity: 1.25, roughness: 0.25 },
        p: [-0.038, 0.004, 0],
        r: [0, -Math.PI * 0.5, 0],
      },
    ],
    boxSize: [0.08, 0.065, 0.13],
    mass: 0.24,
    material: 'plastic',
    scoreValue: 75,
    label: 'Silenced Digital Alarm Clock!',
    soundMaterial: 'plastic',
  },
  // South Nightstand props: Glass Water Carafe, Hardcover Book, Charging Smartphone
  {
    type: 'jug',
    id: 'z01_water_carafe',
    pos: [4.90, 0.54 + 0.105, -2.52],
    color: 0xbae6fd,
    opacity: 0.78,
    height: 0.21,
    radius: 0.046,
    cylinder: { radiusTop: 0.036, radiusBottom: 0.048, height: 0.21, segments: 12 },
    mass: 0.38,
    material: 'glass',
    scoreValue: 115,
    label: 'Knocked Over Bedside Water Carafe!',
    fragile: true,
    breakBonus: 75,
    breakLabel: 'Shattered Glass Water Carafe!',
    breakEffect: 'screws',
    breakColor: 0xbae6fd,
    soundMaterial: 'glass',
  },
  {
    type: 'book',
    id: 'z01_bedside_book',
    pos: [4.80, 0.54 + 0.018, -2.32],
    rot: [0, 0.18, 0],
    size: [0.18, 0.036, 0.23],
    coverColor: 0x7c2d12,
    boxSize: [0.18, 0.036, 0.23],
    mass: 0.32,
    material: 'wood',
    scoreValue: 65,
    label: 'Batted Bedtime Novel Off Nightstand!',
    soundMaterial: 'cardboard',
  },
  {
    type: 'flatShapes',
    id: 'z01_smartphone',
    pos: [4.76, 0.54 + 0.045, -2.32],
    rot: [0, -0.1, 0],
    parts: [
      { g: ['box', 0.08, 0.012, 0.155], m: { color: 0x242933, roughness: 0.4, metalness: 0.68 } },
      {
        g: ['plane', 0.072, 0.142],
        m: { color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.18 },
        p: [0, 0.0065, 0],
        r: [-Math.PI * 0.5, 0, 0],
      },
    ],
    boxSize: [0.08, 0.015, 0.155],
    mass: 0.18,
    material: 'glass',
    scoreValue: 95,
    label: 'Swiped Charging Smartphone!',
    soundMaterial: 'plastic',
  },
];

function buildZimmer01(registry, rootGroup, mats) {
  // Soft woven bedroom area rug beneath King Platform Bed
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 0.008, 2.35),
    mats.linen
  );
  rug.position.set(3.98, 0.005, -3.65);
  rug.receiveShadow = true;
  rootGroup.add(rug);

  // 4A. Cozy King Platform Bed (center x = 4.15, z = -3.65, mattressY = 0.52, climbable: true)
  const bedGroup = new THREE.Group();
  const frameBase = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.24, 1.84), mats.oak);
  frameBase.position.y = -0.10;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.24, 1.74), mats.linen);
  mattress.position.y = 0.14;
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 1.78), mats.duvet);
  duvet.position.set(-0.22, 0.245, 0);
  const footThrow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 1.79), mats.daybedFabric);
  footThrow.position.set(-0.78, 0.25, 0);
  bedGroup.add(frameBase, mattress, duvet, footThrow);

  // Plump sleeping & accent pillows against East headboard
  for (const pz of [-0.46, 0.46]) {
    const pBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.68), mats.linen);
    pBack.position.set(0.82, 0.32, pz);
    pBack.rotation.z = 0.22;
    const pFront = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.52), mats.velvet);
    pFront.position.set(0.62, 0.30, pz);
    pFront.rotation.z = 0.16;
    bedGroup.add(pBack, pFront);
  }
  enableSmartShadows(bedGroup);

  registry.addStaticBox({
    size: [2.10, 0.52, 1.82],
    pos: [4.15, 0.26, -3.65],
    mesh: bedGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer01_king_bed',
  });

  // Upholstered Tufted Headboard against East wall (x = 5.24)
  const headboardGroup = new THREE.Group();
  const hbPad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.18, 1.94), mats.velvet);
  const hbTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.22, 1.98), mats.oak);
  hbTrim.position.x = 0.02;
  headboardGroup.add(hbTrim, hbPad);
  enableSmartShadows(headboardGroup);

  registry.addStaticBox({
    size: [0.14, 1.20, 1.96],
    pos: [5.24, 0.60, -3.65],
    mesh: headboardGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer01_headboard',
  });

  // 4B. 2 Oak Nightstands (x = 4.88, z = -4.85 and x = 4.88, z = -2.45, topY = 0.54, climbable: true)
  for (const [idx, nz] of [[0, -4.85], [1, -2.45]]) {
    const nsGroup = new THREE.Group();
    const nsBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.48), mats.oak);
    nsBody.position.y = 0.08;
    const nsDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.42), mats.matteWhite);
    nsDrawer.position.set(-0.26, 0.10, 0);
    const nsKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.025, 10), mats.brass);
    nsKnob.rotation.z = Math.PI * 0.5;
    nsKnob.position.set(-0.275, 0.10, 0);
    nsGroup.add(nsBody, nsDrawer, nsKnob);
    for (const lx of [-0.21, 0.21]) {
      for (const lz of [-0.19, 0.19]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.16, 8), mats.darkOak);
        leg.position.set(lx, -0.19, lz);
        nsGroup.add(leg);
      }
    }
    enableSmartShadows(nsGroup);

    registry.addStaticBox({
      size: [0.52, 0.54, 0.48],
      pos: [4.88, 0.27, nz],
      mesh: nsGroup,
      material: registry.materials.wood,
      climbable: true,
      tag: `zimmer01_nightstand_${idx}`,
    });
  }

  // Glowing Warm Bedside Lamp ('flat_bed_lamp') on North Nightstand (x = 4.84, z = -4.90)
  // ZERO PointLight — uses rich golden emissive linen shade!
  const lampGroup = new THREE.Group();
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.082, 0.14, 16),
    mats.ceramicWhite
  );
  lampBase.position.y = -0.11;
  const lampNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.08, 10),
    mats.brass
  );
  lampNeck.position.y = -0.01;
  const bedShadeMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: 0xffae42,
    emissiveIntensity: 1.35,
    roughness: 0.55,
  });
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.115, 0.16, 18),
    bedShadeMat
  );
  lampShade.position.y = 0.095;
  lampGroup.add(lampBase, lampNeck, lampShade);
  enableSmartShadows(lampGroup);

  let bedLampPowered = true;
  const bedLampRecord = registry.addDynamicProp({
    id: 'flat_bed_lamp',
    mesh: lampGroup,
    cylinder: { radiusTop: 0.085, radiusBottom: 0.095, height: 0.36, segments: 12 },
    mass: 0.55,
    pos: [4.84, 0.54 + 0.18, -4.90],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 135,
    label: 'Knocked Over Bedside Lamp!',
    fragile: true,
    breakBonus: 75,
    breakLabel: 'Smashed Ceramic Bedside Lamp!',
    soundMaterial: 'ceramic',
    onBreak: () => {
      bedShadeMat.emissiveIntensity = 0.08;
    },
  });

  registry.registerDevice('flat_bed_lamp', {
    setPowered(powered) {
      bedLampPowered = Boolean(powered);
      bedShadeMat.emissiveIntensity = bedLampPowered && !bedLampRecord.broken ? 1.35 : 0.04;
    },
  });

  spawnProps(registry, ZIMMER01_PROPS, { defaults: { category: 'bedroom' } });

  // 4C. Blueprint 2.50m Built-in Floor-to-Ceiling Wardrobe along South-East niche
  // Spans x = 3.35 .. 5.25 (width 1.90m), z = -1.12 (depth 0.58m -> z: -1.41..-0.83), leaving zimmer01 door at x=2.48 completely clear!
  const wardGroup = new THREE.Group();
  const wardCarcass = new THREE.Mesh(new THREE.BoxGeometry(1.90, 2.50, 0.56), mats.matteWhite);
  wardGroup.add(wardCarcass);

  const doorW = 0.455;
  for (let d = 0; d < 4; d++) {
    const dx = -0.705 + d * 0.47;
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(doorW, 2.42, 0.022), mats.matteWhite);
    doorPanel.position.set(dx, 0.02, -0.29);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.48, 0.032), mats.oak);
    pull.position.set(dx + (d % 2 === 0 ? 0.18 : -0.18), -0.1, -0.305);
    wardGroup.add(doorPanel, pull);
  }
  enableSmartShadows(wardGroup);

  registry.addStaticBox({
    size: [1.90, 2.50, 0.58],
    pos: [4.30, 1.25, -1.12],
    mesh: wardGroup,
    material: registry.materials.wood,
    climbable: false,
    tag: 'zimmer01_wardrobe',
  });

  registry.registerReset(() => {
    bedLampPowered = true;
    bedShadeMat.emissiveIntensity = 1.35;
  });

  return { bedLampRecord };
}

// ============================================================================
// 5. L 0.05 ZIMMER 02 — KIDS' BEDROOM & GAMING DESK (IMG_6021.jpeg)
//    x: -1.82..+0.885, z: 0.89..6.12, category: 'bedroom'
// ============================================================================
const ZIMMER02_DESK_PROPS = [
  {
    type: 'keyboard',
    id: 'z02_mech_keyboard',
    pos: [-1.14, 0.75 + 0.018, 5.26],
    size: [0.14, 0.036, 0.36],
    style: 'modern',
    chassisColor: 0x242933,
    keysColor: 0xf1f5f9,
    boxSize: [0.14, 0.036, 0.36],
    mass: 0.48,
    material: 'plastic',
    scoreValue: 95,
    label: 'Swiped Mechanical Keyboard!',
    fragile: true,
    breakBonus: 70,
    breakLabel: 'Scattered Custom Mechanical Keycaps!',
    breakEffect: 'keycaps',
    breakColor: 0xffaa33,
    soundMaterial: 'plastic',
  },
  {
    type: 'mouse',
    id: 'z02_office_mouse',
    pos: [-1.14, 0.75 + 0.017, 5.56],
    shellColor: 0x1b1f27,
    boxSize: [0.11, 0.034, 0.064],
    mass: 0.14,
    material: 'plastic',
    scoreValue: 65,
    label: 'Batted Wireless Gaming Mouse!',
    soundMaterial: 'plastic',
  },
  {
    type: 'mug',
    id: 'z02_coffee_mug',
    pos: [-1.08, 0.75 + 0.05, 5.74],
    color: 0xf7f8fa,
    bandColor: null,
    coffee: true,
    coffeeColor: 0x2c1608,
    scale: [0.95, 0.862, 0.95],
    cylinder: { radiusTop: 0.046, radiusBottom: 0.042, height: 0.10, segments: 12 },
    mass: 0.34,
    material: 'glass',
    scoreValue: 105,
    label: 'Knocked Over Desk Cocoa Mug!',
    fragile: true,
    breakBonus: 85,
    breakLabel: 'Hot Cocoa Spilled Across Gaming Desk!',
    breakEffect: 'coffee_spill',
    breakColor: 0x2c1608,
    soundMaterial: 'ceramic',
  },
];

const OFFICE_BOOK_PRESET = {
  type: 'book',
  size: [0.17, 0.22, 0.045],
  boxSize: [0.17, 0.22, 0.045],
  mass: 0.28,
  material: 'wood',
  scoreValue: 60,
  label: 'Pulled Hardcover Book Off Shelf!',
  soundMaterial: 'cardboard',
};

const ZIMMER02_SHELF_PROPS = [
  { ...OFFICE_BOOK_PRESET, id: 'z02_book_0', pos: [0.62, 0.84 + 0.11, 2.74], coverColor: 0xdc2626 },
  { ...OFFICE_BOOK_PRESET, id: 'z02_book_1', pos: [0.62, 0.84 + 0.11, 2.88], coverColor: 0x2563eb },
  { ...OFFICE_BOOK_PRESET, id: 'z02_book_2', pos: [0.62, 0.84 + 0.11, 3.02], coverColor: 0xd97706 },
  { ...OFFICE_BOOK_PRESET, id: 'z02_book_3', pos: [0.62, 0.84 + 0.11, 3.16], coverColor: 0x059669 },
  { ...OFFICE_BOOK_PRESET, id: 'z02_book_4', pos: [0.62, 0.84 + 0.11, 3.30], coverColor: 0x7c3aed },
  { ...OFFICE_BOOK_PRESET, id: 'z02_book_5', pos: [0.62, 0.84 + 0.11, 3.42], coverColor: 0x0f766e },
  {
    type: 'flatShapes',
    id: 'z02_globe',
    pos: [-1.46, 1.88 + 0.115, 4.44],
    parts: [
      { g: ['cyl', 0.055, 0.068, 0.025, 14], m: { color: 0xd9a441, roughness: 0.24, metalness: 0.84 }, p: [0, -0.105, 0] },
      { g: ['sphere', 0.095, 16, 14], m: { color: 0x0284c7, roughness: 0.35 }, p: [0, 0.01, 0] },
      { g: ['torus', 0.108, 0.007, 8, 20], m: { color: 0xd9a441, roughness: 0.24, metalness: 0.84 }, p: [0, 0.01, 0], r: [0, 0, 0.4] },
    ],
    sphereRadius: 0.11,
    mass: 0.42,
    material: 'plastic',
    scoreValue: 115,
    label: 'Sent World Globe Rolling!',
    soundMaterial: 'plastic',
  },
  { type: 'flatRoomMiniCactus', id: 'z02_mini_cactus_0', pos: [0.60, 0.84 + 0.09, 2.15] },
  { type: 'flatRoomMiniCactus', id: 'z02_mini_cactus_1', pos: [0.60, 0.68 + 0.09, 3.98] },
];

function buildZimmer02(registry, rootGroup, mats) {
  // 5A. Mint-Green & Cream Printed Kids' Play Rug (1.15m x 1.65m, x = -0.35, z = 3.85, y = 0.006)
  const playRugTex = createKidsPlayRugTexture();
  const playRug = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.008, 1.65),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: playRugTex,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  playRug.position.set(-0.35, 0.006, 3.85);
  playRug.receiveShadow = true;
  rootGroup.add(playRug);

  // 5B. White Wooden Kid's Bed with Green-and-Navy Tunnel Canopy + Creeper Blanket
  //     West wall: x = -1.32, z = 1.85 .. 3.75 (center z = 2.80, mattress topY = 0.48, climbable: true)
  const bedGroup = new THREE.Group();
  // Corner posts + side rails + slatted headboard/footboard
  const postGeo = new THREE.BoxGeometry(0.055, 0.66, 0.055);
  for (const px of [-0.43, 0.43]) {
    for (const pz of [-0.92, 0.92]) {
      const post = new THREE.Mesh(postGeo, mats.matteWhite);
      post.position.set(px, 0.09, pz);
      bedGroup.add(post);
    }
  }
  for (const sx of [-0.43, 0.43]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 1.84), mats.matteWhite);
    rail.position.set(sx, 0.03, 0);
    bedGroup.add(rail);
  }
  for (const ez of [-0.92, 0.92]) {
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.04), mats.matteWhite);
    topBar.position.set(0, 0.36, ez);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.04), mats.matteWhite);
    botBar.position.set(0, 0.05, ez);
    bedGroup.add(topBar, botBar);
    for (const slatX of [-0.28, -0.09, 0.09, 0.28]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.025), mats.matteWhite);
      slat.position.set(slatX, 0.22, ez);
      bedGroup.add(slat);
    }
  }
  // Mattress (top surface at local y = +0.24 -> world y = 0.48)
  const kidMattress = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 1.80), mats.linen);
  kidMattress.position.set(0, 0.17, 0);
  const kidPillow = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.10, 0.34), mats.duvet);
  kidPillow.position.set(-0.08, 0.26, -0.64);
  bedGroup.add(kidMattress, kidPillow);

  // Green-and-navy-blue arched tunnel bed tent canopy curving over mattress (z = -0.66..+0.66)
  const tentSageMat = new THREE.MeshStandardMaterial({
    color: 0x8cc397,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const tentNavyMat = new THREE.MeshStandardMaterial({
    color: 0x38506b,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  const tentTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4dc44,
    roughness: 0.52,
  });
  const tentMeshMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6dc,
    transparent: true,
    opacity: 0.55,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  // Three arched fabric sections (sage front, navy middle, sage back)
  const archSegments = [
    { z: -0.44, len: 0.44, mat: tentSageMat },
    { z: 0.0, len: 0.44, mat: tentNavyMat },
    { z: 0.44, len: 0.44, mat: tentSageMat },
  ];
  for (const seg of archSegments) {
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.43, 0.43, seg.len, 18, 1, true, -Math.PI * 0.5, Math.PI),
      seg.mat
    );
    arch.rotation.set(-Math.PI * 0.5, 0, 0);
    arch.position.set(0, 0.24, seg.z);
    bedGroup.add(arch);
  }
  // Yellow arched piping hoops at both open ends of tunnel + middle navy seam
  for (const [hz, mat] of [[-0.66, tentTrimMat], [0.66, tentTrimMat], [-0.22, tentNavyMat], [0.22, tentNavyMat]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.435, 0.014, 8, 22, Math.PI), mat);
    hoop.position.set(0, 0.24, hz);
    bedGroup.add(hoop);
  }
  // Circular mesh porthole window on the East side of the tunnel
  const porthole = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), tentMeshMat);
  porthole.rotation.y = Math.PI * 0.5;
  porthole.position.set(0.428, 0.44, 0.22);
  bedGroup.add(porthole);

  // Bright green pixelated Creeper blanket draped off the East rail onto the oak parquet
  const creeperTex = createCreeperBlanketTexture();
  const creeperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: creeperTex,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const blanketTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.52), creeperMat);
  blanketTop.position.set(0.32, 0.255, 0.62);
  blanketTop.rotation.z = -0.18;
  const blanketDrop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 0.48), creeperMat);
  blanketDrop.position.set(0.50, 0.02, 0.64);
  blanketDrop.rotation.z = 0.28;
  const blanketPool = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.46), creeperMat);
  blanketPool.position.set(0.66, -0.22, 0.66);
  blanketPool.rotation.y = 0.16;
  bedGroup.add(blanketTop, blanketDrop, blanketPool);

  enableSmartShadows(bedGroup);
  registry.addStaticBox({
    size: [0.92, 0.48, 1.90],
    pos: [-1.32, 0.24, 2.80],
    mesh: bedGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer02_kids_bed',
  });

  // 5C. Posters above the bed on West Wall (x = -1.808, facing +X) + Black Wall Hooks
  const addWallPoster = ({ x, y, z, w, h, rotY, tex, withDowels = false }) => {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    pg.rotation.y = rotY;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        roughness: 0.65,
      })
    );
    pg.add(art);
    if (withDowels) {
      const dowelGeo = new THREE.CylinderGeometry(0.008, 0.008, w + 0.04, 8);
      dowelGeo.rotateZ(Math.PI * 0.5);
      for (const dy of [-h * 0.5, h * 0.5]) {
        const dowel = new THREE.Mesh(dowelGeo, mats.matteWhite);
        dowel.position.set(0, dy, 0.006);
        pg.add(dowel);
      }
    }
    rootGroup.add(pg);
  };

  addWallPoster({
    x: -1.808,
    y: 1.56,
    z: 2.38,
    w: 0.44,
    h: 0.56,
    rotY: Math.PI * 0.5,
    tex: createZ02PosterTexture('control'),
    withDowels: true,
  });
  addWallPoster({
    x: -1.808,
    y: 1.56,
    z: 2.98,
    w: 0.44,
    h: 0.58,
    rotY: Math.PI * 0.5,
    tex: createZ02PosterTexture('nexo'),
  });
  for (const hz of [2.52, 3.04]) {
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.025), mats.charcoalPlastic);
    hook.position.set(-1.795, 1.15, hz);
    rootGroup.add(hook);
  }

  // 5D. 5 Hanging Paper/Wood Flying Bird Mobiles from Sichtbeton Ceiling (y = 2.68) above Bed
  const birdMobileEntries = [];
  const birdSpecs = [
    { x: -1.36, y: 2.02, z: 2.24, col: 0x3b6e5c, wingCol: 0x1e293b, yaw: 0.35 },
    { x: -1.04, y: 2.22, z: 2.52, col: 0xb45309, wingCol: 0xfef3c7, yaw: -0.42 },
    { x: -1.32, y: 1.88, z: 2.86, col: 0x1e3a8a, wingCol: 0x93c5fd, yaw: 0.65 },
    { x: -0.98, y: 2.12, z: 3.16, col: 0x4d7c0f, wingCol: 0xfde047, yaw: -0.78 },
    { x: -1.28, y: 1.98, z: 3.44, col: 0x991b1b, wingCol: 0xe2e8f0, yaw: 0.18 },
  ];
  const stringMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.8 });
  for (let b = 0; b < birdSpecs.length; b++) {
    const bs = birdSpecs[b];
    const pivot = new THREE.Group();
    pivot.position.set(bs.x, 2.68, bs.z);
    const strLen = 2.68 - bs.y;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, strLen, 4), stringMat);
    str.position.y = -strLen * 0.5;
    pivot.add(str);

    const bird = new THREE.Group();
    bird.position.y = -strLen;
    bird.rotation.y = bs.yaw;
    const bMat = new THREE.MeshStandardMaterial({ color: bs.col, roughness: 0.6 });
    const wMat = new THREE.MeshStandardMaterial({ color: bs.wingCol, roughness: 0.62 });
    const torso = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 8), bMat);
    torso.rotation.x = Math.PI * 0.5;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, 0.05), wMat);
    tail.position.set(0, 0.006, -0.075);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.065), wMat);
    wingL.position.set(-0.085, 0.015, 0.01);
    wingL.rotation.z = -0.22;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.008, 0.065), wMat);
    wingR.position.set(0.085, 0.015, 0.01);
    wingR.rotation.z = 0.22;
    bird.add(torso, tail, wingL, wingR);
    pivot.add(bird);
    rootGroup.add(pivot);
    birdMobileEntries.push({ pivot, baseYaw: bs.yaw, phase: b * 1.3 });
  }

  // 5E. Tall White Wardrobe / Shelf Cabinet South of Bed (x = -1.48, z = 4.28, h = 1.88, climbable: true)
  const wardGroup = new THREE.Group();
  const wardBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.88, 0.70), mats.matteWhite);
  wardGroup.add(wardBody);
  // Subtle door seam & white handle on North half + shelf cubby trim on South half
  const wardSeam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.82, 0.012), mats.brushedSteel);
  wardSeam.position.set(0.285, 0, 0.02);
  const wardHandle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.016), mats.brushedSteel);
  wardHandle.position.set(0.295, 0.05, -0.05);
  wardGroup.add(wardSeam, wardHandle);
  for (const sy of [-0.55, -0.15, 0.25, 0.62]) {
    const cubbyLine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.30), mats.brushedSteel);
    cubbyLine.position.set(0.284, sy, 0.18);
    wardGroup.add(cubbyLine);
  }
  enableSmartShadows(wardGroup);
  registry.addStaticBox({
    size: [0.58, 1.88, 0.72],
    pos: [-1.48, 0.94, 4.28],
    mesh: wardGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer02_tall_wardrobe',
  });

  // Plush Black-and-White Penguin perched on top of Tall Wardrobe (x = -1.44, y = 1.88, z = 4.08)
  const penguinGroup = new THREE.Group();
  penguinGroup.position.set(-1.44, 1.88, 4.08);
  penguinGroup.rotation.y = Math.PI * 0.35;
  const pengBlack = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.85 });
  const pengWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const pengOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const pBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), pengBlack);
  pBody.scale.set(0.92, 1.32, 0.88);
  pBody.position.y = 0.14;
  const pBelly = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), pengWhite);
  pBelly.scale.set(0.85, 1.18, 0.65);
  pBelly.position.set(0, 0.13, 0.058);
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), pengBlack);
  pHead.position.y = 0.30;
  const pBeak = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 8), pengOrange);
  pBeak.rotation.x = Math.PI * 0.5;
  pBeak.position.set(0, 0.295, 0.082);
  for (const fx of [-0.048, 0.048]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.068), pengOrange);
    foot.position.set(fx, 0.01, 0.045);
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), pengBlack);
    wing.scale.set(0.35, 1.4, 0.65);
    wing.position.set(fx * 2.2, 0.16, 0);
    wing.rotation.z = fx > 0 ? -0.25 : 0.25;
    penguinGroup.add(foot, wing);
  }
  penguinGroup.add(pBody, pBelly, pHead, pBeak);
  enableSmartShadows(penguinGroup);
  rootGroup.add(penguinGroup);

  // 5F. Compact Study / Gaming Desk near South Window (x = -1.32, z = 5.29, topY = 0.75, climbable: true)
  //     Legs at z = 4.71 & 5.87 ONLY so under-desk floor (x = -1.55, z = 4.85..5.55) stays open for cables!
  const deskTopGroup = new THREE.Group();
  const deskSlab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.046, 1.22), mats.matteWhite);
  const deskMatPad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.006, 0.72), mats.charcoalPlastic);
  deskMatPad.position.set(0.14, 0.026, 0.04);
  deskTopGroup.add(deskSlab, deskMatPad);
  enableSmartShadows(deskTopGroup);

  registry.addStaticBox({
    size: [0.76, 0.048, 1.22],
    pos: [-1.32, 0.726, 5.29],
    mesh: deskTopGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer02_office_desk',
  });

  for (const lz of [4.71, 5.87]) {
    const legFrame = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.70, 0.045), mats.darkMetal);
    enableSmartShadows(legFrame);
    registry.addStaticBox({
      size: [0.70, 0.70, 0.045],
      pos: [-1.32, 0.35, lz],
      mesh: legFrame,
      material: registry.materials.metal,
      climbable: false,
      tag: 'zimmer02_desk_leg',
    });
  }

  // 5G. Bright Lime-Green Swivel Gaming Chair ('spin_flat_office_chair' interactable!)
  const chairX = -0.60;
  const chairZ = 5.28;
  const chairBase = new THREE.Group();
  chairBase.position.set(chairX, 0, chairZ);
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.36, 12), mats.darkMetal);
  piston.position.y = 0.22;
  chairBase.add(piston);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.27), mats.darkMetal);
    leg.position.set(Math.sin(ang) * 0.135, 0.06, Math.cos(ang) * 0.135);
    leg.rotation.y = ang;
    chairBase.add(leg);
  }
  enableSmartShadows(chairBase);
  rootGroup.add(chairBase);

  const limeChairMat = new THREE.MeshStandardMaterial({
    color: 0x65cc1a,
    roughness: 0.52,
    metalness: 0.05,
  });
  const chairUpper = new THREE.Group();
  chairUpper.position.set(chairX, 0.46, chairZ);
  let chairYaw = -Math.PI * 0.5; // Facing -X toward Study/Gaming Desk
  let chairSpinVel = 0;
  let chairScored = false;
  chairUpper.rotation.y = chairYaw;

  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.46), mats.charcoalPlastic);
  seatCushion.position.y = -0.035;
  const seatBolsterL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.44), limeChairMat);
  seatBolsterL.position.set(-0.20, -0.025, 0);
  const seatBolsterR = seatBolsterL.clone();
  seatBolsterR.position.x = 0.20;
  const backCenter = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.065), limeChairMat);
  backCenter.position.set(0, 0.31, -0.21);
  const backWingL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.085), mats.charcoalPlastic);
  backWingL.position.set(-0.19, 0.30, -0.19);
  const backWingR = backWingL.clone();
  backWingR.position.x = 0.19;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.28), mats.charcoalPlastic);
  armL.position.set(-0.24, 0.16, -0.02);
  const armR = armL.clone();
  armR.position.x = 0.24;
  chairUpper.add(seatCushion, seatBolsterL, seatBolsterR, backCenter, backWingL, backWingR, armL, armR);
  enableSmartShadows(chairUpper);
  rootGroup.add(chairUpper);

  registry.addStaticBox({
    size: [0.48, 0.08, 0.48],
    pos: [chairX, 0.42, chairZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'zimmer02_office_chair',
  });

  registry.registerInteractable({
    id: 'spin_flat_office_chair',
    type: 'swipeable',
    radius: 0.85,
    prompt: 'Spin Lime-Green Gaming Chair!',
    getWorldPos: (out = new THREE.Vector3()) => out.set(chairX, 0.50, chairZ),
    canInteract: () => true,
    onInteract: () => {
      chairSpinVel += 12.0;
      const worldPos = { x: chairX, y: 0.50, z: chairZ };
      registry.events.emit('impact:sound', { material: 'plastic', intensity: 0.55, worldPos });
      if (!chairScored) {
        chairScored = true;
        registry.events.emit('chaos:score', {
          points: 75,
          label: 'Spun Lime-Green Gaming Chair!',
          category: 'bedroom',
          worldPos,
          itemId: 'spin_flat_office_chair',
        });
      }
    },
    onReset: () => {
      chairYaw = -Math.PI * 0.5;
      chairSpinVel = 0;
      chairScored = false;
      chairUpper.rotation.y = chairYaw;
    },
  });

  // 5H. Gaming Workstation Tower ('flat_office_pc') neatly under desk North-East side (clear of x=-1.55 strip!)
  const pcGroup = new THREE.Group();
  const pcChassis = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.42, 0.40), mats.darkMetal);
  const pcGlassSide = new THREE.Mesh(new THREE.BoxGeometry(0.216, 0.36, 0.34), mats.glassClear);
  pcGlassSide.userData.noShadow = true;
  const pcRgbMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const pcGpuBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.24), pcRgbMat);
  pcGpuBar.position.set(0.02, 0.03, 0);
  const pcFans = [];
  for (let f = 0; f < 2; f++) {
    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 16), pcRgbMat);
    fanRing.rotation.y = Math.PI * 0.5;
    fanRing.position.set(0.106, -0.08 + f * 0.15, 0.12);
    pcGroup.add(fanRing);
    pcFans.push(fanRing);
  }
  pcGroup.add(pcChassis, pcGlassSide, pcGpuBar);
  enableSmartShadows(pcGroup);

  let pcPowered = true;
  const officePcRecord = registry.addDynamicProp({
    id: 'flat_office_pc',
    mesh: pcGroup,
    boxSize: [0.21, 0.42, 0.40],
    mass: 2.2,
    pos: [-1.18, 0.21, 4.98],
    material: registry.materials.metal,
    category: 'bedroom',
    scoreValue: 185,
    label: 'Toppled Gaming PC Tower!',
    soundMaterial: 'metal',
  });

  registry.registerDevice('flat_office_pc', {
    setPowered(powered) {
      pcPowered = Boolean(powered);
      pcRgbMat.emissiveIntensity = pcPowered ? 1.5 : 0.04;
    },
  });

  // 5I. Dual Widescreen Monitors ('flat_office_monitors' + 'flat_office_monitor_2')
  const texCad = createOfficeScreenTexture('cad');
  const texCode = createOfficeScreenTexture('code');
  const texNoSignal = createOfficeScreenTexture('nosignal');
  const texCracked = createOfficeScreenTexture('cracked');

  const monScreenMat1 = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texCad,
    emissive: 0x1d4ed8,
    emissiveMap: texCad,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const monScreenMat2 = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texCode,
    emissive: 0x0e7490,
    emissiveMap: texCode,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  function createMonitorAssembly(screenMat) {
    const mg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.20), mats.darkMetal);
    base.position.y = -0.203;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.22, 0.038), mats.darkMetal);
    stand.position.set(-0.04, -0.10, 0);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.30, 0.46), mats.charcoalPlastic);
    bezel.position.set(0, 0.055, 0);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.27), screenMat);
    panel.rotation.y = Math.PI * 0.5;
    panel.position.set(0.016, 0.055, 0);
    mg.add(base, stand, bezel, panel);
    enableSmartShadows(mg);
    return mg;
  }

  let monitorsPowered = true;
  function syncMonitorScreens(m1Broken, m2Broken) {
    if (m1Broken) {
      monScreenMat1.map = texCracked;
      monScreenMat1.emissiveMap = texCracked;
      monScreenMat1.emissiveIntensity = 0.5;
    } else if (!monitorsPowered) {
      monScreenMat1.map = texNoSignal;
      monScreenMat1.emissiveMap = texNoSignal;
      monScreenMat1.emissiveIntensity = 0.45;
    } else {
      monScreenMat1.map = texCad;
      monScreenMat1.emissiveMap = texCad;
      monScreenMat1.emissiveIntensity = 0.65;
    }
    monScreenMat1.needsUpdate = true;

    if (m2Broken) {
      monScreenMat2.map = texCracked;
      monScreenMat2.emissiveMap = texCracked;
      monScreenMat2.emissiveIntensity = 0.5;
    } else if (!monitorsPowered) {
      monScreenMat2.map = texNoSignal;
      monScreenMat2.emissiveMap = texNoSignal;
      monScreenMat2.emissiveIntensity = 0.45;
    } else {
      monScreenMat2.map = texCode;
      monScreenMat2.emissiveMap = texCode;
      monScreenMat2.emissiveIntensity = 0.65;
    }
    monScreenMat2.needsUpdate = true;
  }

  let officeMon2Record = null;
  const officeMon1Record = registry.addDynamicProp({
    id: 'flat_office_monitors',
    mesh: createMonitorAssembly(monScreenMat1),
    boxSize: [0.16, 0.42, 0.46],
    mass: 1.05,
    pos: [-1.52, 0.75 + 0.21, 5.04],
    rot: [0, 0.06, 0],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 175,
    label: 'Knocked Over Primary Widescreen Monitor!',
    fragile: true,
    breakBonus: 95,
    breakLabel: 'Smashed Primary Widescreen Monitor!',
    breakEffect: 'sparks',
    soundMaterial: 'plastic',
    onBreak: () => syncMonitorScreens(true, officeMon2Record ? officeMon2Record.broken : false),
  });

  officeMon2Record = registry.addDynamicProp({
    id: 'flat_office_monitor_2',
    mesh: createMonitorAssembly(monScreenMat2),
    boxSize: [0.16, 0.42, 0.46],
    mass: 1.05,
    pos: [-1.48, 0.75 + 0.21, 5.56],
    rot: [0, -0.14, 0],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 175,
    label: 'Knocked Over Secondary Widescreen Monitor!',
    fragile: true,
    breakBonus: 95,
    breakLabel: 'Smashed Dual Monitor Display!',
    breakEffect: 'sparks',
    soundMaterial: 'plastic',
    onBreak: () => syncMonitorScreens(officeMon1Record.broken, true),
  });

  registry.registerDevice('flat_office_monitors', {
    setPowered(powered) {
      monitorsPowered = Boolean(powered);
      syncMonitorScreens(officeMon1Record.broken, officeMon2Record.broken);
    },
  });

  // 5J. Mechanical Keyboard + Mouse + Cocoa Mug
  spawnProps(registry, ZIMMER02_DESK_PROPS, { defaults: { category: 'bedroom' } });

  // 5K. Fiber Wi-Fi Router ('flat_router') with blinking cyan LEDs (scoreValue: 190)
  const routerGroup = new THREE.Group();
  const routerBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.24), mats.charcoalPlastic);
  routerBody.position.y = -0.02;
  routerGroup.add(routerBody);

  for (const az of [-0.09, -0.03, 0.03, 0.09]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.15, 8), mats.darkMetal);
    ant.position.set(-0.075, 0.06, az);
    ant.rotation.z = 0.18;
    routerGroup.add(ant);
  }

  const routerLeds = [];
  for (let l = 0; l < 5; l++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.014), lMat);
    dot.position.set(0.088, -0.002, -0.06 + l * 0.03);
    routerGroup.add(dot);
    routerLeds.push({ mat: lMat, speed: 5.5 + l * 2.1, phase: l * 1.1 });
  }
  enableSmartShadows(routerGroup);

  let routerPowered = true;
  const officeRouterRecord = registry.addDynamicProp({
    id: 'flat_router',
    mesh: routerGroup,
    boxSize: [0.19, 0.14, 0.24],
    mass: 0.42,
    pos: [-1.14, 0.75 + 0.07, 4.86],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 190,
    label: 'Knocked Fiber Wi-Fi Router Off Desk!',
    soundMaterial: 'plastic',
  });

  registry.registerDevice('flat_router', {
    setPowered(powered) {
      routerPowered = Boolean(powered);
      if (!routerPowered) {
        for (const rl of routerLeds) {
          rl.mat.color.setHex(0x0f172a);
          rl.mat.emissiveIntensity = 0.02;
        }
      }
    },
  });

  // 5L. East Wall (x = +0.885): Swiss/Märklin Train Posters + "GAME ZONE / LOADING" Wall Decal
  addWallPoster({
    x: 0.873,
    y: 1.58,
    z: 1.60,
    w: 0.56,
    h: 0.42,
    rotY: -Math.PI * 0.5,
    tex: createZ02PosterTexture('train_main'),
  });
  addWallPoster({
    x: 0.873,
    y: 1.20,
    z: 1.46,
    w: 0.24,
    h: 0.22,
    rotY: -Math.PI * 0.5,
    tex: createZ02PosterTexture('train_small_a'),
  });
  addWallPoster({
    x: 0.873,
    y: 1.20,
    z: 1.76,
    w: 0.24,
    h: 0.22,
    rotY: -Math.PI * 0.5,
    tex: createZ02PosterTexture('train_small_b'),
  });
  addWallPoster({
    x: 0.873,
    y: 1.54,
    z: 2.26,
    w: 0.52,
    h: 0.38,
    rotY: -Math.PI * 0.5,
    tex: createZ02PosterTexture('game_zone'),
  });

  // 5M. Open Wooden & Grey-Crate Toy Storage Shelves along East Wall (x = 0.64, z = 1.75..4.35, climbable!)
  const crateGreyMat = new THREE.MeshStandardMaterial({ color: 0x5c687a, roughness: 0.58 });
  const binColors = [0x2563eb, 0x16a34a, 0xeab308, 0xdc2626, 0x64748b];
  const shelfUnits = [
    { z: 2.15, d: 0.80, topY: 0.84 },
    { z: 3.05, d: 0.90, topY: 0.84 },
    { z: 3.95, d: 0.80, topY: 0.68 },
  ];
  for (let u = 0; u < shelfUnits.length; u++) {
    const su = shelfUnits[u];
    const sg = new THREE.Group();
    const w = 0.44;
    // Open wooden side uprights & horizontal plank tiers
    for (const sz of [-su.d * 0.5 + 0.02, su.d * 0.5 - 0.02]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(w, su.topY, 0.03), mats.oak);
      side.position.set(0, 0, sz);
      sg.add(side);
    }
    const tiers = su.topY > 0.75 ? [-su.topY * 0.5 + 0.04, 0, su.topY * 0.5 - 0.015] : [-su.topY * 0.5 + 0.04, su.topY * 0.5 - 0.015];
    for (const ty of tiers) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, su.d), mats.oak);
      plank.position.y = ty;
      sg.add(plank);
    }
    // Grey plastic toy crates & colorful LEGO bins tucked inside
    for (let c = 0; c < 2; c++) {
      const cz = -su.d * 0.24 + c * su.d * 0.48;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, su.d * 0.42), crateGreyMat);
      crate.position.set(0, -su.topY * 0.25, cz);
      const bin = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.18, su.d * 0.40),
        new THREE.MeshStandardMaterial({ color: binColors[(u * 2 + c) % binColors.length], roughness: 0.52 })
      );
      bin.position.set(0, su.topY * 0.22, cz);
      sg.add(crate, bin);
    }
    enableSmartShadows(sg);
    registry.addStaticBox({
      size: [w, su.topY, su.d],
      pos: [0.64, su.topY * 0.5, su.z],
      mesh: sg,
      material: registry.materials.wood,
      climbable: true,
      tag: `zimmer02_toy_shelf_${u}`,
    });
  }

  // Red-and-Black Pixelated Minecraft TNT Storage Crate ('z02_tnt_box') near doorway
  const tntTex = createTntCrateTexture();
  const tntMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tntTex,
    roughness: 0.62,
  });
  const tntTopMat = new THREE.MeshStandardMaterial({ color: 0x3f1d1d, roughness: 0.72 });
  const tntGroup = new THREE.Group();
  const tntBoxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.30, 0.30),
    [tntMat, tntMat, tntTopMat, tntTopMat, tntMat, tntMat]
  );
  // Colorful toy tubes sticking slightly out of the open crate
  const rollTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.26, 10),
    mats.cardboard
  );
  rollTube.position.set(-0.04, 0.12, 0.03);
  rollTube.rotation.z = 0.14;
  tntGroup.add(tntBoxMesh, rollTube);
  enableSmartShadows(tntGroup);

  registry.addDynamicProp({
    id: 'z02_tnt_box',
    mesh: tntGroup,
    boxSize: [0.30, 0.30, 0.30],
    mass: 0.72,
    pos: [0.42, 0.15, 1.44],
    rot: [0, -0.08, 0],
    material: registry.materials.wood,
    category: 'bedroom',
    scoreValue: 120,
    label: 'Toppled Minecraft TNT Toy Crate!',
    soundMaterial: 'cardboard',
  });

  // Curved Yellow Toy Pipe / Tube beside the East shelf near the door (x = 0.56, z = 1.66)
  const yellowPipeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const pipeGroup = new THREE.Group();
  pipeGroup.position.set(0.56, 0, 1.66);
  const pipeVert = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.56, 14), yellowPipeMat);
  pipeVert.position.y = 0.28;
  const pipeBend = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.046, 10, 18, Math.PI), yellowPipeMat);
  pipeBend.position.set(-0.085, 0.56, 0);
  pipeGroup.add(pipeVert, pipeBend);
  enableSmartShadows(pipeGroup);
  rootGroup.add(pipeGroup);

  // Knockable Books, Globe (on Tall Wardrobe), and 2 Mini Cactus Pots
  spawnProps(registry, ZIMMER02_SHELF_PROPS, { defaults: { category: 'bedroom' } });

  // 5N. Light-Grey Floor-to-Ceiling Curtains flanking South Garden Window (z = 6.02)
  const z02CurtainMat = new THREE.MeshStandardMaterial({ color: 0xc2c5c8, roughness: 0.88 });
  const z02Rail = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.025, 0.03), mats.matteWhite);
  z02Rail.position.set(-0.46, 2.66, 6.02);
  rootGroup.add(z02Rail);
  for (const cx of [-1.60, 0.72]) {
    for (let p = -1; p <= 1; p++) {
      const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.62, 10), z02CurtainMat);
      pleat.position.set(cx + p * 0.075, 1.33, 6.02 + (p % 2 === 0 ? 0.012 : -0.012));
      rootGroup.add(pleat);
    }
  }

  // 5O. Saturn / Ringed-Planet LED Pendant Ceiling Light (x = -0.46, y = 2.46, z = 3.55, ZERO PointLight!)
  const saturnGroup = new THREE.Group();
  saturnGroup.position.set(-0.46, 2.46, 3.55);
  const satCanopy = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 16), mats.charcoalPlastic);
  satCanopy.position.y = 0.205;
  saturnGroup.add(satCanopy);
  for (let w = 0; w < 3; w++) {
    const wa = (w / 3) * Math.PI * 2;
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.24, 4), mats.brushedSteel);
    wire.position.set(Math.cos(wa) * 0.11, 0.10, Math.sin(wa) * 0.11);
    wire.rotation.z = Math.cos(wa) * 0.36;
    wire.rotation.x = -Math.sin(wa) * 0.36;
    saturnGroup.add(wire);
  }
  const satGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7e6,
    emissiveIntensity: 1.55,
    roughness: 0.22,
  });
  const satRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.016, 10, 32), satGlowMat);
  satRing.rotation.x = Math.PI * 0.5;
  const satOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfff8e1,
      emissive: 0xffdf99,
      emissiveIntensity: 1.45,
      roughness: 0.28,
    })
  );
  saturnGroup.add(satRing, satOrb);
  rootGroup.add(saturnGroup);

  // Zimmer 02 updatables (gaming chair spin, PC fans, router LEDs, gentle bird mobile sway)
  registry.registerUpdatable((dt, elapsed) => {
    if (Math.abs(chairSpinVel) > 0.02) {
      chairYaw += chairSpinVel * dt;
      chairSpinVel *= Math.exp(-2.4 * dt);
      chairUpper.rotation.y = chairYaw;
    }
    if (pcPowered) {
      for (let i = 0; i < pcFans.length; i++) {
        pcFans[i].rotation.x += dt * (11.0 + i * 2.0);
      }
    }
    if (routerPowered) {
      for (let i = 0; i < routerLeds.length; i++) {
        const rl = routerLeds[i];
        const on = Math.sin(elapsed * rl.speed + rl.phase) > -0.2;
        rl.mat.color.setHex(on ? 0x22d3ee : 0x0c2430);
        rl.mat.emissiveIntensity = on ? 1.5 : 0.08;
      }
    }
    for (let i = 0; i < birdMobileEntries.length; i++) {
      const bm = birdMobileEntries[i];
      bm.pivot.rotation.y = Math.sin(elapsed * 0.65 + bm.phase) * 0.14;
      bm.pivot.rotation.z = Math.sin(elapsed * 0.9 + bm.phase) * 0.03;
    }
  });

  registry.registerReset(() => {
    pcPowered = true;
    monitorsPowered = true;
    routerPowered = true;
    pcRgbMat.emissiveIntensity = 1.5;
    syncMonitorScreens(false, false);
  });

  return {
    officePcRecord,
    officeMon1Record,
    officeRouterRecord,
  };
}

// ============================================================================
// 6. L 0.06 ZIMMER 03 — KIDS' LOFT-BED & SUPERHERO ROOM (IMG_6022.jpeg)
//    x: 1.035..3.84, z: 0.89..6.12, category: 'bedroom'
// ============================================================================
const BOARD_GAME_PRESET = {
  type: 'gameCase',
  size: [0.26, 0.062, 0.26],
  boxSize: [0.26, 0.062, 0.26],
  mass: 0.34,
  rot: [0, 0.08, 0],
  material: 'wood',
  scoreValue: 75,
  soundMaterial: 'cardboard',
};

const TOY_BLOCK_PRESET = {
  type: 'toyBlock',
  size: 0.064,
  boxSize: [0.064, 0.064, 0.064],
  mass: 0.16,
  material: 'wood',
  scoreValue: 60,
  label: 'Toppled Wooden Toy Block Tower!',
  soundMaterial: 'wood',
};

const ZIMMER03_PROPS = [
  // Board Game Boxes on Trofast middle tier (x = 3.58, topY = 0.72)
  { ...BOARD_GAME_PRESET, id: 'z03_game_1', pos: [3.58, 0.72 + 0.032, 2.54], title: 'CATAN-STROPHE', color: 0xdc2626, shellColor: 0xfef2f2, label: 'Scattered CATAN-STROPHE Board Game!' },
  { ...BOARD_GAME_PRESET, id: 'z03_game_2', pos: [3.57, 0.72 + 0.096, 2.53], title: 'MEOW-NOPOLY', color: 0x0284c7, shellColor: 0xf0f9ff, label: 'Scattered MEOW-NOPOLY Board Game!' },
  { ...BOARD_GAME_PRESET, id: 'z03_game_3', pos: [3.58, 0.72 + 0.032, 2.84], title: 'ZOOMIE QUEST', color: 0xd97706, shellColor: 0xfffbeb, label: 'Scattered ZOOMIE QUEST Board Game!' },
  // Stacked Wooden Toy Blocks on low white lattice bench (topY = 0.52) & Trofast South step (topY = 0.50)
  { ...TOY_BLOCK_PRESET, id: 'z03_toy_block_0', pos: [3.54, 0.52 + 0.032, 4.52], color: 0xef4444 },
  { ...TOY_BLOCK_PRESET, id: 'z03_toy_block_1', pos: [3.62, 0.52 + 0.032, 4.52], color: 0xf59e0b },
  { ...TOY_BLOCK_PRESET, id: 'z03_toy_block_2', pos: [3.58, 0.52 + 0.096, 4.52], color: 0x10b981 },
  { ...TOY_BLOCK_PRESET, id: 'z03_toy_block_3', pos: [3.58, 0.52 + 0.160, 4.52], color: 0x3b82f6 },
  { ...TOY_BLOCK_PRESET, id: 'z03_toy_block_4', pos: [3.58, 0.50 + 0.032, 3.20], color: 0xa855f7 },
];

function buildZimmer03(registry, rootGroup, mats) {
  // 6A. White-and-Natural-Oak High LOFT BED along West Wall (x = 1.54, z = 2.45..4.45, top mattress y = 1.58, climbable!)
  const loftX = 1.54;
  const loftZ = 3.45;
  const loftW = 0.96;
  const loftD = 2.00;

  const loftVisual = new THREE.Group();
  loftVisual.position.set(loftX, 0, loftZ);

  // 4 Natural Oak vertical corner posts (y = 0..2.02)
  for (const px of [-loftW * 0.5 + 0.035, loftW * 0.5 - 0.035]) {
    for (const pz of [-loftD * 0.5 + 0.035, loftD * 0.5 - 0.035]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, 2.02, 0.065), mats.oak);
      post.position.set(px, 1.01, pz);
      loftVisual.add(post);
    }
  }
  // White side & end structural panels (open arched under-bed workspace!)
  for (const ez of [-loftD * 0.5 + 0.03, loftD * 0.5 - 0.03]) {
    const upperEnd = new THREE.Mesh(new THREE.BoxGeometry(loftW - 0.06, 0.62, 0.045), mats.matteWhite);
    upperEnd.position.set(0, 1.38, ez);
    const leftLegPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.10, 0.045), mats.matteWhite);
    leftLegPanel.position.set(-loftW * 0.5 + 0.10, 0.55, ez);
    const rightLegPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.10, 0.045), mats.matteWhite);
    rightLegPanel.position.set(loftW * 0.5 - 0.10, 0.55, ez);
    const midCrossBar = new THREE.Mesh(new THREE.BoxGeometry(loftW - 0.14, 0.10, 0.04), mats.matteWhite);
    midCrossBar.position.set(0, 0.52, ez);
    loftVisual.add(upperEnd, leftLegPanel, rightLegPanel, midCrossBar);
  }
  // Top oak safety guardrails around the loft mattress (y = 1.66..1.98)
  const oakRailN = new THREE.Mesh(new THREE.BoxGeometry(loftW - 0.06, 0.34, 0.04), mats.oak);
  oakRailN.position.set(0, 1.82, -loftD * 0.5 + 0.03);
  const oakRailS = oakRailN.clone();
  oakRailS.position.z = loftD * 0.5 - 0.03;
  const oakRailW = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, loftD - 0.08), mats.oak);
  oakRailW.position.set(-loftW * 0.5 + 0.03, 1.82, 0);
  // East safety rail leaves gap at North end (z = -0.92..-0.42) for the ladder entry!
  const oakRailE = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 1.44), mats.oak);
  oakRailE.position.set(loftW * 0.5 - 0.03, 1.82, 0.24);
  loftVisual.add(oakRailN, oakRailS, oakRailW, oakRailE);

  // Top mattress, duvet & pillow (top surface at y = 1.58)
  const loftDeck = new THREE.Mesh(new THREE.BoxGeometry(loftW - 0.04, 0.06, loftD - 0.06), mats.matteWhite);
  loftDeck.position.y = 1.43;
  const loftMattress = new THREE.Mesh(new THREE.BoxGeometry(loftW - 0.08, 0.12, loftD - 0.10), mats.linen);
  loftMattress.position.y = 1.52;
  const loftDuvet = new THREE.Mesh(new THREE.BoxGeometry(loftW - 0.10, 0.045, 1.34), mats.duvet);
  loftDuvet.position.set(0, 1.59, 0.24);
  const loftPillow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.10, 0.34), mats.linen);
  loftPillow.position.set(-0.04, 1.62, -0.68);
  loftVisual.add(loftDeck, loftMattress, loftDuvet, loftPillow);

  // Wooden Front Ladder on East side near North corner (local x = +0.50, z = -0.72)
  for (const lz of [-0.90, -0.54]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.62, 0.045), mats.oak);
    stile.position.set(loftW * 0.5 + 0.02, 0.81, lz);
    loftVisual.add(stile);
  }
  for (let r = 0; r < 5; r++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.36), mats.oak);
    rung.position.set(loftW * 0.5 + 0.02, 0.28 + r * 0.30, -0.72);
    loftVisual.add(rung);
  }

  // Decorative craft tablet & supply trays on the under-bed desk (y = 0.72)
  const underTablet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.24), mats.charcoalPlastic);
  underTablet.position.set(-0.18, 0.73, 0.26);
  underTablet.rotation.y = 0.22;
  const craftTray = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.32), mats.matteWhite);
  craftTray.position.set(-0.16, 0.755, -0.35);
  loftVisual.add(underTablet, craftTray);

  enableSmartShadows(loftVisual);
  rootGroup.add(loftVisual);

  // Loft bed physics colliders (open cavity underneath so cats can explore under-bed desk & climb up!)
  registry.addStaticBox({
    size: [loftW, 0.16, loftD],
    pos: [loftX, 1.50, loftZ],
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer03_loft_bed_top',
  });
  for (const ez of [2.48, 4.42]) {
    registry.addStaticBox({
      size: [loftW, 1.42, 0.06],
      pos: [loftX, 0.71, ez],
      material: registry.materials.wood,
      climbable: false,
      tag: 'zimmer03_loft_bed_end',
    });
  }

  // Built-in Under-Bed Study/Craft Desk (y = 0.72, climbable: true)
  const underDeskMesh = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.04, 1.82), mats.matteWhite);
  enableSmartShadows(underDeskMesh);
  registry.addStaticBox({
    size: [0.70, 0.04, 1.82],
    pos: [1.43, 0.70, 3.45],
    mesh: underDeskMesh,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer03_under_loft_desk',
  });

  // Rolling White Storage Drawers tucked cleanly underneath under-bed desk
  const drawerGroup = new THREE.Group();
  const drCarcass = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.44), mats.matteWhite);
  drawerGroup.add(drCarcass);
  for (const dy of [-0.18, 0.02, 0.20]) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.40), mats.ceramicWhite);
    face.position.set(0.235, dy, 0);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.12), mats.brushedSteel);
    pull.position.set(0.248, dy + 0.03, 0);
    drawerGroup.add(face, pull);
  }
  enableSmartShadows(drawerGroup);
  registry.addStaticBox({
    size: [0.46, 0.62, 0.44],
    pos: [1.42, 0.31, 2.86],
    mesh: drawerGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer03_under_loft_drawers',
  });

  // 6B. Grey Mesh Swivel Desk Chair in front of under-loft desk (x = 2.26, z = 4.62, topY = 0.46, climbable: true)
  const z03ChairX = 2.26;
  const z03ChairZ = 4.62;
  const z03ChairGroup = new THREE.Group();
  z03ChairGroup.position.set(z03ChairX, 0, z03ChairZ);
  z03ChairGroup.rotation.y = -0.45;
  const greyMeshMat = new THREE.MeshStandardMaterial({ color: 0x8a99a8, roughness: 0.72 });
  const cPiston = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.36, 12), mats.chrome);
  cPiston.position.y = 0.22;
  z03ChairGroup.add(cPiston);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.26), mats.matteWhite);
    leg.position.set(Math.sin(ang) * 0.13, 0.055, Math.cos(ang) * 0.13);
    leg.rotation.y = ang;
    z03ChairGroup.add(leg);
  }
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.44), greyMeshMat);
  cSeat.position.y = 0.43;
  const cBackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.50, 0.045), mats.matteWhite);
  cBackFrame.position.set(0, 0.70, -0.21);
  const cBackMesh = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.44, 0.052), greyMeshMat);
  cBackMesh.position.set(0, 0.70, -0.21);
  z03ChairGroup.add(cSeat, cBackFrame, cBackMesh);
  enableSmartShadows(z03ChairGroup);
  rootGroup.add(z03ChairGroup);

  registry.addStaticBox({
    size: [0.46, 0.08, 0.46],
    pos: [z03ChairX, 0.42, z03ChairZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'zimmer03_desk_chair',
  });

  // 6C. Knockable Yellow Toy Dump Truck ('z03_dump_truck') & Black Case ('z03_black_case') on Parquet Floor
  const truckGroup = new THREE.Group();
  const truckYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36 });
  const truckCab = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.11, 0.095), truckYellow);
  truckCab.position.set(0, 0.015, 0.085);
  const truckWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.018), mats.charcoalPlastic);
  truckWindshield.position.set(0, 0.032, 0.132);
  const truckBed = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.09, 0.165), truckYellow);
  truckBed.position.set(0, 0.025, -0.055);
  truckGroup.add(truckCab, truckWindshield, truckBed);
  for (const wx of [-0.068, 0.068]) {
    for (const wz of [-0.09, 0.075]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 12), mats.charcoalPlastic);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, -0.044, wz);
      truckGroup.add(wheel);
    }
  }
  enableSmartShadows(truckGroup);

  registry.addDynamicProp({
    id: 'z03_dump_truck',
    mesh: truckGroup,
    boxSize: [0.14, 0.16, 0.28],
    mass: 0.42,
    pos: [2.22, 0.08, 3.85],
    rot: [0, 0.55, 0],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 85,
    label: 'Sent Yellow Toy Dump Truck Rolling!',
    soundMaterial: 'plastic',
  });

  const caseGroup = new THREE.Group();
  const caseShell = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.36), mats.charcoalPlastic);
  const caseHandle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.11), mats.darkMetal);
  caseHandle.position.set(0.118, 0, 0);
  for (const lz of [-0.11, 0.11]) {
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.028), mats.chrome);
    latch.position.set(0.112, 0, lz);
    caseGroup.add(latch);
  }
  caseGroup.add(caseShell, caseHandle);
  enableSmartShadows(caseGroup);

  registry.addDynamicProp({
    id: 'z03_black_case',
    mesh: caseGroup,
    boxSize: [0.22, 0.11, 0.36],
    mass: 0.65,
    pos: [2.52, 0.055, 3.42],
    rot: [0, -0.32, 0],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 80,
    label: 'Shoved Black Toy Instrument Case!',
    soundMaterial: 'plastic',
  });

  // 6D. Near Doorway (West wall x = 1.04..1.12, z = 1.25..1.42): Red Nutcracker Door-Hanger Bag & Hulk-Fist Wall Sticker
  const nutGroup = new THREE.Group();
  nutGroup.position.set(1.06, 0.84, 1.38);
  const nutRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 });
  const nutBody = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.20), nutRed);
  const nutFace = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.14), mats.linen);
  nutFace.position.set(0.004, 0.10, 0);
  const nutHat = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.08, 0.15), mats.brass);
  nutHat.position.set(0.004, 0.19, 0);
  const nutStrap1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.20, 0.025), mats.matteWhite);
  nutStrap1.position.set(0.005, -0.06, 0);
  nutStrap1.rotation.x = 0.55;
  const nutStrap2 = nutStrap1.clone();
  nutStrap2.rotation.x = -0.55;
  nutGroup.add(nutBody, nutFace, nutHat, nutStrap1, nutStrap2);
  rootGroup.add(nutGroup);

  const hulkDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: createZ03PosterTexture('hulk_fist'),
      roughness: 0.65,
    })
  );
  hulkDecal.rotation.y = Math.PI * 0.5;
  hulkDecal.position.set(1.048, 1.48, 1.26);
  rootGroup.add(hulkDecal);

  // 6E. East Wall (x = 3.84): Superhero Poster Gallery (z = 1.55..4.25)
  const addZ03Poster = ({ z, y, w, h, kind, withScrollBars = false }) => {
    const pg = new THREE.Group();
    pg.position.set(3.828, y, z);
    pg.rotation.y = -Math.PI * 0.5;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: createZ03PosterTexture(kind),
        roughness: 0.62,
      })
    );
    pg.add(art);
    if (withScrollBars) {
      for (const dy of [-h * 0.5, h * 0.5]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.02, 0.014), mats.charcoalPlastic);
        bar.position.set(0, dy, 0.006);
        pg.add(bar);
      }
    }
    rootGroup.add(pg);
  };

  addZ03Poster({ z: 1.62, y: 1.64, w: 0.44, h: 0.58, kind: 'jl_emblems' });
  addZ03Poster({ z: 2.18, y: 1.64, w: 0.44, h: 0.60, kind: 'jl_grid', withScrollBars: true });
  addZ03Poster({ z: 2.70, y: 1.72, w: 0.34, h: 0.46, kind: 'batman' });
  addZ03Poster({ z: 2.70, y: 1.24, w: 0.32, h: 0.36, kind: 'superman' });
  addZ03Poster({ z: 3.16, y: 1.60, w: 0.34, h: 0.46, kind: 'flash' });
  addZ03Poster({ z: 3.60, y: 1.62, w: 0.36, h: 0.48, kind: 'hero_green' });
  addZ03Poster({ z: 4.02, y: 1.62, w: 0.22, h: 0.30, kind: 'comic_mini_a' });
  addZ03Poster({ z: 4.26, y: 1.54, w: 0.20, h: 0.26, kind: 'comic_mini_b' });

  // 6F. Stepped White IKEA Trofast Toy Storage Units along East Wall (x = 3.58, z = 1.65..3.39, climbable!)
  const trofastSteps = [
    { z: 1.98, d: 0.66, topY: 0.94, rows: 3 },
    { z: 2.66, d: 0.66, topY: 0.72, rows: 2 },
    { z: 3.20, d: 0.38, topY: 0.50, rows: 2 },
  ];
  for (let s = 0; s < trofastSteps.length; s++) {
    const ts = trofastSteps[s];
    const tg = new THREE.Group();
    const w = 0.44;
    const frameShell = new THREE.Mesh(new THREE.BoxGeometry(w, ts.topY, ts.d), mats.matteWhite);
    tg.add(frameShell);
    // White pull-out IKEA Trofast plastic bins recessed along the West (-X) face
    const binH = (ts.topY - 0.12) / ts.rows;
    const binCols = ts.d > 0.5 ? 2 : 1;
    const binD = (ts.d - 0.08) / binCols;
    for (let r = 0; r < ts.rows; r++) {
      for (let c = 0; c < binCols; c++) {
        const by = -ts.topY * 0.5 + 0.06 + (r + 0.5) * binH;
        const bz = -ts.d * 0.5 + 0.04 + (c + 0.5) * binD;
        const binBox = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, binH - 0.04, binD - 0.05),
          mats.ceramicWhite
        );
        binBox.position.set(-w * 0.5 - 0.005, by, bz);
        const binLip = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.02, binD - 0.03),
          mats.matteWhite
        );
        binLip.position.set(-w * 0.5 - 0.008, by + (binH - 0.04) * 0.5, bz);
        tg.add(binBox, binLip);
      }
    }
    enableSmartShadows(tg);
    registry.addStaticBox({
      size: [w, ts.topY, ts.d],
      pos: [3.58, ts.topY * 0.5, ts.z],
      mesh: tg,
      material: registry.materials.wood,
      climbable: true,
      tag: `zimmer03_trofast_${s}`,
    });
  }

  // 6G. Low White Lattice / Perforated Storage Bench (x = 3.58, z = 3.55..4.95, topY = 0.52, climbable!)
  const benchGroup = new THREE.Group();
  const benchW = 0.44;
  const benchH = 0.52;
  const benchD = 1.40;
  const benchBody = new THREE.Mesh(new THREE.BoxGeometry(benchW, benchH, benchD), mats.matteWhite);
  benchGroup.add(benchBody);
  const latticeTex = createLatticeDoorTexture();
  const latticeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: latticeTex,
    roughness: 0.48,
  });
  for (let d = 0; d < 3; d++) {
    const dz = -0.45 + d * 0.45;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.02, benchH - 0.08, 0.41), latticeMat);
    door.position.set(-benchW * 0.5 - 0.005, 0, dz);
    benchGroup.add(door);
  }
  enableSmartShadows(benchGroup);
  registry.addStaticBox({
    size: [benchW, benchH, benchD],
    pos: [3.58, benchH * 0.5, 4.25],
    mesh: benchGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer03_lattice_bench',
  });

  // 6H. Two Cream Foldable Gym / Play Floor Mats (x = 3.02, z = 3.95..5.25, y = 0.035)
  const gymMatMaterial = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.78 });
  const gymSeamMaterial = new THREE.MeshStandardMaterial({ color: 0xcbc2b0, roughness: 0.85 });
  for (const mz of [4.26, 4.92]) {
    const matPanel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.068, 0.62), gymMatMaterial);
    matPanel.position.set(3.02, 0.035, mz);
    matPanel.receiveShadow = true;
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.584, 0.070, 0.012), gymSeamMaterial);
    crease.position.set(3.02, 0.035, mz);
    rootGroup.add(matPanel, crease);
  }

  // 6I. Acoustic Guitar leaned neatly by the South-West corner on A-Frame Stand
  const standGroup = new THREE.Group();
  standGroup.position.set(1.32, 0, 5.40);
  standGroup.rotation.y = 0.55;
  for (const sx of [-0.14, 0.14]) {
    const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 8), mats.darkMetal);
    sLeg.position.set(sx, 0.24, 0);
    sLeg.rotation.z = sx * -0.45;
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.18), mats.darkMetal);
    hook.position.set(sx * 0.85, 0.08, 0.06);
    standGroup.add(sLeg, hook);
  }
  enableSmartShadows(standGroup);
  rootGroup.add(standGroup);

  const guitarGroup = new THREE.Group();
  const spruceMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.32, metalness: 0.05 });
  const mahoganyMat = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.42 });

  const lowerBout = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.10, 18), spruceMat);
  lowerBout.rotation.x = Math.PI * 0.5;
  lowerBout.position.y = -0.24;
  const upperBout = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.095, 18), spruceMat);
  upperBout.rotation.x = Math.PI * 0.5;
  upperBout.position.y = -0.04;
  const soundHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.104, 16),
    mats.charcoalPlastic
  );
  soundHole.rotation.x = Math.PI * 0.5;
  soundHole.position.y = -0.08;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.016), mahoganyMat);
  bridge.position.set(0, -0.25, 0.052);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.44, 0.026), mahoganyMat);
  neck.position.set(0, 0.24, 0.01);
  const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.13, 0.022), mahoganyMat);
  headstock.position.set(0, 0.49, 0.005);
  guitarGroup.add(lowerBout, upperBout, soundHole, bridge, neck, headstock);
  enableSmartShadows(guitarGroup);

  registry.addDynamicProp({
    id: 'z03_acoustic_guitar',
    mesh: guitarGroup,
    boxSize: [0.36, 0.96, 0.12],
    mass: 0.85,
    pos: [1.32, 0.50, 5.42],
    rot: [-0.14, 0.55, 0],
    material: registry.materials.wood,
    category: 'bedroom',
    scoreValue: 140,
    label: 'Toppled Acoustic Guitar!',
    soundMaterial: 'wood',
  });

  // 6J. Board Games, Toy Blocks, Model Train, Retro Robot Figurine & Sunset Lava Lamp
  spawnProps(registry, ZIMMER03_PROPS, { defaults: { category: 'bedroom' } });

  const trainGroup = new THREE.Group();
  const locoBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.068, 0.20),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.25 })
  );
  locoBody.position.y = 0.01;
  const locoRoof = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.18), mats.brushedSteel);
  locoRoof.position.y = 0.052;
  trainGroup.add(locoBody, locoRoof);
  for (const wz of [-0.065, 0, 0.065]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.084, 10), mats.darkMetal);
    axle.rotation.z = Math.PI * 0.5;
    axle.position.set(0, -0.026, wz);
    trainGroup.add(axle);
  }
  enableSmartShadows(trainGroup);
  registry.addDynamicProp({
    id: 'z03_model_train',
    mesh: trainGroup,
    boxSize: [0.085, 0.09, 0.20],
    mass: 0.30,
    pos: [3.56, 0.52 + 0.045, 3.74],
    material: registry.materials.metal,
    category: 'bedroom',
    scoreValue: 95,
    label: 'Derailed Swiss Model Locomotive!',
    soundMaterial: 'metal',
  });

  const robotGroup = new THREE.Group();
  const botMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.65 });
  const botTorso = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.10, 0.065), botMat);
  const botHead = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.055, 0.055), mats.brushedSteel);
  botHead.position.y = 0.082;
  const botEyes = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.014, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 })
  );
  botEyes.position.set(-0.028, 0.084, 0);
  botEyes.rotation.y = Math.PI * 0.5;
  const botLegs = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.075, 0.052), mats.darkMetal);
  botLegs.position.y = -0.085;
  robotGroup.add(botTorso, botHead, botEyes, botLegs);
  enableSmartShadows(robotGroup);
  registry.addDynamicProp({
    id: 'z03_robot_figurine',
    mesh: robotGroup,
    boxSize: [0.09, 0.24, 0.08],
    mass: 0.28,
    pos: [3.58, 0.52 + 0.12, 4.10],
    material: registry.materials.metal,
    category: 'bedroom',
    scoreValue: 95,
    label: 'Dethroned Vintage Tin Robot!',
    soundMaterial: 'metal',
  });

  createLavaLampProp(registry, {
    id: 'z03_sunset_lava_lamp',
    pos: [3.56, 0.94 + 0.21, 1.96],
    waxHex: 0xff5e2b,
    liquidHex: 0xf97316,
    metalHex: 0xd9a441,
    metalRoughness: 0.24,
    category: 'bedroom',
    scoreValue: 175,
    breakBonus: 120,
    label: 'Toppled Sunset Lava Lamp!',
    breakLabel: 'Sunset Lava Lamp Groovy Meltdown!',
  });

  // 6K. Deep Navy-Blue Floor-to-Ceiling Curtains flanking South Garden Window (z = 6.02)
  const navyCurtainMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.86 });
  const z03Rail = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.025, 0.03), mats.matteWhite);
  z03Rail.position.set(2.44, 2.66, 6.02);
  rootGroup.add(z03Rail);
  for (const cx of [1.24, 3.64]) {
    for (let p = -1; p <= 1; p++) {
      const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.62, 10), navyCurtainMat);
      pleat.position.set(cx + p * 0.075, 1.33, 6.02 + (p % 2 === 0 ? 0.012 : -0.012));
      rootGroup.add(pleat);
    }
  }

  // 6L. Round White Flush-Mount Ring Ceiling Light (x = 2.44, y = 2.64, z = 3.50, ZERO PointLight!)
  const ringLightGroup = new THREE.Group();
  ringLightGroup.position.set(2.44, 2.64, 3.50);
  const ringBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.045, 24), mats.matteWhite);
  ringBase.position.y = 0.015;
  const ringDiffuser = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.026, 10, 28),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff8e7,
      emissiveIntensity: 1.5,
      roughness: 0.24,
    })
  );
  ringDiffuser.rotation.x = Math.PI * 0.5;
  const centerDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.024, 20),
    new THREE.MeshStandardMaterial({
      color: 0xfffdf7,
      emissive: 0xffefc8,
      emissiveIntensity: 1.25,
      roughness: 0.28,
    })
  );
  centerDisc.position.y = -0.008;
  ringLightGroup.add(ringBase, ringDiffuser, centerDisc);
  rootGroup.add(ringLightGroup);
}

// ============================================================================
// 7. L 0.07 ZIMMER 04 — SUNNY GARDEN LOUNGE & CAT ROOM
//    Neck (x: 3.99..5.35, z: 0.89..2.74) + Main (x: 3.99..6.935, z: 2.74..6.12)
// ============================================================================
const ZIMMER04_DRESSER_PROPS = [
  // Jewelry Box on Oak Dresser
  {
    type: 'flatShapes',
    id: 'z04_jewelry_box',
    pos: [4.46, 0.82 + 0.04, 4.22],
    parts: [
      { g: ['box', 0.18, 0.075, 0.24], m: { color: 0x7c5836, roughness: 0.48, metalness: 0.06 } },
      { g: ['box', 0.186, 0.014, 0.246], m: { color: 0xd9a441, roughness: 0.24, metalness: 0.84 }, p: [0, 0.022, 0] },
      { g: ['box', 0.016, 0.026, 0.032], m: { color: 0xd9a441, roughness: 0.24, metalness: 0.84 }, p: [0.092, 0.015, 0] },
    ],
    boxSize: [0.185, 0.08, 0.245],
    mass: 0.36,
    material: 'wood',
    scoreValue: 110,
    label: 'Swiped Wooden Jewelry Box!',
    fragile: true,
    breakBonus: 75,
    breakLabel: 'Jewelry Box Trinkets Scattered!',
    breakEffect: 'screws',
    breakColor: 0xfbbf24,
    soundMaterial: 'wood',
  },
  // 2 Framed Cat Photos on Oak Dresser
  { type: 'flatRoomFramedPhoto', id: 'z04_framed_photo_0', pos: [4.38, 0.82 + 0.09, 4.54], rot: [0, -0.22, 0], variant: 0 },
  { type: 'flatRoomFramedPhoto', id: 'z04_framed_photo_1', pos: [4.38, 0.82 + 0.09, 4.76], rot: [0, 0.18, 0], variant: 1 },
];

const LOUNGE_PLANT_PRESET = {
  type: 'pottedPlant',
  potColor: 0xf7f8fa,
  foliageColor: 0x2f7d44,
  cylinder: { radiusTop: 0.13, radiusBottom: 0.10, height: 0.38, segments: 12 },
  mass: 0.68,
  material: 'glass',
  scoreValue: 95,
  label: 'Toppled Lounge Houseplant!',
  fragile: true,
  breakBonus: 70,
  breakLabel: 'Smashed Ceramic Plant Pot & Potting Soil!',
  breakEffect: 'screws',
  breakColor: 0x5c3a21,
  soundMaterial: 'ceramic',
};

const ZIMMER04_FLOOR_PROPS = [
  { ...LOUNGE_PLANT_PRESET, id: 'z04_potted_plant_0', pos: [6.54, 0.30 + 0.19, 3.02] },
  { ...LOUNGE_PLANT_PRESET, id: 'z04_potted_plant_1', pos: [4.28, 0.30 + 0.19, 5.66] },
  // Woven Seagrass Laundry Hamper
  {
    type: 'flatShapes',
    id: 'z04_laundry_hamper',
    pos: [6.56, 0.26, 4.58],
    parts: [
      { g: ['cyl', 0.20, 0.17, 0.48, 16], m: { color: 0xc59b63, roughness: 0.86, metalness: 0.02 } },
      { g: ['cyl', 0.21, 0.21, 0.036, 16], m: { color: 0xba8d5b, roughness: 0.52, metalness: 0.05 }, p: [0, 0.25, 0] },
    ],
    cylinder: { radiusTop: 0.20, radiusBottom: 0.17, height: 0.52, segments: 12 },
    mass: 0.65,
    material: 'wood',
    scoreValue: 85,
    label: 'Toppled Woven Laundry Hamper!',
    soundMaterial: 'cardboard',
  },
];

function buildZimmer04(registry, rootGroup, mats) {
  // Round woven jute rug under reading nook
  const nookRug = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.008, 28),
    mats.seagrass
  );
  nookRug.position.set(5.95, 0.005, 3.95);
  nookRug.receiveShadow = true;
  rootGroup.add(nookRug);

  // 7A. Cozy Velvet Reading Armchair + Ottoman (x = 6.15, z = 3.65, topY = 0.45, climbable: true)
  const chairYaw = -0.52; // Angled toward the 2.00m South garden French window!
  const armGroup = new THREE.Group();
  const seatBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.74), mats.velvet);
  seatBox.position.y = 0.08;
  const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.54, 0.18), mats.velvet);
  backCushion.position.set(0, 0.42, -0.28);
  backCushion.rotation.x = -0.14;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.72), mats.velvet);
  armL.position.set(-0.36, 0.22, 0);
  const armR = armL.clone();
  armR.position.x = 0.36;
  armGroup.add(seatBox, backCushion, armL, armR);
  for (const lx of [-0.30, 0.30]) {
    for (const lz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.18, 8), mats.oak);
      leg.position.set(lx, -0.135, lz);
      armGroup.add(leg);
    }
  }
  enableSmartShadows(armGroup);

  registry.addStaticBox({
    size: [0.82, 0.45, 0.76],
    pos: [6.15, 0.225, 3.65],
    rot: [0, chairYaw, 0],
    mesh: armGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_velvet_armchair',
  });

  // Matching Velvet Ottoman Footstool (climbable: true)
  const ottoGroup = new THREE.Group();
  const ottoTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20), mats.velvet);
  ottoTop.position.y = 0.08;
  const ottoRim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.16, 16), mats.oak);
  ottoRim.position.y = -0.11;
  ottoGroup.add(ottoTop, ottoRim);
  enableSmartShadows(ottoGroup);

  registry.addStaticBox({
    size: [0.54, 0.38, 0.54],
    pos: [5.72, 0.19, 4.35],
    mesh: ottoGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_ottoman',
  });

  // Cozy Sisal Cat Scratching Perch overlooking the sunny South French Window!
  const catTreeGroup = new THREE.Group();
  const ctBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.48), mats.linen);
  ctBase.position.y = -0.30;
  const ctPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.58, 14), mats.seagrass);
  ctPost.position.y = 0;
  const ctDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 18), mats.linen);
  ctDeck.position.y = 0.295;
  catTreeGroup.add(ctBase, ctPost, ctDeck);
  enableSmartShadows(catTreeGroup);

  registry.addStaticBox({
    size: [0.48, 0.64, 0.48],
    pos: [6.48, 0.32, 5.45],
    mesh: catTreeGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_cat_perch',
  });

  // 7B. Oak Dresser / Sideboard along West wall (x = 4.42, z = 4.35, topY = 0.82, climbable: true)
  const dresserGroup = new THREE.Group();
  const drBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.70, 1.56), mats.oak);
  drBody.position.y = 0.06;
  dresserGroup.add(drBody);

  for (const rowY of [-0.10, 0.20]) {
    for (const colZ of [-0.48, 0, 0.48]) {
      const dFront = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.46), mats.matteWhite);
      dFront.position.set(0.285, rowY, colZ);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.026, 10), mats.brass);
      knob.rotation.z = Math.PI * 0.5;
      knob.position.set(0.302, rowY, colZ);
      dresserGroup.add(dFront, knob);
    }
  }
  enableSmartShadows(dresserGroup);

  registry.addStaticBox({
    size: [0.58, 0.82, 1.56],
    pos: [4.42, 0.41, 4.35],
    mesh: dresserGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_oak_dresser',
  });

  // Low Padded Bench Step right beside Dresser (x = 4.38, z = 3.28, topY = 0.44, climbable: true)
  const stepBench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.44), mats.oak);
  enableSmartShadows(stepBench);
  registry.addStaticBox({
    size: [0.46, 0.44, 0.44],
    pos: [4.38, 0.22, 3.28],
    mesh: stepBench,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_dresser_step',
  });

  // Glass Cat Treats Jar on Oak Dresser (fragile: true, breakEffect: 'screws', scoreValue: 165, breakLabel: 'Stolen Upstairs Catnip Stash!')
  const jarGroup = new THREE.Group();
  const jarBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.068, 0.165, 16),
    mats.glassClear
  );
  jarBody.position.y = -0.01;
  jarBody.userData.noShadow = true;
  const jarLid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.028, 16), mats.brass);
  jarLid.position.y = 0.084;
  const jarLabelTex = createLabelTexture({
    bg: '#fffbeb',
    border: '#d97706',
    title: 'CATNIP',
    sub: 'UPSTAIRS STASH',
    textColor: '#7c2d12',
  });
  const jarLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.067, 0.068, 0.072, 16, 1, true, -1.2, 2.4),
    new THREE.MeshStandardMaterial({ map: jarLabelTex, roughness: 0.55, side: THREE.DoubleSide })
  );
  jarLabel.rotation.y = Math.PI * 0.5;
  jarGroup.add(jarBody, jarLid, jarLabel);

  const kibbleGeo = new THREE.DodecahedronGeometry(0.013, 0);
  const kibbleMats = [0xd98a3c, 0xb45309, 0x65a30d, 0xeab308].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.78 })
  );
  for (let k = 0; k < 18; k++) {
    const km = new THREE.Mesh(kibbleGeo, kibbleMats[k % 4]);
    const ang = (k % 6) * (Math.PI / 3);
    const layer = Math.floor(k / 6);
    km.position.set(Math.cos(ang) * 0.032, -0.06 + layer * 0.03, Math.sin(ang) * 0.032);
    jarGroup.add(km);
  }
  enableSmartShadows(jarGroup);

  registry.addDynamicProp({
    id: 'z04_cat_treats_jar',
    mesh: jarGroup,
    cylinder: { radiusTop: 0.064, radiusBottom: 0.068, height: 0.19, segments: 12 },
    mass: 0.52,
    pos: [4.54, 0.82 + 0.095, 3.86],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 165,
    label: 'Knocked Cat Treats Jar Off Dresser!',
    fragile: true,
    breakBonus: 110,
    breakLabel: 'Stolen Upstairs Catnip Stash!',
    breakEffect: 'screws',
    breakColor: 0xd98a3c,
    soundMaterial: 'glass',
  });

  // Jewelry Box & 2 Framed Cat Photos on Oak Dresser
  spawnProps(registry, ZIMMER04_DRESSER_PROPS, { defaults: { category: 'bedroom' } });

  // Ceramic Table Lamp on Oak Dresser (emissive warm shade, ZERO PointLight!)
  const cLampGroup = new THREE.Group();
  const cLampBody = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), mats.terracotta);
  cLampBody.scale.set(1, 1.2, 1);
  cLampBody.position.y = -0.09;
  const cLampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.125, 0.16, 18),
    new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffb347,
      emissiveIntensity: 1.15,
      roughness: 0.6,
    })
  );
  cLampShade.position.y = 0.095;
  cLampGroup.add(cLampBody, cLampShade);
  enableSmartShadows(cLampGroup);

  registry.addDynamicProp({
    id: 'z04_ceramic_lamp',
    mesh: cLampGroup,
    cylinder: { radiusTop: 0.09, radiusBottom: 0.10, height: 0.36, segments: 12 },
    mass: 0.58,
    pos: [4.42, 0.82 + 0.18, 4.96],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 120,
    label: 'Knocked Over Ceramic Lounge Lamp!',
    fragile: true,
    breakBonus: 70,
    breakLabel: 'Smashed Ceramic Lounge Lamp!',
    soundMaterial: 'ceramic',
  });

  // 7C. 2 Climbable Plant Stands + Potted Houseplants & Woven Laundry Hamper
  const plantLocations = [
    [6.54, 3.02], // NE corner of Zimmer 04 Main
    [4.28, 5.66], // SW corner beside French garden window (clear of win_z04_south x:4.38..6.38)
  ];
  plantLocations.forEach(([px, pz], idx) => {
    const standMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.30, 12), mats.oak);
    enableSmartShadows(standMesh);
    registry.addStaticBox({
      size: [0.34, 0.30, 0.34],
      pos: [px, 0.15, pz],
      mesh: standMesh,
      material: registry.materials.wood,
      climbable: true,
      tag: `zimmer04_plant_stand_${idx}`,
    });
  });

  spawnProps(registry, ZIMMER04_FLOOR_PROPS, { defaults: { category: 'bedroom' } });
}

// ============================================================================
// MAIN EXPORT — buildFlatRoomsAndBaths(registry)
// ============================================================================
export function buildFlatRoomsAndBaths(registry) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'FlatRoomsAndBathsRoot';
  registry.scene.add(rootGroup);

  const mats = createSharedMaterials();

  buildAbstellraum(registry, rootGroup, mats);
  buildBadWc(registry, rootGroup, mats);
  buildDuscheWc(registry, rootGroup, mats);
  const { bedLampRecord } = buildZimmer01(registry, rootGroup, mats);
  const { officePcRecord, officeMon1Record, officeRouterRecord } = buildZimmer02(
    registry,
    rootGroup,
    mats
  );
  buildZimmer03(registry, rootGroup, mats);
  buildZimmer04(registry, rootGroup, mats);

  // Live world THREE.Vector3 plug positions for FlatCableSystem
  const anchors = {
    flat_bed_lamp: new THREE.Vector3(4.76, 0.56, -4.96),
    flat_office_pc: new THREE.Vector3(-1.28, 0.09, 4.98),
    flat_office_monitors: new THREE.Vector3(-1.60, 0.84, 5.04),
    flat_router: new THREE.Vector3(-1.23, 0.79, 4.86),
  };

  const socketOffsets = {
    flat_bed_lamp: { record: bedLampRecord, local: new THREE.Vector3(-0.08, -0.16, -0.06) },
    flat_office_pc: { record: officePcRecord, local: new THREE.Vector3(-0.10, -0.12, 0.0) },
    flat_office_monitors: { record: officeMon1Record, local: new THREE.Vector3(-0.08, -0.12, 0.0) },
    flat_router: { record: officeRouterRecord, local: new THREE.Vector3(-0.09, -0.03, 0.0) },
  };

  function getAnchor(deviceId, out = new THREE.Vector3()) {
    const entry = socketOffsets[deviceId];
    if (!entry || !entry.record) return null;
    _tmpVec.copy(entry.local).applyQuaternion(entry.record.mesh.quaternion);
    return out.copy(entry.record.mesh.position).add(_tmpVec);
  }

  function syncAnchors() {
    getAnchor('flat_bed_lamp', anchors.flat_bed_lamp);
    getAnchor('flat_office_pc', anchors.flat_office_pc);
    getAnchor('flat_office_monitors', anchors.flat_office_monitors);
    getAnchor('flat_router', anchors.flat_router);
  }

  syncAnchors();
  registry.registerUpdatable(() => {
    syncAnchors();
  });
  registry.registerReset(() => {
    syncAnchors();
  });

  return {
    anchors,
    getAnchor,
  };
}
