import * as THREE from 'three';

function createLabelTexture({
  bg = '#f4efe4',
  border = '#d1432a',
  text = 'FRAGILE',
  subtext = '',
  textColor = '#1c1e22',
  stripe = false,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFridgeNoteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff08a';
  ctx.fillRect(0, 0, 192, 192);
  ctx.fillStyle = '#f3d85b';
  ctx.fillRect(0, 0, 192, 24);

  ctx.fillStyle = '#26282e';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DO NOT GIVE', 96, 62);
  ctx.fillText('ORANGE EXTRA', 96, 94);
  ctx.fillStyle = '#c81d25';
  ctx.font = '900 24px sans-serif';
  ctx.fillText('CATNIP!!', 96, 130);
  ctx.fillStyle = '#444';
  ctx.font = 'italic 16px sans-serif';
  ctx.fillText('(he already knows)', 96, 164);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrtScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(128, 96, 12, 128, 96, 140);
  grad.addColorStop(0, '#2a3c34');
  grad.addColorStop(1, '#121a17');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = 'rgba(110, 255, 170, 0.08)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 192; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.ellipse(76, 52, 46, 18, -0.35, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function enableShadows(root, cast = true, receive = true) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      let shouldCast = cast;
      if (shouldCast && obj.geometry) {
        if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
        if (obj.geometry.boundingSphere && obj.geometry.boundingSphere.radius < 0.085) {
          shouldCast = false;
        }
      }
      obj.castShadow = shouldCast;
      obj.receiveShadow = receive;
    }
  });
}

/**
 * Reusable Animated Glowing Lava Lamp constructor (~0.42m tall, base radius 0.095m).
 * Local origin [0, 0, 0] matches the center of the 0.42m cylinder collider (y in [-0.21, +0.21]).
 */
function createLavaLamp(registry, {
  id,
  pos,
  waxHex,
  liquidHex,
  metalHex = 0xc8cfd8,
  metalRoughness = 0.26,
  plugDirZ = 1,
}) {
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

  // Rubber foot pad: y = -0.21 .. -0.198
  const foot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.095, 0.012, 20),
    rubberFootMat
  );
  foot.position.y = -0.204;
  group.add(foot);

  // Lower flared spun-aluminum cone: y = -0.198 .. -0.112
  const lowerCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.094, 0.086, 22),
    metalMat
  );
  lowerCone.position.y = -0.155;
  group.add(lowerCone);

  // Accent neck ring at waist of double-cone: y = -0.112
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

  // Upper inverted cone cradle holding glass bottle: y = -0.112 .. -0.054
  const upperCradle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.052, 0.058, 22),
    metalMat
  );
  upperCradle.position.y = -0.083;
  group.add(upperCradle);

  // Strain-relief power cord nub exiting rear of base
  const cordBoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.011, 0.024, 8),
    rubberFootMat
  );
  cordBoot.rotation.x = Math.PI * 0.5;
  cordBoot.position.set(0, -0.185, plugDirZ * 0.088);
  group.add(cordBoot);

  // Translucent tinted glass body: y = -0.054 .. +0.138 (height 0.192)
  // Uses MeshStandardMaterial (no transmission FBO pass) for 100% Xbox Edge / ANGLE compatibility!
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
  glassBody.castShadow = false;
  group.add(glassBody);

  // Warm bottom heating coil glow disc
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

  // Top spun-aluminum cap: y = +0.138 .. +0.204 + dome finial to +0.21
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

  // Lightweight intensity tracker (avoids extra per-fragment PBR PointLight unroll on Xbox ANGLE)
  const pointLight = { intensity: 1.4 };

  // 5 internal emissive wax blobs that smoothly rise, stretch, bob, and sink asynchronously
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
    { r: 0.023, speed: 0.36, phase: 5.40, wander: 0.012, angle: 5.7 },
  ];

  for (let i = 0; i < blobConfigs.length; i++) {
    const cfg = blobConfigs[i];
    const mesh = new THREE.Mesh(blobGeo, waxMat);
    mesh.scale.setScalar(cfg.r);
    mesh.position.set(0, -0.02 + i * 0.028, 0);
    group.add(mesh);
    blobs.push({ mesh, ...cfg, curT: (i * 0.2) % 1 });
  }

  // Cracked & spilled state group (shown on break, hidden on reset)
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

  enableShadows(group, true, true);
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
      pointLight.intensity = state.powered ? 0.25 : 0.0;
      glassMat.opacity = 0.58;
      glassMat.emissiveIntensity = state.powered ? 0.12 : 0.02;
      waxMat.emissiveIntensity = state.powered ? 0.45 : 0.05;
      coilMat.emissiveIntensity = state.powered ? 0.35 : 0.02;
    } else if (!state.powered) {
      brokenGroup.visible = false;
      pointLight.intensity = 0.0;
      glassMat.opacity = 0.32;
      glassMat.emissiveIntensity = 0.02;
      waxMat.emissiveIntensity = 0.08;
      coilMat.emissiveIntensity = 0.04;
    } else {
      brokenGroup.visible = false;
      pointLight.intensity = 1.4;
      glassMat.opacity = 0.34;
      glassMat.emissiveIntensity = 0.22;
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
    category: 'lava_lamp',
    scoreValue: 180,
    label: 'Groovy Lava Lamp Toppled!',
    fragile: true,
    breakBonus: 140,
    breakLabel: 'Lava Lamp Meltdown!',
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

  registry.registerUpdatable((dt, elapsed) => {
    // Update live plug anchor position in world space
    _tmpOffset.copy(localAnchorOffset).applyQuaternion(group.quaternion);
    liveAnchor.copy(group.position).add(_tmpOffset);

    const activeFlow = state.powered && !state.broken;
    const targetHeat = activeFlow ? 1.0 : 0.0;
    state.heatFactor += (targetHeat - state.heatFactor) * Math.min(1, dt * 2.4);

    if (state.powered && !state.broken) {
      state.simTime += dt;
      // Subtle organic molten pulse on point light
      pointLight.intensity = 1.36 + Math.sin(elapsed * 2.3 + blobs[0].phase) * 0.1;
    }

    const minY = -0.034;
    const maxY = 0.114;

    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      const wave = Math.sin(state.simTime * b.speed + b.phase);
      const bob = Math.sin(state.simTime * (b.speed * 2.3) + b.phase * 1.7) * 0.06;
      const activeNorm = THREE.MathUtils.clamp((wave + 1) * 0.5 + bob, 0, 1);

      // When unpowered or broken, blobs cool & settle toward the bottom pool
      const settledNorm = 0.06 + i * 0.045;
      const u = THREE.MathUtils.lerp(settledNorm, activeNorm, state.heatFactor);
      const y = THREE.MathUtils.lerp(minY, maxY, u);

      // Stretch vertically in mid-column while rising/sinking, squash slightly at ends
      const midFactor = Math.sin(u * Math.PI); // 0 at ends, 1 in middle
      const stretchY = 1.0 + midFactor * 0.48 * state.heatFactor - (1 - state.heatFactor) * 0.18;
      const squashXZ = 1.0 / Math.sqrt(Math.max(0.65, stretchY));

      // Keep radial drift strictly inside tapered glass cone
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

/**
 * Builds the sturdy small metal rolling shop cart at [-1.65, 0.45, 4.75], size [0.65, 0.90, 0.55].
 */
function buildRollingShopCart(registry) {
  const pos = [-1.65, 0.45, 4.75];
  const size = [0.65, 0.90, 0.55];
  const [w, h, d] = size;

  const cartGroup = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x2d3540,
    metalness: 0.72,
    roughness: 0.34,
  });
  const trayMat = new THREE.MeshStandardMaterial({
    color: 0x3b4552,
    metalness: 0.64,
    roughness: 0.38,
  });
  const matPadMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    roughness: 0.85,
    metalness: 0.08,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.75,
    metalness: 0.15,
  });

  // 3 horizontal steel trays (bottom y=-0.34, mid y=-0.02, top y=+0.43; local top surface at +0.45)
  const shelfLocalYs = [-0.34, -0.02, 0.425];
  for (let i = 0; i < shelfLocalYs.length; i++) {
    const sy = shelfLocalYs[i];
    const tray = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), trayMat);
    tray.position.y = sy;
    cartGroup.add(tray);

    // Raised perimeter lips on trays
    const lipH = 0.026;
    const lipFB = new THREE.BoxGeometry(w, lipH, 0.018);
    const lipLR = new THREE.BoxGeometry(0.018, lipH, d);
    const frontLip = new THREE.Mesh(lipFB, frameMat);
    frontLip.position.set(0, sy + 0.022, -d * 0.5 + 0.009);
    const backLip = new THREE.Mesh(lipFB, frameMat);
    backLip.position.set(0, sy + 0.022, d * 0.5 - 0.009);
    const leftLip = new THREE.Mesh(lipLR, frameMat);
    leftLip.position.set(-w * 0.5 + 0.009, sy + 0.022, 0);
    const rightLip = new THREE.Mesh(lipLR, frameMat);
    rightLip.position.set(w * 0.5 - 0.009, sy + 0.022, 0);
    cartGroup.add(frontLip, backLip, leftLip, rightLip);
  }

  // Ribbed rubber top work mat (sits right at local y = +0.45 => world y = 0.90)
  const topMat = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.04, 0.01, d - 0.04),
    matPadMat
  );
  topMat.position.y = 0.445;
  cartGroup.add(topMat);

  // 4 angle-iron corner posts + 4 caster wheels
  const postGeo = new THREE.BoxGeometry(0.034, h - 0.09, 0.034);
  const wheelGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.028, 14);
  const forkGeo = new THREE.BoxGeometry(0.04, 0.045, 0.04);

  const xs = [-w * 0.5 + 0.022, w * 0.5 - 0.022];
  const zs = [-d * 0.5 + 0.022, d * 0.5 - 0.022];
  for (const cx of xs) {
    for (const cz of zs) {
      const post = new THREE.Mesh(postGeo, frameMat);
      post.position.set(cx, 0.04, cz);
      cartGroup.add(post);

      const fork = new THREE.Mesh(forkGeo, trayMat);
      fork.position.set(cx * 0.88, -0.385, cz * 0.88);
      cartGroup.add(fork);

      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(cx * 0.88, -0.45 + 0.042, cz * 0.88);
      cartGroup.add(wheel);
    }
  }

  // Tubular push handle on right side
  const handleBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, d * 0.76, 12),
    trayMat
  );
  handleBar.rotation.x = Math.PI * 0.5;
  handleBar.position.set(w * 0.5 + 0.045, 0.41, 0);
  cartGroup.add(handleBar);

  enableShadows(cartGroup, true, true);

  registry.addStaticBox({
    size,
    pos,
    mesh: cartGroup,
    material: registry.materials.metal,
    climbable: true,
    tag: 'rolling_shop_cart',
  });
}

/**
 * Builds the Basement Mini-Fridge at [4.15, 0.47, 4.75] (size [0.68, 0.94, 0.65], top at y = 0.94)
 * plus the Glass Jar of Deluxe Cat Treats and 3 Soda Cans on top.
 */
function buildMiniFridgeAndTopProps(registry) {
  const size = [0.68, 0.94, 0.65];
  const pos = [4.15, 0.47, 4.75];
  const [w, h, d] = size;

  const fridgeGroup = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e2229,
    metalness: 0.42,
    roughness: 0.46,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xcbd3dc,
    metalness: 0.78,
    roughness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeef3f8,
    metalness: 0.92,
    roughness: 0.14,
  });
  const gasketMat = new THREE.MeshStandardMaterial({
    color: 0x121417,
    roughness: 0.9,
  });

  // Main black cabinet body
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(w, h - 0.03, d - 0.05),
    bodyMat
  );
  cabinet.position.set(0, 0.015, 0.025);
  fridgeGroup.add(cabinet);

  // Rubber door seal + Brushed Stainless Front Door facing North (-z)
  const gasket = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.02, h - 0.05, 0.02),
    gasketMat
  );
  gasket.position.set(0, 0.015, -d * 0.5 + 0.045);
  fridgeGroup.add(gasket);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.01, h - 0.04, 0.036),
    stainlessMat
  );
  door.position.set(0, 0.015, -d * 0.5 + 0.018);
  fridgeGroup.add(door);

  // Chrome vertical bar handle on left side of door
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.36, 12),
    chromeMat
  );
  handle.position.set(-w * 0.5 + 0.065, 0.14, -d * 0.5 - 0.022);
  fridgeGroup.add(handle);
  for (const hy of [-0.02, 0.30]) {
    const standoff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.035, 10),
      chromeMat
    );
    standoff.rotation.x = Math.PI * 0.5;
    standoff.position.set(-w * 0.5 + 0.065, hy, -d * 0.5 - 0.004);
    fridgeGroup.add(standoff);
  }

  // Retro brand badge ("CHILL-MATIC")
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.024, 0.008),
    chromeMat
  );
  badge.position.set(0.14, 0.36, -d * 0.5 - 0.003);
  fridgeGroup.add(badge);

  //Sticky Note + Colorful Retro Magnets on Front Door!
  const noteMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.14),
    new THREE.MeshStandardMaterial({
      map: createFridgeNoteTexture(),
      roughness: 0.75,
    })
  );
  noteMesh.rotation.y = Math.PI;
  noteMesh.rotation.z = 0.08;
  noteMesh.position.set(0.06, 0.14, -d * 0.5 - 0.003);
  fridgeGroup.add(noteMesh);

  const magnetSpecs = [
    { x: 0.06, y: 0.20, color: 0xef4444, r: 0.018, kind: 'disc' }, // Red magnet holding sticky note
    { x: -0.11, y: 0.28, color: 0x10e8b5, r: 0.024, kind: 'fish' }, // Cyan fish magnet
    { x: 0.18, y: -0.06, color: 0xf59e0b, r: 0.028, kind: 'pizza' }, // Pizza slice magnet
    { x: -0.08, y: -0.14, color: 0xff5522, r: 0.022, kind: 'star' }, // Coral retro badge magnet
    { x: 0.08, y: -0.24, color: 0x38bdf8, r: 0.02, kind: 'bar' }, // Sky blue bar magnet
  ];

  for (const m of magnetSpecs) {
    let magMesh;
    const mat = new THREE.MeshStandardMaterial({
      color: m.color,
      roughness: 0.32,
      metalness: 0.18,
    });
    if (m.kind === 'pizza') {
      magMesh = new THREE.Mesh(new THREE.ConeGeometry(m.r, 0.05, 3), mat);
      magMesh.rotation.z = 0.6;
      magMesh.scale.set(1, 1, 0.3);
    } else if (m.kind === 'bar') {
      magMesh = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.01), mat);
      magMesh.rotation.z = -0.15;
    } else if (m.kind === 'fish') {
      magMesh = new THREE.Mesh(new THREE.SphereGeometry(m.r, 10, 8), mat);
      magMesh.scale.set(1.4, 0.75, 0.35);
    } else {
      magMesh = new THREE.Mesh(new THREE.CylinderGeometry(m.r, m.r, 0.01, 14), mat);
      magMesh.rotation.x = Math.PI * 0.5;
    }
    magMesh.position.set(m.x, m.y, -d * 0.5 - 0.006);
    fridgeGroup.add(magMesh);
  }

  // 4 leveling feet at bottom
  for (const fx of [-w * 0.4, w * 0.4]) {
    for (const fz of [-d * 0.4, d * 0.4]) {
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.032, 0.03, 10),
        gasketMat
      );
      foot.position.set(fx, -h * 0.5 + 0.015, fz);
      fridgeGroup.add(foot);
    }
  }

  enableShadows(fridgeGroup, true, true);

  registry.addStaticBox({
    size,
    pos,
    mesh: fridgeGroup,
    material: registry.materials.metal,
    climbable: true,
    tag: 'mini_fridge',
  });

  // Glass Jar of Deluxe Cat Treats on top of Mini-Fridge
  const jarGroup = new THREE.Group();
  const jarGlassMat = new THREE.MeshStandardMaterial({
    color: 0xeef7ff,
    transparent: true,
    opacity: 0.38,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
  });
  const jarBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.066, 0.16, 18),
    jarGlassMat
  );
  jarBody.position.y = -0.012;
  jarGroup.add(jarBody);

  const jarLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.058, 0.028, 18),
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.65,
      roughness: 0.28,
    })
  );
  jarLid.position.y = 0.081;
  jarGroup.add(jarLid);

  // Label band on treat jar
  const treatLabelTex = createLabelTexture({
    bg: '#fff8dc',
    border: '#d97706',
    text: 'CATNIP',
    subtext: 'DELUXE TREATS',
    textColor: '#7c2d12',
  });
  const jarLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0655, 0.0665, 0.072, 18, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    new THREE.MeshStandardMaterial({
      map: treatLabelTex,
      roughness: 0.6,
      side: THREE.DoubleSide,
    })
  );
  jarLabel.rotation.y = Math.PI;
  jarLabel.position.y = -0.01;
  jarGroup.add(jarLabel);

  // Visible crunchy catnip treats packed inside the jar!
  const treatColors = [0xd98a3c, 0xb45309, 0x65a30d, 0xeab308];
  const treatGeo = new THREE.DodecahedronGeometry(0.013, 0);
  for (let t = 0; t < 24; t++) {
    const tMesh = new THREE.Mesh(
      treatGeo,
      new THREE.MeshStandardMaterial({
        color: treatColors[t % treatColors.length],
        roughness: 0.78,
      })
    );
    const layer = Math.floor(t / 6);
    const ang = (t % 6) * (Math.PI / 3) + layer * 0.5;
    const rad = (t % 2 === 0 ? 0.036 : 0.018);
    tMesh.position.set(
      Math.cos(ang) * rad,
      -0.068 + layer * 0.028,
      Math.sin(ang) * rad
    );
    tMesh.scale.set(1.2, 0.65, 0.9);
    tMesh.rotation.set(t * 0.7, ang, t * 0.4);
    jarGroup.add(tMesh);
  }
  enableShadows(jarGroup, true, true);
  jarBody.castShadow = false;

  registry.addDynamicProp({
    id: 'cat_treats_jar',
    mesh: jarGroup,
    cylinder: {
      radiusTop: 0.062,
      radiusBottom: 0.066,
      height: 0.19,
      segments: 12,
    },
    mass: 0.55,
    pos: [3.92, 0.94 + 0.095, 4.56],
    material: registry.materials.glass,
    category: 'shelf_fall',
    scoreValue: 160,
    label: 'Cat Treats Jar Knocked Off Fridge!',
    fragile: true,
    breakBonus: 120,
    breakLabel: 'JACKPOT! Catnip Treats Liberated!',
    breakEffect: 'screws',
    breakColor: 0xd98a3c,
    soundMaterial: 'glass',
  });

  // 3 Soda Cans on top of Mini-Fridge
  const sodaSpecs = [
    { id: 'fridge_soda_1', pos: [4.37, 0.94 + 0.06, 4.52], color: 0xdc2626, stripe: 0xfef2f2, name: 'Cherry Fizz Can' },
    { id: 'fridge_soda_2', pos: [4.39, 0.94 + 0.06, 4.67], color: 0x16a34a, stripe: 0xfef08a, name: 'Citrus Volt Can' },
    { id: 'fridge_soda_3', pos: [4.34, 0.94 + 0.06, 4.82], color: 0xeab308, stripe: 0x1e293b, name: 'Ginger Spark Can' },
  ];

  const canBodyGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.104, 14);
  const canRimGeo = new THREE.CylinderGeometry(0.029, 0.032, 0.008, 14);
  const alumMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.88,
    roughness: 0.2,
  });

  for (const s of sodaSpecs) {
    const canGroup = new THREE.Group();
    const wrapMat = new THREE.MeshStandardMaterial({
      color: s.color,
      metalness: 0.45,
      roughness: 0.3,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: s.stripe,
      metalness: 0.35,
      roughness: 0.35,
    });
    const body = new THREE.Mesh(canBodyGeo, wrapMat);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0325, 0.0325, 0.026, 14),
      bandMat
    );
    const topRim = new THREE.Mesh(canRimGeo, alumMat);
    topRim.position.y = 0.056;
    const botRim = new THREE.Mesh(canRimGeo, alumMat);
    botRim.rotation.x = Math.PI;
    botRim.position.y = -0.056;

    canGroup.add(body, band, topRim, botRim);
    enableShadows(canGroup, true, true);

    registry.addDynamicProp({
      id: s.id,
      mesh: canGroup,
      cylinder: {
        radiusTop: 0.031,
        radiusBottom: 0.032,
        height: 0.12,
        segments: 12,
      },
      mass: 0.28,
      pos: s.pos,
      material: registry.materials.metal,
      category: 'shelf_fall',
      scoreValue: 55,
      label: `${s.name} Sent Flying!`,
      soundMaterial: 'metal',
    });
  }

  return new THREE.Vector3(4.15, 0.18, 5.05);
}

/**
 * Builds an industrial 4-tier heavy-duty steel storage shelving unit.
 * Every tier is registered via addStaticBox(..., climbable: true).
 */
function buildIndustrialRack(registry, {
  centerX,
  centerZ,
  width,
  depth,
  tierTopYs = [0.16, 0.94, 1.70, 2.46],
  tag,
}) {
  const frameGroup = new THREE.Group();
  frameGroup.position.set(centerX, 0, centerZ);

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x2c3540,
    metalness: 0.72,
    roughness: 0.36,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0xd95d24,
    metalness: 0.45,
    roughness: 0.38,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x8b6f4e,
    roughness: 0.82,
    metalness: 0.06,
  });

  const totalPostH = 2.58;
  const postGeo = new THREE.BoxGeometry(0.044, totalPostH, 0.044);
  const footGeo = new THREE.BoxGeometry(0.075, 0.012, 0.075);

  const pXs = [-width * 0.5 + 0.022, width * 0.5 - 0.022];
  const pZs = [-depth * 0.5 + 0.022, depth * 0.5 - 0.022];

  for (const px of pXs) {
    for (const pz of pZs) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, totalPostH * 0.5, pz);
      frameGroup.add(post);

      const foot = new THREE.Mesh(footGeo, postMat);
      foot.position.set(px, 0.006, pz);
      frameGroup.add(foot);
    }
  }

  // Diagonal side bracing struts for authentic warehouse rack look
  const isWideX = width > depth;
  for (let t = 0; t < tierTopYs.length - 1; t++) {
    const y0 = tierTopYs[t];
    const y1 = tierTopYs[t + 1];
    const midY = (y0 + y1) * 0.5;
    if (isWideX) {
      for (const sx of pXs) {
        const brace = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.018, depth * 0.92),
          postMat
        );
        brace.position.set(sx, midY, 0);
        brace.rotation.x = (t % 2 === 0 ? 1 : -1) * 0.52;
        frameGroup.add(brace);
      }
    } else {
      for (const sz of pZs) {
        const brace = new THREE.Mesh(
          new THREE.BoxGeometry(width * 0.92, 0.018, 0.018),
          postMat
        );
        brace.position.set(0, midY, sz);
        brace.rotation.z = (t % 2 === 0 ? 1 : -1) * 0.52;
        frameGroup.add(brace);
      }
    }
  }

  enableShadows(frameGroup, true, true);
  registry.scene.add(frameGroup);

  const shelfThickness = 0.04;
  for (let i = 0; i < tierTopYs.length; i++) {
    const topY = tierTopYs[i];
    const tierGroup = new THREE.Group();

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.02, shelfThickness - 0.008, depth - 0.02),
      deckMat
    );
    deck.position.y = 0.004;
    tierGroup.add(deck);

    // Front/back/side orange industrial Z-beams
    const beamFB = new THREE.BoxGeometry(width, shelfThickness, 0.028);
    const beamLR = new THREE.BoxGeometry(0.028, shelfThickness, depth);
    const b1 = new THREE.Mesh(beamFB, beamMat);
    b1.position.z = -depth * 0.5 + 0.014;
    const b2 = new THREE.Mesh(beamFB, beamMat);
    b2.position.z = depth * 0.5 - 0.014;
    const b3 = new THREE.Mesh(beamLR, beamMat);
    b3.position.x = -width * 0.5 + 0.014;
    const b4 = new THREE.Mesh(beamLR, beamMat);
    b4.position.x = width * 0.5 - 0.014;
    tierGroup.add(b1, b2, b3, b4);

    enableShadows(tierGroup, true, true);

    registry.addStaticBox({
      size: [width, shelfThickness, depth],
      pos: [centerX, topY - shelfThickness * 0.5, centerZ],
      mesh: tierGroup,
      material: registry.materials.metal,
      climbable: true,
      tag: `${tag}_tier_${i + 1}`,
    });
  }
}

/**
 * Builds staggered Climbable Step Crates on the ends of the storage racks
 * (y = 0.48/0.52 -> 0.94 -> 1.32 -> 1.70 -> 2.08 -> 2.46) so cats can climb to the highest tier!
 */
function buildClimbableStepCrates(registry) {
  const woodLight = new THREE.MeshStandardMaterial({
    color: 0xb88b58,
    roughness: 0.82,
    metalness: 0.04,
  });
  const woodTrim = new THREE.MeshStandardMaterial({
    color: 0x8f6639,
    roughness: 0.86,
    metalness: 0.04,
  });
  const cratePlastic = new THREE.MeshStandardMaterial({
    color: 0x2c4a63,
    roughness: 0.58,
    metalness: 0.08,
  });

  const makeCrateColumn = ({ size, topY, x, z, tag, style = 'wood' }) => {
    const [w, , d] = size;
    const h = topY;
    const group = new THREE.Group();

    // Subdivide tall stacks into realistic stacked shipping crates (~0.38m-0.52m each)
    const numBoxes = Math.max(1, Math.round(h / 0.44));
    const unitH = h / numBoxes;

    for (let i = 0; i < numBoxes; i++) {
      const localY = -h * 0.5 + unitH * (i + 0.5);
      const usePlastic = style === 'mixed' && i === numBoxes - 1;
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.018, unitH - 0.014, d - 0.018),
        usePlastic ? cratePlastic : woodLight
      );
      core.position.y = localY;
      group.add(core);

      // Corner battens + top/bottom rims for wooden shipping crate silhouette
      const rimTop = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.024, d),
        usePlastic ? cratePlastic : woodTrim
      );
      rimTop.position.y = localY + unitH * 0.5 - 0.012;
      group.add(rimTop);

      const rimBot = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.024, d),
        usePlastic ? cratePlastic : woodTrim
      );
      rimBot.position.y = localY - unitH * 0.5 + 0.012;
      group.add(rimBot);
    }

    enableShadows(group, true, true);
    registry.addStaticBox({
      size: [w, h, d],
      pos: [x, h * 0.5, z],
      mesh: group,
      material: registry.materials.wood,
      climbable: true,
      tag,
    });
  };

  // Southeast staggered step-crate staircase for Storage Rack East (0.52 -> 0.94 -> 1.32 -> 1.70 -> 2.08 -> 2.46)
  makeCrateColumn({ size: [0.50, 0.52, 0.50], topY: 0.52, x: 5.02, z: 4.65, tag: 'step_crate_e0', style: 'mixed' });
  makeCrateColumn({ size: [0.54, 0.94, 0.54], topY: 0.94, x: 5.58, z: 4.82, tag: 'step_crate_e1', style: 'wood' });
  makeCrateColumn({ size: [0.56, 1.32, 0.52], topY: 1.32, x: 6.28, z: 4.34, tag: 'step_crate_e2', style: 'mixed' });
  makeCrateColumn({ size: [0.56, 1.70, 0.50], topY: 1.70, x: 6.28, z: 4.92, tag: 'step_crate_e3', style: 'wood' });
  makeCrateColumn({ size: [0.52, 2.08, 0.52], topY: 2.08, x: 5.68, z: 4.30, tag: 'step_crate_e4', style: 'wood' });

  // West-end staggered step-crate staircase for Storage Rack South (0.48 -> Cart 0.90 / Tier 0.94 -> 1.32 -> Tier 1.70 -> 2.08 -> Tier 2.46)
  makeCrateColumn({ size: [0.46, 0.48, 0.46], topY: 0.48, x: -1.05, z: 4.28, tag: 'step_crate_s0', style: 'mixed' });
  makeCrateColumn({ size: [0.50, 1.32, 0.48], topY: 1.32, x: -0.60, z: 4.92, tag: 'step_crate_s1', style: 'wood' });
  makeCrateColumn({ size: [0.48, 2.08, 0.46], topY: 2.08, x: -0.60, z: 4.38, tag: 'step_crate_s2', style: 'mixed' });
}

/**
 * Populates the 4 tiers across both Storage Rack South and Storage Rack East
 * with 38 varied dynamic storage props (category: 'shelf_fall').
 */
function populateStorageRacks(registry) {
  const labelTexCache = new Map();
  const getBoxLabelTex = (title) => {
    if (!labelTexCache.has(title)) {
      const urgent = title === 'FRAGILE' || title === 'DO NOT DROP';
      labelTexCache.set(
        title,
        createLabelTexture({
          bg: urgent ? '#fff4f2' : '#f7f3e8',
          border: urgent ? '#d92626' : '#2b303a',
          text: title,
          subtext: urgent ? 'HANDLE WITH CARE' : 'BASEMENT ARCHIVE',
          textColor: urgent ? '#b91c1c' : '#1b1e24',
          stripe: urgent,
        })
      );
    }
    return labelTexCache.get(title);
  };

  const cardboardShades = [0xb98b56, 0xa97c48, 0xc49a68, 0x9e7240];
  const tapeMat = new THREE.MeshStandardMaterial({
    color: 0xd4b483,
    roughness: 0.42,
    metalness: 0.05,
  });

  let propCounter = 0;

  // 1. Labeled Cardboard Archive Box builder
  const spawnArchiveBox = ({ pos, size, labelText, faceAxis = '-z', rotY = 0 }) => {
    propCounter++;
    const [w, h, d] = size;
    const group = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({
      color: cardboardShades[propCounter % cardboardShades.length],
      roughness: 0.85,
      metalness: 0.02,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
    group.add(body);

    // Removable lid lip + packing tape strip
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.012, 0.042, d + 0.012),
      boxMat
    );
    lid.position.y = h * 0.5 - 0.02;
    group.add(lid);

    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(faceAxis === '-z' ? 0.048 : w + 0.015, 0.046, faceAxis === '-z' ? d + 0.015 : 0.048),
      tapeMat
    );
    tape.position.y = h * 0.5 - 0.018;
    group.add(tape);

    const labelMat = new THREE.MeshStandardMaterial({
      map: getBoxLabelTex(labelText),
      roughness: 0.65,
    });
    const labelPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(w, d) * 0.78, h * 0.48),
      labelMat
    );
    if (faceAxis === '-z') {
      labelPlane.rotation.y = Math.PI;
      labelPlane.position.set(0, -0.01, -d * 0.5 - 0.002);
    } else {
      labelPlane.rotation.y = -Math.PI * 0.5;
      labelPlane.position.set(-w * 0.5 - 0.002, -0.01, 0);
    }
    group.add(labelPlane);

    enableShadows(group, true, true);
    registry.addDynamicProp({
      id: `archive_box_${propCounter}`,
      mesh: group,
      boxSize: size,
      mass: 0.72,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      rot: [0, rotY, 0],
      material: registry.materials.wood,
      category: 'shelf_fall',
      scoreValue: labelText === 'FRAGILE' || labelText === 'DO NOT DROP' ? 95 : 80,
      label: `Archive Box "${labelText}" Tumbled!`,
      soundMaterial: 'cardboard',
    });
  };

  // 2. Translucent Plastic Parts Organizer builder (fragile -> scatters 1,000 screws!)
  const spawnPartsOrganizer = ({ pos, size }) => {
    propCounter++;
    const [w, h, d] = size;
    const group = new THREE.Group();

    const clearCase = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.46,
        roughness: 0.18,
        metalness: 0.05,
        depthWrite: false,
      })
    );
    group.add(clearCase);

    // Orange compartment dividers + latches + metallic screw piles inside
    const latchMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.45,
    });
    const screwMetalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.28,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.8,
      roughness: 0.3,
    });

    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        const pile = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.22, h * 0.42, d * 0.22),
          (gx + gz) % 2 === 0 ? screwMetalMat : brassMat
        );
        pile.position.set(gx * w * 0.28, -h * 0.16, gz * d * 0.28);
        group.add(pile);
      }
    }

    for (const s of [-0.26, 0.26]) {
      const latch = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, h * 0.55, 0.018),
        latchMat
      );
      if (w >= d) {
        latch.position.set(s * w, 0, -d * 0.5 - 0.004);
      } else {
        latch.rotation.y = Math.PI * 0.5;
        latch.position.set(-w * 0.5 - 0.004, 0, s * d);
      }
      group.add(latch);
    }

    enableShadows(group, true, true);
    clearCase.castShadow = false;

    registry.addDynamicProp({
      id: `parts_organizer_${propCounter}`,
      mesh: group,
      boxSize: size,
      mass: 0.6,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.plastic,
      category: 'shelf_fall',
      scoreValue: 95,
      label: 'Hardware Organizer Knocked Off Shelf!',
      fragile: true,
      breakBonus: 90,
      breakLabel: '1,000 Screws Scattered Everywhere!',
      breakEffect: 'screws',
      breakColor: 0xcbd5e1,
      soundMaterial: 'plastic',
    });
  };

  // 3. Heavy Retro Beige CRT Monitor
  const spawnRetroCrtMonitor = ({ pos }) => {
    const size = [0.38, 0.38, 0.38];
    const [w, h, d] = size;
    const group = new THREE.Group();

    const beigeMat = new THREE.MeshStandardMaterial({
      color: 0xd8ceb8,
      roughness: 0.62,
      metalness: 0.06,
    });
    const darkBeigeMat = new THREE.MeshStandardMaterial({
      color: 0xb5a88f,
      roughness: 0.72,
      metalness: 0.05,
    });

    // Front monitor bezel box
    const frontBox = new THREE.Mesh(
      new THREE.BoxGeometry(w, h * 0.88, d * 0.56),
      beigeMat
    );
    frontBox.position.set(0, 0.02, -d * 0.22);
    group.add(frontBox);

    // Tapered CRT rear tube housing
    const rearHousing = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, h * 0.64, d * 0.44),
      darkBeigeMat
    );
    rearHousing.position.set(0, 0.02, d * 0.25);
    group.add(rearHousing);

    // Swivel pedestal foot
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.045, 16),
      darkBeigeMat
    );
    pedestal.position.set(0, -h * 0.5 + 0.022, -0.02);
    group.add(pedestal);

    // Glass phosphor CRT screen facing North (-z)
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.78, h * 0.64),
      new THREE.MeshStandardMaterial({
        map: createCrtScreenTexture(),
        roughness: 0.14,
        metalness: 0.2,
      })
    );
    screen.rotation.y = Math.PI;
    screen.position.set(0, 0.04, -d * 0.5 - 0.002);
    group.add(screen);

    // Chunky power button & LED
    const pwrBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.018, 0.012),
      darkBeigeMat
    );
    pwrBtn.position.set(0.13, -0.115, -d * 0.5 - 0.004);
    group.add(pwrBtn);

    enableShadows(group, true, true);
    registry.addDynamicProp({
      id: 'retro_crt_monitor',
      mesh: group,
      boxSize: size,
      mass: 2.1,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.plastic,
      category: 'shelf_fall',
      scoreValue: 220,
      label: 'Vintage CRT Monitor Crashed!',
      fragile: true,
      breakBonus: 130,
      breakLabel: 'Vintage CRT Monitor Crashed!',
      breakEffect: 'sparks',
      breakColor: 0x66ffcc,
      soundMaterial: 'electronics',
    });
  };

  // 4. Spare Keyboards
  const spawnSpareKeyboard = ({ pos, alongZ = false, vintage = true }) => {
    propCounter++;
    const size = alongZ ? [0.16, 0.048, 0.42] : [0.42, 0.048, 0.16];
    const [w, h, d] = size;
    const group = new THREE.Group();

    const chassisMat = new THREE.MeshStandardMaterial({
      color: vintage ? 0xd5ccb8 : 0x22262e,
      roughness: 0.58,
      metalness: 0.08,
    });
    const keysMat = new THREE.MeshStandardMaterial({
      color: vintage ? 0xebe5d5 : 0x323844,
      roughness: 0.65,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.65, d), chassisMat);
    base.position.y = -h * 0.15;
    group.add(base);

    const keyBlock = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.9, h * 0.45, d * 0.78),
      keysMat
    );
    keyBlock.position.y = h * 0.2;
    group.add(keyBlock);

    enableShadows(group, true, true);
    registry.addDynamicProp({
      id: `spare_keyboard_${propCounter}`,
      mesh: group,
      boxSize: size,
      mass: 0.5,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.plastic,
      category: 'shelf_fall',
      scoreValue: 80,
      label: 'Spare Keyboard Clattered Down!',
      fragile: true,
      breakBonus: 65,
      breakLabel: 'Spare Keyboard Keycaps Exploded!',
      breakEffect: 'keycaps',
      breakColor: vintage ? 0xd5ccb8 : 0x38bdf8,
      soundMaterial: 'plastic',
    });
  };

  // 5. Retro Game Consoles
  const spawnRetroConsole = ({ pos, variant = 0 }) => {
    propCounter++;
    const size = variant === 2 ? [0.21, 0.14, 0.21] : [0.26, 0.082, 0.21];
    const [w, h, d] = size;
    const group = new THREE.Group();

    const bodyColors = [0xbec4ce, 0x252932, 0x3b82f6];
    const accentColors = [0xd946ef, 0xef4444, 0xfacc15];
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: bodyColors[variant % 3],
        roughness: 0.46,
        metalness: 0.14,
      })
    );
    group.add(shell);

    // Game cartridge sticking out top slot!
    const cart = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.52, 0.036, 0.032),
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.55,
      })
    );
    cart.position.set(0, h * 0.5 + 0.014, 0);
    group.add(cart);

    const btn = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.012, 0.024),
      new THREE.MeshStandardMaterial({ color: accentColors[variant % 3], roughness: 0.35 })
    );
    btn.position.set(-w * 0.28, h * 0.5 + 0.004, -d * 0.28);
    group.add(btn);

    enableShadows(group, true, true);
    registry.addDynamicProp({
      id: `retro_console_${propCounter}`,
      mesh: group,
      boxSize: size,
      mass: 0.68,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.plastic,
      category: 'shelf_fall',
      scoreValue: 135,
      label: 'Classic Retro Console Knocked Down!',
      soundMaterial: 'electronics',
    });
  };

  // 6. Duct Tape Rolls
  const spawnDuctTape = ({ pos, color = 0x9ca3af }) => {
    propCounter++;
    const r = 0.075;
    const h = 0.055;
    const group = new THREE.Group();

    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.42,
        roughness: 0.28,
        side: THREE.DoubleSide,
      })
    );
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, h, 16, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xa67c52,
        roughness: 0.85,
        side: THREE.DoubleSide,
      })
    );
    const ringGeo = new THREE.RingGeometry(0.042, r, 18);
    const ringMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    const topCap = new THREE.Mesh(ringGeo, ringMat);
    topCap.rotation.x = -Math.PI * 0.5;
    topCap.position.y = h * 0.5;
    const botCap = new THREE.Mesh(ringGeo, ringMat);
    botCap.rotation.x = Math.PI * 0.5;
    botCap.position.y = -h * 0.5;

    group.add(outer, inner, topCap, botCap);
    enableShadows(group, true, true);

    registry.addDynamicProp({
      id: `duct_tape_${propCounter}`,
      mesh: group,
      cylinder: { radiusTop: r, radiusBottom: r, height: h, segments: 14 },
      mass: 0.34,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.rubber,
      category: 'shelf_fall',
      scoreValue: 55,
      label: 'Duct Tape Roll Sent Rolling!',
      soundMaterial: 'plastic',
    });
  };

  // 7. Metal Paint Cans
  const spawnPaintCan = ({ pos, paintColor }) => {
    propCounter++;
    const r = 0.084;
    const h = 0.19;
    const group = new THREE.Group();

    const tinMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.82,
      roughness: 0.26,
    });
    const paintMat = new THREE.MeshStandardMaterial({
      color: paintColor,
      roughness: 0.32,
      metalness: 0.08,
    });

    const can = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), tinMat);
    const labelBand = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.001, r + 0.001, h * 0.56, 16),
      paintMat
    );
    const topRim = new THREE.Mesh(
      new THREE.TorusGeometry(r - 0.004, 0.006, 8, 16),
      tinMat
    );
    topRim.rotation.x = Math.PI * 0.5;
    topRim.position.y = h * 0.5;

    // Dried paint drip down side of can
    const drip = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.008, 0.06, 4, 8),
      paintMat
    );
    drip.position.set(0, 0.03, -r - 0.002);

    group.add(can, labelBand, topRim, drip);
    enableShadows(group, true, true);

    registry.addDynamicProp({
      id: `paint_can_${propCounter}`,
      mesh: group,
      cylinder: { radiusTop: r, radiusBottom: r, height: h, segments: 14 },
      mass: 0.85,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.metal,
      category: 'shelf_fall',
      scoreValue: 85,
      label: 'Paint Can Clanged Off Shelf!',
      soundMaterial: 'metal',
    });
  };

  // 8. Bubble Wrap Cylinders
  const spawnBubbleWrap = ({ pos }) => {
    propCounter++;
    const r = 0.105;
    const h = 0.41;
    const group = new THREE.Group();

    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 18),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.58,
        roughness: 0.28,
        metalness: 0.02,
      })
    );
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, h + 0.004, 12),
      new THREE.MeshStandardMaterial({ color: 0x9c7448, roughness: 0.85 })
    );
    const redBand = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.002, r + 0.002, 0.042, 18),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
    );

    group.add(wrap, core, redBand);
    enableShadows(group, true, true);

    registry.addDynamicProp({
      id: `bubble_wrap_${propCounter}`,
      mesh: group,
      cylinder: { radiusTop: r, radiusBottom: r, height: h, segments: 14 },
      mass: 0.26,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.plastic,
      category: 'shelf_fall',
      scoreValue: 65,
      label: 'Giant Bubble Wrap Roll Launched!',
      soundMaterial: 'plastic',
    });
  };

  // 9. Heavy-Duty Plastic Storage Bins
  const spawnStorageBin = ({ pos, size, lidColor = 0xf59e0b }) => {
    propCounter++;
    const [w, h, d] = size;
    const group = new THREE.Group();

    const tub = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.94, h * 0.86, d * 0.94),
      new THREE.MeshStandardMaterial({
        color: 0x242b35,
        roughness: 0.55,
        metalness: 0.06,
      })
    );
    tub.position.y = -h * 0.07;

    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(w, h * 0.18, d),
      new THREE.MeshStandardMaterial({
        color: lidColor,
        roughness: 0.42,
        metalness: 0.05,
      })
    );
    lid.position.y = h * 0.41;

    group.add(tub, lid);
    enableShadows(group, true, true);

    registry.addDynamicProp({
      id: `storage_bin_${propCounter}`,
      mesh: group,
      boxSize: size,
      mass: 0.78,
      pos: [pos[0], pos[1] + h * 0.5 + 0.002, pos[2]],
      material: registry.materials.plastic,
      category: 'shelf_fall',
      scoreValue: 75,
      label: 'Snap-Top Storage Tote Toppled!',
      soundMaterial: 'plastic',
    });
  };

  // ---------------- POPULATE STORAGE RACK SOUTH (20 props across 4 tiers) ----------------
  // Tier 1 (y = 0.16)
  spawnArchiveBox({ pos: [-0.02, 0.16, 4.72], size: [0.36, 0.26, 0.30], labelText: 'TAXES', faceAxis: '-z' });
  spawnPaintCan({ pos: [0.48, 0.16, 4.64], paintColor: 0xef4444 });
  spawnPaintCan({ pos: [0.72, 0.16, 4.68], paintColor: 0xf59e0b });
  spawnStorageBin({ pos: [1.35, 0.16, 4.72], size: [0.38, 0.22, 0.28], lidColor: 0xf59e0b });
  spawnArchiveBox({ pos: [2.25, 0.16, 4.72], size: [0.38, 0.26, 0.30], labelText: 'CABLES 2008', faceAxis: '-z' });

  // Tier 2 (y = 0.94)
  spawnPartsOrganizer({ pos: [0.02, 0.94, 4.68], size: [0.30, 0.09, 0.24] });
  spawnRetroConsole({ pos: [0.56, 0.94, 4.66], variant: 0 });
  spawnSpareKeyboard({ pos: [1.12, 0.94, 4.64], alongZ: false, vintage: true });
  spawnRetroCrtMonitor({ pos: [1.85, 0.94, 4.72] });
  spawnDuctTape({ pos: [2.46, 0.94, 4.64], color: 0x9ca3af });

  // Tier 3 (y = 1.70)
  spawnArchiveBox({ pos: [0.00, 1.70, 4.72], size: [0.36, 0.25, 0.30], labelText: 'OLD GPUs', faceAxis: '-z' });
  spawnDuctTape({ pos: [0.55, 1.70, 4.64], color: 0x2563eb });
  spawnPartsOrganizer({ pos: [1.05, 1.70, 4.68], size: [0.30, 0.09, 0.24] });
  spawnStorageBin({ pos: [1.68, 1.70, 4.72], size: [0.36, 0.22, 0.28], lidColor: 0x10b981 });
  spawnRetroConsole({ pos: [2.34, 1.70, 4.66], variant: 1 });

  // Tier 4 (y = 2.46)
  spawnBubbleWrap({ pos: [-0.02, 2.46, 4.68] });
  spawnArchiveBox({ pos: [0.56, 2.46, 4.72], size: [0.36, 0.26, 0.30], labelText: 'FRAGILE', faceAxis: '-z' });
  spawnSpareKeyboard({ pos: [1.18, 2.46, 4.64], alongZ: false, vintage: false });
  spawnArchiveBox({ pos: [1.82, 2.46, 4.72], size: [0.36, 0.26, 0.30], labelText: 'DO NOT DROP', faceAxis: '-z' });
  spawnPaintCan({ pos: [2.45, 2.46, 4.66], paintColor: 0x06b6d4 });

  // ---------------- POPULATE STORAGE RACK EAST (18 props across 4 tiers) ----------------
  // Tier 1 (y = 0.16)
  spawnStorageBin({ pos: [6.26, 0.16, 0.85], size: [0.28, 0.22, 0.38], lidColor: 0xef4444 });
  spawnPaintCan({ pos: [6.18, 0.16, 1.55], paintColor: 0x84cc16 });
  spawnPaintCan({ pos: [6.20, 0.16, 1.82], paintColor: 0xf8fafc });
  spawnArchiveBox({ pos: [6.26, 0.16, 2.65], size: [0.30, 0.26, 0.38], labelText: 'CABLES 2008', faceAxis: '-x' });
  spawnStorageBin({ pos: [6.24, 0.16, 3.45], size: [0.28, 0.22, 0.36], lidColor: 0xf59e0b });

  // Tier 2 (y = 0.94)
  spawnPartsOrganizer({ pos: [6.22, 0.94, 0.85], size: [0.24, 0.09, 0.30] });
  spawnSpareKeyboard({ pos: [6.18, 0.94, 1.50], alongZ: true, vintage: true });
  spawnArchiveBox({ pos: [6.24, 0.94, 2.30], size: [0.30, 0.25, 0.36], labelText: 'OLD GPUs', faceAxis: '-x' });
  spawnDuctTape({ pos: [6.18, 0.94, 3.05], color: 0x9ca3af });
  spawnRetroConsole({ pos: [6.20, 0.94, 3.55], variant: 2 });

  // Tier 3 (y = 1.70)
  spawnBubbleWrap({ pos: [6.20, 1.70, 0.82] });
  spawnArchiveBox({ pos: [6.24, 1.70, 1.55], size: [0.30, 0.26, 0.36], labelText: 'TAXES', faceAxis: '-x' });
  spawnPartsOrganizer({ pos: [6.20, 1.70, 2.35], size: [0.24, 0.09, 0.30] });
  spawnStorageBin({ pos: [6.24, 1.70, 3.18], size: [0.28, 0.22, 0.36], lidColor: 0x38bdf8 });

  // Tier 4 (y = 2.46)
  spawnArchiveBox({ pos: [6.24, 2.46, 0.88], size: [0.30, 0.26, 0.36], labelText: 'DO NOT DROP', faceAxis: '-x' });
  spawnDuctTape({ pos: [6.18, 2.46, 1.65], color: 0x9ca3af });
  spawnArchiveBox({ pos: [6.24, 2.46, 2.42], size: [0.30, 0.26, 0.36], labelText: 'FRAGILE', faceAxis: '-x' });
  spawnBubbleWrap({ pos: [6.20, 2.46, 3.25] });
}

export function buildStorageAndLavaZone(registry) {
  // 1. Small Metal Rolling Shop Cart beside the Red Tool Chest
  buildRollingShopCart(registry);

  // 2. Basement Mini-Fridge + Deluxe Cat Treats Jar + 3 Soda Cans
  const miniFridgeAnchor = buildMiniFridgeAndTopProps(registry);

  // 3. Three Signature Animated Glowing Lava Lamps
  const lamp1 = createLavaLamp(registry, {
    id: 'lava_lamp_1',
    pos: [-3.75, 0.76 + 0.21, -4.25],
    waxHex: 0xff5522,
    liquidHex: 0xffaa44,
    metalHex: 0xd0d6df,
    metalRoughness: 0.24,
    plugDirZ: -1, // faces North wall / under-desk strip
  });

  const lamp2 = createLavaLamp(registry, {
    id: 'lava_lamp_2',
    pos: [-1.65, 0.90 + 0.21, 4.75],
    waxHex: 0x10e8b5,
    liquidHex: 0x84ff33,
    metalHex: 0x222730,
    metalRoughness: 0.32,
    plugDirZ: 1, // faces South wall outlet
  });

  const lamp3 = createLavaLamp(registry, {
    id: 'lava_lamp_3',
    pos: [4.15, 0.94 + 0.21, 4.65],
    waxHex: 0xffaa00,
    liquidHex: 0xff3344,
    metalHex: 0xd6d2c6,
    metalRoughness: 0.25,
    plugDirZ: 1, // faces South wall outlet
  });

  // 4. Two Tall Heavy-Duty Industrial Storage Shelving Units + Climbable Step Crates + 38 Props
  buildIndustrialRack(registry, {
    centerX: 1.25,
    centerZ: 4.82,
    width: 3.1,
    depth: 0.72,
    tierTopYs: [0.16, 0.94, 1.70, 2.46],
    tag: 'storage_rack_south',
  });

  buildIndustrialRack(registry, {
    centerX: 6.35,
    centerZ: 2.25,
    width: 0.72,
    depth: 3.5,
    tierTopYs: [0.16, 0.94, 1.70, 2.46],
    tag: 'storage_rack_east',
  });

  buildClimbableStepCrates(registry);
  populateStorageRacks(registry);

  const anchors = {
    lava_lamp_1: lamp1.liveAnchor,
    lava_lamp_2: lamp2.liveAnchor,
    lava_lamp_3: lamp3.liveAnchor,
    mini_fridge: miniFridgeAnchor,
  };

  const getAnchor = (deviceId) => {
    const target = anchors[deviceId];
    return target ? target.clone() : null;
  };

  return { anchors, getAnchor };
}
