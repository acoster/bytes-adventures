import * as THREE from 'three';
import { enableSmartShadows } from '../../core/gfxUtils.js';

/**
 * Reusable Animated Glowing Lava Lamp (~0.42m tall, base radius 0.095m).
 * Shared across Basement Workshop and Zimmer 03 in the Ground-Floor Flat.
 * Uses pure emissive MeshStandardMaterial (zero transmission FBO pass, zero extra PointLight).
 */
export function createLavaLampProp(
  registry,
  {
    id,
    pos,
    waxHex = 0xff5522,
    liquidHex = 0x3b1228,
    metalHex = 0xc8cfd8,
    metalRoughness = 0.26,
    plugDirZ = 1,
    category = 'lava_lamp',
    scoreValue = 180,
    breakBonus = 140,
    label = 'Groovy Lava Lamp Toppled!',
    breakLabel = 'Lava Lamp Meltdown!',
  }
) {
  const group = new THREE.Group();
  group.name = id;

  const metalMat = new THREE.MeshStandardMaterial({
    color: metalHex,
    metalness: 0.82,
    roughness: metalRoughness,
  });
  const rubberFootMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.88,
    metalness: 0.05,
  });

  const foot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.095, 0.012, 20),
    rubberFootMat
  );
  foot.position.y = -0.204;
  group.add(foot);

  const lowerCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.094, 0.086, 22),
    metalMat
  );
  lowerCone.position.y = -0.155;
  group.add(lowerCone);

  const neckRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.053, 0.0045, 8, 22),
    new THREE.MeshStandardMaterial({
      color: 0x22262e,
      metalness: 0.65,
      roughness: 0.35,
    })
  );
  neckRing.rotation.x = Math.PI * 0.5;
  neckRing.position.y = -0.112;
  group.add(neckRing);

  const upperCradle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.052, 0.058, 22),
    metalMat
  );
  upperCradle.position.y = -0.083;
  group.add(upperCradle);

  const cordBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.011, 0.024, 8),
    rubberFootMat
  );
  cordBoot.rotation.x = Math.PI * 0.5;
  cordBoot.position.set(0, -0.185, plugDirZ * 0.088);
  group.add(cordBoot);

  const glassMat = new THREE.MeshStandardMaterial({
    color: liquidHex,
    emissive: waxHex,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.34,
    roughness: 0.14,
    metalness: 0.06,
    depthWrite: false,
  });
  const glassBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.081, 0.192, 22, 1, false),
    glassMat
  );
  glassBody.position.y = 0.042;
  glassBody.userData.noShadow = true;
  group.add(glassBody);

  const coilMat = new THREE.MeshStandardMaterial({
    color: waxHex,
    emissive: waxHex,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  });
  const coilDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.072, 0.012, 18),
    coilMat
  );
  coilDisc.position.y = -0.046;
  group.add(coilDisc);

  const capCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.053, 0.066, 22),
    metalMat
  );
  capCone.position.y = 0.171;
  group.add(capCone);

  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    metalMat
  );
  capDome.scale.set(1, 0.22, 1);
  capDome.position.y = 0.203;
  group.add(capDome);

  const waxMat = new THREE.MeshStandardMaterial({
    color: waxHex,
    emissive: waxHex,
    emissiveIntensity: 1.45,
    roughness: 0.24,
    metalness: 0.06,
  });
  const blobGeo = new THREE.SphereGeometry(1, 14, 12);
  const blobs = [];
  const blobConfigs = [
    { r: 0.025, speed: 0.42, phase: 0.15, wander: 0.016, angle: 0.3 },
    { r: 0.021, speed: 0.57, phase: 1.55, wander: 0.019, angle: 1.8 },
    { r: 0.018, speed: 0.71, phase: 2.95, wander: 0.021, angle: 3.1 },
    { r: 0.016, speed: 0.49, phase: 4.25, wander: 0.015, angle: 4.5 },
    { r: 0.023, speed: 0.36, phase: 5.4, wander: 0.012, angle: 5.7 },
  ];

  for (let i = 0; i < blobConfigs.length; i++) {
    const cfg = blobConfigs[i];
    const mesh = new THREE.Mesh(blobGeo, waxMat);
    mesh.scale.setScalar(cfg.r);
    mesh.position.set(0, -0.02 + i * 0.028, 0);
    mesh.userData.noShadow = true;
    group.add(mesh);
    blobs.push({ mesh, ...cfg });
  }

  const brokenGroup = new THREE.Group();
  brokenGroup.visible = false;
  const crackMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
  });
  for (let c = 0; c < 4; c++) {
    const shardLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.095, 0.004),
      crackMat
    );
    const a = (c / 4) * Math.PI * 2 + 0.4;
    shardLine.position.set(Math.cos(a) * 0.068, 0.03 + (c % 2) * 0.02, Math.sin(a) * 0.068);
    shardLine.rotation.set(0.18 * (c - 1.5), a, 0.32 * (c % 2 ? 1 : -1));
    brokenGroup.add(shardLine);
  }
  const spilledGooMat = new THREE.MeshStandardMaterial({
    color: waxHex,
    emissive: waxHex,
    emissiveIntensity: 0.65,
    roughness: 0.22,
  });
  const oozeMain = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), spilledGooMat);
  oozeMain.scale.set(1.35, 0.45, 1.15);
  oozeMain.position.set(0.065, 0.01, 0.03);
  brokenGroup.add(oozeMain);
  const oozeDrop = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), spilledGooMat);
  oozeDrop.scale.set(1.1, 0.55, 1.2);
  oozeDrop.position.set(-0.055, -0.02, -0.045);
  brokenGroup.add(oozeDrop);
  group.add(brokenGroup);

  enableSmartShadows(group, true, true);
  glassBody.castShadow = false;

  const state = {
    powered: true,
    broken: false,
    simTime: Math.random() * 12,
    heatFactor: 1.0,
  };

  const applyVisualState = () => {
    if (state.broken) {
      brokenGroup.visible = true;
      glassMat.opacity = 0.58;
      glassMat.emissiveIntensity = state.powered ? 0.12 : 0.02;
      waxMat.emissiveIntensity = state.powered ? 0.45 : 0.05;
      coilMat.emissiveIntensity = state.powered ? 0.35 : 0.02;
    } else if (!state.powered) {
      brokenGroup.visible = false;
      glassMat.opacity = 0.32;
      glassMat.emissiveIntensity = 0.02;
      waxMat.emissiveIntensity = 0.08;
      coilMat.emissiveIntensity = 0.04;
    } else {
      brokenGroup.visible = false;
      glassMat.opacity = 0.34;
      glassMat.emissiveIntensity = 0.34;
      waxMat.emissiveIntensity = 1.45;
      coilMat.emissiveIntensity = 1.8;
    }
  };

  const propRecord = registry.addDynamicProp({
    id,
    mesh: group,
    cylinder: {
      radiusTop: 0.06,
      radiusBottom: 0.095,
      height: 0.42,
      segments: 12,
    },
    mass: 0.9,
    pos,
    material: registry.materials.glass,
    category,
    scoreValue,
    label,
    fragile: true,
    breakBonus,
    breakLabel,
    breakEffect: 'lava_goo',
    breakColor: waxHex,
    soundMaterial: 'glass',
    onBreak: () => {
      state.broken = true;
      applyVisualState();
    },
  });

  registry.registerDevice(id, {
    setPowered(powered) {
      state.powered = Boolean(powered);
      applyVisualState();
    },
  });

  const localAnchorOffset = new THREE.Vector3(0, -0.185, plugDirZ * 0.092);
  const liveAnchor = new THREE.Vector3(pos[0], pos[1], pos[2]).add(localAnchorOffset);
  const _tmpOffset = new THREE.Vector3();

  registry.registerUpdatable((dt) => {
    _tmpOffset.copy(localAnchorOffset).applyQuaternion(group.quaternion);
    liveAnchor.copy(group.position).add(_tmpOffset);

    const activeFlow = state.powered && !state.broken;
    const targetHeat = activeFlow ? 1.0 : 0.0;
    state.heatFactor += (targetHeat - state.heatFactor) * Math.min(1, dt * 2.4);

    if (activeFlow) {
      state.simTime += dt;
    }

    const minY = -0.034;
    const maxY = 0.114;

    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      const wave = Math.sin(state.simTime * b.speed + b.phase);
      const bob = Math.sin(state.simTime * (b.speed * 2.3) + b.phase * 1.7) * 0.06;
      const activeNorm = THREE.MathUtils.clamp((wave + 1) * 0.5 + bob, 0, 1);

      const settledNorm = 0.06 + i * 0.045;
      const u = THREE.MathUtils.lerp(settledNorm, activeNorm, state.heatFactor);
      const y = THREE.MathUtils.lerp(minY, maxY, u);

      const midFactor = Math.sin(u * Math.PI);
      const stretchY =
        1.0 + midFactor * 0.48 * state.heatFactor - (1 - state.heatFactor) * 0.18;
      const squashXZ = 1.0 / Math.sqrt(Math.max(0.65, stretchY));

      const maxAllowedR = THREE.MathUtils.lerp(0.046, 0.022, u);
      const wanderR = Math.min(b.wander, maxAllowedR) * (0.35 + 0.65 * state.heatFactor);
      const orbit = state.simTime * 0.45 + b.angle;

      b.mesh.position.set(
        Math.cos(orbit) * wanderR,
        y,
        Math.sin(orbit) * wanderR
      );
      b.mesh.scale.set(b.r * squashXZ, b.r * stretchY, b.r * squashXZ);
    }
  });

  registry.registerReset(() => {
    state.broken = false;
    state.powered = true;
    state.heatFactor = 1.0;
    applyVisualState();
    _tmpOffset.copy(localAnchorOffset).applyQuaternion(group.quaternion);
    liveAnchor.copy(group.position).add(_tmpOffset);
  });

  return { propRecord, liveAnchor };
}
