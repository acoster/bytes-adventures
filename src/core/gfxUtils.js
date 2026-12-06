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

/**
 * Wraps a 2D canvas in a configured THREE.CanvasTexture.
 * Marks `shared = true` by default so cached procedural textures survive level switches.
 */
export function finalizeCanvasTexture(
  canvas,
  { srgb = true, repeat = null, anisotropy = 8, shared = true } = {}
) {
  if (!canvas) return null;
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
