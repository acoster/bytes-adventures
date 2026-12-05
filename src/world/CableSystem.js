import * as THREE from 'three';

function createBraidedCordTexture(baseHex = '#1e222a', accentHex = '#384152') {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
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
  tex.repeat.set(26, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a 3D Surge-Protector Power Strip with 6 raised NEMA socket blocks,
 * glowing red LED rocker switch, surge LED, and baseboard feeder cord.
 */
function buildPowerStripMesh({ pos, rotY = 0, feedTarget = null }) {
  const group = new THREE.Group();
  group.position.set(pos[0], 0, pos[2]);
  group.rotation.y = rotY;

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0xd8d5cc,
    roughness: 0.46,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x252932,
    roughness: 0.58,
    metalness: 0.12,
  });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x0b0d10 });

  const length = 0.42;
  const height = 0.038;
  const width = 0.096;

  // Main beveled ABS surge body (top at y = 0.040)
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(length, height, width),
    housingMat
  );
  body.position.y = height * 0.5 + 0.002;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Dark bumper base skirt
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(length + 0.008, 0.012, width + 0.008),
    trimMat
  );
  skirt.position.y = 0.007;
  skirt.receiveShadow = true;
  group.add(skirt);

  // Illuminated Red Rocker Switch + Surge Protected LED on left end
  const switchBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.008, 0.026),
    trimMat
  );
  switchBezel.position.set(-length * 0.5 + 0.036, height + 0.004, -0.01);
  group.add(switchBezel);

  const redLedMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xff1e1e,
    emissiveIntensity: 2.1,
    roughness: 0.22,
  });
  const rockerSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.011, 0.018),
    redLedMat
  );
  rockerSwitch.position.set(-length * 0.5 + 0.036, height + 0.007, -0.01);
  rockerSwitch.rotation.z = 0.12;
  group.add(rockerSwitch);

  const greenSurgeDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.006, 10),
    new THREE.MeshStandardMaterial({
      color: 0x22ee66,
      emissive: 0x22ee66,
      emissiveIntensity: 1.6,
    })
  );
  greenSurgeDot.position.set(-length * 0.5 + 0.036, height + 0.005, 0.024);
  group.add(greenSurgeDot);

  // 6 raised 3D NEMA socket blocks along the strip
  const sockGeo = new THREE.BoxGeometry(0.044, 0.008, 0.058);
  const bladeGeo = new THREE.BoxGeometry(0.0035, 0.003, 0.013);
  const groundGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 8);

  for (let i = 0; i < 6; i++) {
    const sx = -0.12 + i * 0.056;
    const sock = new THREE.Mesh(sockGeo, housingMat);
    sock.position.set(sx, height + 0.005, 0);
    sock.castShadow = true;
    sock.receiveShadow = true;
    group.add(sock);

    const leftBlade = new THREE.Mesh(bladeGeo, slotMat);
    leftBlade.position.set(sx - 0.008, height + 0.0085, -0.006);
    const rightBlade = new THREE.Mesh(bladeGeo, slotMat);
    rightBlade.position.set(sx + 0.008, height + 0.0085, -0.006);
    const groundHole = new THREE.Mesh(groundGeo, slotMat);
    groundHole.position.set(sx, height + 0.0085, 0.011);
    group.add(leftBlade, rightBlade, groundHole);
  }

  // Thick black feeder cord running from strip end to wall baseboard if provided
  if (feedTarget) {
    const worldStart = new THREE.Vector3(length * 0.5, 0.02, 0)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
      .add(new THREE.Vector3(pos[0], 0, pos[2]));
    const mid = worldStart.clone().lerp(feedTarget, 0.5);
    mid.y = 0.016;
    const feedCurve = new THREE.CatmullRomCurve3([worldStart, mid, feedTarget]);
    const feedTube = new THREE.Mesh(
      new THREE.TubeGeometry(feedCurve, 12, 0.013, 7, false),
      trimMat
    );
    feedTube.castShadow = true;
    // Attach in world space via inverse transform or return separately
    group.userData.feedTube = feedTube;
  }

  return { group, redLedMat };
}

/**
 * Builds a 3D Wall Duplex Outlet faceplate + recessed duplex receptacles on the South wall.
 */
function buildWallDuplexOutlet(scene, pos) {
  const group = new THREE.Group();
  group.position.set(pos[0], pos[1], pos[2]);

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2d8,
    roughness: 0.42,
    metalness: 0.06,
  });
  const recMat = new THREE.MeshStandardMaterial({
    color: 0xf3f0e8,
    roughness: 0.38,
  });
  const slotMat = new THREE.MeshBasicMaterial({ color: 0x0e1014 });
  const screwMat = new THREE.MeshStandardMaterial({
    color: 0xb89b5e,
    metalness: 0.85,
    roughness: 0.25,
  });

  // Faceplate sitting proud of South wall (facing -Z into room)
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.138, 0.014),
    plateMat
  );
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  for (const ry of [0.032, -0.032]) {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.038, 0.018),
      recMat
    );
    block.position.set(0, ry, -0.003);
    group.add(block);

    for (const bx of [-0.009, 0.009]) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.0035, 0.012, 0.004),
        slotMat
      );
      slot.position.set(bx, ry + 0.005, -0.0115);
      group.add(slot);
    }
    const gnd = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8),
      slotMat
    );
    gnd.rotation.x = Math.PI * 0.5;
    gnd.position.set(0, ry - 0.009, -0.0115);
    group.add(gnd);
  }

  const centerScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.018, 10),
    screwMat
  );
  centerScrew.rotation.x = Math.PI * 0.5;
  group.add(centerScrew);

  scene.add(group);
  return group;
}

/**
 * Builds a chunky 3D molded AC Plug Head with grip ribs, strain-relief boot,
 * and 3 brass prongs (local +Y = cord exit, local -Y = brass prongs into socket).
 */
function createPlugHeadGroup(accentColor = 0x38bdf8) {
  const plugGroup = new THREE.Group();

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1d2129,
    roughness: 0.65,
    metalness: 0.1,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.4,
    metalness: 0.18,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe5b84b,
    metalness: 0.9,
    roughness: 0.2,
  });

  // Chunky molded plug block (local y from 0 to +0.052)
  const block = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.046, 0.048),
    rubberMat
  );
  block.position.y = 0.023;
  block.castShadow = true;
  plugGroup.add(block);

  // Colored identification collar + strain-relief boot
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.022, 0.012, 12),
    collarMat
  );
  collar.position.y = 0.051;
  plugGroup.add(collar);

  const boot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.018, 0.024, 12),
    rubberMat
  );
  boot.position.y = 0.068;
  plugGroup.add(boot);

  // Brass prongs sticking out local -Y (hidden inside socket when plugged, visible on floor when yanked!)
  const bladeGeo = new THREE.BoxGeometry(0.003, 0.022, 0.009);
  const b1 = new THREE.Mesh(bladeGeo, brassMat);
  b1.position.set(-0.009, -0.011, -0.006);
  const b2 = new THREE.Mesh(bladeGeo, brassMat);
  b2.position.set(0.009, -0.011, -0.006);
  const gndPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0028, 0.025, 8),
    brassMat
  );
  gndPin.position.set(0, -0.0125, 0.01);
  plugGroup.add(b1, b2, gndPin);

  return plugGroup;
}

/**
 * Builds the subtle pulsing amber/gold halo ring around a plugged-in socket.
 */
function createPlugHaloRing(isWallOutlet = false) {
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
    new THREE.TorusGeometry(0.048, 0.0055, 10, 26),
    ringMat
  );
  const disc = new THREE.Mesh(
    new THREE.RingGeometry(0.026, 0.056, 24),
    glowMat
  );

  if (!isWallOutlet) {
    torus.rotation.x = Math.PI * 0.5;
    disc.rotation.x = -Math.PI * 0.5;
  }

  haloGroup.add(torus, disc);
  haloGroup.userData = { ringMat, glowMat };
  return haloGroup;
}

const FALLBACK_DEVICE_ANCHORS = {
  pc_rig: new THREE.Vector3(-0.88, 0.88, -4.78),
  monitor_cluster: new THREE.Vector3(-2.35, 0.84, -4.82),
  lava_lamp_1: new THREE.Vector3(-3.75, 0.79, -4.34),
  server_rack: new THREE.Vector3(2.0, 0.35, -4.95),
  wifi_router: new THREE.Vector3(1.85, 1.87, -4.82),
  printer_cartesian: new THREE.Vector3(-6.18, 0.88, 0.05),
  printer_corexy: new THREE.Vector3(-6.18, 0.88, 2.35),
  lava_lamp_2: new THREE.Vector3(-1.65, 0.93, 4.84),
  lava_lamp_3: new THREE.Vector3(4.15, 0.97, 4.74),
};

export function buildCableSystem(registry, anchorSources = {}) {
  const scene = registry.scene;

  const resolveInitialAnchor = (deviceId) => {
    if (typeof anchorSources.getDevicePlugPos === 'function') {
      const found = anchorSources.getDevicePlugPos(deviceId);
      if (found) {
        return new THREE.Vector3(found.x, found.y, found.z);
      }
    }
    if (anchorSources.anchors && anchorSources.anchors[deviceId]) {
      const a = anchorSources.anchors[deviceId];
      return new THREE.Vector3(a.x, a.y, a.z);
    }
    const fb = FALLBACK_DEVICE_ANCHORS[deviceId];
    return fb ? fb.clone() : new THREE.Vector3(0, 0.5, 0);
  };

  // 1. Build 3 Surge-Protector Power Strips + 2 South Wall Duplex Outlets
  const stripA = buildPowerStripMesh({
    pos: [-1.35, 0.04, -4.35],
    rotY: 0,
    feedTarget: new THREE.Vector3(-0.95, 0.24, -5.33),
  });
  const stripB = buildPowerStripMesh({
    pos: [1.35, 0.04, -4.65],
    rotY: 0,
    feedTarget: new THREE.Vector3(1.75, 0.24, -5.33),
  });
  const stripC = buildPowerStripMesh({
    pos: [-5.55, 0.04, 1.15],
    rotY: Math.PI * 0.5,
    feedTarget: new THREE.Vector3(-6.82, 0.24, 1.55),
  });

  for (const strip of [stripA, stripB, stripC]) {
    scene.add(strip.group);
    if (strip.group.userData.feedTube) {
      scene.add(strip.group.userData.feedTube);
    }
  }

  buildWallDuplexOutlet(scene, [-1.25, 0.32, 5.33]);
  buildWallDuplexOutlet(scene, [3.55, 0.32, 5.33]);

  // Decorative baseboard outlet plates for the 3 power strips
  buildWallDuplexOutlet(scene, [-0.95, 0.24, -5.33]);
  buildWallDuplexOutlet(scene, [1.75, 0.24, -5.33]);

  // Shared braided cable textures
  const braidDark = createBraidedCordTexture('#1b1f27', '#2f3746');
  const braidCrimson = createBraidedCordTexture('#1e1b22', '#991b1b');
  const braidCyan = createBraidedCordTexture('#16232b', '#0e7490');
  const braidAmber = createBraidedCordTexture('#241e18', '#b45309');
  const braidIndustrial = createBraidedCordTexture('#1f2328', '#ca8a04');

  // 2. Define the 9 Unpluggable 3D Cables
  const cableSpecs = [
    {
      deviceId: 'lava_lamp_1',
      friendlyName: 'Desk Lava Lamp',
      chaosLabel: 'Unplugged Desk Lava Lamp! Groovy Vibe Ruined!',
      socketPos: new THREE.Vector3(-1.46, 0.046, -4.35),
      unpluggedPos: new THREE.Vector3(-1.76, 0.025, -3.86),
      floorMidOffset: new THREE.Vector3(-0.18, 0, 0.22),
      socketType: 'strip',
      collarColor: 0xff5522,
      braidTex: braidAmber,
      isDynamic: true,
    },
    {
      deviceId: 'monitor_cluster',
      friendlyName: 'Dual Monitors',
      chaosLabel: 'Unplugged Widescreen Monitors! Instant Blackout!',
      socketPos: new THREE.Vector3(-1.35, 0.046, -4.35),
      unpluggedPos: new THREE.Vector3(-1.42, 0.025, -3.76),
      floorMidOffset: new THREE.Vector3(0.0, 0, 0.16),
      socketType: 'strip',
      collarColor: 0x38bdf8,
      braidTex: braidDark,
      isDynamic: false,
    },
    {
      deviceId: 'pc_rig',
      friendlyName: 'Gaming PC',
      chaosLabel: 'Yanked Gaming Rig Power Cord! Unsaved Work Gone!',
      socketPos: new THREE.Vector3(-1.24, 0.046, -4.35),
      unpluggedPos: new THREE.Vector3(-0.98, 0.025, -3.82),
      floorMidOffset: new THREE.Vector3(0.16, 0, 0.18),
      socketType: 'strip',
      collarColor: 0xef4444,
      braidTex: braidCrimson,
      isDynamic: true,
    },
    {
      deviceId: 'wifi_router',
      friendlyName: 'Wi-Fi Router',
      chaosLabel: 'Killed Basement Wi-Fi! Whole House Offline!',
      socketPos: new THREE.Vector3(1.29, 0.046, -4.65),
      unpluggedPos: new THREE.Vector3(1.02, 0.025, -4.12),
      floorMidOffset: new THREE.Vector3(-0.15, 0, 0.18),
      socketType: 'strip',
      collarColor: 0x06b6d4,
      braidTex: braidCyan,
      isDynamic: true,
    },
    {
      deviceId: 'server_rack',
      friendlyName: 'Homelab Server Rack',
      chaosLabel: 'Pulled Homelab Server Cord! Uptime Reset to 0!',
      socketPos: new THREE.Vector3(1.41, 0.046, -4.65),
      unpluggedPos: new THREE.Vector3(1.48, 0.025, -4.06),
      floorMidOffset: new THREE.Vector3(0.14, 0, 0.15),
      socketType: 'strip',
      collarColor: 0xeab308,
      braidTex: braidIndustrial,
      isDynamic: false,
    },
    {
      deviceId: 'printer_cartesian',
      friendlyName: 'Cartesian 3D Printer',
      chaosLabel: 'Unplugged 3D Printer Mid-Layer! Print Doomed!',
      socketPos: new THREE.Vector3(-5.55, 0.046, 1.07),
      unpluggedPos: new THREE.Vector3(-5.02, 0.025, 0.84),
      floorMidOffset: new THREE.Vector3(0.18, 0, -0.14),
      socketType: 'strip',
      collarColor: 0xf97316,
      braidTex: braidAmber,
      isDynamic: false,
    },
    {
      deviceId: 'printer_corexy',
      friendlyName: 'CoreXY 3D Printer',
      chaosLabel: 'Cut CoreXY Printer Power! Chamber Blackout!',
      socketPos: new THREE.Vector3(-5.55, 0.046, 1.23),
      unpluggedPos: new THREE.Vector3(-5.00, 0.025, 1.48),
      floorMidOffset: new THREE.Vector3(0.18, 0, 0.14),
      socketType: 'strip',
      collarColor: 0x10b981,
      braidTex: braidDark,
      isDynamic: false,
    },
    {
      deviceId: 'lava_lamp_2',
      friendlyName: 'Shop Cart Lava Lamp',
      chaosLabel: 'Yanked Cyan Lava Lamp From Wall Outlet!',
      socketPos: new THREE.Vector3(-1.25, 0.352, 5.315),
      unpluggedPos: new THREE.Vector3(-1.26, 0.025, 4.82),
      floorMidOffset: new THREE.Vector3(0.08, 0, -0.12),
      socketType: 'south_wall',
      collarColor: 0x10e8b5,
      braidTex: braidCyan,
      isDynamic: true,
    },
    {
      deviceId: 'lava_lamp_3',
      friendlyName: 'Mini-Fridge Lava Lamp',
      chaosLabel: 'Unplugged Fridge Lava Lamp! Solar Glow Extinguished!',
      socketPos: new THREE.Vector3(3.55, 0.352, 5.315),
      unpluggedPos: new THREE.Vector3(3.54, 0.025, 4.82),
      floorMidOffset: new THREE.Vector3(-0.08, 0, -0.12),
      socketType: 'south_wall',
      collarColor: 0xffaa00,
      braidTex: braidAmber,
      isDynamic: true,
    },
  ];

  const cables = [];
  const _tmpQuat = new THREE.Quaternion();
  const _tmpOffset = new THREE.Vector3();

  const buildCurveGeometry = (cable) => {
    const plugPos = cable.currentPlugPos;
    const devPos = cable.currentDevicePos;
    const isWall = cable.socketType === 'south_wall';

    // Strain-relief exit point leaving the back of the plug head
    const p0 = new THREE.Vector3();
    if (cable.plugged) {
      if (isWall) {
        p0.set(plugPos.x, plugPos.y, plugPos.z - 0.068);
      } else {
        p0.set(plugPos.x, plugPos.y + 0.068, plugPos.z);
      }
    } else {
      // Unplugged plug lies sideways on floor; cord exits horizontally toward floor coil
      const toDev = new THREE.Vector3().subVectors(devPos, plugPos);
      toDev.y = 0;
      if (toDev.lengthSq() < 0.001) toDev.set(0, 0, -1);
      toDev.normalize();
      p0.copy(plugPos).addScaledVector(toDev, 0.068);
      p0.y = Math.max(0.022, plugPos.y);
    }

    const p1 = new THREE.Vector3();
    if (cable.plugged) {
      if (isWall) {
        p1.set(
          THREE.MathUtils.lerp(plugPos.x, devPos.x, 0.16),
          0.08,
          plugPos.z - 0.18
        );
      } else {
        p1.set(
          THREE.MathUtils.lerp(plugPos.x, devPos.x, 0.14) + cable.floorMidOffset.x * 0.5,
          0.11,
          THREE.MathUtils.lerp(plugPos.z, devPos.z, 0.14) + cable.floorMidOffset.z * 0.5
        );
      }
    } else {
      p1.set(
        THREE.MathUtils.lerp(p0.x, devPos.x, 0.22) + cable.floorMidOffset.x * 0.8,
        0.02,
        THREE.MathUtils.lerp(p0.z, devPos.z, 0.22) + cable.floorMidOffset.z * 0.8
      );
    }

    // Two realistic floor sag points so the cord drapes across the basement floor
    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, devPos.x, 0.42) + cable.floorMidOffset.x,
      0.019,
      THREE.MathUtils.lerp(p0.z, devPos.z, 0.42) + cable.floorMidOffset.z
    );

    const p3 = new THREE.Vector3(
      THREE.MathUtils.lerp(p0.x, devPos.x, 0.74) + cable.floorMidOffset.x * 0.4,
      0.022,
      THREE.MathUtils.lerp(p0.z, devPos.z, 0.74) + cable.floorMidOffset.z * 0.4
    );

    // Rise smoothly toward device's rear power inlet
    const p4 = new THREE.Vector3(
      THREE.MathUtils.lerp(p3.x, devPos.x, 0.72),
      Math.max(0.025, devPos.y - 0.16),
      THREE.MathUtils.lerp(p3.z, devPos.z, 0.72)
    );

    const rawCurve = new THREE.CatmullRomCurve3(
      [p0, p1, p2, p3, p4, devPos.clone()],
      false,
      'catmullrom',
      0.38
    );

    // Clamp intermediate spline samples above y = 0.017 so cords never clip below the floor
    const sampled = rawCurve.getPoints(22);
    for (let i = 1; i < sampled.length - 1; i++) {
      if (sampled[i].y < 0.017) {
        sampled[i].y = 0.017;
      }
    }
    const cleanCurve = new THREE.CatmullRomCurve3(sampled, false, 'centripetal');
    return new THREE.TubeGeometry(cleanCurve, 28, 0.016, 8, false);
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

    // Check if device is registered as a physics dynamic prop so we can track live rotation/translation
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

    const isWall = spec.socketType === 'south_wall';
    const pluggedQuat = new THREE.Quaternion();
    if (isWall) {
      // Prongs (-Y) point +Z into South wall; strain-relief (+Y) points -Z into room
      pluggedQuat.setFromEuler(new THREE.Euler(-Math.PI * 0.5, 0, 0));
    } else {
      // Prongs (-Y) point straight down into floor power strip
      pluggedQuat.identity();
    }

    // Resting orientation on floor when unplugged (lying sideways with brass prongs visible!)
    const yawToDev = Math.atan2(
      initDevicePos.x - spec.unpluggedPos.x,
      initDevicePos.z - spec.unpluggedPos.z
    );
    const unpluggedQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(Math.PI * 0.5, yawToDev, 0.35 * (i % 2 === 0 ? 1 : -1))
    );

    const plugGroup = createPlugHeadGroup(spec.collarColor);
    scene.add(plugGroup);

    const haloGroup = createPlugHaloRing(isWall);
    haloGroup.position.copy(spec.socketPos);
    if (isWall) {
      haloGroup.position.z -= 0.008;
    } else {
      haloGroup.position.y += 0.004;
    }
    scene.add(haloGroup);

    const cordMat = new THREE.MeshStandardMaterial({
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
      phase: i * 0.72,
    };

    refreshCableMesh(cable);
    cables.push(cable);

    registry.registerInteractable({
      id,
      type: 'cable',
      getWorldPos: (target = new THREE.Vector3()) => target.copy(cable.socketPos),
      radius: 1.15,
      prompt: `Yank ${spec.friendlyName} Cable!`,
      canInteract: () => cable.plugged,
      onInteract: () => unplugCable(cable),
      onReset: () => resetCable(cable),
    });
  }

  // Update loop: pulse indicator halos, animate unplugged cord recoil, & auto-yank stretched dynamic cords
  registry.registerUpdatable((dt, elapsed) => {
    for (let i = 0; i < cables.length; i++) {
      const cable = cables[i];

      // 1. Update live device anchor if dynamic prop moved
      if (cable.propRec && cable.localPropOffset) {
        _tmpQuat.copy(cable.propRec.mesh.quaternion);
        _tmpOffset.copy(cable.localPropOffset).applyQuaternion(_tmpQuat);
        cable.currentDevicePos.copy(cable.propRec.mesh.position).add(_tmpOffset);
      } else if (cable.isDynamic && typeof anchorSources.getDevicePlugPos === 'function') {
        const live = anchorSources.getDevicePlugPos(cable.deviceId);
        if (live) {
          cable.currentDevicePos.set(live.x, live.y, live.z);
        }
      }

      // 2. Auto-yank from tension if dynamic device is knocked > 1.3m from its initial anchor
      if (
        cable.plugged &&
        cable.isDynamic &&
        cable.currentDevicePos.distanceTo(cable.initialDevicePos) > 1.3
      ) {
        unplugCable(cable);
      }

      // 3. Subtle pulsing amber/gold halo ring while plugged in
      if (cable.plugged) {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * 3.4 + cable.phase);
        const scale = 0.92 + wave * 0.22;
        cable.haloGroup.scale.setScalar(scale);
        cable.haloGroup.userData.ringMat.opacity = 0.52 + wave * 0.38;
        cable.haloGroup.userData.glowMat.opacity = 0.14 + wave * 0.20;
      }

      // 4. Pop-out & recoil floor animation when unplugged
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
        // Parabolic pop arc + tiny floor bounce
        const arc = Math.sin(t * Math.PI) * 0.19;
        const bounce = t > 0.72 ? Math.abs(Math.sin((t - 0.72) * Math.PI * 3.5)) * 0.025 * (1 - t) : 0;
        cable.currentPlugPos.y += arc + bounce;

        if (cable.recoilProgress >= 1) {
          cable.animating = false;
          cable.currentPlugPos.copy(cable.unpluggedPos);
        }
        needsMeshRebuild = true;
      }

      if (
        cable.currentDevicePos.distanceToSquared(cable.lastRenderedDevicePos) > 0.00008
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
      const target = cables.find((c) => c.deviceId === deviceId || c.id === deviceId);
      if (target) unplugCable(target);
    },
  };
}
