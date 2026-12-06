import * as THREE from 'three';
import { enableSmartShadows, parseColor } from '../../core/gfxUtils.js';
import {
  sharedGeometry as G,
  sharedStandardMaterial,
} from '../props/PropLibrary.js';

export const SWIVEL_CHAIR_SEAT_H = 0.46;

/**
 * Reusable 5-star caster swivel office/gaming chair prefab with climbable seat
 * collider and optional swipe-to-spin interaction.
 *
 * Uses shared geometries & materials so large fleets of office chairs batch
 * cleanly in MeshBatcher and only evict individually while actively spinning.
 */
export function createSwivelChair(
  registry,
  {
    id = 'swivel_chair',
    pos = [0, 0, 0],
    rotY = 0,
    accentColor = 0x3b4452,
    bodyColor = 0x2b303a,
    metalColor = 0x353b45,
    spinnable = true,
    prompt = 'Spin Swivel Chair!',
    scoreValue = 50,
    scoreLabel = 'Spun Swivel Chair!',
    category = 'desk',
    tag = 'block:swivel_chair',
    parent = null,
  } = {}
) {
  const [x, baseY, z] = pos;
  const targetParent = parent || registry.scene;

  const metalMat = sharedStandardMaterial({
    color: parseColor(metalColor, 0x353b45),
    roughness: 0.42,
    metalness: 0.55,
  });
  const bodyMat = sharedStandardMaterial({
    color: parseColor(bodyColor, 0x2b303a),
    roughness: 0.62,
    metalness: 0.06,
  });
  const accentMat = sharedStandardMaterial({
    color: parseColor(accentColor, 0x3b4452),
    roughness: 0.52,
    metalness: 0.05,
  });

  const root = new THREE.Group();
  root.name = `swivel_chair_${id}`;
  root.position.set(x, baseY, z);

  // 5-star wheeled base & gas piston (stationary)
  const chairBase = new THREE.Group();
  const piston = new THREE.Mesh(G.cyl(0.028, 0.032, 0.36, 10), metalMat);
  piston.position.y = 0.22;
  chairBase.add(piston);

  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(G.box(0.04, 0.03, 0.27), metalMat);
    leg.position.set(Math.sin(ang) * 0.135, 0.06, Math.cos(ang) * 0.135);
    leg.rotation.y = ang;
    chairBase.add(leg);
  }
  root.add(chairBase);

  // Upper swivel assembly (seat, bolsters, backrest, wings, armrests)
  const chairUpper = new THREE.Group();
  chairUpper.position.y = SWIVEL_CHAIR_SEAT_H;
  let chairYaw = rotY;
  let chairSpinVel = 0;
  let chairScored = false;
  chairUpper.rotation.y = chairYaw;

  const seatCushion = new THREE.Mesh(G.box(0.46, 0.075, 0.46), bodyMat);
  seatCushion.position.y = -0.035;

  const seatBolsterL = new THREE.Mesh(G.box(0.065, 0.085, 0.44), accentMat);
  seatBolsterL.position.set(-0.2, -0.025, 0);
  const seatBolsterR = new THREE.Mesh(G.box(0.065, 0.085, 0.44), accentMat);
  seatBolsterR.position.set(0.2, -0.025, 0);

  const backCenter = new THREE.Mesh(G.box(0.34, 0.62, 0.065), accentMat);
  backCenter.position.set(0, 0.31, -0.21);

  const backWingL = new THREE.Mesh(G.box(0.07, 0.56, 0.085), bodyMat);
  backWingL.position.set(-0.19, 0.3, -0.19);
  const backWingR = new THREE.Mesh(G.box(0.07, 0.56, 0.085), bodyMat);
  backWingR.position.set(0.19, 0.3, -0.19);

  const armL = new THREE.Mesh(G.box(0.05, 0.035, 0.28), bodyMat);
  armL.position.set(-0.24, 0.16, -0.02);
  const armR = new THREE.Mesh(G.box(0.05, 0.035, 0.28), bodyMat);
  armR.position.set(0.24, 0.16, -0.02);

  chairUpper.add(
    seatCushion,
    seatBolsterL,
    seatBolsterR,
    backCenter,
    backWingL,
    backWingR,
    armL,
    armR
  );
  root.add(chairUpper);

  enableSmartShadows(root, true, true);
  targetParent.add(root);

  // Climbable seat collider
  registry.addStaticBox({
    size: [0.48, 0.08, 0.48],
    pos: [x, baseY + SWIVEL_CHAIR_SEAT_H - 0.04, z],
    material: registry.materials.plastic,
    climbable: true,
    tag,
  });

  if (spinnable) {
    const worldPos = { x, y: baseY + SWIVEL_CHAIR_SEAT_H + 0.04, z };

    registry.registerInteractable({
      id,
      type: 'swipeable',
      radius: 0.85,
      prompt,
      getWorldPos: (out = new THREE.Vector3()) => out.set(worldPos.x, worldPos.y, worldPos.z),
      canInteract: () => true,
      onInteract: () => {
        chairSpinVel += 12.0;
        registry.events.emit('impact:sound', {
          material: 'plastic',
          intensity: 0.55,
          worldPos,
        });
        if (!chairScored) {
          chairScored = true;
          registry.events.emit('chaos:score', {
            points: scoreValue,
            label: scoreLabel,
            category,
            worldPos,
            itemId: id,
          });
        }
      },
      onReset: () => {
        chairYaw = rotY;
        chairSpinVel = 0;
        chairScored = false;
        chairUpper.rotation.y = chairYaw;
      },
    });

    registry.registerUpdatable((dt) => {
      if (Math.abs(chairSpinVel) > 0.02) {
        chairYaw += chairSpinVel * dt;
        chairSpinVel *= Math.exp(-2.4 * dt);
        chairUpper.rotation.y = chairYaw;
      }
    });
  }

  return { mesh: root, upper: chairUpper };
}
