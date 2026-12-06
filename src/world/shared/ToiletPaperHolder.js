import * as THREE from 'three';
import { enableSmartShadows } from '../../core/gfxUtils.js';
import {
  sharedGeometry as G,
  sharedStandardMaterial,
} from '../props/PropLibrary.js';

/**
 * Reusable interactive wall-mounted Toilet Paper Holder prefab.
 * Swiping it shreds the roll, exposes the empty cardboard core, and reveals a
 * trailing ribbon + shredded paper pile on the floor (cleanly restored on reset).
 */
export function createToiletPaperHolder(
  registry,
  {
    id = 'unroll_tp',
    pos = [0, 0.64, 0],
    rotY = 0,
    pileOffset = [-0.02, -0.628, 0.49],
    prompt = 'Shred & Unroll Toilet Paper!',
    scoreValue = 150,
    scoreLabel = 'Shredded & Unrolled Toilet Paper!',
    category = 'bathroom',
    onUnroll = null,
    parent = null,
  } = {}
) {
  const targetParent = parent || registry.scene;

  const chromeMat = sharedStandardMaterial({
    color: 0xd0d6de,
    roughness: 0.24,
    metalness: 0.78,
  });
  const tpWhiteMat = sharedStandardMaterial({
    color: 0xf7f5f0,
    roughness: 0.88,
    metalness: 0.01,
  });
  const cardboardMat = sharedStandardMaterial({
    color: 0xb68d65,
    roughness: 0.86,
    metalness: 0.02,
  });

  const root = new THREE.Group();
  root.name = `tp_holder_${id}`;
  root.position.set(pos[0], pos[1], pos[2]);
  root.rotation.y = rotY;

  const wallMount = new THREE.Mesh(G.box(0.05, 0.05, 0.02), chromeMat);
  const holderArm = new THREE.Mesh(G.box(0.14, 0.016, 0.075), chromeMat);
  holderArm.position.set(0.04, 0, 0.035);

  const mountedFullRoll = new THREE.Mesh(G.cyl(0.055, 0.055, 0.11, 14), tpWhiteMat);
  mountedFullRoll.rotation.z = Math.PI * 0.5;
  mountedFullRoll.position.set(0.04, -0.01, 0.065);

  const mountedEmptyCore = new THREE.Mesh(G.cyl(0.021, 0.021, 0.112, 10), cardboardMat);
  mountedEmptyCore.rotation.z = Math.PI * 0.5;
  mountedEmptyCore.position.set(0.04, -0.01, 0.065);
  mountedEmptyCore.visible = false;

  root.add(wallMount, holderArm, mountedFullRoll, mountedEmptyCore);

  // Unrolled white paper pile + trailing ribbon on the floor (hidden until shredded)
  const unrolledPileGroup = new THREE.Group();
  unrolledPileGroup.position.set(pileOffset[0], pileOffset[1], pileOffset[2]);
  unrolledPileGroup.visible = false;

  const trailingStrip = new THREE.Mesh(G.box(0.11, 0.62, 0.006), tpWhiteMat);
  trailingStrip.position.set(0.04, 0.31, -0.44);
  trailingStrip.rotation.x = 0.25;
  unrolledPileGroup.add(trailingStrip);

  for (let s = 0; s < 14; s++) {
    const sheet = new THREE.Mesh(
      G.box(0.13, 0.012 + (s % 3) * 0.006, 0.16),
      tpWhiteMat
    );
    const a = s * 0.72;
    const rad = 0.05 + (s % 5) * 0.055;
    sheet.position.set(Math.cos(a) * rad, 0.01 + s * 0.005, Math.sin(a) * rad);
    sheet.rotation.set(((s % 3) - 1) * 0.12, a * 0.9, (((s + 1) % 3) - 1) * 0.14);
    unrolledPileGroup.add(sheet);
  }
  root.add(unrolledPileGroup);

  enableSmartShadows(root, true, true);
  targetParent.add(root);

  const tpHolderPos = new THREE.Vector3(pos[0], pos[1], pos[2]);
  let tpUnrolled = false;

  registry.registerInteractable({
    id,
    type: 'swipeable',
    radius: 1.2,
    prompt,
    getWorldPos: (out = new THREE.Vector3()) => out.copy(tpHolderPos),
    canInteract: () => !tpUnrolled,
    onInteract: () => {
      tpUnrolled = true;
      mountedFullRoll.visible = false;
      mountedEmptyCore.visible = true;
      unrolledPileGroup.visible = true;

      if (typeof onUnroll === 'function') {
        onUnroll();
      }

      const worldPos = { x: tpHolderPos.x, y: tpHolderPos.y, z: tpHolderPos.z };
      registry.events.emit('impact:sound', {
        material: 'cardboard',
        intensity: 0.7,
        worldPos,
      });
      registry.events.emit('chaos:score', {
        points: scoreValue,
        label: scoreLabel,
        category,
        worldPos,
        itemId: id,
      });
    },
    onReset: () => {
      tpUnrolled = false;
      mountedFullRoll.visible = true;
      mountedEmptyCore.visible = false;
      unrolledPileGroup.visible = false;
    },
  });

  return { mesh: root };
}
