import * as THREE from 'three';
import { sharedGeometry as G } from '../props/PropLibrary.js';
import { createOfficeSignTexture } from '../office/OfficeTextures.js';

/**
 * Reusable wall/glass-mounted architectural room or directory sign plaque.
 */
export function createSignPlaque(
  registry,
  {
    title = 'Meeting Room',
    subtitle = '',
    pos = [0, 1.65, 0],
    rotY = 0,
    width = 0.72,
    height = 0.22,
    bg = '#ffffff',
    fg = '#202124',
    accent = '#4285f4',
    parent = null,
  } = {}
) {
  const tex = createOfficeSignTexture(title, { subtitle, bg, fg, accent });
  const mat = new THREE.MeshStandardMaterial({
    map: tex || null,
    color: tex ? 0xffffff : 0xf4f4f4,
    roughness: 0.35,
    metalness: 0.05,
  });
  const plaque = new THREE.Mesh(G.box(width, height, 0.02), mat);
  plaque.position.set(pos[0], pos[1], pos[2]);
  plaque.rotation.y = rotY;
  plaque.castShadow = false;
  plaque.receiveShadow = false;
  (parent || registry.scene).add(plaque);
  return { mesh: plaque };
}
