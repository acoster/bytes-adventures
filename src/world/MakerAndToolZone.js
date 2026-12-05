import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { COLLISION_GROUPS } from '../core/constants.js';

const DEFAULT_PROP_MASK =
  COLLISION_GROUPS.WORLD |
  COLLISION_GROUPS.CAT |
  COLLISION_GROUPS.PROP |
  COLLISION_GROUPS.DEBRIS;

// ─── Procedural Canvas Textures ──────────────────────────────────────────────

function createButcherBlockTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#b9834f';
  ctx.fillRect(0, 0, 512, 512);

  const stripCount = 16;
  const stripW = 512 / stripCount;
  const tones = ['#c58e58', '#b57d49', '#cc9762', '#a8703e', '#bf8852', '#d19d68'];

  for (let i = 0; i < stripCount; i++) {
    const x = i * stripW;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, 0, stripW, 512);

    // Subtle finger-joint horizontal seams
    const jointY = ((i * 137) % 380) + 60;
    ctx.fillStyle = tones[(i + 2) % tones.length];
    ctx.fillRect(x, jointY, stripW, 512 - jointY);

    ctx.strokeStyle = 'rgba(65, 38, 16, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.moveTo(x, jointY);
    ctx.lineTo(x + stripW, jointY);
    ctx.stroke();

    // Fine wood grain streaks
    ctx.strokeStyle = 'rgba(78, 44, 18, 0.12)';
    for (let g = 0; g < 6; g++) {
      const gx = x + 3 + ((g * 7 + i * 3) % (stripW - 4));
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(gx + 2, 170, gx - 2, 340, gx + 1, 512);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

function createBuildPlateTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#24272c';
  ctx.fillRect(0, 0, 256, 256);

  // Textured PEI gold-amber border & grid
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.strokeStyle = 'rgba(235, 160, 75, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 32; i < 240; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 14);
    ctx.lineTo(i, 242);
    ctx.moveTo(14, i);
    ctx.lineTo(242, i);
    ctx.stroke();
  }

  // Center crosshair
  ctx.strokeStyle = 'rgba(255, 190, 95, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(116, 128);
  ctx.lineTo(140, 128);
  ctx.moveTo(128, 116);
  ctx.lineTo(128, 140);
  ctx.stroke();

  ctx.fillStyle = '#f2a65a';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('PEI HOTBED 60C', 74, 236);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPrinterLcdTexture({ powered = true, sabotaged = false, title = 'MK4-CAT' }) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  if (!powered) {
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(0, 0, 256, 144);
    ctx.fillStyle = '#1e222a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('OFFLINE', 92, 76);
  } else if (sabotaged) {
    ctx.fillStyle = '#360b0b';
    ctx.fillRect(0, 0, 256, 144);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 30);
    ctx.fillStyle = '#fff5f5';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('! PRINT FAILURE !', 42, 20);
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('SPAGHETTI DETECTED', 36, 66);
    ctx.fillStyle = '#fdba74';
    ctx.font = '12px monospace';
    ctx.fillText('CAT PAW INTERFERENCE', 36, 94);
    ctx.fillText('NOZZLE: 215C  ERR#404', 36, 122);
  } else {
    ctx.fillStyle = '#0d2238';
    ctx.fillRect(0, 0, 256, 144);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, 256, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`${title}  READY`, 14, 19);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('NOZ: 215°C  BED: 60°C', 14, 56);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('CAT_BENCHY_V2.gcode', 14, 84);

    // Progress bar
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(14, 102, 185, 18);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(14, 102, 124, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('67%', 208, 116);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPegboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Warm slate-tan perforated hardboard
  ctx.fillStyle = '#8b7b65';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle fiber mottling
  ctx.fillStyle = 'rgba(60, 48, 35, 0.08)';
  for (let i = 0; i < 180; i++) {
    const rx = (i * 73) % 512;
    const ry = (i * 47) % 320;
    ctx.fillRect(rx, ry, 10, 4);
  }

  // Painted white silhouette outlines for workshop tools!
  ctx.strokeStyle = 'rgba(246, 239, 228, 0.55)';
  ctx.fillStyle = 'rgba(246, 239, 228, 0.14)';
  ctx.lineWidth = 2.5;

  // Wrench silhouettes (left)
  for (let w = 0; w < 3; w++) {
    const wx = 75 + w * 42;
    const wy = 48;
    const wh = 128 - w * 14;
    ctx.beginPath();
    ctx.roundRect(wx - 6, wy, 12, wh, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx, wy, 13 - w, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hammer silhouette (center)
  ctx.beginPath();
  ctx.roundRect(236, 44, 56, 20, 4);
  ctx.roundRect(256, 64, 14, 120, 4);
  ctx.fill();
  ctx.stroke();

  // Screwdriver & Square silhouettes (right)
  for (let s = 0; s < 2; s++) {
    const sx = 365 + s * 46;
    ctx.beginPath();
    ctx.roundRect(sx - 9, 44, 18, 48, 6);
    ctx.roundRect(sx - 3, 92, 6, 78, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Perforated peg hole grid
  ctx.fillStyle = '#2b251e';
  for (let y = 18; y < 308; y += 18) {
    for (let x = 18; x < 500; x += 18) {
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCanLabelTexture(bgHex, accentHex, textTop, textSub) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 18, 224, 52);

  ctx.fillStyle = '#141619';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(textTop, 128, 54);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(textSub, 128, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ─── Helper Mesh Builders ────────────────────────────────────────────────────

function setShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh) {
      let shouldCast = cast;
      if (shouldCast && child.geometry) {
        if (!child.geometry.boundingSphere) child.geometry.computeBoundingSphere();
        if (child.geometry.boundingSphere && child.geometry.boundingSphere.radius < 0.085) {
          shouldCast = false;
        }
      }
      child.castShadow = shouldCast;
      child.receiveShadow = receive;
    }
  });
  return obj;
}

function createCatBenchyMesh(colorHex = 0x22d3ee, halfPrinted = false) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.36,
    metalness: 0.06,
  });

  // Boat hull bottom
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.084), mat);
  hull.position.set(0, -0.022, 0);
  group.add(hull);

  // Angled bow prow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.036, 4), mat);
  bow.rotation.x = Math.PI * 0.5;
  bow.rotation.y = Math.PI * 0.25;
  bow.position.set(0, -0.018, 0.052);
  group.add(bow);

  // Cabin / cat torso sitting in boat
  const cabinH = halfPrinted ? 0.028 : 0.038;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.042, cabinH, 0.044), mat);
  cabin.position.set(0, -0.01 + cabinH * 0.5, -0.004);
  group.add(cabin);

  // Cute cat head & pointed ears
  if (!halfPrinted) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.034), mat);
    head.position.set(0, 0.038, 0.006);
    group.add(head);

    const earGeo = new THREE.ConeGeometry(0.009, 0.018, 4);
    const earL = new THREE.Mesh(earGeo, mat);
    earL.position.set(-0.011, 0.058, 0.006);
    const earR = new THREE.Mesh(earGeo, mat);
    earR.position.set(0.011, 0.058, 0.006);
    group.add(earL, earR);

    const smokestack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.026, 8),
      mat
    );
    smokestack.position.set(0, 0.042, -0.026);
    smokestack.rotation.x = -0.25;
    group.add(smokestack);
  } else {
    // Half-printed top infill grid layer highlight!
    const infillMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: colorHex,
      emissiveIntensity: 0.28,
      roughness: 0.25,
    });
    const activeLayer = new THREE.Mesh(
      new THREE.BoxGeometry(0.040, 0.005, 0.042),
      infillMat
    );
    activeLayer.position.set(0, 0.020, -0.004);
    group.add(activeLayer);

    // Partial ears emerging on top
    const stubL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), mat);
    stubL.position.set(-0.011, 0.026, 0.006);
    const stubR = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), mat);
    stubR.position.set(0.011, 0.026, 0.006);
    group.add(stubL, stubR);
  }

  return setShadows(group);
}

function createSpaghettiMonsterMesh(primaryHex = 0xff7722, secondaryHex = 0x22d3ee) {
  const group = new THREE.Group();

  const matA = new THREE.MeshStandardMaterial({
    color: primaryHex,
    emissive: primaryHex,
    emissiveIntensity: 0.16,
    roughness: 0.34,
    metalness: 0.05,
  });
  const matB = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    emissive: secondaryHex,
    emissiveIntensity: 0.16,
    roughness: 0.34,
    metalness: 0.05,
  });

  // Interwoven extruded torus-knot tangles
  const knotConfigs = [
    { r: 0.052, tube: 0.0042, p: 3, q: 7, pos: [0, 0.045, 0], rot: [0.4, 0.2, 0.8], mat: matA },
    { r: 0.044, tube: 0.0038, p: 4, q: 5, pos: [0.012, 0.068, -0.01], rot: [1.2, 0.7, 0.1], mat: matB },
    { r: 0.038, tube: 0.0035, p: 5, q: 8, pos: [-0.014, 0.085, 0.014], rot: [0.2, 1.4, 0.9], mat: matA },
  ];

  for (const cfg of knotConfigs) {
    const geo = new THREE.TorusKnotGeometry(cfg.r, cfg.tube, 64, 8, cfg.p, cfg.q);
    const mesh = new THREE.Mesh(geo, cfg.mat);
    mesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    mesh.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    mesh.scale.set(1.25, 0.92, 1.25);
    group.add(mesh);
  }

  // Procedural curly wild filament loops shooting outward & upward toward nozzle
  for (let c = 0; c < 6; c++) {
    const pts = [];
    const baseAngle = (c / 6) * Math.PI * 2;
    const mat = c % 2 === 0 ? matA : matB;
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      const ang = baseAngle + t * Math.PI * 3.6;
      const rad = 0.025 + Math.sin(t * Math.PI) * 0.065;
      pts.push(
        new THREE.Vector3(
          Math.cos(ang) * rad,
          0.012 + t * 0.13 + Math.sin(s * 1.9 + c) * 0.014,
          Math.sin(ang) * rad
        )
      );
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.0032, 6, false);
    group.add(new THREE.Mesh(tubeGeo, mat));
  }

  return setShadows(group, true, false);
}

function createFilamentSpoolMesh(colorHex, sharedGeos, flangeMat, stickerMat) {
  const group = new THREE.Group();

  const plaMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.08,
  });

  // Left & right flanges along local Y (matches CANNON.Cylinder axis along Y)
  const flangeTop = new THREE.Mesh(sharedGeos.flange, flangeMat);
  flangeTop.position.y = 0.036;
  const flangeBot = new THREE.Mesh(sharedGeos.flange, flangeMat);
  flangeBot.position.y = -0.036;

  // Inner hub & wound PLA core
  const woundCore = new THREE.Mesh(sharedGeos.woundFilament, plaMat);
  const innerBore = new THREE.Mesh(sharedGeos.bore, flangeMat);

  // Spec label sticker on outer flange face
  const sticker = new THREE.Mesh(sharedGeos.sticker, stickerMat);
  sticker.position.set(0.058, 0.0405, 0);
  sticker.rotation.x = -Math.PI * 0.5;

  // Color swatch dot on flange
  const swatch = new THREE.Mesh(sharedGeos.swatch, plaMat);
  swatch.position.set(-0.058, 0.0405, 0);
  swatch.rotation.x = -Math.PI * 0.5;

  group.add(flangeTop, flangeBot, woundCore, innerBore, sticker, swatch);
  return setShadows(group);
}

function createHandToolMesh(kind, mats) {
  const group = new THREE.Group();

  if (kind === 'wrench') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.009, 0.19), mats.chrome);
    const jawA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.011, 10, 1, false, 0.5, Math.PI * 1.55),
      mats.chrome
    );
    jawA.position.set(0, 0, -0.10);
    const jawB = new THREE.Mesh(
      new THREE.CylinderGeometry(0.020, 0.020, 0.011, 10, 1, false, 3.6, Math.PI * 1.55),
      mats.chrome
    );
    jawB.position.set(0, 0, 0.10);
    group.add(bar, jawA, jawB);
  } else if (kind === 'screwdriver') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.015, 0.095, 10),
      mats.redAcetate
    );
    handle.rotation.x = Math.PI * 0.5;
    handle.position.z = 0.06;

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.012, 0.016, 10),
      mats.yellowPlastic
    );
    collar.rotation.x = Math.PI * 0.5;
    collar.position.z = 0.006;

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0042, 0.0042, 0.12, 8),
      mats.chrome
    );
    shaft.rotation.x = Math.PI * 0.5;
    shaft.position.z = -0.058;

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.003, 0.014), mats.darkSteel);
    tip.position.z = -0.118;
    group.add(handle, collar, shaft, tip);
  } else if (kind === 'hammer') {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.016, 0.24, 10),
      mats.hickory
    );
    handle.rotation.x = Math.PI * 0.5;
    handle.position.z = 0.02;

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0165, 0.017, 0.085, 10),
      mats.blackRubber
    );
    grip.rotation.x = Math.PI * 0.5;
    grip.position.z = 0.095;

    const headCenter = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.028, 0.032),
      mats.forgedSteel
    );
    headCenter.position.set(0, 0, -0.095);

    const strikeFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.014, 0.032, 10),
      mats.chrome
    );
    strikeFace.rotation.z = Math.PI * 0.5;
    strikeFace.position.set(0.042, 0, -0.095);

    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.014), mats.forgedSteel);
    claw.position.set(-0.042, 0.004, -0.090);
    claw.rotation.y = 0.32;

    group.add(handle, grip, headCenter, strikeFace, claw);
  } else if (kind === 'tape_measure') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.068, 0.040),
      mats.yellowPlastic
    );
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.076, 0.024, 0.044),
      mats.blackRubber
    );
    bumper.position.y = -0.022;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.042, 0.006), mats.chrome);
    clip.position.z = 0.023;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.010), mats.chrome);
    tab.position.set(0.040, -0.024, 0);
    group.add(body, bumper, clip, tab);
  } else {
    // Socket ratchet + 10mm socket
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.012, 0.19, 10),
      mats.chrome
    );
    handle.rotation.x = Math.PI * 0.5;
    handle.position.z = 0.025;

    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.021, 0.018, 12),
      mats.chrome
    );
    head.position.z = -0.082;

    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.012, 0.034, 12),
      mats.chrome
    );
    socket.position.set(0, -0.022, -0.082);
    group.add(handle, head, socket);
  }

  return setShadows(group);
}

// ─── Main Zone Builder ───────────────────────────────────────────────────────

export function buildMakerAndToolZone(registry) {
  const { scene, events, materials } = registry;

  // Shared materials
  const butcherTex = createButcherBlockTexture();
  const buildPlateTex = createBuildPlateTexture();
  const pegboardTex = createPegboardTexture();
  const wd40Tex = createCanLabelTexture('#1d4ed8', '#facc15', 'CAT-40', 'PENETRATING OIL');
  const ipaTex = createCanLabelTexture('#e2e8f0', '#0284c7', 'IPA 99%', 'BUILD PLATE CLEAN');

  const matWoodTop = new THREE.MeshStandardMaterial({
    map: butcherTex,
    roughness: 0.52,
    metalness: 0.04,
  });
  const matBlackSteel = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.44,
    metalness: 0.68,
  });
  const matDarkAluminum = new THREE.MeshStandardMaterial({
    color: 0x262a32,
    roughness: 0.36,
    metalness: 0.72,
  });
  const matOrangeAccent = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.34,
    metalness: 0.08,
  });
  const matChrome = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.20,
    metalness: 0.86,
  });
  const matBrushedAlum = new THREE.MeshStandardMaterial({
    color: 0xd0d5dd,
    roughness: 0.26,
    metalness: 0.78,
  });
  const matBrass = new THREE.MeshStandardMaterial({
    color: 0xd9a438,
    roughness: 0.28,
    metalness: 0.82,
  });
  const matToolCrimson = new THREE.MeshStandardMaterial({
    color: 0xc81d25,
    metalness: 0.38,
    roughness: 0.24,
  });
  const matRubberMat = new THREE.MeshStandardMaterial({
    color: 0x181a1e,
    roughness: 0.84,
    metalness: 0.06,
  });

  const toolMats = {
    chrome: matChrome,
    darkSteel: matBlackSteel,
    forgedSteel: new THREE.MeshStandardMaterial({
      color: 0x3a404a,
      roughness: 0.42,
      metalness: 0.76,
    }),
    redAcetate: new THREE.MeshStandardMaterial({
      color: 0xd62828,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    }),
    yellowPlastic: new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.32,
      metalness: 0.06,
    }),
    hickory: new THREE.MeshStandardMaterial({
      color: 0xb07d4b,
      roughness: 0.55,
      metalness: 0.04,
    }),
    blackRubber: matRubberMat,
  };

  // Cable plug anchors
  const anchors = {
    printer_cartesian: new THREE.Vector3(-5.95, 0.88, 0.44),
    printer_corexy: new THREE.Vector3(-5.95, 0.88, 1.93),
  };

  const getAnchor = (deviceId) => {
    const a = anchors[deviceId];
    return a ? a.clone() : null;
  };

  // Stowed dynamic props registry (for launched figurines & drawer tools)
  const stowedItems = [];
  function registerStowedProp(rec, initHidden = true) {
    const entry = {
      rec,
      mass: rec.body.mass,
      stowed: true,
      initHidden,
    };
    const applyStow = () => {
      entry.stowed = true;
      rec.scoredFall = false;
      rec.broken = false;
      rec.body.type = CANNON.Body.STATIC;
      rec.body.mass = 0;
      rec.body.updateMassProperties();
      rec.body.collisionFilterMask = 0;
      rec.body.velocity.set(0, 0, 0);
      rec.body.angularVelocity.set(0, 0, 0);
      rec.body.position.set(rec.initPos[0], rec.initPos[1], rec.initPos[2]);
      rec.body.quaternion.set(
        rec.initQuat.x,
        rec.initQuat.y,
        rec.initQuat.z,
        rec.initQuat.w
      );
      rec.body.sleep();
      rec.mesh.visible = !initHidden;
    };
    applyStow();

    rec.onUpdate = () => {
      if (entry.stowed) {
        rec.body.position.set(rec.initPos[0], rec.initPos[1], rec.initPos[2]);
        rec.body.velocity.set(0, 0, 0);
        rec.body.angularVelocity.set(0, 0, 0);
        rec.mesh.visible = !entry.initHidden;
      }
    };

    entry.applyStow = applyStow;
    entry.launch = (spawnPos, velocity, spin) => {
      entry.stowed = false;
      rec.body.type = CANNON.Body.DYNAMIC;
      rec.body.mass = entry.mass;
      rec.body.updateMassProperties();
      rec.body.collisionFilterMask = DEFAULT_PROP_MASK;
      rec.body.position.set(spawnPos[0], spawnPos[1], spawnPos[2]);
      rec.mesh.position.set(spawnPos[0], spawnPos[1], spawnPos[2]);
      rec.mesh.visible = true;
      rec.body.wakeUp();
      rec.body.velocity.set(velocity[0], velocity[1], velocity[2]);
      rec.body.angularVelocity.set(spin[0], spin[1], spin[2]);
    };

    stowedItems.push(entry);
    return entry;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. 3D PRINTER MAKER WORKBENCH (West Wall: x = -6.2, z = 1.3, topY = 0.82)
  // ═══════════════════════════════════════════════════════════════════════════

  const benchX = -6.2;
  const benchZ = 1.3;
  const benchW = 1.05;
  const benchD = 4.0;
  const benchTopThickness = 0.06;
  const benchTopY = 0.82;

  // Tabletop static box & mesh
  const benchTopGroup = new THREE.Group();
  const slabMesh = new THREE.Mesh(
    new THREE.BoxGeometry(benchW, benchTopThickness, benchD),
    matWoodTop
  );
  benchTopGroup.add(slabMesh);

  // Back splash riser strip & magnetic strip on West edge
  const backsplash = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.11, benchD),
    matWoodTop
  );
  backsplash.position.set(-benchW * 0.5 + 0.018, 0.065, 0);
  const magStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.032, 1.4),
    matBlackSteel
  );
  magStrip.position.set(-benchW * 0.5 + 0.04, 0.075, -0.95);
  benchTopGroup.add(backsplash, magStrip);
  setShadows(benchTopGroup);

  registry.addStaticBox({
    size: [benchW, benchTopThickness, benchD],
    pos: [benchX, benchTopY - benchTopThickness * 0.5, benchZ],
    mesh: benchTopGroup,
    material: materials.wood,
    climbable: true,
    tag: 'maker_bench',
  });

  // Black steel frame legs & stretchers
  const benchFrameGroup = new THREE.Group();
  const legGeo = new THREE.BoxGeometry(0.055, 0.76, 0.055);
  const footGeo = new THREE.CylinderGeometry(0.034, 0.038, 0.02, 10);
  const legZOffsets = [-1.90, 0.0, 1.90];
  const legXOffsets = [-0.46, 0.44];

  for (const lz of legZOffsets) {
    for (const lx of legXOffsets) {
      const leg = new THREE.Mesh(legGeo, matBlackSteel);
      leg.position.set(benchX + lx, 0.38, benchZ + lz);
      const foot = new THREE.Mesh(footGeo, matRubberMat);
      foot.position.set(benchX + lx, 0.01, benchZ + lz);
      benchFrameGroup.add(leg, foot);
    }
    const crossTie = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.04, 0.045),
      matBlackSteel
    );
    crossTie.position.set(benchX - 0.01, 0.22, benchZ + lz);
    benchFrameGroup.add(crossTie);
  }

  // Front & back top apron rails
  for (const lx of legXOffsets) {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.05, benchD - 0.14),
      matBlackSteel
    );
    apron.position.set(benchX + lx, 0.735, benchZ);
    benchFrameGroup.add(apron);
  }
  const backLowerRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.04, benchD - 0.14),
    matBlackSteel
  );
  backLowerRail.position.set(benchX - 0.46, 0.22, benchZ);
  benchFrameGroup.add(backLowerRail);
  scene.add(setShadows(benchFrameGroup));

  // Lower half-shelf under South half of bench (y = 0.25, z = 1.38 .. 3.18)
  const lowerShelfMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.90, 0.03, 1.82),
    matBlackSteel
  );
  setShadows(lowerShelfMesh);
  registry.addStaticBox({
    size: [0.90, 0.03, 1.82],
    pos: [benchX - 0.01, 0.235, 2.25],
    mesh: lowerShelfMesh,
    material: materials.metal,
    climbable: true,
    tag: 'maker_bench_lower_shelf',
  });

  // Spare filament spool boxes on the lower shelf (y = 0.25)
  const boxPalette = [0xf97316, 0x06b6d4, 0x84cc16, 0xeab308];
  const cardMat = new THREE.MeshStandardMaterial({
    color: 0xc29b6d,
    roughness: 0.78,
    metalness: 0.02,
  });
  for (let i = 0; i < 4; i++) {
    const fBoxGroup = new THREE.Group();
    const boxW = 0.22;
    const boxH = 0.085;
    const boxD = 0.22;
    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), cardMat);
    const swatchSticker = new THREE.Mesh(
      new THREE.BoxGeometry(0.006, 0.048, 0.14),
      new THREE.MeshStandardMaterial({ color: boxPalette[i], roughness: 0.4 })
    );
    swatchSticker.position.set(boxW * 0.5 + 0.001, 0, 0);
    fBoxGroup.add(mainBox, swatchSticker);
    setShadows(fBoxGroup);

    const stackLayer = i === 3 ? 1 : 0;
    const bz = 1.68 + (i === 3 ? 0.34 : i * 0.34);
    const by = 0.25 + boxH * 0.5 + stackLayer * (boxH + 0.004);
    registry.addDynamicProp({
      id: `spare_filament_box_${i + 1}`,
      mesh: fBoxGroup,
      boxSize: [boxW, boxH, boxD],
      mass: 0.45,
      pos: [benchX + 0.12, by, bz],
      rot: [0, (i - 1.5) * 0.08, 0],
      material: materials.wood,
      scoreValue: 45,
      label: 'Scattered Spare Filament Box!',
      category: 'printer',
      soundMaterial: 'cardboard',
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3D Printer #1 — Open-Frame Cartesian Printer (`printer_cartesian`)
  // Centered at x = -6.18, y = 0.82, z = 0.25 (facing +X East toward room)
  // ─────────────────────────────────────────────────────────────────────────

  const p1Pos = new THREE.Vector3(-6.18, benchTopY, 0.25);
  const p1Root = new THREE.Group();
  p1Root.position.copy(p1Pos);
  scene.add(p1Root);

  // Base extrusion chassis
  const p1BaseL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), matDarkAluminum);
  p1BaseL.position.set(0, 0.028, -0.15);
  const p1BaseR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), matDarkAluminum);
  p1BaseR.position.set(0, 0.028, 0.15);
  const p1CenterRail = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.036, 0.06), matDarkAluminum);
  p1CenterRail.position.set(0, 0.028, 0);
  p1Root.add(p1BaseL, p1BaseR, p1CenterRail);

  // Power Supply Unit (PSU) & IEC Socket on South-East side (matches anchor [-5.95, 0.88, 0.44])
  const p1Psu = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.19, 0.065), matBlackSteel);
  p1Psu.position.set(-0.08, 0.14, 0.175);
  const p1SocketBlock = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.045, 0.03), matRubberMat);
  p1SocketBlock.position.set(0.21, 0.055, 0.185);
  const p1RockerMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  const p1Rocker = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.014), p1RockerMat);
  p1Rocker.position.set(0.228, 0.058, 0.185);
  p1Root.add(p1Psu, p1SocketBlock, p1Rocker);

  // Portal vertical uprights + orange stepper brackets + leadscrews
  for (const side of [-1, 1]) {
    const zOff = side * 0.165;
    const upright = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.44, 0.038),
      matDarkAluminum
    );
    upright.position.set(-0.03, 0.25, zOff);

    const stepper = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.044, 0.044),
      matOrangeAccent
    );
    stepper.position.set(-0.03, 0.065, zOff * 0.84);

    const leadscrew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.40, 8),
      matChrome
    );
    leadscrew.position.set(-0.008, 0.25, zOff * 0.88);
    p1Root.add(upright, stepper, leadscrew);
  }

  const p1TopCrossbar = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.036, 0.37),
    matDarkAluminum
  );
  p1TopCrossbar.position.set(-0.03, 0.47, 0);
  p1Root.add(p1TopCrossbar);

  // Top-mounted spool arm & active Orange PLA spool
  const spoolArm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.025), matBlackSteel);
  spoolArm.position.set(-0.03, 0.535, -0.05);
  const spoolAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.10, 10),
    matBlackSteel
  );
  spoolAxle.rotation.x = Math.PI * 0.5;
  spoolAxle.position.set(-0.03, 0.58, -0.005);
  p1Root.add(spoolArm, spoolAxle);

  const p1SpoolWheel = new THREE.Group();
  p1SpoolWheel.position.set(-0.03, 0.58, 0.005);
  p1SpoolWheel.rotation.x = Math.PI * 0.5;
  const p1FlangeGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.006, 18);
  const p1FlangeA = new THREE.Mesh(p1FlangeGeo, matBlackSteel);
  p1FlangeA.position.y = 0.028;
  const p1FlangeB = new THREE.Mesh(p1FlangeGeo, matBlackSteel);
  p1FlangeB.position.y = -0.028;
  const p1OrangeWind = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.078, 0.05, 18),
    matOrangeAccent
  );
  // Spoke marker so rotation is visible
  const p1Spoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.062, 0.01),
    matDarkAluminum
  );
  p1SpoolWheel.add(p1FlangeA, p1FlangeB, p1OrangeWind, p1Spoke);
  p1Root.add(p1SpoolWheel);

  // Front-right angled LCD screen + orange encoder knob
  const p1LcdGroup = new THREE.Group();
  p1LcdGroup.position.set(0.16, 0.055, 0.145);
  p1LcdGroup.rotation.z = -0.45;
  const p1LcdHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.075, 0.115),
    matOrangeAccent
  );
  const p1TexOn = createPrinterLcdTexture({ powered: true, sabotaged: false, title: 'PRUSA-CAT' });
  const p1TexErr = createPrinterLcdTexture({ powered: true, sabotaged: true, title: 'PRUSA-CAT' });
  const p1TexOff = createPrinterLcdTexture({ powered: false, sabotaged: false, title: 'PRUSA-CAT' });
  const p1LcdMat = new THREE.MeshStandardMaterial({
    map: p1TexOn,
    emissiveMap: p1TexOn,
    emissive: 0xffffff,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const p1LcdScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.052), p1LcdMat);
  p1LcdScreen.rotation.y = Math.PI * 0.5;
  p1LcdScreen.position.set(0.014, 0.004, -0.01);
  const p1Knob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.016, 12),
    matBlackSteel
  );
  p1Knob.rotation.z = Math.PI * 0.5;
  p1Knob.position.set(0.018, -0.008, 0.042);
  p1LcdGroup.add(p1LcdHousing, p1LcdScreen, p1Knob);
  p1Root.add(p1LcdGroup);

  // Heated Build Plate (0.28 x 0.28) on sliding carriage
  const p1BedGroup = new THREE.Group();
  p1BedGroup.position.set(0.01, 0.072, 0);
  const p1BedAlum = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.008, 0.28), matBrushedAlum);
  const p1BedSheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.276, 0.004, 0.276),
    new THREE.MeshStandardMaterial({
      map: buildPlateTex,
      roughness: 0.42,
      metalness: 0.25,
    })
  );
  p1BedSheet.position.y = 0.006;
  p1BedGroup.add(p1BedAlum, p1BedSheet);
  p1Root.add(p1BedGroup);

  // Clean Half-Printed Cyan 3D Cat-Benchy sitting on the build plate
  const p1ActivePrint = createCatBenchyMesh(0x22d3ee, true);
  p1ActivePrint.position.set(0, 0.040, 0);
  p1BedGroup.add(p1ActivePrint);

  // Tangled 3D Filament Spaghetti Monster on the build plate (hidden until sabotaged!)
  const p1Spaghetti = createSpaghettiMonsterMesh(0xff7722, 0x22d3ee);
  p1Spaghetti.position.set(0, 0.008, 0);
  p1Spaghetti.visible = false;
  p1Spaghetti.scale.setScalar(0.05);
  p1BedGroup.add(p1Spaghetti);

  // Animated Z-axis X-gantry & Printhead Carriage
  const p1Gantry = new THREE.Group();
  p1Gantry.position.set(-0.01, 0.165, 0);
  const p1XAxisBar = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.31), matChrome);
  const p1GantryEndL = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.038), matOrangeAccent);
  p1GantryEndL.position.z = -0.155;
  const p1GantryEndR = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.038), matOrangeAccent);
  p1GantryEndR.position.z = 0.155;
  p1Gantry.add(p1XAxisBar, p1GantryEndL, p1GantryEndR);

  const p1Printhead = new THREE.Group();
  p1Printhead.position.set(0.022, -0.008, 0);
  const p1Shroud = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.058, 0.052), matOrangeAccent);
  const p1Fan = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), matBlackSteel);
  p1Fan.rotation.z = Math.PI * 0.5;
  p1Fan.position.x = 0.026;
  const p1NozzleMat = new THREE.MeshStandardMaterial({
    color: 0xffaa33,
    emissive: 0xff6600,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.6,
  });
  const p1Nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.020, 8), p1NozzleMat);
  p1Nozzle.rotation.x = Math.PI;
  p1Nozzle.position.set(-0.002, -0.036, 0);

  const p1NozzleLight = { intensity: 0.65 };

  p1Printhead.add(p1Shroud, p1Fan, p1Nozzle);
  p1Gantry.add(p1Printhead);
  p1Root.add(p1Gantry);
  setShadows(p1Root);

  // Subtle base static collider so props collide cleanly with the printer chassis
  registry.addStaticBox({
    size: [0.36, 0.09, 0.36],
    pos: [p1Pos.x, p1Pos.y + 0.045, p1Pos.z],
    material: materials.metal,
    climbable: false,
    tag: 'printer_cartesian_base',
  });

  // Pre-created stowed dynamic cyan Cat-Benchy figurine to launch when sabotaged
  const p1LaunchedFigurineRec = registry.addDynamicProp({
    id: 'cartesian_launched_benchy',
    mesh: createCatBenchyMesh(0x22d3ee, true),
    boxSize: [0.065, 0.065, 0.085],
    mass: 0.22,
    pos: [p1Pos.x, p1Pos.y + 0.12, p1Pos.z],
    material: materials.plastic,
    scoreValue: 0,
    label: 'Half-Printed Cat Benchy',
    category: 'printer',
    soundMaterial: 'plastic',
  });
  const p1FigurineStow = registerStowedProp(p1LaunchedFigurineRec, true);

  const printer1State = {
    powered: true,
    sabotaged: false,
    spaghettiGrowth: 0,
  };

  function refreshP1Visuals() {
    if (!printer1State.powered) {
      p1LcdMat.map = p1TexOff;
      p1LcdMat.emissiveMap = p1TexOff;
      p1LcdMat.emissiveIntensity = 0.05;
      p1NozzleMat.emissiveIntensity = 0.05;
      p1NozzleLight.intensity = 0;
      p1RockerMat.emissiveIntensity = 0.05;
    } else {
      const tex = printer1State.sabotaged ? p1TexErr : p1TexOn;
      p1LcdMat.map = tex;
      p1LcdMat.emissiveMap = tex;
      p1LcdMat.emissiveIntensity = 0.78;
      p1NozzleMat.emissiveIntensity = 1.5;
      p1NozzleLight.intensity = 0.65;
      p1RockerMat.emissiveIntensity = 0.75;
    }
    p1LcdMat.needsUpdate = true;
  }

  registry.registerDevice('printer_cartesian', {
    setPowered(powered) {
      printer1State.powered = !!powered;
      refreshP1Visuals();
    },
  });

  registry.registerInteractable({
    id: 'sabotage_print_1',
    type: 'print_bed',
    radius: 1.15,
    prompt: 'Swat Active 3D Print!',
    getWorldPos: (out) => out.set(p1Pos.x + 0.12, p1Pos.y + 0.14, p1Pos.z),
    canInteract: () => !printer1State.sabotaged,
    onInteract: () => {
      if (printer1State.sabotaged) return;
      printer1State.sabotaged = true;
      printer1State.spaghettiGrowth = 0.08;
      p1ActivePrint.visible = false;
      p1Spaghetti.visible = true;
      p1Spaghetti.scale.setScalar(0.08);
      refreshP1Visuals();

      // Launch the half-printed cyan figurine flying off the print bed onto the floor!
      p1FigurineStow.launch(
        [p1Pos.x + 0.24, p1Pos.y + 0.18, p1Pos.z],
        [3.1, 2.1, (Math.random() - 0.5) * 1.4],
        [6.5, 4.2, -7.8]
      );

      const worldPos = { x: p1Pos.x + 0.05, y: p1Pos.y + 0.15, z: p1Pos.z };
      events.emit('impact:sound', {
        material: 'plastic',
        intensity: 0.85,
        worldPos,
      });
      events.emit('prop:broken', {
        propId: 'printer_cartesian',
        kind: 'spaghetti',
        worldPos,
        color: 0xff7722,
      });
      events.emit('chaos:score', {
        points: 250,
        label: '3D Print Turned to Spaghetti!',
        category: 'printer',
        worldPos,
        itemId: 'sabotage_print_1',
      });
    },
    onReset: () => {
      printer1State.sabotaged = false;
      printer1State.spaghettiGrowth = 0;
      p1ActivePrint.visible = true;
      p1Spaghetti.visible = false;
      p1Spaghetti.scale.setScalar(0.05);
      p1FigurineStow.applyStow();
      refreshP1Visuals();
    },
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 3D Printer #2 — Enclosed CoreXY Printer + AMS (`printer_corexy`)
  // Centered at x = -6.18, y = 0.82, z = 2.15 (0.46 x 0.50 x 0.46, facing +X East)
  // ─────────────────────────────────────────────────────────────────────────

  const p2Pos = new THREE.Vector3(-6.18, benchTopY, 2.15);
  const cw = 0.46;
  const ch = 0.50;
  const cd = 0.46;

  const p2Root = new THREE.Group();
  p2Root.position.copy(p2Pos);
  scene.add(p2Root);

  const matSpaceGray = new THREE.MeshStandardMaterial({
    color: 0x3b4049,
    roughness: 0.34,
    metalness: 0.62,
  });
  const matSmokedGlass = new THREE.MeshStandardMaterial({
    color: 0x1a222c,
    roughness: 0.12,
    metalness: 0.18,
    transparent: true,
    opacity: 0.44,
  });

  // Hollow cube enclosure panels so inside chamber is clearly visible through front door!
  const p2Floor = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.045, cd), matBlackSteel);
  p2Floor.position.y = 0.0225;
  const p2Back = new THREE.Mesh(new THREE.BoxGeometry(0.024, ch, cd), matSpaceGray);
  p2Back.position.set(-cw * 0.5 + 0.012, ch * 0.5, 0);
  const p2SideN = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.03, ch, 0.022), matSpaceGray);
  p2SideN.position.set(0, ch * 0.5, -cd * 0.5 + 0.011);
  const p2SideS = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.03, ch, 0.022), matSpaceGray);
  p2SideS.position.set(0, ch * 0.5, cd * 0.5 - 0.011);
  const p2RoofRim = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.036, cd), matBlackSteel);
  p2RoofRim.position.y = ch - 0.018;
  // Front vertical pillar trim
  const p2PillarN = new THREE.Mesh(new THREE.BoxGeometry(0.028, ch, 0.028), matBlackSteel);
  p2PillarN.position.set(cw * 0.5 - 0.014, ch * 0.5, -cd * 0.5 + 0.014);
  const p2PillarS = new THREE.Mesh(new THREE.BoxGeometry(0.028, ch, 0.028), matBlackSteel);
  p2PillarS.position.set(cw * 0.5 - 0.014, ch * 0.5, cd * 0.5 - 0.014);

  // IEC Power socket on North-East lower corner (matches anchor [-5.95, 0.88, 1.93])
  const p2Socket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.042, 0.032), matRubberMat);
  p2Socket.position.set(0.21, 0.06, -0.22);

  p2Root.add(p2Floor, p2Back, p2SideN, p2SideS, p2RoofRim, p2PillarN, p2PillarS, p2Socket);

  // Top front touchscreen display bar
  const p2TexOn = createPrinterLcdTexture({ powered: true, sabotaged: false, title: 'COREXY-X1' });
  const p2TexErr = createPrinterLcdTexture({ powered: true, sabotaged: true, title: 'COREXY-X1' });
  const p2TexOff = createPrinterLcdTexture({ powered: false, sabotaged: false, title: 'COREXY-X1' });
  const p2ScreenMat = new THREE.MeshStandardMaterial({
    map: p2TexOn,
    emissiveMap: p2TexOn,
    emissive: 0xffffff,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const p2TopScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.058), p2ScreenMat);
  p2TopScreen.position.set(cw * 0.5 + 0.002, ch - 0.045, -0.11);
  p2TopScreen.rotation.y = Math.PI * 0.5;
  p2TopScreen.rotation.z = -0.12;
  p2Root.add(p2TopScreen);

  // Warm interior chamber LED strip & PointLight
  const p2LedMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d6,
    emissive: 0xffdf9e,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const p2LedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.36), p2LedMat);
  p2LedStrip.position.set(0.16, ch - 0.046, 0);
  const p2ChamberLight = { intensity: 0.95 };
  p2Root.add(p2LedStrip);

  // Interior CoreXY Print Bed + active Multi-Color Print Cube + hidden spaghetti
  const p2InteriorBed = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.012, 0.32),
    new THREE.MeshStandardMaterial({ map: buildPlateTex, roughness: 0.4, metalness: 0.3 })
  );
  p2InteriorBed.position.set(-0.01, 0.14, 0);
  p2Root.add(p2InteriorBed);

  const createCoreXYCubeMesh = () => {
    const g = new THREE.Group();
    const baseCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.068, 0.068),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3, metalness: 0.1 })
    );
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.022, 0.072),
      matOrangeAccent
    );
    const topCrown = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.024, 0.048),
      new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.3 })
    );
    topCrown.position.y = 0.042;
    g.add(baseCube, stripe, topCrown);
    return setShadows(g);
  };

  const p2ActiveCube = createCoreXYCubeMesh();
  p2ActiveCube.position.set(-0.01, 0.182, 0);
  p2Root.add(p2ActiveCube);

  const p2ChamberSpaghetti = createSpaghettiMonsterMesh(0x22d3ee, 0x84cc16);
  p2ChamberSpaghetti.position.set(0, 0.15, 0);
  p2ChamberSpaghetti.visible = false;
  p2Root.add(p2ChamberSpaghetti);

  // Animated XY Core Toolhead on carbon rods
  const p2YBridge = new THREE.Group();
  p2YBridge.position.set(0, 0.36, 0);
  const carbonRodA = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.38, 8),
    matBlackSteel
  );
  carbonRodA.rotation.x = Math.PI * 0.5;
  carbonRodA.position.x = -0.018;
  const carbonRodB = carbonRodA.clone();
  carbonRodB.position.x = 0.018;
  const p2Toolhead = new THREE.Group();
  const p2HeadBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.054), matSpaceGray);
  const p2HeadLogo = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.012, 0.036),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.1,
    })
  );
  p2Toolhead.add(p2HeadBody, p2HeadLogo);
  p2YBridge.add(carbonRodA, carbonRodB, p2Toolhead);
  p2Root.add(p2YBridge);

  // Smoked Translucent Acrylic Front Door (hinged on North-East front edge)
  const p2DoorPivot = new THREE.Group();
  p2DoorPivot.position.set(cw * 0.5 - 0.006, ch * 0.48, -cd * 0.5 + 0.026);
  const doorW = cd - 0.052;
  const doorH = ch - 0.085;
  const p2DoorPane = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, doorH, doorW),
    matSmokedGlass
  );
  p2DoorPane.position.set(0, 0, doorW * 0.5);
  const p2DoorHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.09, 0.016),
    matBlackSteel
  );
  p2DoorHandle.position.set(0.012, 0, doorW - 0.025);
  p2DoorPivot.add(p2DoorPane, p2DoorHandle);
  p2Root.add(p2DoorPivot);

  // 4-Slot Multi-Color Spool Feeder (AMS) on top of CoreXY (y = 0.50 .. 0.69 local)
  const amsGroup = new THREE.Group();
  amsGroup.position.set(-0.01, ch, 0);
  const amsTray = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.065, 0.41), matSpaceGray);
  amsTray.position.y = 0.0325;
  const amsDome = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.125, 0.39), matSmokedGlass);
  amsDome.position.y = 0.125;
  amsGroup.add(amsTray, amsDome);

  const amsColors = [0x06b6d4, 0xf97316, 0x84cc16, 0xf8fafc];
  const amsLeds = [];
  const amsMiniSpools = [];
  for (let s = 0; s < 4; s++) {
    const sz = -0.135 + s * 0.09;
    const miniSpool = new THREE.Group();
    miniSpool.position.set(0, 0.105, sz);
    miniSpool.rotation.x = Math.PI * 0.5;
    const miniCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.044, 16),
      new THREE.MeshStandardMaterial({ color: amsColors[s], roughness: 0.3 })
    );
    const miniFlangeA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.076, 0.005, 16),
      matBlackSteel
    );
    miniFlangeA.position.y = 0.024;
    const miniFlangeB = miniFlangeA.clone();
    miniFlangeB.position.y = -0.024;
    miniSpool.add(miniCore, miniFlangeA, miniFlangeB);
    amsMiniSpools.push(miniSpool);
    amsGroup.add(miniSpool);

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x34d399,
      emissiveIntensity: 1.2,
    });
    const ledDot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.018), ledMat);
    ledDot.position.set(0.192, 0.048, sz);
    amsLeds.push(ledMat);
    amsGroup.add(ledDot);
  }
  p2Root.add(amsGroup);
  setShadows(p2Root);

  // Climbable static box for CoreXY enclosure body
  registry.addStaticBox({
    size: [cw, ch, cd],
    pos: [p2Pos.x, p2Pos.y + ch * 0.5, p2Pos.z],
    material: materials.metal,
    climbable: true,
    tag: 'printer_corexy_box',
  });

  // Stowed failed print cube launched out when door pops open
  const p2FailedCubeRec = registry.addDynamicProp({
    id: 'corexy_launched_cube',
    mesh: createCoreXYCubeMesh(),
    boxSize: [0.072, 0.078, 0.072],
    mass: 0.28,
    pos: [p2Pos.x, p2Pos.y + 0.22, p2Pos.z],
    material: materials.plastic,
    scoreValue: 0,
    label: 'Wrecked CoreXY Print Cube',
    category: 'printer',
    soundMaterial: 'plastic',
  });
  const p2CubeStow = registerStowedProp(p2FailedCubeRec, true);

  const printer2State = {
    powered: true,
    sabotaged: false,
    doorAngle: 0,
    targetDoorAngle: 0,
  };

  function refreshP2Visuals() {
    if (!printer2State.powered) {
      p2LedMat.emissiveIntensity = 0.03;
      p2ChamberLight.intensity = 0;
      p2ScreenMat.map = p2TexOff;
      p2ScreenMat.emissiveMap = p2TexOff;
      p2ScreenMat.emissiveIntensity = 0.05;
      p2HeadLogo.material.emissiveIntensity = 0.05;
      for (const lm of amsLeds) lm.emissiveIntensity = 0.04;
    } else {
      p2LedMat.emissiveIntensity = 1.8;
      p2ChamberLight.intensity = 0.95;
      const tex = printer2State.sabotaged ? p2TexErr : p2TexOn;
      p2ScreenMat.map = tex;
      p2ScreenMat.emissiveMap = tex;
      p2ScreenMat.emissiveIntensity = 0.78;
      p2HeadLogo.material.emissiveIntensity = 1.1;
      for (const lm of amsLeds) lm.emissiveIntensity = 1.2;
    }
    p2ScreenMat.needsUpdate = true;
  }

  registry.registerDevice('printer_corexy', {
    setPowered(powered) {
      printer2State.powered = !!powered;
      refreshP2Visuals();
    },
  });

  registry.registerInteractable({
    id: 'sabotage_print_2',
    type: 'print_bed',
    radius: 1.15,
    prompt: 'Pop Open Printer Door & Wreck Print!',
    getWorldPos: (out) => out.set(p2Pos.x + 0.24, p2Pos.y + 0.25, p2Pos.z),
    canInteract: () => !printer2State.sabotaged,
    onInteract: () => {
      if (printer2State.sabotaged) return;
      printer2State.sabotaged = true;
      printer2State.targetDoorAngle = 1.92; // Swings acrylic front door open wide!
      p2ActiveCube.visible = false;
      p2ChamberSpaghetti.visible = true;
      refreshP2Visuals();

      // Pop failed print cube right out the open front door onto bench/floor!
      p2CubeStow.launch(
        [p2Pos.x + 0.30, p2Pos.y + 0.20, p2Pos.z + 0.04],
        [3.35, 1.55, 0.45],
        [-5.2, 7.4, -6.1]
      );

      const worldPos = { x: p2Pos.x + 0.24, y: p2Pos.y + 0.24, z: p2Pos.z };
      events.emit('impact:sound', {
        material: 'plastic',
        intensity: 0.9,
        worldPos,
      });
      events.emit('prop:broken', {
        propId: 'printer_corexy',
        kind: 'spaghetti',
        worldPos,
        color: 0x22d3ee,
      });
      events.emit('chaos:score', {
        points: 220,
        label: 'Popped CoreXY Door & Wrecked Print!',
        category: 'printer',
        worldPos,
        itemId: 'sabotage_print_2',
      });
    },
    onReset: () => {
      printer2State.sabotaged = false;
      printer2State.doorAngle = 0;
      printer2State.targetDoorAngle = 0;
      p2DoorPivot.rotation.y = 0;
      p2ActiveCube.visible = true;
      p2ChamberSpaghetti.visible = false;
      p2CubeStow.applyStow();
      refreshP2Visuals();
    },
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Wall-Mounted Filament Spool Rack & Step Shelf + 8 Rolling PLA Spools
  // ─────────────────────────────────────────────────────────────────────────

  // Intermediate step shelf: x = -6.45, y = 1.32, z = -0.55 (width: 0.45, depth: 0.55)
  const midShelfGroup = new THREE.Group();
  const midShelfBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.036, 0.55),
    matWoodTop
  );
  for (const bz of [-0.18, 0.18]) {
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.025, 0.03),
      matBlackSteel
    );
    bracket.position.set(-0.04, -0.03, bz);
    const wallFlange = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.18, 0.035),
      matBlackSteel
    );
    wallFlange.position.set(-0.21, -0.10, bz);
    midShelfGroup.add(bracket, wallFlange);
  }
  midShelfGroup.add(midShelfBoard);
  setShadows(midShelfGroup);

  registry.addStaticBox({
    size: [0.45, 0.036, 0.55],
    pos: [-6.45, 1.32 - 0.018, -0.55],
    mesh: midShelfGroup,
    material: materials.wood,
    climbable: true,
    tag: 'maker_mid_step_shelf',
  });

  // Wall-Mounted Filament Spool Rack: x = -6.62, topY = 1.82, z = 0.0 .. 2.7 (width: 0.38, depth: 2.8)
  const spoolRackZ = 1.35;
  const spoolRackGroup = new THREE.Group();
  const spoolShelfDeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.034, 2.8),
    matWoodTop
  );
  const rodGeo = new THREE.CylinderGeometry(0.012, 0.012, 2.76, 10);
  const rodBack = new THREE.Mesh(rodGeo, matBlackSteel);
  rodBack.rotation.x = Math.PI * 0.5;
  rodBack.position.set(-0.06, 0.022, 0);
  const rodFront = new THREE.Mesh(rodGeo, matBlackSteel);
  rodFront.rotation.x = Math.PI * 0.5;
  rodFront.position.set(0.07, 0.022, 0);
  spoolRackGroup.add(spoolShelfDeck, rodBack, rodFront);

  for (const bz of [-1.15, -0.38, 0.38, 1.15]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.026, 0.034), matBlackSteel);
    arm.position.set(-0.01, -0.03, bz);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.20, 0.042), matBlackSteel);
    plate.position.set(-0.175, -0.11, bz);
    spoolRackGroup.add(arm, plate);
  }
  setShadows(spoolRackGroup);

  registry.addStaticBox({
    size: [0.38, 0.034, 2.8],
    pos: [-6.62, 1.82 - 0.017, spoolRackZ],
    mesh: spoolRackGroup,
    material: materials.wood,
    climbable: true,
    tag: 'filament_spool_rack',
  });

  // 8 Vivid PLA Filament Spools rotated onto their rims so they ROLL across the basement floor!
  const spoolGeos = {
    flange: new THREE.CylinderGeometry(0.11, 0.11, 0.008, 20),
    woundFilament: new THREE.CylinderGeometry(0.097, 0.097, 0.064, 20),
    bore: new THREE.CylinderGeometry(0.034, 0.034, 0.081, 14),
    sticker: new THREE.PlaneGeometry(0.038, 0.024),
    swatch: new THREE.CircleGeometry(0.013, 12),
  };
  const stickerMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.7 });
  const spoolColors = [
    { name: 'Tangerine', hex: 0xff6b1a },
    { name: 'Cyan', hex: 0x06b6d4 },
    { name: 'Lime', hex: 0x84cc16 },
    { name: 'Magenta', hex: 0xf43f5e },
    { name: 'Gold', hex: 0xf59e0b },
    { name: 'White', hex: 0xf5f5f0 },
    { name: 'Crimson', hex: 0xdc2626 },
    { name: 'Cobalt', hex: 0x2563eb },
  ];

  for (let i = 0; i < spoolColors.length; i++) {
    const sp = spoolColors[i];
    const sz = 0.14 + i * 0.345;
    const spoolMesh = createFilamentSpoolMesh(sp.hex, spoolGeos, matBlackSteel, stickerMat);

    registry.addDynamicProp({
      id: `filament_spool_${i + 1}`,
      mesh: spoolMesh,
      cylinder: { radiusTop: 0.11, radiusBottom: 0.11, height: 0.08, segments: 16 },
      mass: 0.72,
      // Rotated 90 deg around X so cylinder axle is along Z -> rolls freely East (+X) across floor!
      pos: [-6.58, 1.82 + 0.11, sz],
      rot: [Math.PI * 0.5, 0, 0],
      material: materials.plastic,
      linearDamping: 0.07,
      angularDamping: 0.06,
      scoreValue: 85,
      label: 'Runaway Filament Spool!',
      category: 'printer',
      soundMaterial: 'plastic',
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Maker Workbench Props (Soldering Station, IPA Bottle, Calipers, Nozzle Box, 4 Benchies/Cubes)
  // ─────────────────────────────────────────────────────────────────────────

  // 1. Digital Soldering Station (x = -6.10, z = -0.45)
  const solderGroup = new THREE.Group();
  const solderBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.095, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.15 })
  );
  solderBase.position.y = -0.015;
  const solderFace = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.075, 0.13), matBlackSteel);
  solderFace.position.set(0.068, -0.015, 0);
  const solderReadout = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.026, 0.065),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
    })
  );
  solderReadout.position.set(0.073, 0.002, -0.02);
  const ironHolder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.024, 0.09, 10),
    matChrome
  );
  ironHolder.position.set(0.01, 0.02, 0.095);
  ironHolder.rotation.z = -0.4;
  const brassSponge = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), matBrass);
  brassSponge.position.set(0.04, -0.035, 0.095);
  solderGroup.add(solderBase, solderFace, solderReadout, ironHolder, brassSponge);
  setShadows(solderGroup);

  registry.addDynamicProp({
    id: 'soldering_station',
    mesh: solderGroup,
    boxSize: [0.16, 0.13, 0.22],
    mass: 0.95,
    pos: [-6.10, benchTopY + 0.065, -0.45],
    material: materials.plastic,
    scoreValue: 75,
    label: 'Knocked Over Soldering Station!',
    category: 'printer',
    soundMaterial: 'electronics',
  });

  // 2. Isopropyl Alcohol Spray Bottle
  const ipaGroup = new THREE.Group();
  const bottleCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.042, 0.15, 14),
    new THREE.MeshStandardMaterial({
      map: ipaTex,
      roughness: 0.26,
      transparent: true,
      opacity: 0.92,
    })
  );
  bottleCyl.position.y = -0.025;
  const bottleNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.028, 0.035, 12),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 })
  );
  bottleNeck.position.y = 0.065;
  const sprayerHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.032, 0.026),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 })
  );
  sprayerHead.position.set(0.014, 0.092, 0);
  ipaGroup.add(bottleCyl, bottleNeck, sprayerHead);
  setShadows(ipaGroup);

  registry.addDynamicProp({
    id: 'ipa_spray_bottle',
    mesh: ipaGroup,
    cylinder: { radiusTop: 0.034, radiusBottom: 0.042, height: 0.21, segments: 12 },
    mass: 0.38,
    pos: [-5.82, benchTopY + 0.105, -0.14],
    rot: [0, 0.4, 0],
    material: materials.plastic,
    scoreValue: 55,
    label: 'IPA Spray Bottle Knocked Off!',
    category: 'printer',
    soundMaterial: 'plastic',
  });

  // 3. Digital Calipers
  const caliperGroup = new THREE.Group();
  const caliperBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.006, 0.22),
    matBrushedAlum
  );
  const caliperJawsFixed = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.006, 0.018),
    matBrushedAlum
  );
  caliperJawsFixed.position.set(0.016, 0, -0.098);
  const caliperSlider = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.016, 0.058),
    matBlackSteel
  );
  caliperSlider.position.set(0.004, 0.004, -0.025);
  caliperGroup.add(caliperBeam, caliperJawsFixed, caliperSlider);
  setShadows(caliperGroup);

  registry.addDynamicProp({
    id: 'digital_calipers',
    mesh: caliperGroup,
    boxSize: [0.07, 0.024, 0.22],
    mass: 0.25,
    pos: [-5.80, benchTopY + 0.013, 0.76],
    rot: [0, 0.28, 0],
    material: materials.metal,
    scoreValue: 60,
    label: 'Digital Calipers Sent Flying!',
    category: 'printer',
    soundMaterial: 'metal',
  });

  // 4. Fragile Brass Nozzle Organizer Box
  const nozzleBoxGroup = new THREE.Group();
  const clearCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.036, 0.10),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.58,
      roughness: 0.15,
    })
  );
  for (let nx = -1; nx <= 1; nx++) {
    for (let nz = -1; nz <= 1; nz++) {
      const nBit = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.016, 6), matBrass);
      nBit.position.set(nx * 0.035, -0.004, nz * 0.026);
      nozzleBoxGroup.add(nBit);
    }
  }
  nozzleBoxGroup.add(clearCase);
  setShadows(nozzleBoxGroup);

  registry.addDynamicProp({
    id: 'brass_nozzle_box',
    mesh: nozzleBoxGroup,
    boxSize: [0.14, 0.038, 0.10],
    mass: 0.30,
    pos: [-5.79, benchTopY + 0.02, 1.24],
    rot: [0, -0.15, 0],
    material: materials.plastic,
    fragile: true,
    breakEffect: 'screws',
    breakColor: 0xd9a438,
    scoreValue: 65,
    breakBonus: 85,
    label: 'Brass Nozzle Case Knocked Off!',
    breakLabel: '0.4mm Brass Nozzles Scattered Everywhere!',
    category: 'printer',
    soundMaterial: 'plastic',
  });

  // 5. Four Colorful Test-Print Benchies & XYZ Calibration Cubes along East bench edge!
  const testPrints = [
    { id: 'test_print_1', kind: 'benchy', color: 0xff6b1a, z: -0.34, label: 'Tangerine Benchy Swatted Off!' },
    { id: 'test_print_2', kind: 'cube', color: 0x84cc16, z: 0.98, label: 'XYZ Calibration Cube Yeeted!' },
    { id: 'test_print_3', kind: 'benchy', color: 0xf59e0b, z: 1.58, label: 'Gold Cat-Benchy Batted Off!' },
    { id: 'test_print_4', kind: 'cube', color: 0xf43f5e, z: 2.78, label: 'Test Calibration Print Knocked Off!' },
  ];

  for (const tp of testPrints) {
    let mesh;
    let size;
    if (tp.kind === 'benchy') {
      mesh = createCatBenchyMesh(tp.color, false);
      size = [0.06, 0.08, 0.085];
    } else {
      mesh = new THREE.Group();
      const cubeMat = new THREE.MeshStandardMaterial({
        color: tp.color,
        roughness: 0.32,
        metalness: 0.06,
      });
      const cMesh = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.056), cubeMat);
      const inset = new THREE.Mesh(
        new THREE.BoxGeometry(0.060, 0.026, 0.026),
        matBlackSteel
      );
      mesh.add(cMesh, inset);
      setShadows(mesh);
      size = [0.058, 0.058, 0.058];
    }

    registry.addDynamicProp({
      id: tp.id,
      mesh,
      boxSize: size,
      mass: 0.16,
      pos: [-5.75, benchTopY + size[1] * 0.5 + 0.002, tp.z],
      rot: [0, 0.65, 0],
      material: materials.plastic,
      scoreValue: 55,
      label: tp.label,
      category: 'printer',
      soundMaterial: 'plastic',
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. GLOSSY RED MECHANIC'S TOOL CHEST & PEGBOARD (South-West Wall)
  //    Centered at x = -2.85, z = 4.75 (within x in [-3.6, -2.1], facing North -Z)
  // ═══════════════════════════════════════════════════════════════════════════

  const tcX = -2.85;
  const tcZ = 4.75;
  const lowW = 1.38;
  const lowH = 0.86;
  const lowD = 0.62;
  const wheelH = 0.08; // Lower cabinet spans y = 0.08 .. 0.94

  // 4 Heavy-Duty Caster Wheels (y = 0.00 .. 0.08)
  const castersGroup = new THREE.Group();
  const wheelGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.032, 14);
  const forkGeo = new THREE.BoxGeometry(0.05, 0.045, 0.055);
  for (const wx of [-lowW * 0.5 + 0.11, lowW * 0.5 - 0.11]) {
    for (const wz of [-lowD * 0.5 + 0.10, lowD * 0.5 - 0.10]) {
      const wheel = new THREE.Mesh(wheelGeo, matRubberMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(tcX + wx, 0.038, tcZ + wz);
      const fork = new THREE.Mesh(forkGeo, matChrome);
      fork.position.set(tcX + wx, 0.062, tcZ + wz);
      castersGroup.add(wheel, fork);
    }
  }
  scene.add(setShadows(castersGroup));

  // Lower Rolling Cabinet (top at y = 0.94, climbable: true)
  const lowerCabGroup = new THREE.Group();
  const lowerChassis = new THREE.Mesh(
    new THREE.BoxGeometry(lowW, lowH, lowD),
    matToolCrimson
  );
  // Dark recessed front bay so sliding drawers reveal an authentic dark tool cavity
  const lowerBayCavity = new THREE.Mesh(
    new THREE.BoxGeometry(lowW - 0.12, lowH - 0.14, 0.025),
    matBlackSteel
  );
  lowerBayCavity.position.set(0, -0.01, -lowD * 0.5 + 0.008);

  // Protective matte black corner bumpers
  const bumperGeo = new THREE.BoxGeometry(0.036, lowH + 0.004, 0.036);
  for (const bx of [-1, 1]) {
    for (const bz of [-1, 1]) {
      const bmp = new THREE.Mesh(bumperGeo, matRubberMat);
      bmp.position.set(bx * (lowW * 0.5 - 0.012), 0, bz * (lowD * 0.5 - 0.012));
      lowerCabGroup.add(bmp);
    }
  }

  // Rubber work-mat on top of lower cabinet + left tubular chrome push handle
  const lowerTopMat = new THREE.Mesh(
    new THREE.BoxGeometry(lowW - 0.04, 0.012, lowD - 0.04),
    matRubberMat
  );
  lowerTopMat.position.y = lowH * 0.5 + 0.005;

  const pushHandleBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.44, 12),
    matChrome
  );
  pushHandleBar.rotation.x = Math.PI * 0.5;
  pushHandleBar.position.set(-lowW * 0.5 - 0.055, lowH * 0.34, 0);
  for (const hz of [-0.18, 0.18]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, 0.024), matChrome);
    strut.position.set(-lowW * 0.5 - 0.028, lowH * 0.34, hz);
    lowerCabGroup.add(strut);
  }

  lowerCabGroup.add(lowerChassis, lowerBayCavity, lowerTopMat, pushHandleBar);
  setShadows(lowerCabGroup);

  registry.addStaticBox({
    size: [lowW, lowH, lowD],
    pos: [tcX, wheelH + lowH * 0.5, tcZ], // center y = 0.51 -> topY = 0.94
    mesh: lowerCabGroup,
    material: materials.metal,
    climbable: true,
    tag: 'tool_chest_lower',
  });

  // Upper Recessed Tool Chest (width: 1.24, height: 0.52, depth: 0.48, top at y = 1.46)
  const upW = 1.24;
  const upH = 0.52;
  const upD = 0.48;
  const upX = tcX - 0.03; // Leaves neat right-side rubber mat strip & stays inside [-3.50, -2.26]
  const upZ = tcZ + 0.06; // Recessed 0.13m from lower front so front ledge is exposed at y = 0.94

  const upperChestGroup = new THREE.Group();
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(upW, upH, upD), matToolCrimson);
  const upperBay = new THREE.Mesh(
    new THREE.BoxGeometry(upW - 0.10, 0.22, 0.024),
    matBlackSteel
  );
  upperBay.position.set(0, -0.07, -upD * 0.5 + 0.008);

  // Decorative top split mini-drawers + chrome nameplate badge
  for (let m = 0; m < 3; m++) {
    const mw = (upW - 0.14) / 3 - 0.012;
    const mx = -((upW - 0.14) / 3) + m * ((upW - 0.14) / 3);
    const miniFace = new THREE.Mesh(
      new THREE.BoxGeometry(mw, 0.09, 0.018),
      matToolCrimson
    );
    miniFace.position.set(mx, 0.12, -upD * 0.5 - 0.006);
    const miniPull = new THREE.Mesh(
      new THREE.BoxGeometry(mw - 0.02, 0.016, 0.022),
      matBrushedAlum
    );
    miniPull.position.set(mx, 0.14, -upD * 0.5 - 0.016);
    upperChestGroup.add(miniFace, miniPull);
  }

  const badgePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.032, 0.014),
    matBrushedAlum
  );
  badgePlate.position.set(0, 0.215, -upD * 0.5 - 0.005);
  const lockCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.016, 12),
    matChrome
  );
  lockCyl.rotation.x = Math.PI * 0.5;
  lockCyl.position.set(upW * 0.42, 0.215, -upD * 0.5 - 0.005);

  const upperBumperGeo = new THREE.BoxGeometry(0.03, upH + 0.004, 0.03);
  for (const bx of [-1, 1]) {
    for (const bz of [-1, 1]) {
      const bmp = new THREE.Mesh(upperBumperGeo, matRubberMat);
      bmp.position.set(bx * (upW * 0.5 - 0.01), 0, bz * (upD * 0.5 - 0.01));
      upperChestGroup.add(bmp);
    }
  }

  upperChestGroup.add(upperBody, upperBay, badgePlate, lockCyl);
  setShadows(upperChestGroup);

  registry.addStaticBox({
    size: [upW, upH, upD],
    pos: [upX, 0.94 + upH * 0.5, upZ], // center y = 1.20 -> topY = 1.46
    mesh: upperChestGroup,
    material: materials.metal,
    climbable: true,
    tag: 'tool_chest_upper',
  });

  // ─────────────────────────────────────────────────────────────────────────
  // 4 Interactive Pull-Out Drawers (y = 0.24, 0.46, 0.68, 1.12) + 12 Hand Tools
  // ─────────────────────────────────────────────────────────────────────────

  const drawerDefs = [
    {
      id: 'tool_drawer_1',
      x: tcX,
      y: 0.24,
      closedFrontZ: tcZ - lowD * 0.5, // 4.44
      width: 1.24,
      faceH: 0.19,
      trayD: 0.44,
      slideDist: 0.42,
      tools: ['hammer', 'tape_measure', 'wrench'],
    },
    {
      id: 'tool_drawer_2',
      x: tcX,
      y: 0.46,
      closedFrontZ: tcZ - lowD * 0.5,
      width: 1.24,
      faceH: 0.18,
      trayD: 0.44,
      slideDist: 0.38,
      tools: ['ratchet', 'wrench', 'screwdriver'],
    },
    {
      id: 'tool_drawer_3',
      x: tcX,
      y: 0.68,
      closedFrontZ: tcZ - lowD * 0.5,
      width: 1.24,
      faceH: 0.18,
      trayD: 0.44,
      slideDist: 0.34,
      tools: ['screwdriver', 'hammer', 'ratchet'],
    },
    {
      id: 'tool_drawer_4',
      x: upX,
      y: 1.12,
      closedFrontZ: upZ - upD * 0.5, // 4.57
      width: 1.12,
      faceH: 0.17,
      trayD: 0.38,
      slideDist: 0.38,
      tools: ['wrench', 'screwdriver', 'tape_measure'],
    },
  ];

  const drawerControllers = [];

  for (let dIdx = 0; dIdx < drawerDefs.length; dIdx++) {
    const def = drawerDefs[dIdx];
    const closedZ = def.closedFrontZ + def.trayD * 0.5;

    const dGroup = new THREE.Group();
    dGroup.position.set(def.x, def.y, closedZ);

    // Tray bottom & black EVA foam liner
    const trayBottom = new THREE.Mesh(
      new THREE.BoxGeometry(def.width - 0.03, 0.014, def.trayD),
      matBlackSteel
    );
    trayBottom.position.y = -def.faceH * 0.38;
    const foamLiner = new THREE.Mesh(
      new THREE.BoxGeometry(def.width - 0.05, 0.008, def.trayD - 0.03),
      matRubberMat
    );
    foamLiner.position.y = -def.faceH * 0.38 + 0.01;

    // Tray side walls & ball-bearing slide rails
    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, def.faceH * 0.72, def.trayD),
        matBlackSteel
      );
      wall.position.set(sx * (def.width * 0.5 - 0.02), -0.01, 0);
      const slideRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.024, def.trayD),
        matBrushedAlum
      );
      slideRail.position.set(sx * (def.width * 0.5 - 0.008), -0.01, 0);
      dGroup.add(wall, slideRail);
    }

    // Glossy Crimson Front Face + Brushed Aluminum Full-Width Handle Pull
    const frontFace = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, def.faceH, 0.024),
      matToolCrimson
    );
    frontFace.position.z = -def.trayD * 0.5;

    const handleBar = new THREE.Mesh(
      new THREE.BoxGeometry(def.width - 0.06, 0.024, 0.028),
      matBrushedAlum
    );
    handleBar.position.set(0, def.faceH * 0.28, -def.trayD * 0.5 - 0.016);

    dGroup.add(trayBottom, foamLiner, frontFace, handleBar);
    scene.add(setShadows(dGroup));

    // Real physics step collider that slides forward with the drawer so cats can jump up!
    const stepH = 0.085;
    const stepBody = registry.addStaticBox({
      size: [def.width, stepH, def.trayD],
      pos: [def.x, def.y, closedZ],
      material: materials.metal,
      climbable: true,
      tag: `tool_drawer_step_${dIdx + 1}`,
    });
    const climbableRef = registry.climbables[registry.climbables.length - 1];

    // Pre-create 3 dynamic 3D hand tools per drawer (sleeping/stowed cleanly for resetAll)
    const drawerTools = [];
    for (let t = 0; t < 3; t++) {
      const toolKind = def.tools[t];
      const toolMesh = createHandToolMesh(toolKind, toolMats);
      const xOffset = (t - 1) * 0.30;
      const boxDims =
        toolKind === 'tape_measure' ? [0.078, 0.072, 0.046] : [0.065, 0.038, 0.23];

      const rec = registry.addDynamicProp({
        id: `${def.id}_tool_${t + 1}`,
        mesh: toolMesh,
        boxSize: boxDims,
        mass: 0.42,
        pos: [def.x + xOffset, def.y + 0.08, def.closedFrontZ + 0.12],
        rot: [0, (t - 1) * 0.4, 0],
        material: materials.metal,
        scoreValue: 0, // Ransack score (+130) is awarded cleanly on drawer open
        label: 'Spilled Mechanic Hand Tool',
        category: 'tool_chest',
        soundMaterial: 'metal',
      });
      drawerTools.push({
        stow: registerStowedProp(rec, true),
        xOffset,
      });
    }

    const dState = {
      def,
      dGroup,
      stepBody,
      climbableRef,
      closedZ,
      currentSlide: 0,
      targetSlide: 0,
      isOpen: false,
      openedOnce: false,
      drawerTools,
    };

    registry.registerInteractable({
      id: def.id,
      type: 'drawer',
      radius: 1.3,
      prompt: 'Pull Open Red Tool Drawer!',
      getWorldPos: (out) =>
        out.set(def.x, def.y, def.closedFrontZ - dState.currentSlide - 0.05),
      canInteract: () => !dState.isOpen,
      onInteract: () => {
        if (dState.isOpen) return;
        dState.isOpen = true;
        dState.targetSlide = def.slideDist;

        const worldPos = {
          x: def.x,
          y: def.y + 0.08,
          z: def.closedFrontZ - def.slideDist * 0.65,
        };

        if (!dState.openedOnce) {
          dState.openedOnce = true;

          events.emit('drawer:toggled', {
            drawerId: def.id,
            isOpen: true,
            worldPos,
          });

          events.emit('chaos:score', {
            points: 130,
            label: 'Ransacked Red Tool Chest Drawer!',
            category: 'tool_chest',
            worldPos,
            itemId: def.id,
          });

          // Launch 3 dynamic 3D hand tools spilling & clattering onto the concrete floor!
          for (let t = 0; t < dState.drawerTools.length; t++) {
            const dtItem = dState.drawerTools[t];
            const spawnX = def.x + dtItem.xOffset;
            const spawnY = def.y + 0.13 + t * 0.025;
            // Spawn cleanly North (-Z) of the cabinet & open drawer lip
            const spawnZ = def.closedFrontZ - def.slideDist - 0.14;
            const vx = (t - 1) * 0.85 + (Math.random() - 0.5) * 0.6;
            const vy = 1.55 + t * 0.32;
            const vz = -(1.95 + Math.random() * 1.15);
            const spin = [
              (Math.random() - 0.5) * 9,
              (Math.random() - 0.5) * 9,
              (Math.random() - 0.5) * 9,
            ];
            dtItem.stow.launch([spawnX, spawnY, spawnZ], [vx, vy, vz], spin);
          }
        }
      },
      onReset: () => {
        dState.isOpen = false;
        dState.openedOnce = false;
        dState.currentSlide = 0;
        dState.targetSlide = 0;
        dGroup.position.z = closedZ;
        stepBody.position.z = closedZ;
        stepBody.aabbNeedsUpdate = true;
        stepBody.updateAABB();
        climbableRef.pos.z = closedZ;
        for (const dtItem of dState.drawerTools) {
          dtItem.stow.applyStow();
        }
      },
    });

    drawerControllers.push(dState);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Mounted Pegboard (x = -2.85, y = 2.05, z = 5.33) + Shelf (y = 1.72)
  // ─────────────────────────────────────────────────────────────────────────

  const pegX = -2.85;
  const pegY = 2.05;
  const pegZ = 5.33;

  const pegGroup = new THREE.Group();
  pegGroup.position.set(pegX, pegY, pegZ);

  const pegPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.78, 0.022),
    new THREE.MeshStandardMaterial({
      map: pegboardTex,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const pegFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.03, 0.036), matBlackSteel);
  pegFrameTop.position.y = 0.39;
  const pegFrameBot = pegFrameTop.clone();
  pegFrameBot.position.y = -0.39;
  const pegFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.80, 0.036), matBlackSteel);
  pegFrameL.position.x = -0.685;
  const pegFrameR = pegFrameL.clone();
  pegFrameR.position.x = 0.685;

  // Decorative steel peg hooks along upper board
  for (let h = 0; h < 6; h++) {
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.065), matChrome);
    hook.position.set(-0.50 + h * 0.20, 0.22, -0.038);
    pegGroup.add(hook);
  }

  pegGroup.add(pegPanel, pegFrameTop, pegFrameBot, pegFrameL, pegFrameR);
  scene.add(setShadows(pegGroup));

  // Narrow Climbable Pegboard Shelf (topY = 1.72, z = 5.05 .. 5.33)
  const pegShelfGroup = new THREE.Group();
  const pegShelfBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.036, 0.28),
    matBlackSteel
  );
  for (const sx of [-0.52, 0, 0.52]) {
    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.12, 0.22), matBlackSteel);
    gusset.position.set(sx, -0.07, 0.02);
    pegShelfGroup.add(gusset);
  }
  pegShelfGroup.add(pegShelfBoard);
  setShadows(pegShelfGroup);

  registry.addStaticBox({
    size: [1.32, 0.036, 0.28],
    pos: [pegX, 1.72 - 0.018, 5.19],
    mesh: pegShelfGroup,
    material: materials.metal,
    climbable: true,
    tag: 'pegboard_shelf',
  });

  // 3 Fragile Hardware Screw/Nut Jars on the Pegboard Shelf (y = 1.72)
  const jarGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.55,
    roughness: 0.14,
    metalness: 0.1,
  });
  for (let j = 0; j < 3; j++) {
    const jarGroup = new THREE.Group();
    const jarBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.105, 14),
      jarGlassMat
    );
    const jarContents = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.037, 0.068, 12),
      j % 2 === 0 ? matBrass : matChrome
    );
    jarContents.position.y = -0.014;
    const jarLid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.022, 14),
      matToolCrimson
    );
    jarLid.position.y = 0.056;
    jarGroup.add(jarBody, jarContents, jarLid);
    setShadows(jarGroup);

    registry.addDynamicProp({
      id: `pegboard_hardware_jar_${j + 1}`,
      mesh: jarGroup,
      cylinder: { radiusTop: 0.044, radiusBottom: 0.042, height: 0.125, segments: 12 },
      mass: 0.36,
      pos: [pegX - 0.44 + j * 0.24, 1.72 + 0.063, 5.13],
      material: materials.glass,
      fragile: true,
      breakEffect: 'screws',
      breakColor: j % 2 === 0 ? 0xd9a438 : 0xcbd5e1,
      scoreValue: 95,
      breakBonus: 80,
      label: 'Hardware Screw Jar Knocked Off!',
      breakLabel: 'Shattered Hardware Jar — Nuts & Bolts Everywhere!',
      category: 'tool_chest',
      soundMaterial: 'glass',
    });
  }

  // 2 Knockable WD-40 / Lubricant Spray Cans on the Pegboard Shelf
  const wdBodyMat = new THREE.MeshStandardMaterial({
    map: wd40Tex,
    roughness: 0.28,
    metalness: 0.35,
  });
  for (let c = 0; c < 2; c++) {
    const canGroup = new THREE.Group();
    const canCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.145, 14),
      wdBodyMat
    );
    canCyl.position.y = -0.015;
    const canCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.033, 0.034, 0.038, 14),
      matToolCrimson
    );
    canCap.position.y = 0.074;
    const redStraw = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.135, 0.004),
      matToolCrimson
    );
    redStraw.position.set(0.036, -0.01, 0);
    canGroup.add(canCyl, canCap, redStraw);
    setShadows(canGroup);

    registry.addDynamicProp({
      id: `pegboard_lube_can_${c + 1}`,
      mesh: canGroup,
      cylinder: { radiusTop: 0.034, radiusBottom: 0.034, height: 0.185, segments: 12 },
      mass: 0.34,
      pos: [pegX + 0.24 + c * 0.22, 1.72 + 0.093, 5.13],
      rot: [0, c * 0.8 - 0.3, 0],
      material: materials.metal,
      scoreValue: 80,
      label: 'Lubricant Spray Can Sent Flying!',
      category: 'tool_chest',
      soundMaterial: 'metal',
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. CONTINUOUS ANIMATIONS (`registry.registerUpdatable`)
  // ═══════════════════════════════════════════════════════════════════════════

  registry.registerUpdatable((dt, elapsed) => {
    // 3D Printer #1 (Cartesian) motion & spaghetti growth
    if (printer1State.powered) {
      const speed = printer1State.sabotaged ? 6.2 : 3.4;
      const headZ = Math.sin(elapsed * speed) * 0.075 + Math.sin(elapsed * speed * 2.3) * 0.022;
      const bedX = 0.01 + Math.cos(elapsed * speed * 0.85) * 0.038;
      const gantryY = 0.158 + Math.sin(elapsed * 0.7) * 0.012;

      p1Printhead.position.z = headZ;
      p1BedGroup.position.x = bedX;
      p1Gantry.position.y = gantryY;
      p1SpoolWheel.rotation.y = elapsed * 0.55;

      // Subtle hotend thermal pulse
      p1NozzleLight.intensity = 0.58 + Math.sin(elapsed * 11.0) * 0.08;
    }

    if (printer1State.sabotaged && printer1State.spaghettiGrowth < 1.0) {
      printer1State.spaghettiGrowth = Math.min(1.0, printer1State.spaghettiGrowth + dt * 2.4);
      const s = 0.1 + 0.9 * (1 - Math.pow(1 - printer1State.spaghettiGrowth, 3));
      p1Spaghetti.scale.setScalar(s);
      if (printer1State.powered) {
        p1Spaghetti.rotation.y = Math.sin(elapsed * 9.0) * 0.08;
      }
    }

    // 3D Printer #2 (CoreXY) rapid XY toolhead & acrylic door swing
    if (printer2State.powered) {
      const coreSpeed = printer2State.sabotaged ? 7.5 : 5.2;
      p2YBridge.position.x = Math.sin(elapsed * coreSpeed) * 0.085;
      p2Toolhead.position.z = Math.cos(elapsed * coreSpeed * 1.35) * 0.085;
      amsMiniSpools[0].rotation.y = elapsed * 0.7;
    }

    if (Math.abs(printer2State.doorAngle - printer2State.targetDoorAngle) > 0.002) {
      printer2State.doorAngle = THREE.MathUtils.lerp(
        printer2State.doorAngle,
        printer2State.targetDoorAngle,
        Math.min(1.0, dt * 8.5)
      );
      p2DoorPivot.rotation.y = printer2State.doorAngle;
    }

    // Smoothly slide the 4 Tool Chest Drawers & sync physics step bodies
    for (const d of drawerControllers) {
      if (Math.abs(d.currentSlide - d.targetSlide) > 0.0005) {
        d.currentSlide = THREE.MathUtils.lerp(
          d.currentSlide,
          d.targetSlide,
          Math.min(1.0, dt * 9.0)
        );
        const zNow = d.closedZ - d.currentSlide;
        d.dGroup.position.z = zNow;
        d.stepBody.position.z = zNow;
        d.stepBody.aabbNeedsUpdate = true;
        d.stepBody.updateAABB();
        d.climbableRef.pos.z = zNow;
      }
    }
  });

  // Global reset safety net for any stowed props
  registry.registerReset(() => {
    for (const item of stowedItems) {
      item.applyStow();
    }
  });

  return {
    anchors,
    getAnchor,
  };
}
