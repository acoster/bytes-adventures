import * as THREE from 'three';
import {
  makeCanvas,
  finalizeCanvasTexture,
  enableSmartShadows,
  createSeededRandom,
} from '../../core/gfxUtils.js';

/**
 * PropLibrary — a registry of reusable knockable prop TYPES.
 *
 * Every factory has the signature `(opts, ctx) => PropBuild` where
 *   opts : the plain-data prop definition (see README.md); factories read only the
 *          visual options they understand and ignore everything else.
 *   ctx  : { registry }
 *
 * PropBuild = {
 *   mesh,                                   // THREE.Object3D (centered on the physics body)
 *   physics: { boxSize } | { cylinder } | { sphereRadius } | { shapes },
 *   defaults: { mass, material, scoreValue, label, soundMaterial, fragile, ... },
 *   halfHeight?,                            // resting half-height for `onSurface` placement
 *   parts?,                                 // named sub-objects exposed as `record.parts`
 *   onReset?(record),                       // registered via registry.registerReset
 * }
 *
 * All geometries, materials and canvas textures are cached at module scope and flagged
 * `userData.shared = true`, so `disposeHierarchy()` keeps them alive across level switches
 * and identical props never allocate duplicate GPU resources.
 */

// ─── Shared resource caches ──────────────────────────────────────────────────

const _geoCache = new Map();
const _matCache = new Map();
const _texCache = new Map();

function cachedGeo(key, build) {
  let g = _geoCache.get(key);
  if (!g) {
    g = build();
    g.userData.shared = true;
    _geoCache.set(key, g);
  }
  return g;
}

const G = {
  box: (w, h, d) => cachedGeo(`box|${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)),
  cyl: (rt, rb, h, seg = 16, open = false) =>
    cachedGeo(`cyl|${rt}|${rb}|${h}|${seg}|${open}`, () =>
      new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)
    ),
  sphere: (r, ws = 12, hs = 10) =>
    cachedGeo(`sph|${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  torus: (r, tube, rs = 8, ts = 16, arc = Math.PI * 2) =>
    cachedGeo(`tor|${r}|${tube}|${rs}|${ts}|${arc}`, () =>
      new THREE.TorusGeometry(r, tube, rs, ts, arc)
    ),
  circle: (r, seg = 16) => cachedGeo(`cir|${r}|${seg}`, () => new THREE.CircleGeometry(r, seg)),
  plane: (w, h) => cachedGeo(`pln|${w}|${h}`, () => new THREE.PlaneGeometry(w, h)),
  ring: (ri, ro, seg = 18) => cachedGeo(`rng|${ri}|${ro}|${seg}`, () => new THREE.RingGeometry(ri, ro, seg)),
  cone: (r, h, seg = 8) => cachedGeo(`con|${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)),
  capsule: (r, len, cs = 4, rs = 8) =>
    cachedGeo(`cap|${r}|${len}|${cs}|${rs}`, () => new THREE.CapsuleGeometry(r, len, cs, rs)),
};

function matKey(kind, params) {
  const parts = Object.keys(params)
    .sort()
    .map((k) => {
      const v = params[k];
      if (v && v.isTexture) return `${k}=tex:${v.uuid}`;
      return `${k}=${v}`;
    });
  return `${kind}|${parts.join(',')}`;
}

/** Shared MeshStandardMaterial keyed by its parameters. */
export function sharedStandardMaterial(params) {
  const key = matKey('std', params);
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial(params);
    m.userData.shared = true;
    _matCache.set(key, m);
  }
  return m;
}

function sharedBasicMaterial(params) {
  const key = matKey('basic', params);
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial(params);
    m.userData.shared = true;
    _matCache.set(key, m);
  }
  return m;
}

const M = sharedStandardMaterial;

// Common palette materials (built lazily so the cache owns them)
const PALETTE = {
  gunmetal: () => M({ color: 0x2f3640, roughness: 0.34, metalness: 0.68 }),
  brushedSilver: () => M({ color: 0xb8c2cc, roughness: 0.26, metalness: 0.82 }),
  aluminum: () => M({ color: 0xd8dee6, metalness: 0.88, roughness: 0.2 }),
  darkPlastic: () => M({ color: 0x171a20, roughness: 0.52, metalness: 0.16 }),
  blackSteel: () => M({ color: 0x1c1f24, roughness: 0.44, metalness: 0.68 }),
  chrome: () => M({ color: 0xd8dee6, roughness: 0.2, metalness: 0.86 }),
  brass: () => M({ color: 0xd9a438, roughness: 0.28, metalness: 0.82 }),
  crimson: () => M({ color: 0xc81d25, metalness: 0.38, roughness: 0.24 }),
  cardboardCore: () => M({ color: 0xa67c52, roughness: 0.85, side: THREE.DoubleSide }),
  paper: () => M({ color: 0xf4f1ea, roughness: 0.7 }),
};

function glow(color, intensity = 1.0, extra = {}) {
  return M({ color, emissive: color, emissiveIntensity: intensity, ...extra });
}

function toScaleVec(scale) {
  if (Array.isArray(scale)) return scale;
  const s = typeof scale === 'number' ? scale : 1;
  return [s, s, s];
}

function finishMesh(root, scale = 1, shadowOpts = []) {
  const [sx, sy, sz] = toScaleVec(scale);
  if (sx !== 1 || sy !== 1 || sz !== 1) root.scale.set(sx, sy, sz);
  enableSmartShadows(root, ...shadowOpts);
  return root;
}

function scaledCylinder(c, scale = 1) {
  const [sx, sy] = toScaleVec(scale);
  if (sx === 1 && sy === 1) return c;
  return {
    radiusTop: c.radiusTop * sx,
    radiusBottom: c.radiusBottom * sx,
    height: c.height * sy,
    segments: c.segments,
  };
}

function scaledBox(size, scale = 1) {
  const [sx, sy, sz] = toScaleVec(scale);
  if (sx === 1 && sy === 1 && sz === 1) return size;
  return [size[0] * sx, size[1] * sy, size[2] * sz];
}

// ─── Canvas label art (cached, shared) ───────────────────────────────────────

const LABEL_PAINTERS = {
  /** Bordered / striped box label: { bg, border, text, subtext, textColor, stripe } */
  tag: { w: 256, h: 128, paint(ctx, p) {
    const { bg = '#f4efe4', border = '#d1432a', text = 'FRAGILE', subtext = '', textColor = '#1c1e22', stripe = false } = p;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);
    if (stripe) {
      ctx.fillStyle = border;
      ctx.fillRect(0, 0, 256, 22);
      ctx.fillRect(0, 106, 256, 22);
    } else {
      ctx.strokeStyle = border;
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 240, 112);
    }
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 34px "Impact", "Arial Black", sans-serif';
    ctx.fillText(text, 128, subtext ? 54 : 64, 224);
    if (subtext) {
      ctx.fillStyle = border;
      ctx.font = 'bold 18px monospace';
      ctx.fillText(subtext, 128, 92, 224);
    }
  } },
  /** Spray-can / bottle wrap: { bg, accent, title, sub } */
  band: { w: 256, h: 128, paint(ctx, p) {
    const { bg = '#e2e8f0', accent = '#0284c7', title = '', sub = '' } = p;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(16, 18, 224, 52);
    ctx.fillStyle = '#141619';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 54);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(sub, 128, 98);
  } },
  /** Energy-drink wrap with lightning bolt: { bg, accent, stripe, title, sub } */
  energy: { w: 256, h: 256, paint(ctx, p) {
    const { bg = '#111a14', accent = '#84cc16', stripe = '#facc15', title = 'ZOOMIE', sub = '' } = p;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 18, 256, 18);
    ctx.fillRect(0, 220, 256, 18);
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(110, 48);
    ctx.lineTo(156, 48);
    ctx.lineTo(128, 118);
    ctx.lineTo(164, 118);
    ctx.lineTo(96, 206);
    ctx.lineTo(120, 134);
    ctx.lineTo(88, 134);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 116);
    ctx.fillStyle = accent;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(sub, 128, 146);
  } },
  /** Retail hardware box art: { title, subtitle, accent, footer } */
  hardware: { w: 256, h: 192, paint(ctx, p) {
    const { title = '', subtitle = '', accent = '#dc2626', footer = 'HANDLE WITH CARE - FRAGILE PCB' } = p;
    ctx.fillStyle = '#181c22';
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 22);
    ctx.fillRect(14, 148, 228, 26);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 240, 176);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(title, 20, 74);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(subtitle, 20, 102);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(footer, 22, 165);
  } },
  /** Game / DVD case cover: { bg, accent, title } */
  cover: { w: 128, h: 176, paint(ctx, p) {
    const { bg = '#1e3a8a', accent = '#facc15', title = 'GAME' } = p;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 176);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 128, 20);
    ctx.beginPath();
    ctx.arc(64, 96, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 64, 160, 116);
  } },
};

/**
 * Returns a cached, shared CanvasTexture for one of the built-in label styles
 * (`tag`, `band`, `energy`, `hardware`, `cover`). Returns null in headless builds without a DOM.
 */
export function getLabelTexture(style, params = {}) {
  const painter = LABEL_PAINTERS[style];
  if (!painter) throw new Error(`getLabelTexture: unknown label style "${style}"`);
  const key = `${style}|${JSON.stringify(params)}`;
  if (_texCache.has(key)) return _texCache.get(key);
  const canvas = makeCanvas(painter.w, painter.h);
  if (!canvas) return null;
  painter.paint(canvas.getContext('2d'), params);
  const tex = finalizeCanvasTexture(canvas, { srgb: true, shared: true });
  _texCache.set(key, tex);
  return tex;
}

function texturedMat(tex, fallbackColor, params) {
  return tex ? M({ color: 0xffffff, map: tex, ...params }) : M({ color: fallbackColor, ...params });
}

// ─── Prop type factories ─────────────────────────────────────────────────────

/** Ceramic mug with optional coffee surface and animated steam. */
function mug(opts) {
  const {
    color = 0xf3e9dc,
    bandColor = 0xd96b1f,
    coffee = true,
    coffeeColor = 0x2a1509,
    steam = false,
    scale = 1,
  } = opts;
  const group = new THREE.Group();
  const ceramic = M({ color, roughness: 0.25, metalness: 0.04 });
  group.add(new THREE.Mesh(G.cyl(0.047, 0.043, 0.116, 16), ceramic));
  if (bandColor != null) {
    const band = new THREE.Mesh(G.cyl(0.048, 0.046, 0.028, 16), M({ color: bandColor, roughness: 0.3 }));
    band.position.y = -0.005;
    group.add(band);
  }
  let coffeeSurface = null;
  if (coffee) {
    coffeeSurface = new THREE.Mesh(G.circle(0.041, 16), M({ color: coffeeColor, roughness: 0.12, metalness: 0.1 }));
    coffeeSurface.rotation.x = -Math.PI * 0.5;
    coffeeSurface.position.y = 0.048;
    group.add(coffeeSurface);
  }
  const handle = new THREE.Mesh(G.torus(0.028, 0.007, 8, 14, Math.PI), ceramic);
  handle.rotation.z = -Math.PI * 0.5;
  handle.position.set(0.046, 0.0, 0);
  group.add(handle);

  const steamWisps = [];
  if (steam) {
    const steamMat = sharedBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.28, depthWrite: false });
    for (let s = 0; s < 3; s++) {
      const wisp = new THREE.Mesh(G.sphere(0.016 + s * 0.004, 8, 8), steamMat);
      wisp.userData.noShadow = true;
      wisp.position.set(0, 0.075 + s * 0.035, 0);
      group.add(wisp);
      steamWisps.push(wisp);
    }
  }
  finishMesh(group, scale);

  const setFilled = (on) => {
    if (coffeeSurface) coffeeSurface.visible = on;
    for (const w of steamWisps) w.visible = on;
  };

  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: 0.048, radiusBottom: 0.044, height: 0.116, segments: 14 }, scale) },
    defaults: {
      mass: 0.38,
      material: 'glass',
      scoreValue: 120,
      label: 'Knocked Over Hot Mug!',
      soundMaterial: 'ceramic',
      fragile: true,
      breakBonus: 100,
      breakLabel: 'Spilled Hot Coffee Everywhere!',
      breakEffect: coffee ? 'coffee_spill' : 'screws',
      breakColor: coffee ? 0x3a2010 : color,
      onBreak: () => setFilled(false),
      onUpdate: steamWisps.length
        ? (dt, elapsed, rec) => {
            if (rec.broken) return;
            for (let s = 0; s < steamWisps.length; s++) {
              const phase = (elapsed * 0.75 + s * 0.33) % 1.0;
              const w = steamWisps[s];
              w.position.y = 0.065 + phase * 0.13;
              w.position.x = Math.sin(elapsed * 2.4 + s * 1.7) * 0.014;
              w.position.z = Math.cos(elapsed * 2.1 + s * 1.4) * 0.012;
              w.scale.setScalar(0.7 + phase * 0.85);
            }
          }
        : null,
    },
    parts: { coffeeSurface, steamWisps },
    onReset: () => setFilled(true),
  };
}

/** Beverage can. Pass `art` for a printed wrap, otherwise `color` + `bandColor` paint. */
function can(opts) {
  const { radius = 0.032, height = 0.104, color = 0xdc2626, bandColor = 0xfef2f2, art = null, scale = 1 } = opts;
  const r = radius;
  const group = new THREE.Group();
  let cylinder;
  if (art) {
    const { style = 'energy', ...artParams } = art;
    const wrap = texturedMat(getLabelTexture(style, artParams), color, { roughness: 0.32, metalness: 0.45 });
    group.add(new THREE.Mesh(G.cyl(r, r, height, 16, true), wrap));
    const rimMat = PALETTE.brushedSilver();
    const topRim = new THREE.Mesh(G.cyl(r - 0.003, r, 0.012, 16), rimMat);
    topRim.position.y = height * 0.5 + 0.003;
    const botRim = new THREE.Mesh(G.cyl(r, r - 0.003, 0.01, 16), rimMat);
    botRim.position.y = -height * 0.5 - 0.002;
    group.add(topRim, botRim);
    cylinder = { radiusTop: r + 0.001, radiusBottom: r + 0.001, height: height + 0.018, segments: 12 };
  } else {
    group.add(new THREE.Mesh(G.cyl(r, r, height, 14), M({ color, metalness: 0.45, roughness: 0.3 })));
    if (bandColor != null) {
      group.add(new THREE.Mesh(G.cyl(r + 0.0005, r + 0.0005, height * 0.25, 14), M({ color: bandColor, metalness: 0.35, roughness: 0.35 })));
    }
    const rimGeo = G.cyl(r - 0.003, r, 0.008, 14);
    const rimMat = PALETTE.aluminum();
    const topRim = new THREE.Mesh(rimGeo, rimMat);
    topRim.position.y = height * 0.5 + 0.004;
    const botRim = new THREE.Mesh(rimGeo, rimMat);
    botRim.rotation.x = Math.PI;
    botRim.position.y = -height * 0.5 - 0.004;
    group.add(topRim, botRim);
    cylinder = { radiusTop: r - 0.001, radiusBottom: r, height: height + 0.016, segments: 12 };
  }
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder(cylinder, scale) },
    defaults: {
      mass: 0.28,
      material: 'metal',
      scoreValue: 55,
      label: 'Soda Can Sent Flying!',
      soundMaterial: 'metal',
    },
  };
}

/** Aerosol / lubricant spray can with cap and red straw. */
function sprayCan(opts) {
  const { art = { bg: '#1d4ed8', accent: '#facc15', title: 'CAT-40', sub: 'PENETRATING OIL' }, color = 0x1d4ed8, capColor = null, straw = true, scale = 1 } = opts;
  const group = new THREE.Group();
  const { style = 'band', ...artParams } = art || {};
  const body = new THREE.Mesh(
    G.cyl(0.034, 0.034, 0.145, 14),
    texturedMat(art ? getLabelTexture(style, artParams) : null, color, { roughness: 0.28, metalness: 0.35 })
  );
  body.position.y = -0.015;
  const capMat = capColor == null ? PALETTE.crimson() : M({ color: capColor, metalness: 0.38, roughness: 0.24 });
  const cap = new THREE.Mesh(G.cyl(0.033, 0.034, 0.038, 14), capMat);
  cap.position.y = 0.074;
  group.add(body, cap);
  if (straw) {
    const s = new THREE.Mesh(G.box(0.004, 0.135, 0.004), capMat);
    s.position.set(0.036, -0.01, 0);
    group.add(s);
  }
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: 0.034, radiusBottom: 0.034, height: 0.185, segments: 12 }, scale) },
    defaults: {
      mass: 0.34,
      material: 'metal',
      scoreValue: 80,
      label: 'Lubricant Spray Can Sent Flying!',
      soundMaterial: 'metal',
    },
  };
}

/** Metal paint tin with colored label band and a dried drip. */
function paintCan(opts) {
  const { paintColor = 0xef4444, tinColor = 0xcbd5e1, scale = 1 } = opts;
  const r = 0.084;
  const h = 0.19;
  const tin = M({ color: tinColor, metalness: 0.82, roughness: 0.26 });
  const paint = M({ color: paintColor, roughness: 0.32, metalness: 0.08 });
  const group = new THREE.Group();
  const body = new THREE.Mesh(G.cyl(r, r, h, 16), tin);
  const band = new THREE.Mesh(G.cyl(r + 0.001, r + 0.001, h * 0.56, 16), paint);
  const rim = new THREE.Mesh(G.torus(r - 0.004, 0.006, 8, 16), tin);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = h * 0.5;
  const drip = new THREE.Mesh(G.capsule(0.008, 0.06, 4, 8), paint);
  drip.position.set(0, 0.03, -r - 0.002);
  group.add(body, band, rim, drip);
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: r, radiusBottom: r, height: h, segments: 14 }, scale) },
    defaults: {
      mass: 0.85,
      material: 'metal',
      scoreValue: 85,
      label: 'Paint Can Clanged Off Shelf!',
      soundMaterial: 'metal',
    },
  };
}

/** Bottle: `style: 'spray'` (trigger sprayer) or `'cap'` (screw cap). */
function bottle(opts) {
  const {
    style = 'cap',
    radiusTop = 0.034,
    radiusBottom = 0.042,
    height = 0.15,
    color = 0xe2e8f0,
    opacity = 1,
    art = null,
    neckColor = 0xf1f5f9,
    capColor = 0x0284c7,
    scale = 1,
  } = opts;
  const group = new THREE.Group();
  const bodyParams = { roughness: 0.26 };
  if (opacity < 1) Object.assign(bodyParams, { transparent: true, opacity });
  let tex = null;
  if (art) {
    const { style: artStyle = 'band', ...artParams } = art;
    tex = getLabelTexture(artStyle, artParams);
  }
  const bodyMat = tex ? M({ map: tex, ...bodyParams }) : M({ color, ...bodyParams });
  const body = new THREE.Mesh(G.cyl(radiusTop, radiusBottom, height, 14), bodyMat);
  body.position.y = -0.025;
  const neckY = height * 0.5 - 0.01;
  const neck = new THREE.Mesh(G.cyl(radiusTop * 0.44, radiusTop * 0.82, 0.035, 12), M({ color: neckColor, roughness: 0.3 }));
  neck.position.y = neckY;
  group.add(body, neck);
  const capMat = M({ color: capColor, roughness: 0.3 });
  if (style === 'spray') {
    const head = new THREE.Mesh(G.box(0.065, 0.032, 0.026), capMat);
    head.position.set(0.014, neckY + 0.027, 0);
    group.add(head);
  } else {
    const cap = new THREE.Mesh(G.cyl(radiusTop * 0.5, radiusTop * 0.5, 0.024, 12), capMat);
    cap.position.y = neckY + 0.029;
    group.add(cap);
  }
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: {
      cylinder: scaledCylinder({ radiusTop, radiusBottom, height: height + 0.06, segments: 12 }, scale),
    },
    defaults: {
      mass: 0.38,
      material: 'plastic',
      scoreValue: 55,
      label: 'Bottle Knocked Off!',
      soundMaterial: 'plastic',
    },
  };
}

/** Pitcher / jug with handle and spout. */
function jug(opts) {
  const { color = 0xf4f1ea, opacity = 1, height = 0.2, radius = 0.075, scale = 1 } = opts;
  const params = { color, roughness: 0.3, metalness: 0.04 };
  if (opacity < 1) Object.assign(params, { transparent: true, opacity });
  const mat = M(params);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(G.cyl(radius * 0.94, radius, height, 16), mat));
  const handle = new THREE.Mesh(G.torus(height * 0.28, radius * 0.12, 8, 14, Math.PI), mat);
  handle.rotation.z = -Math.PI * 0.5;
  handle.position.set(radius * 0.95, 0, 0);
  const spout = new THREE.Mesh(G.cone(radius * 0.3, radius * 0.5, 8), mat);
  spout.rotation.z = Math.PI * 0.5;
  spout.position.set(-radius * 0.98, height * 0.42, 0);
  group.add(handle, spout);
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: radius * 0.94, radiusBottom: radius, height, segments: 12 }, scale) },
    defaults: {
      mass: 0.6,
      material: 'glass',
      scoreValue: 90,
      label: 'Toppled Water Jug!',
      soundMaterial: 'ceramic',
      fragile: true,
      breakBonus: 70,
      breakLabel: 'Shattered Jug!',
      breakEffect: 'screws',
      breakColor: color,
    },
  };
}

/** Glass storage jar with metal contents (`contents: 'brass' | 'chrome' | hex`) and a lid. */
function jar(opts) {
  const { contents = 'brass', lidColor = null, glassColor = 0xdbeafe, glassOpacity = 0.55, scale = 1 } = opts;
  const group = new THREE.Group();
  const glass = M({ color: glassColor, transparent: true, opacity: glassOpacity, roughness: 0.14, metalness: 0.1 });
  const contentsMat =
    contents === 'brass' ? PALETTE.brass() : contents === 'chrome' ? PALETTE.chrome() : M({ color: contents, roughness: 0.6 });
  const body = new THREE.Mesh(G.cyl(0.042, 0.042, 0.105, 14), glass);
  const fill = new THREE.Mesh(G.cyl(0.036, 0.037, 0.068, 12), contentsMat);
  fill.position.y = -0.014;
  const lid = new THREE.Mesh(
    G.cyl(0.044, 0.044, 0.022, 14),
    lidColor == null ? PALETTE.crimson() : M({ color: lidColor, metalness: 0.38, roughness: 0.24 })
  );
  lid.position.y = 0.056;
  group.add(body, fill, lid);
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: 0.044, radiusBottom: 0.042, height: 0.125, segments: 12 }, scale) },
    defaults: {
      mass: 0.36,
      material: 'glass',
      scoreValue: 95,
      label: 'Glass Jar Knocked Off!',
      soundMaterial: 'glass',
      fragile: true,
      breakBonus: 80,
      breakLabel: 'Shattered Glass Jar!',
      breakEffect: 'screws',
      breakColor: contents === 'brass' ? 0xd9a438 : contents === 'chrome' ? 0xcbd5e1 : contents,
    },
  };
}

/** Pen / stylus cup. */
function penCup(opts) {
  const { cupColor = null, penColors = [0xe87a24, 0x38bdf8, 0xfacc15, 0xef4444, 0x34d399, 0xe2e8f0], scale = 1 } = opts;
  const group = new THREE.Group();
  const cup = new THREE.Mesh(
    G.cyl(0.042, 0.038, 0.105, 14),
    cupColor == null ? PALETTE.gunmetal() : M({ color: cupColor, roughness: 0.4, metalness: 0.3 })
  );
  cup.position.y = -0.012;
  group.add(cup);
  const n = penColors.length;
  for (let p = 0; p < n; p++) {
    const ang = (p / n) * Math.PI * 2;
    const pen = new THREE.Mesh(G.cyl(0.0045, 0.004, 0.135, 8), M({ color: penColors[p], roughness: 0.35 }));
    pen.position.set(Math.cos(ang) * 0.016, 0.022, Math.sin(ang) * 0.016);
    pen.rotation.set(Math.sin(ang) * 0.18, 0, -Math.cos(ang) * 0.18);
    group.add(pen);
  }
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: 0.044, radiusBottom: 0.039, height: 0.13, segments: 12 }, scale) },
    defaults: {
      mass: 0.3,
      material: 'metal',
      scoreValue: 75,
      label: 'Scattered Cup of Pens!',
      soundMaterial: 'plastic',
    },
  };
}

/** Hardcover book lying flat. */
function book(opts) {
  const { size = [0.24, 0.036, 0.3], coverColor = 0x2d4a5e, pageColor = 0xf4f1ea } = opts;
  const [w, h, d] = size;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(G.box(w, h * 0.944, d), M({ color: coverColor, roughness: 0.55 })));
  const pages = new THREE.Mesh(G.box(w * 0.94, h * 0.72, d * 0.96), M({ color: pageColor, roughness: 0.7 }));
  pages.position.x = w * 0.021;
  group.add(pages);
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [w, h, d] },
    defaults: {
      mass: 0.55,
      material: 'wood',
      scoreValue: 60,
      label: 'Knocked Book Off!',
      soundMaterial: 'cardboard',
    },
  };
}

/** A stack of flat books acting as one rigid prop. */
function bookStack(opts) {
  const {
    count = 3,
    size = [0.22, 0.034, 0.29],
    colors = [0x7f1d1d, 0x1e3a8a, 0x14532d, 0x78350f, 0x4c1d95],
    pageColor = 0xf4f1ea,
    seed = 7,
  } = opts;
  const [w, h, d] = size;
  const rand = createSeededRandom(seed);
  const group = new THREE.Group();
  const pageMat = M({ color: pageColor, roughness: 0.7 });
  const totalH = h * count;
  for (let i = 0; i < count; i++) {
    const bw = w * (0.86 + rand() * 0.14);
    const bd = d * (0.86 + rand() * 0.14);
    const b = new THREE.Group();
    b.add(new THREE.Mesh(G.box(bw, h * 0.944, bd), M({ color: colors[i % colors.length], roughness: 0.55 })));
    const pages = new THREE.Mesh(G.box(bw * 0.94, h * 0.72, bd * 0.96), pageMat);
    pages.position.x = bw * 0.021;
    b.add(pages);
    b.position.y = -totalH * 0.5 + h * (i + 0.5);
    b.rotation.y = (rand() - 0.5) * 0.24;
    group.add(b);
  }
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [w, totalH, d] },
    defaults: {
      mass: 0.45 * count,
      material: 'wood',
      scoreValue: 70,
      label: 'Toppled Stack of Books!',
      soundMaterial: 'cardboard',
    },
  };
}

/** Potted houseplant (ceramic pot + leafy crown). */
function pottedPlant(opts) {
  const { potColor = 0xf4f1ea, foliageColor = 0x3f7d3a, leaves = 6, scale = 1 } = opts;
  const group = new THREE.Group();
  const pot = new THREE.Mesh(G.cyl(0.13, 0.1, 0.22, 14), M({ color: potColor, roughness: 0.35, metalness: 0.02 }));
  pot.position.y = -0.08;
  group.add(pot);
  const soil = new THREE.Mesh(G.circle(0.122, 14), M({ color: 0x3b2614, roughness: 0.95 }));
  soil.rotation.x = -Math.PI * 0.5;
  soil.position.y = 0.025;
  group.add(soil);
  const leafMat = M({ color: foliageColor, roughness: 0.6 });
  for (let l = 0; l < leaves; l++) {
    const a = (l / leaves) * Math.PI * 2;
    const leaf = new THREE.Mesh(G.sphere(0.085, 10, 8), leafMat);
    leaf.scale.set(1.2, 0.35, 0.75);
    leaf.position.set(Math.cos(a) * 0.09, 0.09 + (l % 2) * 0.05, Math.sin(a) * 0.09);
    leaf.rotation.set(0.3, -a, 0.35);
    group.add(leaf);
  }
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: 0.13, radiusBottom: 0.1, height: 0.38, segments: 12 }, scale) },
    defaults: {
      mass: 0.68,
      material: 'glass',
      scoreValue: 95,
      label: 'Toppled Houseplant!',
      soundMaterial: 'ceramic',
      fragile: true,
      breakBonus: 70,
      breakLabel: 'Smashed Plant Pot & Potting Soil!',
      breakEffect: 'screws',
      breakColor: 0x5c3a21,
    },
  };
}

/**
 * Cardboard box. Options combine freely:
 *   size, color, roughness, lid (bool), tape (bool), labelText/labelSubtext/labelUrgent,
 *   faceAxis ('-z' | '-x' : which face carries the label), sticker (hex: side color swatch on +x),
 *   print ({ title, subtitle, accent }: full retail box art instead of plain cardboard).
 */
function cardboardBox(opts) {
  const {
    size = [0.36, 0.26, 0.3],
    color = 0xb98b56,
    roughness = 0.85,
    lid = false,
    tape = false,
    labelText = null,
    labelSubtext = null,
    labelUrgent = null,
    faceAxis = '-z',
    sticker = null,
    print = null,
    boxName = 'Cardboard Box',
  } = opts;
  const [w, h, d] = size;
  const group = new THREE.Group();
  let boxMat;
  if (print) {
    boxMat = texturedMat(getLabelTexture('hardware', print), 0x181c22, { roughness });
  } else {
    boxMat = M({ color, roughness, metalness: 0.02 });
  }
  group.add(new THREE.Mesh(G.box(w, h, d), boxMat));

  if (lid) {
    const lidMesh = new THREE.Mesh(G.box(w + 0.012, 0.042, d + 0.012), boxMat);
    lidMesh.position.y = h * 0.5 - 0.02;
    group.add(lidMesh);
  }
  if (tape) {
    const tapeMesh = new THREE.Mesh(
      faceAxis === '-z' ? G.box(0.048, 0.046, d + 0.015) : G.box(w + 0.015, 0.046, 0.048),
      M({ color: 0xd4b483, roughness: 0.42, metalness: 0.05 })
    );
    tapeMesh.position.y = h * 0.5 - 0.018;
    group.add(tapeMesh);
  }
  if (labelText) {
    const urgent = labelUrgent ?? (labelText === 'FRAGILE' || labelText === 'DO NOT DROP');
    const tex = getLabelTexture('tag', {
      bg: urgent ? '#fff4f2' : '#f7f3e8',
      border: urgent ? '#d92626' : '#2b303a',
      text: labelText,
      subtext: labelSubtext ?? (urgent ? 'HANDLE WITH CARE' : 'BASEMENT ARCHIVE'),
      textColor: urgent ? '#b91c1c' : '#1b1e24',
      stripe: urgent,
    });
    const labelPlane = new THREE.Mesh(
      G.plane(Math.min(w, d) * 0.78, h * 0.48),
      tex ? M({ map: tex, roughness: 0.65 }) : M({ color: 0xf7f3e8, roughness: 0.65 })
    );
    if (faceAxis === '-z') {
      labelPlane.rotation.y = Math.PI;
      labelPlane.position.set(0, -0.01, -d * 0.5 - 0.002);
    } else {
      labelPlane.rotation.y = -Math.PI * 0.5;
      labelPlane.position.set(-w * 0.5 - 0.002, -0.01, 0);
    }
    group.add(labelPlane);
  }
  if (sticker != null) {
    const s = new THREE.Mesh(G.box(0.006, h * 0.565, d * 0.636), M({ color: sticker, roughness: 0.4 }));
    s.position.set(w * 0.5 + 0.001, 0, 0);
    group.add(s);
  }
  finishMesh(group);
  const urgentLabel = labelText != null && (labelUrgent ?? (labelText === 'FRAGILE' || labelText === 'DO NOT DROP'));
  return {
    mesh: group,
    physics: { boxSize: [w, h, d] },
    defaults: {
      mass: 0.72,
      material: 'wood',
      scoreValue: urgentLabel ? 95 : 80,
      label: labelText ? `${boxName} "${labelText}" Tumbled!` : `${boxName} Tumbled!`,
      soundMaterial: 'cardboard',
    },
  };
}

/** Snap-lid plastic storage tote. */
function storageBin(opts) {
  const { size = [0.38, 0.22, 0.28], lidColor = 0xf59e0b, tubColor = 0x242b35 } = opts;
  const [w, h, d] = size;
  const group = new THREE.Group();
  const tub = new THREE.Mesh(G.box(w * 0.94, h * 0.86, d * 0.94), M({ color: tubColor, roughness: 0.55, metalness: 0.06 }));
  tub.position.y = -h * 0.07;
  const lid = new THREE.Mesh(G.box(w, h * 0.18, d), M({ color: lidColor, roughness: 0.42, metalness: 0.05 }));
  lid.position.y = h * 0.41;
  group.add(tub, lid);
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [w, h, d] },
    defaults: {
      mass: 0.78,
      material: 'plastic',
      scoreValue: 75,
      label: 'Snap-Top Storage Tote Toppled!',
      soundMaterial: 'plastic',
    },
  };
}

/** Clear compartment organizer full of screws (fragile → screw explosion). */
function partsOrganizer(opts) {
  const { size = [0.3, 0.09, 0.24], caseColor = 0xdbeafe, latchColor = 0xf97316 } = opts;
  const [w, h, d] = size;
  const group = new THREE.Group();
  const clearCase = new THREE.Mesh(
    G.box(w, h, d),
    M({ color: caseColor, transparent: true, opacity: 0.46, roughness: 0.18, metalness: 0.05, depthWrite: false })
  );
  group.add(clearCase);
  const screwMat = M({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 });
  const brassMat = M({ color: 0xd97706, metalness: 0.8, roughness: 0.3 });
  const pileGeo = G.box(w * 0.22, h * 0.42, d * 0.22);
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      const pile = new THREE.Mesh(pileGeo, (gx + gz) % 2 === 0 ? screwMat : brassMat);
      pile.position.set(gx * w * 0.28, -h * 0.16, gz * d * 0.28);
      group.add(pile);
    }
  }
  const latchMat = M({ color: latchColor, roughness: 0.45 });
  for (const s of [-0.26, 0.26]) {
    const latch = new THREE.Mesh(G.box(0.036, h * 0.55, 0.018), latchMat);
    if (w >= d) {
      latch.position.set(s * w, 0, -d * 0.5 - 0.004);
    } else {
      latch.rotation.y = Math.PI * 0.5;
      latch.position.set(-w * 0.5 - 0.004, 0, s * d);
    }
    group.add(latch);
  }
  finishMesh(group);
  clearCase.castShadow = false;
  return {
    mesh: group,
    physics: { boxSize: [w, h, d] },
    defaults: {
      mass: 0.6,
      material: 'plastic',
      scoreValue: 95,
      label: 'Hardware Organizer Knocked Off Shelf!',
      soundMaterial: 'plastic',
      fragile: true,
      breakBonus: 90,
      breakLabel: '1,000 Screws Scattered Everywhere!',
      breakEffect: 'screws',
      breakColor: 0xcbd5e1,
    },
  };
}

/** Simple membrane keyboard. `style: 'vintage' | 'modern'` or explicit colors. */
function keyboard(opts) {
  const { size = [0.42, 0.048, 0.16], style = 'vintage', chassisColor = null, keysColor = null } = opts;
  const vintage = style === 'vintage';
  const [w, h, d] = size;
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    G.box(w, h * 0.65, d),
    M({ color: chassisColor ?? (vintage ? 0xd5ccb8 : 0x22262e), roughness: 0.58, metalness: 0.08 })
  );
  base.position.y = -h * 0.15;
  const keys = new THREE.Mesh(
    G.box(w * 0.9, h * 0.45, d * 0.78),
    M({ color: keysColor ?? (vintage ? 0xebe5d5 : 0x323844), roughness: 0.65 })
  );
  keys.position.y = h * 0.2;
  group.add(base, keys);
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [w, h, d] },
    defaults: {
      mass: 0.5,
      material: 'plastic',
      scoreValue: 80,
      label: 'Spare Keyboard Clattered Down!',
      soundMaterial: 'plastic',
      fragile: true,
      breakBonus: 65,
      breakLabel: 'Spare Keyboard Keycaps Exploded!',
      breakEffect: 'keycaps',
      breakColor: vintage ? 0xd5ccb8 : 0x38bdf8,
    },
  };
}

/** Computer mouse with glowing scroll wheel. */
function mouse(opts) {
  const { shellColor = null, wheelColor = 0x22d3ee } = opts;
  const group = new THREE.Group();
  const shell = new THREE.Mesh(
    G.box(0.064, 0.034, 0.115),
    shellColor == null ? PALETTE.darkPlastic() : M({ color: shellColor, roughness: 0.52, metalness: 0.16 })
  );
  const wheel = new THREE.Mesh(G.cyl(0.008, 0.008, 0.008, 10), glow(wheelColor, 1.1));
  wheel.rotation.z = Math.PI * 0.5;
  wheel.position.set(0, 0.016, -0.028);
  group.add(shell, wheel);
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [0.066, 0.036, 0.116] },
    defaults: {
      mass: 0.18,
      material: 'plastic',
      scoreValue: 65,
      label: 'Batted Computer Mouse!',
      soundMaterial: 'plastic',
    },
  };
}

/** Rugged external hard drive with colored bumper. */
function externalDrive(opts) {
  const { bumperColor = 0xe87a24, ledColor = 0x22d3ee } = opts;
  const group = new THREE.Group();
  const bumper = new THREE.Mesh(G.box(0.094, 0.026, 0.14), M({ color: bumperColor, roughness: 0.7 }));
  const core = new THREE.Mesh(G.box(0.084, 0.022, 0.13), PALETTE.gunmetal());
  core.scale.set(1.01, 1.12, 1.01);
  const led = new THREE.Mesh(G.box(0.012, 0.004, 0.005), glow(ledColor, 1.0));
  led.position.set(0.02, 0.014, 0.055);
  group.add(bumper, core, led);
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [0.095, 0.028, 0.14] },
    defaults: {
      mass: 0.26,
      material: 'rubber',
      scoreValue: 85,
      label: 'External Drive Knocked Off!',
      soundMaterial: 'electronics',
    },
  };
}

const CONSOLE_BODY = [0xbec4ce, 0x252932, 0x3b82f6];
const CONSOLE_ACCENT = [0xd946ef, 0xef4444, 0xfacc15];

/** Retro game console with a cartridge sticking out. `variant` 0..2 picks palette & shape. */
function gameConsole(opts) {
  const { variant = 0, bodyColor = null, accentColor = null } = opts;
  const size = opts.size || (variant === 2 ? [0.21, 0.14, 0.21] : [0.26, 0.082, 0.21]);
  const [w, h, d] = size;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(G.box(w, h, d), M({ color: bodyColor ?? CONSOLE_BODY[variant % 3], roughness: 0.46, metalness: 0.14 })));
  const cart = new THREE.Mesh(G.box(w * 0.52, 0.036, 0.032), M({ color: 0x475569, roughness: 0.55 }));
  cart.position.set(0, h * 0.5 + 0.014, 0);
  const btn = new THREE.Mesh(G.box(0.036, 0.012, 0.024), M({ color: accentColor ?? CONSOLE_ACCENT[variant % 3], roughness: 0.35 }));
  btn.position.set(-w * 0.28, h * 0.5 + 0.004, -d * 0.28);
  group.add(cart, btn);
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [w, h, d] },
    defaults: {
      mass: 0.68,
      material: 'plastic',
      scoreValue: 135,
      label: 'Classic Retro Console Knocked Down!',
      soundMaterial: 'electronics',
    },
  };
}

/** Video game / DVD case lying flat with printed cover art. */
function gameCase(opts) {
  const { size = [0.135, 0.017, 0.19], color = 0x1d4ed8, accent = '#facc15', title = 'GAME', shellColor = 0x111827 } = opts;
  const [w, h, d] = size;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(G.box(w, h, d), M({ color: shellColor, roughness: 0.4 })));
  const hex = `#${new THREE.Color(color).getHexString()}`;
  const tex = getLabelTexture('cover', { bg: hex, accent, title });
  const cover = new THREE.Mesh(G.plane(w * 0.94, d * 0.96), tex ? M({ map: tex, roughness: 0.45 }) : M({ color, roughness: 0.45 }));
  cover.rotation.x = -Math.PI * 0.5;
  cover.position.y = h * 0.5 + 0.0008;
  group.add(cover);
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [w, h, d] },
    defaults: {
      mass: 0.12,
      material: 'plastic',
      scoreValue: 45,
      label: `Batted "${title}" Game Case!`,
      soundMaterial: 'plastic',
    },
  };
}

/** Roll of duct tape. */
function tapeRoll(opts) {
  const { color = 0x9ca3af, scale = 1 } = opts;
  const r = 0.075;
  const h = 0.055;
  const group = new THREE.Group();
  const outer = new THREE.Mesh(G.cyl(r, r, h, 18, true), M({ color, metalness: 0.42, roughness: 0.28, side: THREE.DoubleSide }));
  const inner = new THREE.Mesh(G.cyl(0.042, 0.042, h, 16, true), PALETTE.cardboardCore());
  const ringMat = M({ color, roughness: 0.48, side: THREE.DoubleSide });
  const top = new THREE.Mesh(G.ring(0.042, r, 18), ringMat);
  top.rotation.x = -Math.PI * 0.5;
  top.position.y = h * 0.5;
  const bot = new THREE.Mesh(G.ring(0.042, r, 18), ringMat);
  bot.rotation.x = Math.PI * 0.5;
  bot.position.y = -h * 0.5;
  group.add(outer, inner, top, bot);
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: r, radiusBottom: r, height: h, segments: 14 }, scale) },
    defaults: {
      mass: 0.34,
      material: 'rubber',
      scoreValue: 55,
      label: 'Duct Tape Roll Sent Rolling!',
      soundMaterial: 'plastic',
    },
  };
}

/** Standing roll of bubble wrap. */
function bubbleWrap(opts) {
  const { bandColor = 0xdc2626, scale = 1 } = opts;
  const r = 0.105;
  const h = 0.41;
  const group = new THREE.Group();
  const wrap = new THREE.Mesh(G.cyl(r, r, h, 18), M({ color: 0xe0f2fe, transparent: true, opacity: 0.58, roughness: 0.28, metalness: 0.02 }));
  const core = new THREE.Mesh(G.cyl(0.038, 0.038, h + 0.004, 12), M({ color: 0x9c7448, roughness: 0.85 }));
  const band = new THREE.Mesh(G.cyl(r + 0.002, r + 0.002, 0.042, 18), M({ color: bandColor, roughness: 0.45 }));
  group.add(wrap, core, band);
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: r, radiusBottom: r, height: h, segments: 14 }, scale) },
    defaults: {
      mass: 0.26,
      material: 'plastic',
      scoreValue: 65,
      label: 'Giant Bubble Wrap Roll Launched!',
      soundMaterial: 'plastic',
    },
  };
}

/** 3D-printer filament spool. Default rotation stands it on its rim so it rolls. */
function filamentSpool(opts) {
  const { color = 0xff6b1a } = opts;
  const group = new THREE.Group();
  const flangeMat = PALETTE.blackSteel();
  const pla = M({ color, roughness: 0.28, metalness: 0.08 });
  const f1 = new THREE.Mesh(G.cyl(0.11, 0.11, 0.008, 20), flangeMat);
  f1.position.y = 0.036;
  const f2 = new THREE.Mesh(G.cyl(0.11, 0.11, 0.008, 20), flangeMat);
  f2.position.y = -0.036;
  const wound = new THREE.Mesh(G.cyl(0.097, 0.097, 0.064, 20), pla);
  const bore = new THREE.Mesh(G.cyl(0.034, 0.034, 0.081, 14), flangeMat);
  const sticker = new THREE.Mesh(G.plane(0.038, 0.024), M({ color: 0xf4efe6, roughness: 0.7 }));
  sticker.position.set(0.058, 0.0405, 0);
  sticker.rotation.x = -Math.PI * 0.5;
  const swatch = new THREE.Mesh(G.circle(0.013, 12), pla);
  swatch.position.set(-0.058, 0.0405, 0);
  swatch.rotation.x = -Math.PI * 0.5;
  group.add(f1, f2, wound, bore, sticker, swatch);
  finishMesh(group);
  return {
    mesh: group,
    physics: { cylinder: { radiusTop: 0.11, radiusBottom: 0.11, height: 0.08, segments: 16 } },
    halfHeight: 0.11,
    defaults: {
      mass: 0.72,
      material: 'plastic',
      rot: [Math.PI * 0.5, 0, 0],
      linearDamping: 0.07,
      angularDamping: 0.06,
      scoreValue: 85,
      label: 'Runaway Filament Spool!',
      soundMaterial: 'plastic',
    },
  };
}

/** Toy / calibration block. `bandColor` adds a dark inset band (XYZ calibration cube look). */
function toyBlock(opts) {
  const { size = 0.064, color = 0xef4444, bandColor = null, roughness = 0.45 } = opts;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(G.box(size, size, size), M({ color, roughness, metalness: bandColor != null ? 0.06 : 0 })));
  if (bandColor != null) {
    const band = new THREE.Mesh(
      G.box(size * 1.0714, size * 0.4643, size * 0.4643),
      bandColor === 0x1c1f24 ? PALETTE.blackSteel() : M({ color: bandColor, roughness: 0.44, metalness: 0.68 })
    );
    group.add(band);
  }
  finishMesh(group);
  return {
    mesh: group,
    physics: { boxSize: [size, size, size] },
    defaults: {
      mass: 0.16,
      material: 'wood',
      scoreValue: 60,
      label: 'Toppled Toy Block!',
      soundMaterial: 'wood',
    },
  };
}

const FRUIT_COLORS = { orange: 0xf27d16, apple: 0xc92a2a, greenApple: 0x74b816, lemon: 0xf5d90a, lime: 0x65a30d, peach: 0xf9a66c };

/** Round fruit that rolls (orange, apple, lemon, ...). */
function fruit(opts) {
  const { kind = 'orange', color = null, radius = 0.039 } = opts;
  const col = color ?? FRUIT_COLORS[kind] ?? FRUIT_COLORS.orange;
  const group = new THREE.Group();
  const body = new THREE.Mesh(G.sphere(radius, 14, 12), M({ color: col, roughness: 0.38 }));
  if (kind === 'lemon' || kind === 'lime') body.scale.set(1, 0.86, 0.86);
  group.add(body);
  if (kind === 'apple' || kind === 'greenApple' || kind === 'peach') {
    const stem = new THREE.Mesh(G.cyl(0.003, 0.003, radius * 0.45, 6), M({ color: 0x5b3a1e, roughness: 0.8 }));
    stem.position.y = radius * 1.05;
    group.add(stem);
  }
  finishMesh(group);
  return {
    mesh: group,
    physics: { sphereRadius: radius },
    defaults: {
      mass: 0.16,
      material: 'rubber',
      linearDamping: 0.08,
      angularDamping: 0.12,
      scoreValue: 50,
      label: `Sent ${kind[0].toUpperCase()}${kind.slice(1)} Rolling!`,
      soundMaterial: 'plastic',
    },
  };
}

/** Ceramic dinner plate. */
function plate(opts) {
  const { color = 0xf4f1ea, rimColor = null, radius = 0.13, scale = 1 } = opts;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(G.cyl(radius, radius * 0.8, 0.02, 20), M({ color, roughness: 0.3 })));
  if (rimColor != null) {
    const rim = new THREE.Mesh(G.torus(radius * 0.96, 0.004, 6, 24), M({ color: rimColor, roughness: 0.3 }));
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 0.01;
    group.add(rim);
  }
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop: radius + 0.005, radiusBottom: radius * 0.81, height: 0.022, segments: 14 }, scale) },
    defaults: {
      mass: 0.3,
      material: 'glass',
      scoreValue: 70,
      label: 'Plate Sent Sliding!',
      soundMaterial: 'ceramic',
      fragile: true,
      breakBonus: 70,
      breakLabel: 'Smashed Ceramic Plate!',
      breakEffect: 'screws',
      breakColor: color,
    },
  };
}

/** Open bowl (fruit / snack / key bowl). */
function bowl(opts) {
  const { color = 0xe6dfd1, innerColor = null, radiusTop = 0.16, radiusBottom = 0.09, height = 0.078, scale = 1 } = opts;
  const group = new THREE.Group();
  const mat = M({ color, roughness: 0.32, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(G.cyl(radiusTop, radiusBottom, height, 20, true), mat));
  const base = new THREE.Mesh(G.circle(radiusBottom, 20), M({ color: innerColor ?? color, roughness: 0.32, side: THREE.DoubleSide }));
  base.rotation.x = -Math.PI * 0.5;
  base.position.y = -height * 0.5 + 0.004;
  group.add(base);
  finishMesh(group, scale);
  return {
    mesh: group,
    physics: { cylinder: scaledCylinder({ radiusTop, radiusBottom, height, segments: 14 }, scale) },
    defaults: {
      mass: 0.5,
      material: 'glass',
      scoreValue: 85,
      label: 'Sent Bowl Sliding!',
      soundMaterial: 'ceramic',
      fragile: true,
      breakBonus: 80,
      breakLabel: 'Shattered Ceramic Bowl!',
      breakEffect: 'screws',
      breakColor: color,
    },
  };
}

function guitar({
  color = 0xd69648,
  style = 'acoustic',
  scale: k = 1,
} = {}) {
  const isElec = style === 'electric';
  const totalH = 0.96 * k;
  const halfH = totalH * 0.5;
  const g = new THREE.Group();

  const bodyMat = sharedStandardMaterial({
    color,
    roughness: isElec ? 0.22 : 0.42,
    metalness: isElec ? 0.14 : 0.04,
  });
  const sideMat = sharedStandardMaterial({
    color: isElec ? color : 0x7c4a24,
    roughness: 0.5,
  });
  const neckMat = sharedStandardMaterial({ color: 0x3b2618, roughness: 0.65 });
  const darkMat = sharedStandardMaterial({ color: 0x181a1f, roughness: 0.55 });
  const metalMat = sharedStandardMaterial({ color: 0xd4d8e0, roughness: 0.25, metalness: 0.85 });

  // Little black A-frame stand feet so it rests upright cleanly on the floor
  const standBase = new THREE.Mesh(G.box(0.26 * k, 0.025 * k, 0.22 * k), darkMat);
  standBase.position.set(0, -halfH + 0.0125 * k, 0);
  g.add(standBase);

  const depth = (isElec ? 0.045 : 0.095) * k;
  // Lower bout
  const lower = new THREE.Mesh(G.cyl(0.165 * k, 0.165 * k, depth, 16), bodyMat);
  lower.rotation.x = Math.PI * 0.5;
  lower.position.set(0, -halfH + 0.21 * k, 0);
  // Upper bout
  const upper = new THREE.Mesh(G.cyl(0.125 * k, 0.125 * k, depth, 16), bodyMat);
  upper.rotation.x = Math.PI * 0.5;
  upper.position.set(0, -halfH + 0.38 * k, 0);
  // Waist bridge
  const waist = new THREE.Mesh(G.box(0.21 * k, 0.16 * k, depth * 0.96), sideMat);
  waist.position.set(0, -halfH + 0.3 * k, 0);
  g.add(lower, upper, waist);

  if (isElec) {
    const guard = new THREE.Mesh(
      G.box(0.14 * k, 0.2 * k, 0.008 * k),
      sharedStandardMaterial({ color: 0xf4f4f0, roughness: 0.35 })
    );
    guard.position.set(0.03 * k, -halfH + 0.29 * k, depth * 0.5 + 0.004 * k);
    g.add(guard);
  } else {
    // Soundhole
    const hole = new THREE.Mesh(G.circle(0.048 * k, 16), darkMat);
    hole.position.set(0, -halfH + 0.32 * k, depth * 0.5 + 0.002 * k);
    g.add(hole);
  }

  // Bridge
  const bridge = new THREE.Mesh(G.box(0.1 * k, 0.024 * k, 0.014 * k), darkMat);
  bridge.position.set(0, -halfH + 0.19 * k, depth * 0.5 + 0.007 * k);
  g.add(bridge);

  // Neck & fretboard
  const neck = new THREE.Mesh(G.box(0.048 * k, 0.42 * k, 0.026 * k), neckMat);
  neck.position.set(0, -halfH + 0.65 * k, depth * 0.12);
  // Headstock
  const head = new THREE.Mesh(G.box(0.072 * k, 0.12 * k, 0.022 * k), sideMat);
  head.position.set(0, -halfH + 0.9 * k, depth * 0.12);
  g.add(neck, head);

  // Tuning pegs (3 per side)
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const peg = new THREE.Mesh(G.cyl(0.007 * k, 0.007 * k, 0.026 * k, 6), metalMat);
      peg.rotation.z = Math.PI * 0.5;
      peg.position.set(sx * 0.044 * k, -halfH + (0.865 + i * 0.032) * k, depth * 0.12);
      g.add(peg);
    }
  }

  // Subtle strings band
  const strings = new THREE.Mesh(
    G.box(0.032 * k, 0.68 * k, 0.003 * k),
    metalMat
  );
  strings.position.set(0, -halfH + 0.54 * k, depth * 0.5 + 0.003 * k);
  g.add(strings);

  enableSmartShadows(g);
  return {
    mesh: g,
    physics: { boxSize: [0.33 * k, totalH, 0.22 * k] },
    halfHeight: halfH,
    defaults: {
      mass: 1.15 * k,
      material: 'wood',
      scoreValue: 120,
      label: isElec ? 'Electric Guitar Toppled! Power Chord!' : 'Acoustic Guitar Knocked Over! Twang!',
      soundMaterial: 'wood',
    },
  };
}

/** Cached 3D five-pointed Christmas star topper geometry. */
function cachedStarGeo(outerR, innerR, depth) {
  const key = `xmasStar|${outerR.toFixed(4)}|${innerR.toFixed(4)}|${depth.toFixed(4)}`;
  return cachedGeo(key, () => {
    const shape = new THREE.Shape();
    const pts = 5;
    for (let i = 0; i < pts * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / pts + Math.PI * 0.5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.28,
      bevelSize: outerR * 0.08,
      bevelSegments: 1,
    });
    geo.center();
    return geo;
  });
}

/**
 * Festive decorated Christmas tree (full-sized ~1.72m at scale = 1; scale down for a tabletop tree).
 * Features layered spruce boughs, skirt & cross stand, gold garland, glossy baubles, twinkling
 * emissive fairy lights (zero realtime lights), a 3D golden star topper, and mini wrapped gifts.
 * Toppling hard scatters/hides ornaments and unplugs the fairy lights (restored on reset).
 */
function christmasTree({
  scale: k = 1,
  color = 0x1a5632,
  skirtColor = 0xa61c24,
  starColor = 0xffd54f,
  lit = true,
  snowy = false,
  gifts = true,
  seed = 1225,
} = {}) {
  const g = new THREE.Group();
  const totalH = 1.72 * k;
  const halfH = totalH * 0.5;
  const rand = createSeededRandom(seed);

  // Derive 3 subtle spruce shades from the base color so editor color overrides tint naturally
  const baseCol = new THREE.Color(color);
  const foliageMats = [0, 1, 2].map((idx) => {
    const c = baseCol.clone();
    c.offsetHSL((idx - 1) * 0.012, (idx - 1) * 0.03, (idx - 1) * 0.035);
    return M({ color: c.getHex(), roughness: 0.84, metalness: 0.02 });
  });
  const snowMat = snowy ? M({ color: 0xf4f7fb, roughness: 0.9, metalness: 0.02 }) : null;

  // 1. Plush festive tree skirt + trim ring + dark metal cross stand + bark trunk
  const skirtMat = M({ color: skirtColor, roughness: 0.88, metalness: 0.02 });
  const trimMat = M({ color: 0xf3e8d2, roughness: 0.78 });
  const barkMat = M({ color: 0x4e3524, roughness: 0.92 });
  const goldMat = M({ color: 0xe6b84c, roughness: 0.28, metalness: 0.82 });

  const skirt = new THREE.Mesh(G.cyl(0.42 * k, 0.48 * k, 0.022 * k, 18), skirtMat);
  skirt.position.y = -halfH + 0.011 * k;
  const skirtTrim = new THREE.Mesh(G.torus(0.45 * k, 0.012 * k, 6, 20), trimMat);
  skirtTrim.rotation.x = Math.PI * 0.5;
  skirtTrim.position.y = -halfH + 0.014 * k;

  const standA = new THREE.Mesh(G.box(0.44 * k, 0.036 * k, 0.052 * k), PALETTE.blackSteel());
  standA.position.y = -halfH + 0.038 * k;
  const standB = new THREE.Mesh(G.box(0.44 * k, 0.036 * k, 0.052 * k), PALETTE.blackSteel());
  standB.rotation.y = Math.PI * 0.5;
  standB.position.y = -halfH + 0.038 * k;

  const trunk = new THREE.Mesh(G.cyl(0.052 * k, 0.068 * k, 0.34 * k, 10), barkMat);
  trunk.position.y = -halfH + 0.19 * k;
  g.add(skirt, skirtTrim, standA, standB, trunk);

  // 2. Five overlapping evergreen bough tiers
  const tiers = [
    { r: 0.50 * k, h: 0.52 * k, y: -halfH + 0.50 * k, baubles: 6 },
    { r: 0.42 * k, h: 0.48 * k, y: -halfH + 0.76 * k, baubles: 5 },
    { r: 0.34 * k, h: 0.44 * k, y: -halfH + 1.00 * k, baubles: 5 },
    { r: 0.25 * k, h: 0.38 * k, y: -halfH + 1.22 * k, baubles: 4 },
    { r: 0.16 * k, h: 0.32 * k, y: -halfH + 1.42 * k, baubles: 2 },
  ];

  const baubleColors = [0xd92638, 0xf4c430, 0x2563eb, 0xe2e8f0, 0xc026d3, 0xf97316];
  const baubleMats = baubleColors.map((c) => M({ color: c, roughness: 0.18, metalness: 0.58 }));
  const baubleGeo = G.sphere(0.032 * k, 10, 8);
  const capGeo = G.cyl(0.008 * k, 0.009 * k, 0.012 * k, 6);

  const ornaments = [];
  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    const cone = new THREE.Mesh(G.cone(t.r, t.h, 9), foliageMats[ti % foliageMats.length]);
    cone.position.y = t.y;
    cone.rotation.y = ti * 0.55;
    g.add(cone);

    if (snowy) {
      const frost = new THREE.Mesh(G.cone(t.r * 0.58, t.h * 0.34, 9), snowMat);
      frost.position.y = t.y + t.h * 0.34;
      frost.rotation.y = ti * 0.55;
      g.add(frost);
    }

    // Draped golden bead garland on lower 4 tiers
    if (ti < 4) {
      const garlandR = t.r * 0.65 + 0.008 * k;
      const garland = new THREE.Mesh(G.torus(garlandR, 0.011 * k, 6, 18), goldMat);
      garland.position.y = t.y - t.h * 0.14;
      garland.rotation.set(Math.PI * 0.5 + (ti % 2 === 0 ? 0.11 : -0.11), 0, ti * 0.6);
      g.add(garland);
    }

    // Glossy hanging baubles around the tier slope
    for (let bi = 0; bi < t.baubles; bi++) {
      const ang = (bi / t.baubles) * Math.PI * 2 + ti * 0.75 + (rand() - 0.5) * 0.25;
      const frac = 0.2 + rand() * 0.42; // 0 = base of tier, 1 = tip of tier
      const rOut = t.r * (1 - frac) + 0.018 * k;
      const by = t.y - t.h * 0.5 + frac * t.h;

      const orb = new THREE.Group();
      orb.position.set(Math.cos(ang) * rOut, by, Math.sin(ang) * rOut);
      const ball = new THREE.Mesh(baubleGeo, baubleMats[(ti * 3 + bi) % baubleMats.length]);
      const cap = new THREE.Mesh(capGeo, goldMat);
      cap.position.y = 0.032 * k;
      orb.add(ball, cap);
      g.add(orb);
      ornaments.push(orb);
    }
  }

  // 3. Twinkling emissive fairy lights spiraling up the boughs (zero realtime lights)
  const lightBulbGeo = G.sphere(0.014 * k, 8, 6);
  const lightMats = [
    glow(0xffe484, 1.8, { roughness: 0.25 }),
    glow(0xffb703, 1.7, { roughness: 0.25 }),
    glow(0xff5a5f, 1.5, { roughness: 0.25 }),
    glow(0xfff3c4, 1.9, { roughness: 0.25 }),
  ];
  const fairyLights = [];
  if (lit) {
    const bulbCount = 24;
    for (let i = 0; i < bulbCount; i++) {
      const u = (i + 0.5) / bulbCount; // 0 (bottom) .. 1 (top)
      const ang = u * Math.PI * 8.5 + 0.4;
      const ly = -halfH + (0.32 + u * 1.18) * k;
      const coneRadius = (0.48 * (1 - u * 0.82) + 0.015) * k;
      const bulb = new THREE.Mesh(lightBulbGeo, lightMats[i % lightMats.length]);
      bulb.position.set(Math.cos(ang) * coneRadius, ly, Math.sin(ang) * coneRadius);
      bulb.userData.noShadow = true;
      bulb.userData.phase = i * 0.9;
      g.add(bulb);
      fairyLights.push(bulb);
    }
  }

  // 4. Glowing 3D five-pointed golden star topper
  const starCol = new THREE.Color(starColor).getHex();
  const starMat = M({
    color: starCol,
    emissive: starCol,
    emissiveIntensity: lit ? 0.85 : 0.15,
    metalness: 0.72,
    roughness: 0.22,
  });
  const star = new THREE.Mesh(cachedStarGeo(0.115 * k, 0.048 * k, 0.026 * k), starMat);
  star.position.y = -halfH + 1.625 * k;
  g.add(star);

  // 5. Two mini wrapped gift boxes tucked on the tree skirt
  if (gifts) {
    const giftDefs = [
      { pos: [0.27 * k, -halfH + 0.075 * k, 0.16 * k], size: [0.14 * k, 0.11 * k, 0.13 * k], rotY: 0.35, box: 0xc81d25, rib: 0xf4c430 },
      { pos: [-0.24 * k, -halfH + 0.068 * k, 0.21 * k], size: [0.12 * k, 0.095 * k, 0.12 * k], rotY: -0.48, box: 0x0f766e, rib: 0xf8fafc },
    ];
    for (const gd of giftDefs) {
      const boxGroup = new THREE.Group();
      boxGroup.position.set(...gd.pos);
      boxGroup.rotation.y = gd.rotY;
      const [bw, bh, bd] = gd.size;
      const ribMat = M({ color: gd.rib, roughness: 0.35, metalness: 0.45 });
      boxGroup.add(
        new THREE.Mesh(G.box(bw, bh, bd), M({ color: gd.box, roughness: 0.62 })),
        new THREE.Mesh(G.box(bw + 0.004 * k, bh + 0.004 * k, 0.018 * k), ribMat),
        new THREE.Mesh(G.box(0.018 * k, bh + 0.004 * k, bd + 0.004 * k), ribMat)
      );
      g.add(boxGroup);
    }
  }

  enableSmartShadows(g);

  const setIntact = (intact) => {
    for (let i = 0; i < ornaments.length; i++) {
      // On break, ~60% of the baubles pop off as if shattered across the floor
      ornaments[i].visible = intact || i % 3 === 0;
    }
    for (const bulb of fairyLights) {
      bulb.visible = intact;
    }
  };

  return {
    mesh: g,
    physics: {
      cylinder: { radiusTop: 0.12 * k, radiusBottom: 0.44 * k, height: totalH, segments: 10 },
    },
    halfHeight: halfH,
    defaults: {
      mass: 2.2 * k,
      material: 'wood',
      scoreValue: 250,
      label: 'Timber! Toppled the Christmas Tree!',
      soundMaterial: 'glass',
      fragile: true,
      breakBonus: 180,
      breakLabel: 'Christmas Ornaments Shattered Everywhere!',
      breakEffect: 'sparks',
      breakColor: 0xf4c430,
      onBreak: () => setIntact(false),
      onUpdate: fairyLights.length
        ? (_dt, elapsed, rec) => {
            if (rec.broken) return;
            for (let i = 0; i < fairyLights.length; i++) {
              const bulb = fairyLights[i];
              const pulse = 0.72 + 0.38 * Math.sin(elapsed * 3.4 + bulb.userData.phase);
              bulb.scale.setScalar(pulse);
            }
          }
        : null,
    },
    parts: { star, ornaments, fairyLights },
    onReset: () => setIntact(true),
  };
}

// ─── Registry ────────────────────────────────────────────────────────────────

export const PROP_TYPES = {
  mug,
  can,
  sprayCan,
  paintCan,
  bottle,
  jug,
  jar,
  penCup,
  book,
  bookStack,
  pottedPlant,
  cardboardBox,
  storageBin,
  partsOrganizer,
  keyboard,
  mouse,
  externalDrive,
  gameConsole,
  gameCase,
  tapeRoll,
  bubbleWrap,
  filamentSpool,
  toyBlock,
  fruit,
  plate,
  bowl,
  guitar,
  christmasTree,
};

/**
 * Registers (or replaces) a prop type so `spawnProps` can build it from plain data.
 * `factory(opts, ctx)` must return `{ mesh, physics, defaults? , halfHeight?, parts?, onReset? }`.
 */
export function registerPropType(name, factory) {
  if (typeof name !== 'string' || !name) {
    throw new Error('registerPropType: name must be a non-empty string');
  }
  if (typeof factory !== 'function') {
    throw new Error(`registerPropType("${name}"): factory must be a function`);
  }
  PROP_TYPES[name] = factory;
  return factory;
}

export function getPropType(name) {
  return Object.prototype.hasOwnProperty.call(PROP_TYPES, name) ? PROP_TYPES[name] : null;
}

export function listPropTypes() {
  return Object.keys(PROP_TYPES);
}

/** Shared geometry helpers for custom factories (all results are cached & shared). */
export const sharedGeometry = G;
