import * as THREE from 'three';

function makeCanvas(w, h) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

function finalizeShadows(root, cast = true, receive = true) {
  root.traverse((child) => {
    if (child.isMesh && !child.userData.noShadow) {
      let shouldCast = cast;
      if (shouldCast && child.geometry) {
        if (!child.geometry.boundingSphere) {
          child.geometry.computeBoundingSphere();
        }
        if (
          child.geometry.boundingSphere &&
          child.geometry.boundingSphere.radius < 0.085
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

function createBraidedCordTexture(baseHex = '#1e222a', accentHex = '#384152') {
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

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a Swiss 6-way Surge-Protector Power Strip with recessed Type-J sockets,
 * glowing red LED rocker switch, green surge indicator, and baseboard feeder cord.
 * Uses strictly MeshStandardMaterial / MeshBasicMaterial and zero lights.
 */
function buildSwissPowerStrip({ pos, rotY = 0, feedTarget = null }) {
  const group = new THREE.Group();
  group.position.set(pos[0], 0, pos[2]);
  group.rotation.y = rotY;

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0xe6e3da,
    roughness: 0.42,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x242830,
    roughness: 0.56,
    metalness: 0.14,
  });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x0c0e12 });

  const length = 0.44;
  const height = 0.038;
  const width = 0.094;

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

  // Illuminated Red Rocker Switch + Green Surge LED (emissive only, zero PointLight!)
  const switchBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.008, 0.026),
    trimMat
  );
  switchBezel.position.set(-length * 0.5 + 0.036, height + 0.004, -0.01);
  group.add(switchBezel);

  const redLedMat = new THREE.MeshStandardMaterial({
    color: 0xff2e2e,
    emissive: 0xff1e1e,
    emissiveIntensity: 2.0,
    roughness: 0.25,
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
  greenSurgeDot.position.set(-length * 0.5 + 0.036, height + 0.005, 0.022);
  greenSurgeDot.userData.noShadow = true;
  group.add(greenSurgeDot);

  // 6 Swiss hexagonal/beveled socket blocks with 3-pin Type-J holes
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

  finalizeShadows(group);

  if (feedTarget) {
    const worldStart = new THREE.Vector3(length * 0.5, 0.02, 0)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
      .add(new THREE.Vector3(pos[0], 0, pos[2]));
    const mid = worldStart.clone().lerp(feedTarget, 0.5);
    mid.y = 0.018;
    const feedCurve = new THREE.CatmullRomCurve3([worldStart, mid, feedTarget]);
    const feedTube = new THREE.Mesh(
      new THREE.TubeGeometry(feedCurve, 10, 0.012, 7, false),
      trimMat
    );
    finalizeShadows(feedTube);
    group.userData.feedTube = feedTube;
  }

  return group;
}

/**
 * Builds a clean Swiss Type-J Wall Outlet or Countertop Stainless Power Pillar (`Steckdosensäule`).
 */
function buildSwissOutletBox(
  scene,
  { pos, rotY = 0, isCounterPillar = false, isFloorPedestal = false }
) {
  const group = new THREE.Group();
  group.position.set(pos[0], pos[1], pos[2]);
  group.rotation.y = rotY;

  const plateMat = new THREE.MeshStandardMaterial({
    color: isCounterPillar || isFloorPedestal ? 0xc8cdd2 : 0xebe7de,
    roughness: isCounterPillar || isFloorPedestal ? 0.28 : 0.42,
    metalness: isCounterPillar || isFloorPedestal ? 0.78 : 0.06,
  });
  const recMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.36,
  });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x0e1014 });

  if (isCounterPillar || isFloorPedestal) {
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
      new THREE.BoxGeometry(0.088, 0.128, 0.014),
      plateMat
    );
    plate.position.z = -0.008;
    group.add(plate);
  }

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

  finalizeShadows(group);
  scene.add(group);
  return group;
}

/**
 * Molded 3D Swiss Type-J / IEC Plug Head with colored collar & 3 brass pins
 * (local +Y = cord exit, local -Y = brass pins into socket).
 */
function createPlugHeadGroup(accentColor = 0x38bdf8) {
  const plugGroup = new THREE.Group();

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1e222a,
    roughness: 0.62,
    metalness: 0.1,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.38,
    metalness: 0.18,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe5b84b,
    metalness: 0.9,
    roughness: 0.2,
  });

  const block = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.044, 0.044),
    rubberMat
  );
  block.position.y = 0.022;
  plugGroup.add(block);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.021, 0.012, 12),
    collarMat
  );
  collar.position.y = 0.049;
  plugGroup.add(collar);

  const boot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.017, 0.024, 10),
    rubberMat
  );
  boot.position.y = 0.066;
  plugGroup.add(boot);

  const pinGeo = new THREE.CylinderGeometry(0.0026, 0.0026, 0.022, 8);
  for (const [px, pz] of [
    [-0.009, -0.004],
    [0.0, 0.006],
    [0.009, -0.004],
  ]) {
    const pin = new THREE.Mesh(pinGeo, brassMat);
    pin.position.set(px, -0.011, pz);
    plugGroup.add(pin);
  }

  finalizeShadows(plugGroup);
  return plugGroup;
}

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
    new THREE.RingGeometry(0.026, 0.056, 22),
    glowMat
  );
  torus.userData.noShadow = true;
  disc.userData.noShadow = true;

  if (socketType === 'strip') {
    torus.rotation.x = Math.PI * 0.5;
    disc.rotation.x = -Math.PI * 0.5;
  } else if (socketType === 'west_pillar') {
    torus.rotation.y = Math.PI * 0.5;
    disc.rotation.y = Math.PI * 0.5;
  }
  // 'north_wall' stays in XY plane facing +Z!

  haloGroup.add(torus, disc);
  haloGroup.userData = { ringMat, glowMat };
  return haloGroup;
}

const FALLBACK_FLAT_ANCHORS = {
  flat_tv: new THREE.Vector3(-2.30, 0.72, 2.18),
  flat_espresso: new THREE.Vector3(-5.74, 0.96, -5.16),
  flat_toaster: new THREE.Vector3(-4.34, 0.95, -5.44),
  flat_bed_lamp: new THREE.Vector3(4.76, 0.58, -4.86),
  flat_office_pc: new THREE.Vector3(-1.35, 0.45, 3.25),
  flat_office_monitors: new THREE.Vector3(-1.38, 0.88, 3.60),
  flat_router: new THREE.Vector3(-1.34, 0.79, 2.95),
};

export function buildFlatCableSystem(registry, anchorSources = {}) {
  const scene = registry.scene;

  const queryAnchorFromSource = (src, deviceId) => {
    if (!src) return null;
    if (typeof src.getDevicePlugPos === 'function') {
      const v = src.getDevicePlugPos(deviceId);
      if (v) return new THREE.Vector3(v.x, v.y, v.z);
    }
    if (typeof src.getAnchor === 'function') {
      const v = src.getAnchor(deviceId);
      if (v) return new THREE.Vector3(v.x, v.y, v.z);
    }
    if (src.anchors && src.anchors[deviceId]) {
      const a = src.anchors[deviceId];
      return new THREE.Vector3(a.x, a.y, a.z);
    }
    if (src[deviceId] && typeof src[deviceId].x === 'number') {
      const d = src[deviceId];
      return new THREE.Vector3(d.x, d.y, d.z);
    }
    return null;
  };

  const resolveInitialAnchor = (deviceId) => {
    if (Array.isArray(anchorSources)) {
      for (const s of anchorSources) {
        const found = queryAnchorFromSource(s, deviceId);
        if (found) return found;
      }
    } else {
      const found = queryAnchorFromSource(anchorSources, deviceId);
      if (found) return found;
    }

    const prop = registry.propById.get(deviceId);
    if (prop) {
      return new THREE.Vector3(
        prop.body.position.x,
        prop.body.position.y,
        prop.body.position.z
      );
    }

    const fb = FALLBACK_FLAT_ANCHORS[deviceId];
    return fb ? fb.clone() : new THREE.Vector3(0, 0.5, 0);
  };

  // ============================================================================
  // 1. BUILD 3 POWER STRIPS + WALL / COUNTERTOP OUTLETS
  // ============================================================================

  // Power Strip 1: Living Room Media Strip near [-2.35, 0.04, 1.45] (wall West face @ x = -2.00)
  const stripLiving = buildSwissPowerStrip({
    pos: [-2.35, 0.04, 1.45],
    rotY: Math.PI * 0.5,
    feedTarget: new THREE.Vector3(-2.005, 0.22, 1.24),
  });

  // Power Strip 2: Zimmer 02 Home Office North Strip (`flat_router` @ 3.05, `flat_office_pc` @ 3.35)
  const stripOfficeA = buildSwissPowerStrip({
    pos: [-1.55, 0.04, 3.18],
    rotY: Math.PI * 0.5,
    feedTarget: new THREE.Vector3(-1.815, 0.22, 2.86),
  });

  // Power Strip 3: Zimmer 02 Home Office South Strip (`flat_office_monitors` @ 3.65)
  const stripOfficeB = buildSwissPowerStrip({
    pos: [-1.55, 0.04, 3.66],
    rotY: Math.PI * 0.5,
    feedTarget: new THREE.Vector3(-1.815, 0.22, 3.96),
  });

  for (const strip of [stripLiving, stripOfficeA, stripOfficeB]) {
    scene.add(strip);
    if (strip.userData.feedTube) {
      scene.add(strip.userData.feedTube);
    }
  }

  // Decorative baseboard feeder outlets flush on Living East (-2.00) & Zimmer 02 West (-1.82) walls
  buildSwissOutletBox(scene, { pos: [-2.002, 0.22, 1.24], rotY: -Math.PI * 0.5 });
  buildSwissOutletBox(scene, { pos: [-1.818, 0.22, 2.86], rotY: Math.PI * 0.5 });
  buildSwissOutletBox(scene, { pos: [-1.818, 0.22, 3.96], rotY: Math.PI * 0.5 });

  // Kitchen Countertop Power Pillar (`flat_espresso` @ [-5.85, 1.02, -4.95], facing +X)
  buildSwissOutletBox(scene, {
    pos: [-5.86, 1.02, -4.95],
    rotY: Math.PI * 0.5,
    isCounterPillar: true,
  });

  // Kitchen North Backsplash Outlet (`flat_toaster` @ [-4.45, 1.02, -5.65], flush on quartz backsplash!)
  buildSwissOutletBox(scene, {
    pos: [-4.45, 1.02, -5.66],
    rotY: 0,
  });

  // Zimmer 01 Master Bedroom North Floor-Pedestal Outlet (`flat_bed_lamp` @ [3.95, 0.28, -5.65], facing +Z)
  buildSwissOutletBox(scene, {
    pos: [3.95, 0.28, -5.66],
    rotY: 0,
    isFloorPedestal: true,
  });

  // Shared 64x64 braided cord textures
  const braidCharcoal = createBraidedCordTexture('#1b1f27', '#323b4c');
  const braidCrimson = createBraidedCordTexture('#211a20', '#991b1b');
  const braidCyan = createBraidedCordTexture('#16232b', '#0e7490');
  const braidCopper = createBraidedCordTexture('#241d17', '#b45309');
  const braidLinen = createBraidedCordTexture('#575046', '#9c9283');

  // ============================================================================
  // 2. DEFINE ALL 7 UNPLUGGABLE BRAIDED CABLES
  // ============================================================================
  const cableSpecs = [
    {
      deviceId: 'flat_tv',
      friendlyName: '65" Bird-Doc TV',
      chaosLabel: 'Unplugged 65" Bird Documentary TV! Instant Blackout!',
      socketPos: new THREE.Vector3(-2.35, 0.046, 1.45),
      unpluggedPos: new THREE.Vector3(-2.82, 0.025, 1.52),
      floorMidOffset: new THREE.Vector3(-0.14, 0, 0.14),
      surfaceY: 0.018,
      socketType: 'strip',
      collarColor: 0x38bdf8,
      braidTex: braidCharcoal,
      isDynamic: true,
    },
    {
      deviceId: 'flat_espresso',
      friendlyName: 'Espresso Machine',
      chaosLabel: 'Unplugged Swiss Espresso Machine! Morning Ruined!',
      socketPos: new THREE.Vector3(-5.85, 1.02, -4.95),
      unpluggedPos: new THREE.Vector3(-5.50, 0.922, -4.84),
      floorMidOffset: new THREE.Vector3(0.08, 0, 0.08),
      surfaceY: 0.916,
      socketType: 'west_pillar',
      collarColor: 0xef4444,
      braidTex: braidCrimson,
      isDynamic: true,
    },
    {
      deviceId: 'flat_toaster',
      friendlyName: 'Retro Toaster',
      chaosLabel: 'Yanked Kitchen Toaster Cord! Cold Bread Forever!',
      socketPos: new THREE.Vector3(-4.45, 1.02, -5.65),
      unpluggedPos: new THREE.Vector3(-4.48, 0.922, -5.18),
      floorMidOffset: new THREE.Vector3(-0.08, 0, 0.06),
      surfaceY: 0.916,
      socketType: 'north_wall',
      collarColor: 0xf97316,
      braidTex: braidCopper,
      isDynamic: true,
    },
    {
      deviceId: 'flat_bed_lamp',
      friendlyName: 'Master Bedside Lamp',
      chaosLabel: 'Unplugged Master Bedroom Lamp! Lights Out!',
      socketPos: new THREE.Vector3(3.95, 0.28, -5.65),
      unpluggedPos: new THREE.Vector3(3.98, 0.025, -5.16),
      floorMidOffset: new THREE.Vector3(0.12, 0, 0.14),
      surfaceY: 0.018,
      socketType: 'north_wall',
      collarColor: 0xfacc15,
      braidTex: braidLinen,
      isDynamic: true,
    },
    {
      deviceId: 'flat_office_pc',
      friendlyName: 'Home Office Workstation',
      chaosLabel: 'Yanked Zimmer 02 Workstation Cord! Unsaved Files Lost!',
      socketPos: new THREE.Vector3(-1.55, 0.046, 3.35),
      unpluggedPos: new THREE.Vector3(-1.02, 0.025, 3.34),
      floorMidOffset: new THREE.Vector3(0.16, 0, 0.04),
      surfaceY: 0.018,
      socketType: 'strip',
      collarColor: 0xef4444,
      braidTex: braidCrimson,
      isDynamic: true,
    },
    {
      deviceId: 'flat_office_monitors',
      friendlyName: 'Dual Office Monitors',
      chaosLabel: 'Unplugged Home Office Dual Monitors! Zoom Call Dropped!',
      socketPos: new THREE.Vector3(-1.55, 0.046, 3.65),
      unpluggedPos: new THREE.Vector3(-1.04, 0.025, 3.74),
      floorMidOffset: new THREE.Vector3(0.15, 0, 0.10),
      surfaceY: 0.018,
      socketType: 'strip',
      collarColor: 0x38bdf8,
      braidTex: braidCharcoal,
      isDynamic: true,
    },
    {
      deviceId: 'flat_router',
      friendlyName: 'Fiber Wi-Fi Router',
      chaosLabel: 'Killed Flat Fiber Wi-Fi Router! Smart Home Offline!',
      socketPos: new THREE.Vector3(-1.55, 0.046, 3.05),
      unpluggedPos: new THREE.Vector3(-1.04, 0.025, 2.96),
      floorMidOffset: new THREE.Vector3(0.15, 0, -0.10),
      surfaceY: 0.018,
      socketType: 'strip',
      collarColor: 0x06b6d4,
      braidTex: braidCyan,
      isDynamic: true,
    },
  ];

  const cables = [];
  const _tmpQuat = new THREE.Quaternion();
  const _tmpOffset = new THREE.Vector3();

  const buildCurveGeometry = (cable) => {
    const plugPos = cable.currentPlugPos;
    const devPos = cable.currentDevicePos;
    // If a countertop appliance fell onto the floor, let the cord drape downward cleanly
    const activeSurfaceY =
      cable.surfaceY > 0.5 && devPos.y < 0.55 ? 0.018 : cable.surfaceY;

    const p0 = new THREE.Vector3();
    if (cable.plugged) {
      if (cable.socketType === 'north_wall') {
        p0.set(plugPos.x, plugPos.y, plugPos.z + 0.066);
      } else if (cable.socketType === 'west_pillar') {
        p0.set(plugPos.x + 0.066, plugPos.y, plugPos.z);
      } else {
        p0.set(plugPos.x, plugPos.y + 0.066, plugPos.z);
      }
    } else {
      const toDev = new THREE.Vector3().subVectors(devPos, plugPos);
      toDev.y = 0;
      if (toDev.lengthSq() < 0.001) toDev.set(0, 0, 1);
      toDev.normalize();
      p0.copy(plugPos).addScaledVector(toDev, 0.066);
      p0.y = Math.max(activeSurfaceY + 0.004, plugPos.y);
    }

    const p1 = new THREE.Vector3();
    if (cable.plugged) {
      if (cable.socketType === 'north_wall') {
        p1.set(
          THREE.MathUtils.lerp(plugPos.x, devPos.x, 0.16),
          activeSurfaceY + 0.055,
          plugPos.z + 0.16
        );
      } else if (cable.socketType === 'west_pillar') {
        p1.set(
          plugPos.x + 0.15,
          activeSurfaceY + 0.055,
          THREE.MathUtils.lerp(plugPos.z, devPos.z, 0.16)
        );
      } else {
        p1.set(
          THREE.MathUtils.lerp(plugPos.x, devPos.x, 0.15) + cable.floorMidOffset.x * 0.5,
          activeSurfaceY + 0.085,
          THREE.MathUtils.lerp(plugPos.z, devPos.z, 0.15) + cable.floorMidOffset.z * 0.5
        );
      }
    } else {
      p1.set(
        THREE.MathUtils.lerp(p0.x, devPos.x, 0.22) + cable.floorMidOffset.x * 0.75,
        activeSurfaceY + 0.003,
        THREE.MathUtils.lerp(p0.z, devPos.z, 0.22) + cable.floorMidOffset.z * 0.75
      );
    }

    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, devPos.x, 0.44) + cable.floorMidOffset.x,
      activeSurfaceY + 0.002,
      THREE.MathUtils.lerp(p0.z, devPos.z, 0.44) + cable.floorMidOffset.z
    );

    const p3 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, devPos.x, 0.74) + cable.floorMidOffset.x * 0.4,
      activeSurfaceY + 0.005,
      THREE.MathUtils.lerp(p0.z, devPos.z, 0.74) + cable.floorMidOffset.z * 0.4
    );

    const p4 = new THREE.Vector3(
      THREE.MathUtils.lerp(p3.x, devPos.x, 0.72),
      Math.max(activeSurfaceY + 0.01, devPos.y - 0.12),
      THREE.MathUtils.lerp(p3.z, devPos.z, 0.72)
    );

    const rawCurve = new THREE.CatmullRomCurve3(
      [p0, p1, p2, p3, p4, devPos.clone()],
      false,
      'catmullrom',
      0.38
    );

    const minClampY = Math.min(activeSurfaceY, devPos.y) - 0.001;
    const sampled = rawCurve.getPoints(20);
    for (let i = 1; i < sampled.length - 1; i++) {
      if (sampled[i].y < minClampY) {
        sampled[i].y = minClampY;
      }
      if (sampled[i].y < 0.017) {
        sampled[i].y = 0.017;
      }
    }

    const cleanCurve = new THREE.CatmullRomCurve3(sampled, false, 'centripetal');
    return new THREE.TubeGeometry(cleanCurve, 26, 0.015, 8, false);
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
  };

  const unplugCable = (cable) => {
    if (!cable.plugged) return;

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

  for (let i = 0; i < cableSpecs.length; i++) {
    const spec = cableSpecs[i];
    const id = `cable_${spec.deviceId}`;
    const initDevicePos = resolveInitialAnchor(spec.deviceId);

    const propRec = registry.propById.get(spec.deviceId) || null;
    let localPropOffset = null;
    if (propRec) {
      const initPosVec = new THREE.Vector3(
        propRec.initPos[0],
        propRec.initPos[1],
        propRec.initPos[2]
      );
      const invInitQuat = propRec.initQuat.clone().invert();
      localPropOffset = initDevicePos.clone().sub(initPosVec).applyQuaternion(invInitQuat);
    }

    const pluggedQuat = new THREE.Quaternion();
    if (spec.socketType === 'north_wall') {
      // Prongs (-Y) point -Z into North wall; cord (+Y) exits +Z into room
      pluggedQuat.setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, 0));
    } else if (spec.socketType === 'west_pillar') {
      // Prongs (-Y) point -X into West countertop pillar; cord (+Y) exits +X over counter
      pluggedQuat.setFromEuler(new THREE.Euler(0, 0, -Math.PI * 0.5));
    } else {
      // Prongs (-Y) point straight down into floor surge strip
      pluggedQuat.identity();
    }

    const yawToDev = Math.atan2(
      initDevicePos.x - spec.unpluggedPos.x,
      initDevicePos.z - spec.unpluggedPos.z
    );
    const unpluggedQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(Math.PI * 0.5, yawToDev, 0.32 * (i % 2 === 0 ? 1 : -1))
    );

    const plugGroup = createPlugHeadGroup(spec.collarColor);
    scene.add(plugGroup);

    const haloGroup = createPlugHaloRing(spec.socketType);
    haloGroup.position.copy(spec.socketPos);
    if (spec.socketType === 'north_wall') {
      haloGroup.position.z += 0.008;
    } else if (spec.socketType === 'west_pillar') {
      haloGroup.position.x += 0.008;
    } else {
      haloGroup.position.y += 0.004;
    }
    scene.add(haloGroup);

    const cordMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: spec.braidTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    const tubeMesh = new THREE.Mesh(new THREE.BufferGeometry(), cordMat);
    tubeMesh.castShadow = true;
    tubeMesh.receiveShadow = true;
    scene.add(tubeMesh);

    const cable = {
      id,
      deviceId: spec.deviceId,
      friendlyName: spec.friendlyName,
      chaosLabel: spec.chaosLabel,
      socketType: spec.socketType,
      socketPos: spec.socketPos.clone(),
      unpluggedPos: spec.unpluggedPos.clone(),
      floorMidOffset: spec.floorMidOffset.clone(),
      surfaceY: spec.surfaceY,
      initialDevicePos: initDevicePos.clone(),
      currentPlugPos: spec.socketPos.clone(),
      currentDevicePos: initDevicePos.clone(),
      lastRenderedDevicePos: new THREE.Vector3(Infinity, Infinity, Infinity),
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
      phase: i * 0.85,
    };

    refreshCableMesh(cable);
    cables.push(cable);

    registry.registerInteractable({
      id,
      type: 'cable',
      getWorldPos: (target = new THREE.Vector3()) => target.copy(cable.socketPos),
      radius: 1.2,
      prompt: `Yank ${spec.friendlyName} Cable!`,
      canInteract: () => cable.plugged,
      onInteract: () => unplugCable(cable),
      onReset: () => resetCable(cable),
    });
  }

  // Update loop: live anchor tracking, tension auto-yank, halo pulse, & recoil animation
  registry.registerUpdatable((dt, elapsed) => {
    for (let i = 0; i < cables.length; i++) {
      const cable = cables[i];

      if (cable.propRec && cable.localPropOffset) {
        _tmpQuat.copy(cable.propRec.mesh.quaternion);
        _tmpOffset.copy(cable.localPropOffset).applyQuaternion(_tmpQuat);
        cable.currentDevicePos.copy(cable.propRec.mesh.position).add(_tmpOffset);
      } else if (cable.isDynamic) {
        const live = Array.isArray(anchorSources)
          ? anchorSources.reduce((acc, s) => acc || queryAnchorFromSource(s, cable.deviceId), null)
          : queryAnchorFromSource(anchorSources, cable.deviceId);
        if (live) {
          cable.currentDevicePos.copy(live);
        }
      }

      // Auto-yank from tension if appliance is knocked > 1.15m away or drops > 0.55m off its counter/desk!
      if (
        cable.plugged &&
        cable.isDynamic &&
        (cable.currentDevicePos.distanceTo(cable.initialDevicePos) > 1.15 ||
          cable.initialDevicePos.y - cable.currentDevicePos.y > 0.55)
      ) {
        unplugCable(cable);
      }

      if (cable.plugged) {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * 3.4 + cable.phase);
        const scale = 0.92 + wave * 0.22;
        cable.haloGroup.scale.setScalar(scale);
        cable.haloGroup.userData.ringMat.opacity = 0.52 + wave * 0.38;
        cable.haloGroup.userData.glowMat.opacity = 0.14 + wave * 0.20;
      }

      let needsMeshRebuild = false;
      if (cable.animating) {
        cable.recoilProgress = Math.min(1, cable.recoilProgress + dt * 2.35);
        const t = cable.recoilProgress;
        const easeOut = 1 - Math.pow(1 - t, 3);

        cable.currentPlugPos.lerpVectors(
          cable.socketPos,
          cable.unpluggedPos,
          easeOut
        );
        const arc = Math.sin(t * Math.PI) * 0.16;
        const bounce =
          t > 0.72
            ? Math.abs(Math.sin((t - 0.72) * Math.PI * 3.5)) * 0.022 * (1 - t)
            : 0;
        cable.currentPlugPos.y += arc + bounce;

        if (cable.recoilProgress >= 1) {
          cable.animating = false;
          cable.currentPlugPos.copy(cable.unpluggedPos);
        }
        needsMeshRebuild = true;
      }

      if (
        cable.currentDevicePos.distanceToSquared(cable.lastRenderedDevicePos) >
        0.00008
      ) {
        needsMeshRebuild = true;
      }

      if (needsMeshRebuild) {
        refreshCableMesh(cable);
      }
    }
  });

  return {
    cables,
    unplugCableById: (deviceId) => {
      const target = cables.find(
        (c) => c.deviceId === deviceId || c.id === deviceId
      );
      if (target) unplugCable(target);
    },
  };
}
