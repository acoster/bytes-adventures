import * as THREE from 'three';
import {
  makeCanvas,
  finalizeCanvasTexture,
  enableSmartShadows,
} from '../../core/gfxUtils.js';

const ENDPOINT_DELTA_SQ = 0.002 * 0.002; // 0.002m rebuild threshold
const _braidTextureCache = new Map();

function toVec3(v, fallbackY = 0) {
  if (!v) return new THREE.Vector3(0, fallbackY, 0);
  if (v.isVector3) return v.clone();
  if (Array.isArray(v)) return new THREE.Vector3(v[0], v[1], v[2]);
  return new THREE.Vector3(v.x ?? 0, v.y ?? fallbackY, v.z ?? 0);
}

/**
 * Generates (and caches across level switches) a 64x64 procedural braided-cord sheath texture.
 * Marked `shared: true` so `WorldRegistry.clearLevel()` preserves cached textures cleanly.
 */
export function getBraidedCordTexture(
  baseHex = '#1e222a',
  accentHex = '#384152',
  repeatX = 25
) {
  const key = `${baseHex}|${accentHex}|${repeatX}`;
  if (_braidTextureCache.has(key)) {
    return _braidTextureCache.get(key);
  }

  const canvas = makeCanvas(64, 64);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  for (let i = -64; i < 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 64, 0);
    ctx.lineTo(i, 64);
    ctx.stroke();
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: [repeatX, 2],
    shared: true,
  });
  if (tex) {
    _braidTextureCache.set(key, tex);
  }
  return tex;
}

/**
 * Queries device plug anchor coordinates from flexible level zone anchor sources
 * (`{ getDevicePlugPos }`, `{ getAnchor }`, `{ anchors }`, arrays of zones, or fallback map).
 */
export function resolveAnchorFromSources(
  anchorSources,
  deviceId,
  fallbackMap = null
) {
  const queryOne = (src) => {
    if (!src) return null;
    if (typeof src.getDevicePlugPos === 'function') {
      const v = src.getDevicePlugPos(deviceId);
      if (v) return toVec3(v);
    }
    if (typeof src.getAnchor === 'function') {
      const v = src.getAnchor(deviceId);
      if (v) return toVec3(v);
    }
    if (src.anchors && src.anchors[deviceId]) {
      return toVec3(src.anchors[deviceId]);
    }
    if (src[deviceId] && (Array.isArray(src[deviceId]) || typeof src[deviceId].x === 'number')) {
      return toVec3(src[deviceId]);
    }
    return null;
  };

  if (Array.isArray(anchorSources)) {
    for (const src of anchorSources) {
      const found = queryOne(src);
      if (found) return found;
    }
  } else {
    const found = queryOne(anchorSources);
    if (found) return found;
  }

  if (fallbackMap && fallbackMap[deviceId]) {
    return toVec3(fallbackMap[deviceId]);
  }
  return null;
}

/**
 * Builds a 3D 6-way Surge-Protector Power Strip supporting both `'nema'` (US 5-15)
 * and `'type_j'` (Swiss SEV 1011) socket standards, with emissive rocker switch,
 * green surge indicator LED, and optional baseboard feeder cord.
 */
function buildPowerStripMesh(
  scene,
  { pos, rotY = 0, feedTarget = null, standard = 'nema' }
) {
  const isSwiss = standard === 'type_j';
  const group = new THREE.Group();
  group.position.set(pos[0], 0, pos[2]);
  group.rotation.y = rotY;

  const housingMat = new THREE.MeshStandardMaterial({
    color: isSwiss ? 0xe6e3da : 0xd8d5cc,
    roughness: isSwiss ? 0.42 : 0.46,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isSwiss ? 0x242830 : 0x252932,
    roughness: isSwiss ? 0.56 : 0.58,
    metalness: isSwiss ? 0.14 : 0.12,
  });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x0b0d10 });

  const length = isSwiss ? 0.44 : 0.42;
  const height = 0.038;
  const width = isSwiss ? 0.094 : 0.096;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(length, height, width),
    housingMat
  );
  body.position.y = height * 0.5 + 0.002;
  group.add(body);

  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(length + 0.008, 0.012, width + 0.008),
    trimMat
  );
  skirt.position.y = 0.007;
  group.add(skirt);

  // Emissive Red Rocker Switch + Green Surge LED (zero extra lights)
  const switchBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.008, 0.026),
    trimMat
  );
  switchBezel.position.set(-length * 0.5 + 0.036, height + 0.004, -0.01);
  group.add(switchBezel);

  const redLedMat = new THREE.MeshStandardMaterial({
    color: 0xff2c2c,
    emissive: 0xff1e1e,
    emissiveIntensity: 2.05,
    roughness: 0.24,
  });
  const rockerSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.011, 0.018),
    redLedMat
  );
  rockerSwitch.position.set(-length * 0.5 + 0.036, height + 0.007, -0.01);
  rockerSwitch.rotation.z = 0.12;
  rockerSwitch.userData.noShadow = true;
  group.add(rockerSwitch);

  const greenSurgeDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.006, 8),
    new THREE.MeshStandardMaterial({
      color: 0x22ee66,
      emissive: 0x22ee66,
      emissiveIntensity: 1.6,
    })
  );
  greenSurgeDot.position.set(
    -length * 0.5 + 0.036,
    height + 0.005,
    isSwiss ? 0.022 : 0.024
  );
  greenSurgeDot.userData.noShadow = true;
  group.add(greenSurgeDot);

  if (isSwiss) {
    const sockGeo = new THREE.BoxGeometry(0.046, 0.008, 0.056);
    const pinHoleGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 8);
    for (let i = 0; i < 6; i++) {
      const sx = -0.125 + i * 0.058;
      const sock = new THREE.Mesh(sockGeo, housingMat);
      sock.position.set(sx, height + 0.005, 0);
      group.add(sock);

      for (const [px, pz] of [
        [-0.009, -0.004],
        [0.0, 0.005],
        [0.009, -0.004],
      ]) {
        const hole = new THREE.Mesh(pinHoleGeo, slotMat);
        hole.position.set(sx + px, height + 0.0085, pz);
        hole.userData.noShadow = true;
        group.add(hole);
      }
    }
  } else {
    const sockGeo = new THREE.BoxGeometry(0.044, 0.008, 0.058);
    const bladeGeo = new THREE.BoxGeometry(0.0035, 0.003, 0.013);
    const groundGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 8);
    for (let i = 0; i < 6; i++) {
      const sx = -0.12 + i * 0.056;
      const sock = new THREE.Mesh(sockGeo, housingMat);
      sock.position.set(sx, height + 0.005, 0);
      group.add(sock);

      const leftBlade = new THREE.Mesh(bladeGeo, slotMat);
      leftBlade.position.set(sx - 0.008, height + 0.0085, -0.006);
      leftBlade.userData.noShadow = true;
      const rightBlade = new THREE.Mesh(bladeGeo, slotMat);
      rightBlade.position.set(sx + 0.008, height + 0.0085, -0.006);
      rightBlade.userData.noShadow = true;
      const groundHole = new THREE.Mesh(groundGeo, slotMat);
      groundHole.position.set(sx, height + 0.0085, 0.011);
      groundHole.userData.noShadow = true;
      group.add(leftBlade, rightBlade, groundHole);
    }
  }

  enableSmartShadows(group);
  scene.add(group);

  if (feedTarget) {
    const feedVec = toVec3(feedTarget);
    const worldStart = new THREE.Vector3(length * 0.5, 0.02, 0)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
      .add(new THREE.Vector3(pos[0], 0, pos[2]));
    const mid = worldStart.clone().lerp(feedVec, 0.5);
    mid.y = 0.017;
    const feedCurve = new THREE.CatmullRomCurve3([worldStart, mid, feedVec]);
    const feedTube = new THREE.Mesh(
      new THREE.TubeGeometry(feedCurve, 12, 0.0125, 7, false),
      trimMat
    );
    enableSmartShadows(feedTube);
    scene.add(feedTube);
    group.userData.feedTube = feedTube;
  }

  return group;
}

/**
 * Builds a 3D Wall / Backsplash / Countertop-Pillar / Floor-Pedestal Duplex Outlet
 * supporting both `'nema'` and `'type_j'` standards (local +Z faces outward from wall).
 */
function buildOutletMesh(
  scene,
  {
    pos,
    rotY = 0,
    standard = 'nema',
    isCounterPillar = false,
    isFloorPedestal = false,
  }
) {
  const isSwiss = standard === 'type_j';
  const isPillar = isCounterPillar || isFloorPedestal;

  const group = new THREE.Group();
  group.position.set(pos[0], pos[1], pos[2]);
  group.rotation.y = rotY;

  const plateMat = new THREE.MeshStandardMaterial({
    color: isPillar ? 0xc8cdd2 : isSwiss ? 0xebe7de : 0xe6e2d8,
    roughness: isPillar ? 0.28 : 0.42,
    metalness: isPillar ? 0.78 : 0.06,
  });
  const recMat = new THREE.MeshStandardMaterial({
    color: isSwiss ? 0xf4f1ea : 0xf3f0e8,
    roughness: 0.37,
  });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x0e1014 });

  if (isPillar) {
    const colH = isFloorPedestal ? pos[1] + 0.08 : 0.21;
    const colY = isFloorPedestal ? -pos[1] * 0.5 + 0.04 : -0.015;
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, colH, 0.078),
      plateMat
    );
    col.position.set(0, colY, -0.028);
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.012, 0.084),
      new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.45 })
    );
    cap.position.set(0, colY + colH * 0.5 + 0.004, -0.028);
    group.add(col, cap);
  } else {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, isSwiss ? 0.128 : 0.138, 0.014),
      plateMat
    );
    plate.position.z = isSwiss ? -0.008 : 0;
    group.add(plate);
  }

  if (isSwiss) {
    for (const ry of [0.026, -0.026]) {
      const recess = new THREE.Mesh(
        new THREE.BoxGeometry(0.044, 0.036, 0.012),
        recMat
      );
      recess.position.set(0, ry, -0.001);
      group.add(recess);

      for (const [bx, by] of [
        [-0.009, 0.003],
        [0.0, -0.005],
        [0.009, 0.003],
      ]) {
        const hole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 8),
          slotMat
        );
        hole.rotation.x = Math.PI * 0.5;
        hole.position.set(bx, ry + by, 0.005);
        hole.userData.noShadow = true;
        group.add(hole);
      }
    }
  } else {
    for (const ry of [0.032, -0.032]) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.046, 0.038, 0.018),
        recMat
      );
      block.position.set(0, ry, 0.003);
      group.add(block);

      for (const bx of [-0.009, 0.009]) {
        const slot = new THREE.Mesh(
          new THREE.BoxGeometry(0.0035, 0.012, 0.004),
          slotMat
        );
        slot.position.set(bx, ry + 0.005, 0.0115);
        slot.userData.noShadow = true;
        group.add(slot);
      }

      const gnd = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8),
        slotMat
      );
      gnd.rotation.x = Math.PI * 0.5;
      gnd.position.set(0, ry - 0.009, 0.0115);
      gnd.userData.noShadow = true;
      group.add(gnd);
    }

    const centerScrew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.018, 10),
      new THREE.MeshStandardMaterial({
        color: 0xb89b5e,
        metalness: 0.85,
        roughness: 0.25,
      })
    );
    centerScrew.rotation.x = Math.PI * 0.5;
    centerScrew.userData.noShadow = true;
    group.add(centerScrew);
  }

  enableSmartShadows(group);
  scene.add(group);
  return group;
}

/**
 * Builds a chunky 3D molded AC Plug Head with colored identification collar,
 * strain-relief boot (local +Y = cord exit), and brass prongs/pins (local -Y = socket entry).
 */
function createPlugHeadGroup(accentColor = 0x38bdf8, standard = 'nema') {
  const isSwiss = standard === 'type_j';
  const plugGroup = new THREE.Group();

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1d2129,
    roughness: 0.64,
    metalness: 0.1,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.39,
    metalness: 0.18,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe5b84b,
    metalness: 0.9,
    roughness: 0.2,
  });

  const block = new THREE.Mesh(
    new THREE.BoxGeometry(
      isSwiss ? 0.042 : 0.044,
      isSwiss ? 0.044 : 0.046,
      isSwiss ? 0.044 : 0.048
    ),
    rubberMat
  );
  block.position.y = isSwiss ? 0.022 : 0.023;
  plugGroup.add(block);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0185, 0.0215, 0.012, 12),
    collarMat
  );
  collar.position.y = isSwiss ? 0.049 : 0.051;
  plugGroup.add(collar);

  const boot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0135, 0.0175, 0.024, 12),
    rubberMat
  );
  boot.position.y = isSwiss ? 0.066 : 0.068;
  plugGroup.add(boot);

  if (isSwiss) {
    const pinGeo = new THREE.CylinderGeometry(0.0026, 0.0026, 0.022, 8);
    for (const [px, pz] of [
      [-0.009, -0.004],
      [0.0, 0.006],
      [0.009, -0.004],
    ]) {
      const pin = new THREE.Mesh(pinGeo, brassMat);
      pin.position.set(px, -0.011, pz);
      pin.userData.noShadow = true;
      plugGroup.add(pin);
    }
  } else {
    const bladeGeo = new THREE.BoxGeometry(0.003, 0.022, 0.009);
    const b1 = new THREE.Mesh(bladeGeo, brassMat);
    b1.position.set(-0.009, -0.011, -0.006);
    b1.userData.noShadow = true;
    const b2 = new THREE.Mesh(bladeGeo, brassMat);
    b2.position.set(0.009, -0.011, -0.006);
    b2.userData.noShadow = true;
    const gndPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0028, 0.0028, 0.025, 8),
      brassMat
    );
    gndPin.position.set(0, -0.0125, 0.01);
    gndPin.userData.noShadow = true;
    plugGroup.add(b1, b2, gndPin);
  }

  enableSmartShadows(plugGroup);
  return plugGroup;
}

/**
 * Builds the pulsing amber/gold halo ring around a plugged-in socket.
 */
function createPlugHaloRing(socketType = 'strip') {
  const haloGroup = new THREE.Group();

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffb830,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffdf6b,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(0.048, 0.0055, 10, 24),
    ringMat
  );
  const disc = new THREE.Mesh(
    new THREE.RingGeometry(0.026, 0.056, 24),
    glowMat
  );
  torus.userData.noShadow = true;
  disc.userData.noShadow = true;

  if (socketType === 'strip') {
    torus.rotation.x = Math.PI * 0.5;
    disc.rotation.x = -Math.PI * 0.5;
  } else if (socketType === 'west_pillar' || socketType === 'west_wall' || socketType === 'east_pillar' || socketType === 'east_wall') {
    torus.rotation.y = Math.PI * 0.5;
    disc.rotation.y = Math.PI * 0.5;
  }
  // 'north_wall' & 'south_wall' remain in XY plane

  haloGroup.add(torus, disc);
  haloGroup.userData = { ringMat, glowMat };
  return haloGroup;
}

function resolvePluggedQuaternion(socketType) {
  const q = new THREE.Quaternion();
  if (socketType === 'south_wall') {
    q.setFromEuler(new THREE.Euler(-Math.PI * 0.5, 0, 0));
  } else if (socketType === 'north_wall') {
    q.setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, 0));
  } else if (socketType === 'west_pillar' || socketType === 'west_wall') {
    q.setFromEuler(new THREE.Euler(0, 0, -Math.PI * 0.5));
  } else if (socketType === 'east_pillar' || socketType === 'east_wall') {
    q.setFromEuler(new THREE.Euler(0, 0, Math.PI * 0.5));
  } else {
    q.identity();
  }
  return q;
}

function applyHaloSocketOffset(haloGroup, socketType) {
  if (socketType === 'south_wall') {
    haloGroup.position.z -= 0.008;
  } else if (socketType === 'north_wall') {
    haloGroup.position.z += 0.008;
  } else if (socketType === 'west_pillar' || socketType === 'west_wall') {
    haloGroup.position.x += 0.008;
  } else if (socketType === 'east_pillar' || socketType === 'east_wall') {
    haloGroup.position.x -= 0.008;
  } else {
    haloGroup.position.y += 0.004;
  }
}

/**
 * Shared level cable builder handling 3D power strips, outlets, braided cords,
 * floor/countertop sag, pulsing halo rings, recoil physics, tension auto-yank,
 * lazy TubeGeometry rebuilds (> 0.002m delta), and full `onReset` restoration.
 */
export function buildLevelCables(
  registry,
  {
    standard = 'nema',
    strips = [],
    outlets = [],
    cables: cableSpecs = [],
    getDevicePlugPos = null,
  } = {}
) {
  const scene = registry.scene;

  for (const stripSpec of strips) {
    buildPowerStripMesh(scene, {
      standard: stripSpec.standard || stripSpec.type || standard,
      ...stripSpec,
    });
  }

  for (const outletSpec of outlets) {
    buildOutletMesh(scene, {
      standard: outletSpec.standard || outletSpec.type || standard,
      ...outletSpec,
    });
  }

  const resolveInitialAnchor = (spec) => {
    if (typeof getDevicePlugPos === 'function') {
      const found = getDevicePlugPos(spec.deviceId);
      if (found) return toVec3(found);
    }
    const prop = registry.propById.get(spec.deviceId);
    if (prop) {
      return new THREE.Vector3(
        prop.body.position.x,
        prop.body.position.y,
        prop.body.position.z
      );
    }
    if (spec.fallbackAnchor) {
      return toVec3(spec.fallbackAnchor);
    }
    return new THREE.Vector3(0, 0.5, 0);
  };

  const buildCurveGeometry = (cable) => {
    const plugPos = cable.currentPlugPos;
    const devPos = cable.currentDevicePos;
    const bootExit = cable.standard === 'type_j' ? 0.066 : 0.068;

    // Countertop cord support: rests on elevated surface (e.g. 0.916m quartz counter)
    // unless the connected appliance falls off onto the floor (< 0.55m).
    const activeSurfaceY =
      cable.restSurfaceY > 0.5 && devPos.y < 0.55 ? 0.018 : cable.restSurfaceY;

    const p0 = new THREE.Vector3();
    if (cable.plugged) {
      if (cable.socketType === 'south_wall') {
        p0.set(plugPos.x, plugPos.y, plugPos.z - bootExit);
      } else if (cable.socketType === 'north_wall') {
        p0.set(plugPos.x, plugPos.y, plugPos.z + bootExit);
      } else if (cable.socketType === 'west_pillar' || cable.socketType === 'west_wall') {
        p0.set(plugPos.x + bootExit, plugPos.y, plugPos.z);
      } else if (cable.socketType === 'east_pillar' || cable.socketType === 'east_wall') {
        p0.set(plugPos.x - bootExit, plugPos.y, plugPos.z);
      } else {
        p0.set(plugPos.x, plugPos.y + bootExit, plugPos.z);
      }
    } else {
      const toDev = new THREE.Vector3().subVectors(devPos, plugPos);
      toDev.y = 0;
      if (toDev.lengthSq() < 0.001) toDev.set(0, 0, -1);
      toDev.normalize();
      p0.copy(plugPos).addScaledVector(toDev, bootExit);
      p0.y = Math.max(activeSurfaceY + 0.004, plugPos.y);
    }

    const p1 = new THREE.Vector3();
    if (cable.plugged) {
      if (cable.socketType === 'south_wall') {
        p1.set(
          THREE.MathUtils.lerp(plugPos.x, devPos.x, 0.16),
          activeSurfaceY + 0.062,
          plugPos.z - 0.18
        );
      } else if (cable.socketType === 'north_wall') {
        p1.set(
          THREE.MathUtils.lerp(plugPos.x, devPos.x, 0.16),
          activeSurfaceY + 0.055,
          plugPos.z + 0.16
        );
      } else if (cable.socketType === 'west_pillar' || cable.socketType === 'west_wall') {
        p1.set(
          plugPos.x + 0.15,
          activeSurfaceY + 0.055,
          THREE.MathUtils.lerp(plugPos.z, devPos.z, 0.16)
        );
      } else if (cable.socketType === 'east_pillar' || cable.socketType === 'east_wall') {
        p1.set(
          plugPos.x - 0.15,
          activeSurfaceY + 0.055,
          THREE.MathUtils.lerp(plugPos.z, devPos.z, 0.16)
        );
      } else {
        p1.set(
          THREE.MathUtils.lerp(plugPos.x, devPos.x, 0.15) + cable.floorMidOffset.x * 0.5,
          activeSurfaceY + 0.088,
          THREE.MathUtils.lerp(plugPos.z, devPos.z, 0.15) + cable.floorMidOffset.z * 0.5
        );
      }
    } else {
      p1.set(
        THREE.MathUtils.lerp(p0.x, devPos.x, 0.22) + cable.floorMidOffset.x * 0.78,
        activeSurfaceY + 0.003,
        THREE.MathUtils.lerp(p0.z, devPos.z, 0.22) + cable.floorMidOffset.z * 0.78
      );
    }

    const sagDeltaY = cable.sagOffsetY || 0;
    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, devPos.x, 0.43) + cable.floorMidOffset.x,
      activeSurfaceY + 0.002 + sagDeltaY,
      THREE.MathUtils.lerp(p0.z, devPos.z, 0.43) + cable.floorMidOffset.z
    );

    const p3 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, devPos.x, 0.74) + cable.floorMidOffset.x * 0.4,
      activeSurfaceY + 0.005 + sagDeltaY * 0.5,
      THREE.MathUtils.lerp(p0.z, devPos.z, 0.74) + cable.floorMidOffset.z * 0.4
    );

    const p4 = new THREE.Vector3(
      THREE.MathUtils.lerp(p3.x, devPos.x, 0.72),
      Math.max(activeSurfaceY + 0.008, devPos.y - 0.14),
      THREE.MathUtils.lerp(p3.z, devPos.z, 0.72)
    );

    const rawCurve = new THREE.CatmullRomCurve3(
      [p0, p1, p2, p3, p4, devPos.clone()],
      false,
      'catmullrom',
      0.38
    );

    const minClampY = Math.min(activeSurfaceY, devPos.y) - 0.001;
    const sampled = rawCurve.getPoints(21);
    for (let i = 1; i < sampled.length - 1; i++) {
      if (sampled[i].y < minClampY) {
        sampled[i].y = minClampY;
      }
      if (sampled[i].y < 0.017) {
        sampled[i].y = 0.017;
      }
    }

    const cleanCurve = new THREE.CatmullRomCurve3(sampled, false, 'centripetal');
    const tubeRadius = cable.tubeRadius || (cable.standard === 'type_j' ? 0.015 : 0.016);
    return new THREE.TubeGeometry(cleanCurve, 26, tubeRadius, 8, false);
  };

  const applyPlugTransform = (cable) => {
    cable.plugGroup.position.copy(cable.currentPlugPos);
    if (cable.plugged) {
      cable.plugGroup.quaternion.copy(cable.pluggedQuat);
    } else {
      cable.plugGroup.quaternion.slerpQuaternions(
        cable.pluggedQuat,
        cable.unpluggedQuat,
        Math.min(1, cable.recoilProgress * 1.25)
      );
    }
  };

  const refreshCableMesh = (cable) => {
    applyPlugTransform(cable);
    const nextGeo = buildCurveGeometry(cable);
    if (cable.tubeMesh.geometry) {
      cable.tubeMesh.geometry.dispose();
    }
    cable.tubeMesh.geometry = nextGeo;
    cable.lastRenderedDevicePos.copy(cable.currentDevicePos);
    cable.lastRenderedPlugPos.copy(cable.currentPlugPos);
    cable.lastRenderedPlugged = cable.plugged;
  };

  const unplugCableRecord = (cable) => {
    if (!cable || !cable.plugged) return;

    cable.plugged = false;
    cable.animating = true;
    cable.recoilProgress = 0;
    cable.haloGroup.visible = false;

    registry.setDevicePower(cable.deviceId, false);

    const worldPos = {
      x: cable.socketPos.x,
      y: cable.socketPos.y,
      z: cable.socketPos.z,
    };

    registry.events.emit('cable:unplugged', {
      cableId: cable.id,
      deviceId: cable.deviceId,
      label: cable.friendlyName,
      worldPos,
    });

    registry.events.emit('prop:broken', {
      propId: cable.id,
      kind: 'sparks',
      worldPos,
      color: 0xffdd44,
    });

    registry.events.emit('chaos:score', {
      points: 200,
      label: cable.chaosLabel,
      category: 'cable',
      worldPos,
      itemId: cable.id,
    });
  };

  const resetCable = (cable) => {
    cable.plugged = true;
    cable.animating = false;
    cable.recoilProgress = 0;
    cable.currentPlugPos.copy(cable.socketPos);
    cable.currentDevicePos.copy(cable.initialDevicePos);
    cable.haloGroup.visible = true;
    refreshCableMesh(cable);
  };

  const cables = [];
  const _tmpQuat = new THREE.Quaternion();
  const _tmpOffset = new THREE.Vector3();

  for (let i = 0; i < cableSpecs.length; i++) {
    const spec = cableSpecs[i];
    const cableStandard = spec.standard || standard;
    const id = spec.id || `cable_${spec.deviceId}`;
    const socketPos = toVec3(spec.socketPos);
    const unpluggedPos = toVec3(spec.unpluggedPos);
    const floorMidOffset = toVec3(spec.floorMidOffset || spec.midOffset || [0, 0, 0]);
    const restSurfaceY = spec.restSurfaceY ?? spec.surfaceY ?? 0.018;
    const socketType = spec.socketType || 'strip';
    const initDevicePos = resolveInitialAnchor(spec);

    const propRec = registry.propById.get(spec.deviceId) || null;
    let localPropOffset = null;
    if (propRec) {
      const initPosVec = new THREE.Vector3(
        propRec.initPos[0],
        propRec.initPos[1],
        propRec.initPos[2]
      );
      const invInitQuat = propRec.initQuat.clone().invert();
      localPropOffset = initDevicePos
        .clone()
        .sub(initPosVec)
        .applyQuaternion(invInitQuat);
    }

    const pluggedQuat = resolvePluggedQuaternion(socketType);
    const yawToDev = Math.atan2(
      initDevicePos.x - unpluggedPos.x,
      initDevicePos.z - unpluggedPos.z
    );
    const unpluggedQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(Math.PI * 0.5, yawToDev, 0.34 * (i % 2 === 0 ? 1 : -1))
    );

    const plugGroup = createPlugHeadGroup(spec.collarColor ?? 0x38bdf8, cableStandard);
    scene.add(plugGroup);

    const haloGroup = createPlugHaloRing(socketType);
    haloGroup.position.copy(socketPos);
    applyHaloSocketOffset(haloGroup, socketType);
    scene.add(haloGroup);

    const braidTex =
      spec.braidTex ||
      (Array.isArray(spec.braidColors)
        ? getBraidedCordTexture(spec.braidColors[0], spec.braidColors[1])
        : getBraidedCordTexture());

    const cordMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: braidTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    const tubeMesh = new THREE.Mesh(new THREE.BufferGeometry(), cordMat);
    tubeMesh.castShadow = true;
    tubeMesh.receiveShadow = true;
    scene.add(tubeMesh);

    const maxTensionDist = spec.maxTensionDist ?? 1.3;
    const maxDropDist = spec.maxDropDist ?? null;

    const cable = {
      id,
      standard: cableStandard,
      deviceId: spec.deviceId,
      friendlyName: spec.friendlyName,
      chaosLabel: spec.chaosLabel,
      socketType,
      socketPos,
      unpluggedPos,
      floorMidOffset,
      restSurfaceY,
      sagOffsetY: spec.sagOffsetY ?? 0,
      tubeRadius: spec.tubeRadius ?? null,
      maxTensionDistSq: maxTensionDist * maxTensionDist,
      maxDropDist,
      initialDevicePos: initDevicePos.clone(),
      currentPlugPos: socketPos.clone(),
      currentDevicePos: initDevicePos.clone(),
      lastRenderedDevicePos: new THREE.Vector3(Infinity, Infinity, Infinity),
      lastRenderedPlugPos: new THREE.Vector3(Infinity, Infinity, Infinity),
      lastRenderedPlugged: true,
      pluggedQuat,
      unpluggedQuat,
      plugGroup,
      haloGroup,
      tubeMesh,
      propRec,
      localPropOffset,
      isDynamic: Boolean(spec.isDynamic || propRec),
      plugged: true,
      animating: false,
      recoilProgress: 0,
      phase: i * 0.78,
    };

    refreshCableMesh(cable);
    cables.push(cable);

    registry.registerInteractable({
      id,
      type: 'cable',
      getWorldPos: (target = new THREE.Vector3()) => target.copy(cable.socketPos),
      radius: spec.interactRadius ?? 1.18,
      prompt: `Yank ${spec.friendlyName} Cable!`,
      canInteract: () => cable.plugged,
      onInteract: () => unplugCableRecord(cable),
      onReset: () => resetCable(cable),
    });
  }

  registry.registerUpdatable((dt, elapsed) => {
    for (let i = 0; i < cables.length; i++) {
      const cable = cables[i];

      // 1. Track live 3D device inlet if connected prop is dynamic
      if (cable.propRec && cable.localPropOffset) {
        _tmpQuat.copy(cable.propRec.mesh.quaternion);
        _tmpOffset.copy(cable.localPropOffset).applyQuaternion(_tmpQuat);
        cable.currentDevicePos.copy(cable.propRec.mesh.position).add(_tmpOffset);
      } else if (cable.isDynamic && typeof getDevicePlugPos === 'function') {
        const live = getDevicePlugPos(cable.deviceId);
        if (live) {
          cable.currentDevicePos.set(live.x, live.y, live.z);
        }
      }

      // 2. Tension auto-yank if knocked beyond maxTensionDist (1.3m default) or dropped off counter
      if (cable.plugged && cable.isDynamic) {
        const distSq = cable.currentDevicePos.distanceToSquared(cable.initialDevicePos);
        const droppedOff =
          cable.maxDropDist !== null &&
          cable.initialDevicePos.y - cable.currentDevicePos.y > cable.maxDropDist;
        if (distSq > cable.maxTensionDistSq || droppedOff) {
          unplugCableRecord(cable);
        }
      }

      // 3. Subtle pulsing amber/gold halo ring while plugged in
      if (cable.plugged) {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * 3.4 + cable.phase);
        const scale = 0.92 + wave * 0.22;
        cable.haloGroup.scale.setScalar(scale);
        cable.haloGroup.userData.ringMat.opacity = 0.52 + wave * 0.38;
        cable.haloGroup.userData.glowMat.opacity = 0.14 + wave * 0.2;
      }

      // 4. Recoil pop-out & bounce animation when yanked
      let activelyRecoiling = false;
      if (cable.animating) {
        activelyRecoiling = true;
        cable.recoilProgress = Math.min(1, cable.recoilProgress + dt * 2.35);
        const t = cable.recoilProgress;
        const easeOut = 1 - Math.pow(1 - t, 3);

        cable.currentPlugPos.lerpVectors(
          cable.socketPos,
          cable.unpluggedPos,
          easeOut
        );
        const arc = Math.sin(t * Math.PI) * 0.175;
        const bounce =
          t > 0.72
            ? Math.abs(Math.sin((t - 0.72) * Math.PI * 3.5)) * 0.024 * (1 - t)
            : 0;
        cable.currentPlugPos.y += arc + bounce;

        if (cable.recoilProgress >= 1) {
          cable.animating = false;
          cable.currentPlugPos.copy(cable.unpluggedPos);
        }
      }

      // 5. Lazy geometry update: rebuild TubeGeometry ONLY if recoiling or endpoints moved > 0.002m
      const endpointsMoved =
        cable.currentDevicePos.distanceToSquared(cable.lastRenderedDevicePos) >
          ENDPOINT_DELTA_SQ ||
        cable.currentPlugPos.distanceToSquared(cable.lastRenderedPlugPos) >
          ENDPOINT_DELTA_SQ ||
        cable.plugged !== cable.lastRenderedPlugged;

      if (activelyRecoiling || endpointsMoved) {
        refreshCableMesh(cable);
      }
    }
  });

  const unplugCable = (targetOrId) => {
    if (!targetOrId) return;
    if (typeof targetOrId === 'string') {
      const target = cables.find(
        (c) => c.deviceId === targetOrId || c.id === targetOrId
      );
      if (target) unplugCableRecord(target);
    } else {
      unplugCableRecord(targetOrId);
    }
  };

  return {
    cables,
    unplugCable,
    unplugCableById: unplugCable,
  };
}
