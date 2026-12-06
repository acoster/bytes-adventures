import * as THREE from 'three';
import {
  enableSmartShadows,
  makeCanvas,
  finalizeCanvasTexture,
} from '../../core/gfxUtils.js';
import {
  registerPropType,
  sharedGeometry as G,
  sharedStandardMaterial,
} from '../props/PropLibrary.js';
import { spawnProp } from '../props/spawnProps.js';

export const OFFICE_MONITOR_HALF_H = 0.225;

const _textTexCache = new Map();
const _urlTexCache = new Map();
const _screenMatCache = new Map();
let _texLoader = null;

export const MONITOR_SCREEN_PRESETS = {
  code: {
    screenTitle: 'editor.ts — main',
    screenBg: '#0f172a',
    screenFg: '#e2e8f0',
    screenAccent: '#38bdf8',
    screenText:
      'async function deploy() {\n  const ok = await runTests();\n  if (!ok) return "ROLLBACK";\n  return "SHIPPED TO PROD";\n}',
  },
  dashboard: {
    screenTitle: 'Q4 Metrics · Live',
    screenBg: '#ffffff',
    screenFg: '#1e293b',
    screenAccent: '#4285f4',
    screenText:
      'Uptime: 99.98%\nActive Cats: 2\nCoffee Level: LOW\nOpen Tickets: 42',
  },
  chat: {
    screenTitle: '#general · Team Chat',
    screenBg: '#f8fafc',
    screenFg: '#0f172a',
    screenAccent: '#34a853',
    screenText:
      'Alex: Who left the door open?\nSam: Did a cat just run past\n     Purr-ich?!\nAlex: Hide your mugs!!',
  },
  slides: {
    screenTitle: 'Roadmap Deck · Slide 4',
    screenBg: '#fffbeb',
    screenFg: '#1f2937',
    screenAccent: '#fbbc05',
    screenText:
      '2026 GOALS\n• Faster builds\n• More espresso\n• Cat-proof desks',
  },
  terminal: {
    screenTitle: 'zsh — ~/workspace',
    screenBg: '#111827',
    screenFg: '#4ade80',
    screenAccent: '#ea4335',
    screenText:
      '$ npm test\nPASS 128/128 checks\n$ git push origin main\nWARN: paw detected on keyboard',
  },
};

const PRESET_NAMES = Object.keys(MONITOR_SCREEN_PRESETS);

/**
 * Renders crisp multi-line text onto a cached 512x300 monitor screen texture.
 */
export function createMonitorTextTexture({
  text = '',
  title = '',
  bg = '#0f172a',
  fg = '#e2e8f0',
  accent = '#38bdf8',
} = {}) {
  const key = `${title}|${bg}|${fg}|${accent}|${text}`;
  if (_textTexCache.has(key)) return _textTexCache.get(key);

  const canvas = makeCanvas(512, 300);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 300);

  // Sleek window title bar
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(0, 0, 512, 38);

  // Accent bar at top edge
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 5);

  // Window control dots
  const dots = ['#ea4335', '#fbbc05', '#34a853'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = dots[i];
    ctx.beginPath();
    ctx.arc(20 + i * 18, 22, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional titlebar label
  if (title) {
    ctx.fillStyle = fg;
    ctx.globalAlpha = 0.78;
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(title.slice(0, 42), 76, 22);
    ctx.globalAlpha = 1.0;
  }

  // Word-wrap body text (honoring explicit \n line breaks)
  const rawLines = String(text || '').split('\n');
  const maxWidth = 464;
  const fontSize = rawLines.length <= 3 && String(text).length < 60 ? 28 : 22;
  ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = fg;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const wrapped = [];
  for (const raw of rawLines) {
    if (!raw.trim()) {
      wrapped.push('');
      continue;
    }
    const words = raw.split(' ');
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        wrapped.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) wrapped.push(cur);
  }

  const lineH = Math.round(fontSize * 1.42);
  let y = 58;
  for (const line of wrapped.slice(0, 7)) {
    ctx.fillText(line, 24, y);
    y += lineH;
  }

  const tex = finalizeCanvasTexture(canvas, { srgb: true, shared: true });
  _textTexCache.set(key, tex);
  return tex;
}

/**
 * Loads & caches a monitor screen image texture from a URL/path (browser only).
 */
export function loadMonitorImageTexture(url) {
  if (!url || typeof url !== 'string') return null;
  if (_urlTexCache.has(url)) return _urlTexCache.get(url);
  if (typeof Image === 'undefined') return null;

  if (!_texLoader) _texLoader = new THREE.TextureLoader();
  const tex = _texLoader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  _urlTexCache.set(url, tex);
  return tex;
}

function resolveScreenMaterial(opts = {}) {
  const {
    screenTexture = null,
    screenText = null,
    screenTitle = null,
    screenBg = null,
    screenFg = null,
    screenAccent = null,
    screenPreset = null,
  } = opts;

  // 1. Direct THREE.Texture object
  if (screenTexture && screenTexture.isTexture) {
    const mat = new THREE.MeshStandardMaterial({
      map: screenTexture,
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveMap: screenTexture,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.08,
    });
    return mat;
  }

  // 2. Image URL string
  if (typeof screenTexture === 'string' && screenTexture.trim()) {
    const url = screenTexture.trim();
    const matKey = `url:${url}`;
    if (_screenMatCache.has(matKey)) return _screenMatCache.get(matKey);
    const tex = loadMonitorImageTexture(url);
    const mat = new THREE.MeshStandardMaterial({
      map: tex || null,
      color: tex ? 0xffffff : 0x26384f,
      emissive: tex ? 0xffffff : 0x3b82f6,
      emissiveMap: tex || null,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.08,
    });
    mat.userData.shared = true;
    _screenMatCache.set(matKey, mat);
    return mat;
  }

  // 3. Custom text or built-in preset
  const preset = screenPreset ? MONITOR_SCREEN_PRESETS[screenPreset] : null;
  const text = screenText != null && String(screenText).length > 0
    ? String(screenText)
    : preset?.screenText || null;

  if (text) {
    const title = screenTitle ?? preset?.screenTitle ?? '';
    const bg = screenBg || preset?.screenBg || '#0f172a';
    const fg = screenFg || preset?.screenFg || '#e2e8f0';
    const accent = screenAccent || preset?.screenAccent || '#38bdf8';
    const matKey = `txt:${title}|${bg}|${fg}|${accent}|${text}`;
    if (_screenMatCache.has(matKey)) return _screenMatCache.get(matKey);

    const tex = createMonitorTextTexture({ text, title, bg, fg, accent });
    const mat = new THREE.MeshStandardMaterial({
      map: tex || null,
      color: tex ? 0xffffff : 0x26384f,
      emissive: tex ? 0xffffff : 0x3b82f6,
      emissiveMap: tex || null,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.08,
    });
    mat.userData.shared = true;
    _screenMatCache.set(matKey, mat);
    return mat;
  }

  // 4. Default sleek glowing blue screen
  return sharedStandardMaterial({
    color: 0x26384f,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.1,
  });
}

/**
 * Helper to get one of the built-in preset names deterministically by index.
 */
export function getMonitorPresetByIndex(idx) {
  return PRESET_NAMES[Math.abs(idx) % PRESET_NAMES.length];
}

// ─── Register Reusable Knockable `officeMonitor` Prop Type ──────────────────
registerPropType('officeMonitor', (opts = {}) => {
  const halfH = OFFICE_MONITOR_HALF_H;
  const g = new THREE.Group();

  const legMat = sharedStandardMaterial({
    color: 0x454c56,
    roughness: 0.45,
    metalness: 0.48,
  });
  const bezelMat = sharedStandardMaterial({
    color: 0x1e2329,
    roughness: 0.38,
    metalness: 0.3,
  });
  const screenOnMat = resolveScreenMaterial(opts);
  const screenOffMat = sharedStandardMaterial({
    color: 0x11151b,
    roughness: 0.32,
    metalness: 0.15,
  });

  // Base plate resting at y = -halfH
  const base = new THREE.Mesh(G.box(0.22, 0.02, 0.16), legMat);
  base.position.y = -halfH + 0.01;
  // Stand neck
  const stand = new THREE.Mesh(G.box(0.05, 0.16, 0.04), legMat);
  stand.position.set(0, -halfH + 0.09, -0.015);
  // Display bezel
  const bezel = new THREE.Mesh(G.box(0.56, 0.34, 0.03), bezelMat);
  bezel.position.y = -halfH + 0.28;
  // Active screen (text, custom texture, preset, or default glow)
  const screenOn = new THREE.Mesh(G.box(0.52, 0.3, 0.006), screenOnMat);
  screenOn.position.set(0, -halfH + 0.28, 0.019);
  // Dark screen shown when knocked over / shattered
  const screenOff = new THREE.Mesh(G.box(0.52, 0.3, 0.006), screenOffMat);
  screenOff.position.set(0, -halfH + 0.28, 0.019);
  screenOff.visible = false;

  g.add(base, stand, bezel, screenOn, screenOff);
  enableSmartShadows(g, true, true);

  const setIntact = (ok) => {
    screenOn.visible = ok;
    screenOff.visible = !ok;
  };

  return {
    mesh: g,
    physics: { boxSize: [0.56, halfH * 2, 0.16] },
    halfHeight: halfH,
    parts: { screenOn, screenOff },
    defaults: {
      mass: 1.15,
      material: 'plastic',
      scoreValue: 85,
      label: 'Office Monitor Toppled!',
      category: 'desk',
      soundMaterial: 'glass',
      fragile: true,
      breakBonus: 45,
      breakLabel: 'Shattered Office Monitor!',
      breakEffect: 'sparks',
      breakColor: 0x38bdf8,
      toppleAngleDeg: 45,
      onBreak: () => setIntact(false),
    },
    onReset: () => setIntact(true),
  };
});

/**
 * Convenience helper to spawn a knockable office monitor with custom text/texture.
 */
export function createOfficeMonitor(registry, opts = {}) {
  return spawnProp(registry, {
    type: 'officeMonitor',
    onSurface: true,
    category: 'desk',
    ...opts,
  });
}
