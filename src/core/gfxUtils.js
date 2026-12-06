import * as THREE from 'three';
import { LOW_GFX } from './gfxQuality.js';

/**
 * Deterministic 32-bit LCG PRNG returning values in [0, 1).
 */
export function createSeededRandom(seed = 1337) {
  let s = seed >>> 0;
  return function rand() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Parses a color from hex string ("#ffaa00", "0xffaa00") or integer (0xffaa00).
 */
export function parseColor(value, fallback = 0xcccccc) {
  if (typeof value === 'number' && Number.isFinite(value)) return value >>> 0;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('#')) {
      const n = Number.parseInt(trimmed.slice(1), 16);
      if (!Number.isNaN(n)) return n >>> 0;
    } else if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) {
      const n = Number.parseInt(trimmed.slice(2), 16);
      if (!Number.isNaN(n)) return n >>> 0;
    }
  }
  return fallback;
}

/**
 * Safe HTML5 Canvas factory (returns null in headless Node environments without DOM).
 */
export function makeCanvas(width, height) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// One texture source per canvas: textures cut from the same canvas (for example the same
// surface at different repeats) then share a single GPU upload, because three.js uploads once
// per source and keeps repeat/offset as per-texture uniforms.
const _sourceByCanvas = new WeakMap();
const _graySourceByCanvas = new WeakMap();

/**
 * Copies the red channel of a greyscale canvas into one byte per pixel, flipped to match a
 * CanvasTexture's default flipY. Returns null if the canvas is not greyscale.
 */
function readGreyscale(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width: w, height: h } = canvas;
  const rgba = ctx?.getImageData?.(0, 0, w, h)?.data;
  if (!rgba || rgba.length < w * h * 4) return null;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const src = y * w * 4;
    const dst = (h - 1 - y) * w;
    for (let x = 0; x < w; x++) {
      const i = src + x * 4;
      const r = rgba[i];
      if (rgba[i + 3] !== 255 || Math.abs(r - rgba[i + 1]) > 1 || Math.abs(r - rgba[i + 2]) > 1) {
        return null;
      }
      out[dst + x] = r;
    }
  }
  return out;
}

/**
 * Wraps a 2D canvas in a configured THREE texture.
 * Marks `shared = true` by default so cached procedural textures survive level switches.
 *
 * Linear (`srgb: false`) canvases that are pure greyscale, such as bump maps, are uploaded as
 * a one-channel texture (a quarter of the GPU memory). Their pixels are read once here, so do
 * not draw on such a canvas afterwards; keep `srgb: true` (or pass `singleChannel: false`) for
 * canvases that are redrawn at runtime.
 */
export function finalizeCanvasTexture(
  canvas,
  { srgb = true, repeat = null, anisotropy = 8, shared = true, singleChannel = !srgb } = {}
) {
  if (!canvas) return null;
  let tex = null;
  if (singleChannel) {
    let source = _graySourceByCanvas.get(canvas);
    if (source === undefined) {
      const data = readGreyscale(canvas);
      source = data
        ? new THREE.DataTexture(data, canvas.width, canvas.height, THREE.RedFormat).source
        : null;
      _graySourceByCanvas.set(canvas, source);
    }
    if (source) {
      tex = new THREE.DataTexture(null, canvas.width, canvas.height, THREE.RedFormat);
      tex.source = source;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
    }
  }
  if (!tex) {
    tex = new THREE.CanvasTexture(canvas);
    const source = _sourceByCanvas.get(canvas);
    if (source) tex.source = source;
    else _sourceByCanvas.set(canvas, tex.source);
  }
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
  tex.anisotropy = LOW_GFX ? 1 : anisotropy;
  tex.userData.shared = Boolean(shared);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Enables shadow receiving & smart shadow casting on a hierarchy, automatically
 * skipping `castShadow` on tiny detail sub-meshes (< minCastRadius) to keep
 * shadow-map draw calls fast across desktop, console, and mobile GPUs.
 */
export function enableSmartShadows(
  root,
  cast = true,
  receive = true,
  minCastRadius = 0.085
) {
  if (!root) return root;
  root.traverse((child) => {
    if (child.isMesh && !child.userData.noShadow) {
      let shouldCast = cast;
      if (shouldCast && minCastRadius > 0 && child.geometry) {
        if (!child.geometry.boundingSphere) {
          child.geometry.computeBoundingSphere();
        }
        if (
          child.geometry.boundingSphere &&
          child.geometry.boundingSphere.radius < minCastRadius
        ) {
          shouldCast = false;
        }
      }
      child.castShadow = shouldCast;
      child.receiveShadow = receive;
    }
  });
  return root;
}

const TEXTURE_KEYS = [
  'map',
  'bumpMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'alphaMap',
  'emissiveMap',
  'aoMap',
];

function disposeMaterial(mat) {
  if (!mat || mat.userData?.shared) return;
  for (const key of TEXTURE_KEYS) {
    const tex = mat[key];
    if (tex && !tex.userData?.shared && typeof tex.dispose === 'function') {
      tex.dispose();
    }
  }
  if (typeof mat.dispose === 'function') {
    mat.dispose();
  }
}

/**
 * Recursively disposes geometries and non-shared materials/textures in an Object3D tree.
 */
export function disposeHierarchy(root) {
  if (!root || typeof root.traverse !== 'function') return;
  root.traverse((obj) => {
    if (obj.geometry && !obj.geometry.userData?.shared) {
      obj.geometry.dispose();
    }
    if (Array.isArray(obj.material)) {
      for (const m of obj.material) disposeMaterial(m);
    } else if (obj.material) {
      disposeMaterial(obj.material);
    }
  });
}
