import * as THREE from 'three';

const _tmpVec = new THREE.Vector3();

function makeCanvas(w, h) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

function enableShadows(root, cast = true, receive = true) {
  root.traverse((obj) => {
    if (obj.isMesh && !obj.userData.noShadow) {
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
  return root;
}

function createOakTexture() {
  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ba8d5b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 64; i++) {
    const y = i * 4;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(142, 98, 52, 0.22)' : 'rgba(222, 184, 135, 0.16)';
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 18; k++) {
    const by = (k * 15 + 5) % 256;
    ctx.strokeStyle = k % 2 === 0 ? 'rgba(116, 76, 38, 0.28)' : 'rgba(235, 200, 152, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.bezierCurveTo(85, by + ((k % 5) - 2) * 5, 170, by - ((k % 3) - 1) * 5, 256, by + 1);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFabricTexture(baseHex = '#dcd4c6', weaveHex = '#c5bba9') {
  const canvas = makeCanvas(128, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = weaveHex;
  for (let y = 0; y < 128; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < 128; x += 4) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHobbyRugTexture() {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#efe4d2';
  ctx.fillRect(0, 0, 512, 512);

  // Border frame
  ctx.strokeStyle = '#c85a32';
  ctx.lineWidth = 18;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.strokeStyle = '#2d6a64';
  ctx.lineWidth = 8;
  ctx.strokeRect(38, 38, 436, 436);

  // Mid-century geometric blocks & sunlit arcs
  const blocks = [
    { x: 64, y: 64, w: 180, h: 180, col: '#e59f3c' },
    { x: 268, y: 64, w: 180, h: 180, col: '#2d6a64' },
    { x: 64, y: 268, w: 180, h: 180, col: '#d4623a' },
    { x: 268, y: 268, w: 180, h: 180, col: '#40566b' },
  ];
  for (const b of blocks) {
    ctx.fillStyle = b.col;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.5, 58, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c85a32';
  ctx.beginPath();
  ctx.arc(256, 256, 52, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabelTexture({
  bg = '#f8f5ee',
  border = '#d97706',
  title = 'CATNIP',
  sub = 'SWISS RESERVE',
  textColor = '#1e293b',
}) {
  const canvas = makeCanvas(256, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(title, 128, 60, 216);
  ctx.fillStyle = border;
  ctx.font = 'bold 17px monospace';
  ctx.fillText(sub, 128, 94, 216);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOfficeScreenTexture(mode = 'cad') {
  const canvas = makeCanvas(512, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  if (mode === 'nosignal') {
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.fillStyle = '#111827';
    ctx.fillRect(116, 76, 280, 104);
    ctx.strokeRect(116, 76, 280, 104);
    ctx.fillStyle = '#ef4444';
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('NO SIGNAL', 256, 122);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('HDMI / DP UNPLUGGED', 256, 152);
  } else if (mode === 'cracked') {
    ctx.fillStyle = '#080b10';
    ctx.fillRect(0, 0, 512, 256);
    const cols = ['#22d3ee', '#f59e0b', '#ef4444', '#34d399', '#f8fafc'];
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.4;
      ctx.fillRect(110 + ((i * 27) % 260), 0, 4 + (i % 4), 256);
    }
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.8;
    for (let r = 0; r < 14; r++) {
      const a = (r / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(240, 120);
      ctx.lineTo(240 + Math.cos(a) * 190, 120 + Math.sin(a) * 120);
      ctx.stroke();
    }
  } else if (mode === 'code') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('WOHNUNG_1_BIM // cat_treat_budget.ts', 16, 16);
    const lines = [
      ['const flatRooms = ["Zimmer01", "Zimmer02", "Zimmer03", "Zimmer04"];', '#93c5fd'],
      ['export function auditFelineChaos(cat) {', '#f59e0b'],
      ['  if (cat.onDesk) lockMechanicalKeyboard();', '#34d399'],
      ['  if (cat.nearRouter) alert("FIBER LINK AT RISK!");', '#fca5a5'],
      ['  return { treatsRemaining: 0, zoomies: "MAX" };', '#fde047'],
      ['}', '#f59e0b'],
    ];
    ctx.font = '12px monospace';
    lines.forEach(([txt, col], idx) => {
      ctx.fillStyle = col;
      ctx.fillText(txt, 18, 54 + idx * 24);
    });
    // Bottom CPU/Net bars
    for (let b = 0; b < 18; b++) {
      const h = 16 + ((b * 19) % 44);
      ctx.fillStyle = b > 13 ? '#f59e0b' : '#22d3ee';
      ctx.fillRect(22 + b * 24, 236 - h, 16, h);
    }
  } else {
    // Swiss architectural floorplan CAD screen
    ctx.fillStyle = '#0c1926';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y < 256; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(56, 36, 396, 184);
    ctx.strokeRect(56, 36, 150, 88);
    ctx.strokeRect(206, 36, 118, 72);
    ctx.strokeRect(324, 36, 128, 92);
    ctx.strokeRect(190, 140, 86, 80);
    ctx.strokeRect(276, 140, 86, 80);
    ctx.strokeRect(362, 140, 90, 80);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('ARCHICAD // WOHNUNG 1 — FB ±0.00', 66, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('CAT TRACKER: 2 INTRUDERS DETECTED', 235, 244);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPhotoCanvasTexture(variant = 0) {
  const canvas = makeCanvas(128, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = variant === 0 ? '#dbeafe' : '#fef3c7';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = variant === 0 ? '#4b586e' : '#e67e22';
  // Cute cat portrait silhouette
  ctx.beginPath();
  ctx.arc(64, 74, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(40, 58);
  ctx.lineTo(44, 30);
  ctx.lineTo(60, 48);
  ctx.moveTo(68, 48);
  ctx.lineTo(84, 30);
  ctx.lineTo(88, 58);
  ctx.fill();
  ctx.fillStyle = variant === 0 ? '#38e58c' : '#f5b935';
  ctx.beginPath();
  ctx.arc(54, 70, 5, 0, Math.PI * 2);
  ctx.arc(74, 70, 5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSharedMaterials() {
  const oakTex = createOakTexture();
  const linenTex = createFabricTexture('#e5dfd3', '#d4ccc0');
  const duvetTex = createFabricTexture('#d9e2ec', '#c5d1de');
  const velvetTex = createFabricTexture('#235d54', '#1b4b43');
  const loungeTex = createFabricTexture('#c8643b', '#b3532c');

  return {
    oak: new THREE.MeshStandardMaterial({
      color: oakTex ? 0xf2e8dc : 0xba8d5b,
      map: oakTex,
      roughness: 0.52,
      metalness: 0.05,
    }),
    darkOak: new THREE.MeshStandardMaterial({
      color: oakTex ? 0xb58d67 : 0x7c5836,
      map: oakTex,
      roughness: 0.48,
      metalness: 0.06,
    }),
    matteWhite: new THREE.MeshStandardMaterial({
      color: 0xf2efe9,
      roughness: 0.42,
      metalness: 0.04,
    }),
    ceramicWhite: new THREE.MeshStandardMaterial({
      color: 0xf7f8fa,
      roughness: 0.16,
      metalness: 0.06,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.88,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.32,
      metalness: 0.76,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x242933,
      roughness: 0.4,
      metalness: 0.68,
    }),
    charcoalPlastic: new THREE.MeshStandardMaterial({
      color: 0x1b1f27,
      roughness: 0.52,
      metalness: 0.14,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      roughness: 0.24,
      metalness: 0.84,
    }),
    linen: new THREE.MeshStandardMaterial({
      color: 0xf3efe8,
      map: linenTex,
      roughness: 0.86,
      metalness: 0.02,
    }),
    duvet: new THREE.MeshStandardMaterial({
      color: 0xe6eef6,
      map: duvetTex,
      roughness: 0.84,
      metalness: 0.02,
    }),
    velvet: new THREE.MeshStandardMaterial({
      color: 0x2a6f64,
      map: velvetTex,
      roughness: 0.72,
      metalness: 0.06,
    }),
    daybedFabric: new THREE.MeshStandardMaterial({
      color: 0xd66b40,
      map: loungeTex,
      roughness: 0.82,
      metalness: 0.03,
    }),
    glassClear: new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.12,
      depthWrite: false,
    }),
    mirror: new THREE.MeshStandardMaterial({
      color: 0xdbe7f3,
      roughness: 0.07,
      metalness: 0.9,
    }),
    tpWhite: new THREE.MeshStandardMaterial({
      color: 0xfaf8f5,
      roughness: 0.88,
      metalness: 0.0,
    }),
    cardboard: new THREE.MeshStandardMaterial({
      color: 0xb08968,
      roughness: 0.85,
      metalness: 0.02,
    }),
    seagrass: new THREE.MeshStandardMaterial({
      color: 0xc59b63,
      roughness: 0.86,
      metalness: 0.02,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: 0x2f7d44,
      roughness: 0.65,
      metalness: 0.02,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: 0xb85d3b,
      roughness: 0.68,
      metalness: 0.04,
    }),
  };
}

function createTpRollMesh(mats) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.112, 16),
    mats.tpWhite
  );
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.115, 12),
    mats.cardboard
  );
  g.add(outer, core);
  enableShadows(g);
  return g;
}

function createBottleMesh(mats, {
  radius = 0.036,
  height = 0.17,
  color = 0x38bdf8,
  capColor = 0xf8fafc,
  pump = false,
  spray = false,
  glass = false,
}) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    roughness: glass ? 0.14 : 0.32,
    metalness: glass ? 0.12 : 0.05,
    transparent: glass,
    opacity: glass ? 0.78 : 1.0,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: capColor,
    roughness: 0.35,
    metalness: 0.2,
  });

  const bodyH = height * 0.76;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius, bodyH, 14),
    bodyMat
  );
  body.position.y = -height * 0.5 + bodyH * 0.5;
  g.add(body);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.38, radius * 0.45, height * 0.16, 12),
    capMat
  );
  neck.position.y = body.position.y + bodyH * 0.5 + height * 0.07;
  g.add(neck);

  if (pump) {
    const spout = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 1.1, 0.012, 0.014),
      mats.chrome
    );
    spout.position.set(radius * 0.35, height * 0.46, 0);
    g.add(spout);
  } else if (spray) {
    const triggerHead = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 1.4, 0.028, radius * 0.7),
      capMat
    );
    triggerHead.position.set(radius * 0.2, height * 0.43, 0);
    g.add(triggerHead);
  } else {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, height * 0.1, 12),
       glass ? mats.brass : capMat
    );
    cap.position.y = height * 0.45;
    g.add(cap);
  }

  enableShadows(g);
  return g;
}

/**
 * Builds a sleek Swiss wall-hung ceramic WC with concealed flush plate (topY = 0.44, climbable: true).
 * Local +Z faces outward from wall before rotY.
 */
function buildWallHungWc(registry, rootGroup, mats, { x, z, rotY = 0, tag = 'wall_wc' }) {
  const wcGroup = new THREE.Group();
  wcGroup.position.set(x, 0, z);
  wcGroup.rotation.y = rotY;

  // Ceramic bowl body cantilevered off wall (y = 0.10 .. 0.42)
  const bowlRear = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.31, 0.26),
    mats.ceramicWhite
  );
  bowlRear.position.set(0, 0.265, -0.11);
  wcGroup.add(bowlRear);

  const bowlFront = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.145, 0.31, 18),
    mats.ceramicWhite
  );
  bowlFront.position.set(0, 0.265, 0.08);
  wcGroup.add(bowlFront);

  // Closed soft-close lid (top surface at y = 0.44)
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.185, 0.024, 18),
    mats.matteWhite
  );
  lid.scale.set(1, 1, 1.32);
  lid.position.set(0, 0.428, 0.01);
  wcGroup.add(lid);

  // Dual-flush Swiss Geberit-style chrome actuator plate on wall behind
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.16, 0.016),
    mats.chrome
  );
  plate.position.set(0, 0.96, -0.23);
  const btnBig = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 14), mats.brushedSteel);
  btnBig.rotation.x = Math.PI * 0.5;
  btnBig.position.set(-0.045, 0.96, -0.225);
  const btnSmall = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.022, 14), mats.brushedSteel);
  btnSmall.rotation.x = Math.PI * 0.5;
  btnSmall.position.set(0.048, 0.96, -0.225);
  wcGroup.add(plate, btnBig, btnSmall);

  enableShadows(wcGroup);
  rootGroup.add(wcGroup);

  registry.addStaticBox({
    size: [0.38, 0.44, 0.52],
    pos: [x, 0.22, z],
    rot: [0, rotY, 0],
    material: registry.materials.plastic,
    climbable: true,
    tag,
  });
}

// ============================================================================
// 1. L 0.02 ABSTELLRAUM (x: -1.92..-0.31, z: -5.80..-3.29, category: 'bathroom')
// ============================================================================
function buildAbstellraum(registry, rootGroup, mats) {
  // 1A. WM/T Stacked Washer & Tumble Dryer Tower (x = -1.42, z = -5.25, size: [0.64, 1.72, 0.64])
  const wmtPos = [-1.42, 0.86, -5.25];
  const wmtSize = [0.64, 1.72, 0.64];
  const wmtGroup = new THREE.Group();

  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 1.72, 0.62),
    mats.matteWhite
  );
  housing.position.z = -0.01;
  wmtGroup.add(housing);

  // Stacking trim frame between washer (bottom) and dryer (top)
  const midTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.648, 0.032, 0.635),
    mats.brushedSteel
  );
  midTrim.position.set(0, 0.0, 0);
  wmtGroup.add(midTrim);

  const portholeGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.72,
  });
  const ledGreenMat = new THREE.MeshStandardMaterial({
    color: 0x22ee66,
    emissive: 0x22ee66,
    emissiveIntensity: 1.75,
    roughness: 0.25,
  });
  const ledAmberMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });

  // Build front details for bottom Washer (cy = -0.43) & top Dryer (cy = +0.43), facing +Z
  for (const [idx, cy] of [[0, -0.43], [1, 0.43]]) {
    // Control fascia panel
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.13, 0.025),
      mats.matteWhite
    );
    fascia.position.set(0, cy + 0.34, 0.305);
    wmtGroup.add(fascia);

    // Detergent drawer on left
    const drawerLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.085, 0.03),
      mats.brushedSteel
    );
    drawerLine.position.set(-0.2, cy + 0.34, 0.306);
    wmtGroup.add(drawerLine);

    // Rotary program dial in center
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.028, 16),
      mats.chrome
    );
    dial.rotation.x = Math.PI * 0.5;
    dial.position.set(0.0, cy + 0.34, 0.318);
    wmtGroup.add(dial);

    // OLED black display window + glowing green cycle LEDs on right
    const oled = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.058, 0.028),
      mats.charcoalPlastic
    );
    oled.position.set(0.18, cy + 0.34, 0.308);
    wmtGroup.add(oled);

    for (let d = 0; d < 3; d++) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.0075, 8, 8),
        d === 2 && idx === 1 ? ledAmberMat : ledGreenMat
      );
      dot.position.set(0.13 + d * 0.032, cy + 0.34, 0.324);
      wmtGroup.add(dot);
    }

    const cycleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.012, 0.006),
      ledGreenMat
    );
    cycleBar.position.set(0.21, cy + 0.325, 0.323);
    wmtGroup.add(cycleBar);

    // Porthole drum door ring + inner stainless drum + recessed dark glass dome
    const doorRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.034, 12, 24),
      idx === 0 ? mats.chrome : mats.darkMetal
    );
    doorRing.position.set(0, cy - 0.06, 0.312);
    wmtGroup.add(doorRing);

    const drumBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175, 0.175, 0.06, 20),
      mats.brushedSteel
    );
    drumBack.rotation.x = Math.PI * 0.5;
    drumBack.position.set(0, cy - 0.06, 0.28);
    wmtGroup.add(drumBack);

    const glassWindow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.15, 0.03, 20),
      portholeGlassMat
    );
    glassWindow.rotation.x = Math.PI * 0.5;
    glassWindow.position.set(0, cy - 0.06, 0.31);
    glassWindow.userData.noShadow = true;
    wmtGroup.add(glassWindow);
  }

  enableShadows(wmtGroup);
  registry.addStaticBox({
    size: wmtSize,
    pos: wmtPos,
    mesh: wmtGroup,
    material: registry.materials.metal,
    climbable: true,
    tag: 'abstellraum_wmt_tower',
  });

  // Subtle green cycle LED pulse
  registry.registerUpdatable((_dt, elapsed) => {
    ledGreenMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 3.2) * 0.35;
  });

  // 1B. Utility Sink right beside WM/T (x = -0.72, z = -5.32, topY = 0.86, climbable: true)
  const sinkGroup = new THREE.Group();
  const sinkCab = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.82, 0.54),
    mats.matteWhite
  );
  sinkCab.position.y = -0.02;
  const sinkBasinRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.60, 0.06, 0.56),
    mats.ceramicWhite
  );
  sinkBasinRim.position.y = 0.40;
  const sinkWell = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.02, 0.38),
    mats.brushedSteel
  );
  sinkWell.position.set(0, 0.425, 0.02);
  const tapStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.018, 0.18, 12),
    mats.chrome
  );
  tapStem.position.set(0, 0.52, -0.2);
  const tapSpout = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.022, 0.15),
    mats.chrome
  );
  tapSpout.position.set(0, 0.6, -0.13);
  sinkGroup.add(sinkCab, sinkBasinRim, sinkWell, tapStem, tapSpout);
  enableShadows(sinkGroup);

  registry.addStaticBox({
    size: [0.60, 0.86, 0.56],
    pos: [-0.72, 0.43, -5.32],
    mesh: sinkGroup,
    material: registry.materials.plastic,
    climbable: true,
    tag: 'utility_sink',
  });

  // Low step-stool / laundry crate in front of utility sink so cats hop 0 -> 0.44 -> 0.86 -> 1.72!
  // Positioned at [-0.72, 0.22, -4.82] leaving Abstellraum door (x=-1.92, z=-4.05) 100% open.
  const stepCrate = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.44, 0.34),
    mats.oak
  );
  enableShadows(stepCrate);
  registry.addStaticBox({
    size: [0.42, 0.44, 0.34],
    pos: [-0.72, 0.22, -4.82],
    mesh: stepCrate,
    material: registry.materials.wood,
    climbable: true,
    tag: 'utility_step_stool',
  });

  // 1C. Metal Utility Shelving along East wall (x = -0.58, z = -4.02, climbable: true tiers)
  const shelfX = -0.58;
  const shelfZ = -3.98;
  const shelfW = 0.44;
  const shelfD = 1.24;
  const tierTopYs = [0.18, 0.64, 1.10, 1.56];

  const rackFrame = new THREE.Group();
  rackFrame.position.set(shelfX, 0, shelfZ);
  const postGeo = new THREE.BoxGeometry(0.03, 1.66, 0.03);
  for (const px of [-shelfW * 0.5 + 0.02, shelfW * 0.5 - 0.02]) {
    for (const pz of [-shelfD * 0.5 + 0.02, shelfD * 0.5 - 0.02]) {
      const post = new THREE.Mesh(postGeo, mats.brushedSteel);
      post.position.set(px, 0.83, pz);
      rackFrame.add(post);
    }
  }
  enableShadows(rackFrame);
  rootGroup.add(rackFrame);

  for (let t = 0; t < tierTopYs.length; t++) {
    const ty = tierTopYs[t];
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(shelfW, 0.032, shelfD),
      mats.darkMetal
    );
    enableShadows(deck);
    registry.addStaticBox({
      size: [shelfW, 0.032, shelfD],
      pos: [shelfX, ty - 0.016, shelfZ],
      mesh: deck,
      material: registry.materials.metal,
      climbable: true,
      tag: `abstellraum_shelf_tier_${t}`,
    });
  }

  // Stock shelves with Laundry Detergent Jugs, Fabric Softener, Cleaning Sprays, & Stacked Extra TP Rolls!
  const jugConfigs = [
    { id: 'laundry_jug_1', pos: [-0.58, 0.64 + 0.13, -4.38], col: 0x2563eb, cap: 0xef4444, label: 'Spilled Laundry Detergent Jug!' },
    { id: 'laundry_jug_2', pos: [-0.56, 0.64 + 0.13, -4.08], col: 0x16a34a, cap: 0xfacc15, label: 'Toppled Eco Detergent Jug!' },
    { id: 'softener_jug_1', pos: [-0.60, 1.10 + 0.12, -4.36], col: 0xec4899, cap: 0xfdf2f8, label: 'Knocked Fabric Softener Bottle!' },
    { id: 'softener_jug_2', pos: [-0.56, 1.10 + 0.12, -4.12], col: 0x38bdf8, cap: 0xf8fafc, label: 'Batted Alpine Fresh Softener!' },
  ];
  for (const jc of jugConfigs) {
    const g = new THREE.Group();
    const jugBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.22, 0.16),
      new THREE.MeshStandardMaterial({ color: jc.col, roughness: 0.34, metalness: 0.05 })
    );
    jugBody.position.y = -0.02;
    const jugCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.028, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: jc.cap, roughness: 0.3 })
    );
    jugCap.position.set(0, 0.11, -0.03);
    const jugHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.09, 0.045),
      new THREE.MeshStandardMaterial({ color: jc.col, roughness: 0.34 })
    );
    jugHandle.position.set(0, 0.04, 0.07);
    g.add(jugBody, jugCap, jugHandle);
    enableShadows(g);

    registry.addDynamicProp({
      id: jc.id,
      mesh: g,
      boxSize: [0.13, 0.25, 0.16],
      mass: 0.65,
      pos: jc.pos,
      material: registry.materials.plastic,
      category: 'bathroom',
      scoreValue: 75,
      label: jc.label,
      soundMaterial: 'plastic',
    });
  }

  // Cleaning Spray Bottles on Tier 2 & Utility Sink
  const sprays = [
    { id: 'clean_spray_1', pos: [-0.62, 1.10 + 0.105, -3.82], col: 0xfacc15, cap: 0x1e293b },
    { id: 'clean_spray_2', pos: [-0.55, 1.10 + 0.105, -3.60], col: 0x06b6d4, cap: 0xf8fafc },
    { id: 'clean_spray_sink', pos: [-0.92, 0.86 + 0.105, -5.18], col: 0x22c55e, cap: 0xf8fafc },
  ];
  for (const sp of sprays) {
    const mesh = createBottleMesh(mats, {
      radius: 0.038,
      height: 0.21,
      color: sp.col,
      capColor: sp.cap,
      spray: true,
    });
    registry.addDynamicProp({
      id: sp.id,
      mesh,
      cylinder: { radiusTop: 0.035, radiusBottom: 0.04, height: 0.21, segments: 10 },
      mass: 0.35,
      pos: sp.pos,
      material: registry.materials.plastic,
      category: 'bathroom',
      scoreValue: 70,
      label: 'Knocked Cleaning Spray Bottle!',
      soundMaterial: 'plastic',
    });
  }

  // Stacked Extra Toilet Paper Rolls (category: 'bathroom', scoreValue: 65)
  const tpPositions = [
    [-0.58, 1.56 + 0.056, -4.34],
    [-0.58, 1.56 + 0.056, -4.18],
    [-0.58, 1.56 + 0.056, -4.02],
    [-0.58, 1.56 + 0.168, -4.26],
    [-0.58, 1.56 + 0.168, -4.10],
    [-0.58, 0.64 + 0.056, -3.66],
  ];
  tpPositions.forEach((p, idx) => {
    registry.addDynamicProp({
      id: `abstell_tp_roll_${idx}`,
      mesh: createTpRollMesh(mats),
      cylinder: { radiusTop: 0.056, radiusBottom: 0.056, height: 0.112, segments: 12 },
      mass: 0.16,
      pos: p,
      material: registry.materials.plastic,
      category: 'bathroom',
      scoreValue: 65,
      label: 'Toppled Extra Toilet Paper Roll!',
      soundMaterial: 'cardboard',
    });
  });
}

// ============================================================================
// 2. L 0.08 BAD / WC (x: -1.92..+1.07, z: -3.14..-1.42, category: 'bathroom')
// ============================================================================
function buildBadWc(registry, rootGroup, mats) {
  // 2A. Built-in White Acrylic Bathtub (1.72m) along West wall (x = -1.48, z = -2.28, rimY = 0.56)
  const tubX = -1.48;
  const tubZ = -2.28;
  const tubW = 0.82;
  const tubD = 1.66;
  const rimY = 0.56;

  const tubGroup = new THREE.Group();
  tubGroup.position.set(tubX, 0, tubZ);

  // Outer tiled/acrylic apron walls forming hollow basin
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, rimY, tubD), mats.ceramicWhite);
  eastWall.position.set(tubW * 0.5 - 0.06, rimY * 0.5, 0);
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, rimY, tubD), mats.ceramicWhite);
  westWall.position.set(-tubW * 0.5 + 0.06, rimY * 0.5, 0);
  const northDeck = new THREE.Mesh(new THREE.BoxGeometry(tubW, rimY, 0.18), mats.ceramicWhite);
  northDeck.position.set(0, rimY * 0.5, -tubD * 0.5 + 0.09);
  const southDeck = new THREE.Mesh(new THREE.BoxGeometry(tubW, rimY, 0.18), mats.ceramicWhite);
  southDeck.position.set(0, rimY * 0.5, tubD * 0.5 - 0.09);
  const tubFloor = new THREE.Mesh(new THREE.BoxGeometry(tubW - 0.2, 0.22, tubD - 0.32), mats.ceramicWhite);
  tubFloor.position.set(0, 0.11, 0);
  tubGroup.add(eastWall, westWall, northDeck, southDeck, tubFloor);

  // Translucent sky-aqua bathwater plane + foam ring (MeshStandardMaterial ONLY!)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x5cc8e8,
    emissive: 0x0e7490,
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.58,
    roughness: 0.09,
    metalness: 0.1,
    depthWrite: false,
  });
  const waterPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(tubW - 0.24, tubD - 0.36),
    waterMat
  );
  waterPlane.rotation.x = -Math.PI * 0.5;
  waterPlane.position.set(0, 0.44, 0);
  waterPlane.userData.noShadow = true;
  tubGroup.add(waterPlane);

  // Chrome mixer tap & handheld shower wand on West tub deck
  const mixerBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), mats.chrome);
  mixerBar.rotation.x = Math.PI * 0.5;
  mixerBar.position.set(-tubW * 0.5 + 0.09, rimY + 0.09, 0);
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 0.032), mats.chrome);
  spout.position.set(-tubW * 0.5 + 0.14, rimY + 0.09, 0);
  tubGroup.add(mixerBar, spout);

  enableShadows(tubGroup);
  rootGroup.add(tubGroup);

  // Climbable perimeter rim colliders + water buoyancy floor collider (y = 0.43)
  registry.addStaticBox({
    size: [0.13, rimY, tubD],
    pos: [tubX + tubW * 0.5 - 0.065, rimY * 0.5, tubZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_east',
  });
  registry.addStaticBox({
    size: [0.13, rimY, tubD],
    pos: [tubX - tubW * 0.5 + 0.065, rimY * 0.5, tubZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_west',
  });
  registry.addStaticBox({
    size: [tubW, rimY, 0.19],
    pos: [tubX, rimY * 0.5, tubZ - tubD * 0.5 + 0.095],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_north',
  });
  registry.addStaticBox({
    size: [tubW, rimY, 0.19],
    pos: [tubX, rimY * 0.5, tubZ + tubD * 0.5 - 0.095],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_rim_south',
  });
  registry.addStaticBox({
    size: [tubW - 0.24, 0.43, tubD - 0.36],
    pos: [tubX, 0.215, tubZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'bathtub_basin',
  });

  // Bright Yellow Rubber Ducky floating in tub (scoreValue: 80, label: 'Evicted Rubber Ducky!')
  const duckGroup = new THREE.Group();
  const duckYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.04 });
  const beakOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.36 });
  const eyeDark = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), duckYellow);
  duckBody.scale.set(1.22, 0.85, 0.96);
  duckBody.position.y = -0.012;
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), duckYellow);
  duckHead.position.set(0.036, 0.036, 0);
  const duckBeak = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.032, 10), beakOrange);
  duckBeak.rotation.z = -Math.PI * 0.5;
  duckBeak.position.set(0.072, 0.034, 0);
  const duckTail = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.032, 8), duckYellow);
  duckTail.rotation.z = 0.8;
  duckTail.position.set(-0.06, 0.01, 0);
  for (const ez of [-0.022, 0.022]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), eyeDark);
    eye.position.set(0.055, 0.046, ez);
    duckGroup.add(eye);
  }
  duckGroup.add(duckBody, duckHead, duckBeak, duckTail);
  enableShadows(duckGroup);

  registry.addDynamicProp({
    id: 'bad_rubber_ducky',
    mesh: duckGroup,
    boxSize: [0.13, 0.11, 0.10],
    mass: 0.18,
    pos: [-1.42, 0.43 + 0.055, -2.18],
    rot: [0, 0.45, 0],
    material: registry.materials.rubber,
    category: 'bathroom',
    scoreValue: 80,
    label: 'Evicted Rubber Ducky!',
    soundMaterial: 'plastic',
    fallDropThreshold: 0.22,
  });

  // 4 Shampoo / Bubble-Bath Bottles perched along the tub rim!
  const tubBottles = [
    { id: 'tub_shampoo_1', pos: [-1.13, rimY + 0.09, -2.65], col: 0x06b6d4, pump: true, label: 'Knocked Bubble-Bath Bottle!' },
    { id: 'tub_shampoo_2', pos: [-1.13, rimY + 0.085, -2.02], col: 0xf472b6, pump: false, label: 'Swiped Herbal Shampoo!' },
    { id: 'tub_shampoo_3', pos: [-1.46, rimY + 0.09, -3.02], col: 0xa3e635, pump: true, label: 'Toppled Aloe Conditioner!' },
    { id: 'tub_shampoo_4', pos: [-1.46, rimY + 0.085, -1.54], col: 0xfbbf24, pump: false, label: 'Dumped Honey Body Wash!' },
  ];
  for (const tb of tubBottles) {
    const bMesh = createBottleMesh(mats, {
      radius: 0.034,
      height: 0.175,
      color: tb.col,
      pump: tb.pump,
    });
    registry.addDynamicProp({
      id: tb.id,
      mesh: bMesh,
      cylinder: { radiusTop: 0.032, radiusBottom: 0.035, height: 0.175, segments: 10 },
      mass: 0.26,
      pos: tb.pos,
      material: registry.materials.plastic,
      category: 'bathroom',
      scoreValue: 75,
      label: tb.label,
      soundMaterial: 'plastic',
    });
  }

  // 2B. Wall-Hung Ceramic WC along North wall (x = -0.55, z = -2.86, topY = 0.44, facing +Z)
  buildWallHungWc(registry, rootGroup, mats, {
    x: -0.55,
    z: -2.86,
    rotY: 0,
    tag: 'bad_wc_toilet',
  });

  // 2C. Interactive Toilet Paper Holder (id: 'unroll_tp_bad', type: 'swipeable')
  const tpHolderPos = new THREE.Vector3(-0.16, 0.64, -3.05);
  const holderGroup = new THREE.Group();
  holderGroup.position.copy(tpHolderPos);

  const wallMount = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), mats.chrome);
  const holderArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.075), mats.chrome);
  holderArm.position.set(0.04, 0, 0.035);
  const mountedFullRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.11, 16),
    mats.tpWhite
  );
  mountedFullRoll.rotation.z = Math.PI * 0.5;
  mountedFullRoll.position.set(0.04, -0.01, 0.065);

  const mountedEmptyCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.112, 12),
    mats.cardboard
  );
  mountedEmptyCore.rotation.z = Math.PI * 0.5;
  mountedEmptyCore.position.set(0.04, -0.01, 0.065);
  mountedEmptyCore.visible = false;

  holderGroup.add(wallMount, holderArm, mountedFullRoll, mountedEmptyCore);
  enableShadows(holderGroup);
  rootGroup.add(holderGroup);

  // Hilarious unrolled white paper pile + ribbon strip on the bathroom tile floor (hidden until shredded!)
  const unrolledPileGroup = new THREE.Group();
  unrolledPileGroup.position.set(-0.18, 0.012, -2.56);
  unrolledPileGroup.visible = false;

  const trailingStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.62, 0.006),
    mats.tpWhite
  );
  trailingStrip.position.set(0.04, 0.31, -0.44);
  trailingStrip.rotation.x = 0.25;
  unrolledPileGroup.add(trailingStrip);

  for (let s = 0; s < 14; s++) {
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.012 + (s % 3) * 0.006, 0.16),
      mats.tpWhite
    );
    const a = s * 0.72;
    const rad = 0.05 + (s % 5) * 0.055;
    sheet.position.set(Math.cos(a) * rad, 0.01 + s * 0.005, Math.sin(a) * rad);
    sheet.rotation.set((s % 3 - 1) * 0.12, a * 0.9, ((s + 1) % 3 - 1) * 0.14);
    unrolledPileGroup.add(sheet);
  }
  enableShadows(unrolledPileGroup);
  rootGroup.add(unrolledPileGroup);

  // Dynamic TP Roll that launches off onto the tile floor when shredded!
  const launchedTpRecord = registry.addDynamicProp({
    id: 'bad_wc_launched_tp',
    mesh: createTpRollMesh(mats),
    cylinder: { radiusTop: 0.054, radiusBottom: 0.054, height: 0.11, segments: 12 },
    mass: 0.18,
    pos: [-0.55, 0.44 + 0.056, -2.96], // Resting neatly on WC back ledge initially, also launches on shred!
    material: registry.materials.plastic,
    category: 'bathroom',
    scoreValue: 65,
    label: 'Batted Bathroom TP Roll!',
    soundMaterial: 'cardboard',
  });

  let tpUnrolled = false;
  registry.registerInteractable({
    id: 'unroll_tp_bad',
    type: 'swipeable',
    radius: 1.2,
    prompt: 'Shred & Unroll Toilet Paper!',
    getWorldPos: (out = new THREE.Vector3()) => out.copy(tpHolderPos),
    canInteract: () => !tpUnrolled,
    onInteract: () => {
      tpUnrolled = true;
      mountedFullRoll.visible = false;
      mountedEmptyCore.visible = true;
      unrolledPileGroup.visible = true;

      // Launch the dynamic TP roll across the tile floor!
      launchedTpRecord.body.wakeUp();
      launchedTpRecord.body.position.set(-0.14, 0.56, -2.88);
      launchedTpRecord.body.velocity.set(0.45, 2.2, 2.4);
      launchedTpRecord.body.angularVelocity.set(9.5, 4.0, -6.5);

      const worldPos = { x: tpHolderPos.x, y: tpHolderPos.y, z: tpHolderPos.z };
      registry.events.emit('impact:sound', {
        material: 'cardboard',
        intensity: 0.7,
        worldPos,
      });
      registry.events.emit('chaos:score', {
        points: 150,
        label: 'Shredded & Unrolled Toilet Paper!',
        category: 'bathroom',
        worldPos,
        itemId: 'unroll_tp_bad',
      });
    },
    onReset: () => {
      tpUnrolled = false;
      mountedFullRoll.visible = true;
      mountedEmptyCore.visible = false;
      unrolledPileGroup.visible = false;
    },
  });

  // 2D. Vanity Washbasin & Mirror Cabinet along North wall (x = 0.42, z = -2.84, topY = 0.84)
  const vanityPos = [0.42, 0.42, -2.84];
  const vanityGroup = new THREE.Group();
  const vanCab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.54, 0.48), mats.oak);
  vanCab.position.y = 0.08;
  const vanTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.50), mats.ceramicWhite);
  vanTop.position.y = 0.39;
  const vanSinkRim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.32), mats.matteWhite);
  vanSinkRim.position.set(0, 0.425, 0.02);
  const vanTap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.14, 12), mats.chrome);
  vanTap.position.set(0, 0.49, -0.15);
  const vanSpout = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.11), mats.chrome);
  vanSpout.position.set(0, 0.55, -0.10);
  vanityGroup.add(vanCab, vanTop, vanSinkRim, vanTap, vanSpout);
  enableShadows(vanityGroup);

  registry.addStaticBox({
    size: [0.88, 0.84, 0.50],
    pos: vanityPos,
    mesh: vanityGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'bad_wc_vanity',
  });

  // Wall Mirror Cabinet above Vanity
  const mirrorCab = new THREE.Group();
  mirrorCab.position.set(0.42, 1.56, -3.05);
  const mcBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.64, 0.14), mats.matteWhite);
  const mcGlass = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.61, 0.015), mats.mirror);
  mcGlass.position.z = 0.072;
  const mcLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.02, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffe4a8,
      emissiveIntensity: 1.2,
      roughness: 0.3,
    })
  );
  mcLed.position.set(0, 0.335, 0.055);
  mirrorCab.add(mcBox, mcGlass, mcLed);
  enableShadows(mirrorCab);
  rootGroup.add(mirrorCab);

  // Toothbrush Cup + 2 Toothbrushes (fragile ceramic cup)
  const cupGroup = new THREE.Group();
  const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.105, 14), mats.ceramicWhite);
  cupGroup.add(cupBody);
  for (const [bx, col] of [[-0.014, 0xef4444], [0.014, 0x10b981]]) {
    const brush = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
    );
    brush.position.set(bx, 0.045, 0);
    brush.rotation.z = bx * 4.5;
    cupGroup.add(brush);
  }
  enableShadows(cupGroup);
  registry.addDynamicProp({
    id: 'bad_toothbrush_cup',
    mesh: cupGroup,
    cylinder: { radiusTop: 0.038, radiusBottom: 0.032, height: 0.15, segments: 10 },
    mass: 0.25,
    pos: [0.10, 0.84 + 0.075, -2.92],
    material: registry.materials.glass,
    category: 'bathroom',
    scoreValue: 90,
    label: 'Knocked Over Toothbrush Cup!',
    fragile: true,
    breakBonus: 60,
    breakLabel: 'Smashed Ceramic Toothbrush Cup!',
    soundMaterial: 'ceramic',
  });

  // Soap Pump on Vanity
  registry.addDynamicProp({
    id: 'bad_soap_pump',
    mesh: createBottleMesh(mats, { radius: 0.036, height: 0.15, color: 0x2dd4bf, pump: true }),
    cylinder: { radiusTop: 0.034, radiusBottom: 0.036, height: 0.15, segments: 10 },
    mass: 0.24,
    pos: [0.68, 0.84 + 0.075, -2.92],
    material: registry.materials.plastic,
    category: 'bathroom',
    scoreValue: 70,
    label: 'Swiped Bathroom Soap Dispenser!',
    soundMaterial: 'plastic',
  });

  // Folded Spa Towels on Vanity edge
  const towelGroup = new THREE.Group();
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.042, 0.15), mats.linen);
  t1.position.y = -0.021;
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.042, 0.14), mats.duvet);
  t2.position.y = 0.021;
  towelGroup.add(t1, t2);
  enableShadows(towelGroup);
  registry.addDynamicProp({
    id: 'bad_folded_towels',
    mesh: towelGroup,
    boxSize: [0.20, 0.084, 0.15],
    mass: 0.28,
    pos: [0.74, 0.84 + 0.042, -2.72],
    material: registry.materials.plastic,
    category: 'bathroom',
    scoreValue: 65,
    label: 'Dumped Folded Spa Towels!',
    soundMaterial: 'cardboard',
  });
}

// ============================================================================
// 3. L 0.03 DUSCHE / WC (x: -0.16..+1.79, z: -5.80..-3.29, category: 'bathroom')
// ============================================================================
function buildDuscheWc(registry, rootGroup, mats) {
  // 3A. Walk-in Frameless Glass Shower (x = 0.35, z = -5.15)
  const showerGroup = new THREE.Group();
  showerGroup.position.set(0.32, 0, -5.16);

  // Low walk-in porcelain shower tray + stainless linear drain
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.032, 1.22), mats.ceramicWhite);
  tray.position.y = 0.016;
  const drain = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.036, 0.05), mats.brushedSteel);
  drain.position.set(0, 0.017, -0.5);
  showerGroup.add(tray, drain);

  // Chrome wall riser pipe + square overhead rain showerhead on West wall (x = -0.16)
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 10), mats.chrome);
  riser.position.set(-0.42, 1.56, 0);
  const topArm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.024), mats.chrome);
  topArm.position.set(-0.24, 2.12, 0);
  const rainHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.24), mats.chrome);
  rainHead.position.set(-0.08, 2.09, 0);
  const mixer = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.20, 12), mats.chrome);
  mixer.rotation.x = Math.PI * 0.5;
  mixer.position.set(-0.41, 1.08, 0);
  showerGroup.add(riser, topArm, rainHead, mixer);
  enableShadows(showerGroup);
  rootGroup.add(showerGroup);

  // Frameless Glass Partition at x = 0.78, z = -5.78 .. -4.64 (MeshStandardMaterial, tag: 'window_glass')
  const partGroup = new THREE.Group();
  const glassPane = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 2.04, 1.12),
    mats.glassClear
  );
  glassPane.userData.noShadow = true;
  const wallChannel = new THREE.Mesh(new THREE.BoxGeometry(0.028, 2.04, 0.03), mats.chrome);
  wallChannel.position.z = -0.55;
  const supportBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 0.02), mats.chrome);
  supportBar.position.set(-0.45, 1.0, 0.52);
  partGroup.add(glassPane, wallChannel, supportBar);

  registry.addStaticBox({
    size: [0.03, 2.04, 1.12],
    pos: [0.78, 1.02, -5.22],
    mesh: partGroup,
    material: registry.materials.glass,
    climbable: false,
    tag: 'window_glass',
  });

  // 3B. Wall-Hung WC along South wall (x = 0.35, z = -3.65, facing North -Z -> rotY = Math.PI)
  buildWallHungWc(registry, rootGroup, mats, {
    x: 0.35,
    z: -3.64,
    rotY: Math.PI,
    tag: 'dusche_wc_toilet',
  });

  // 3C. Sink Vanity along South wall (x = 1.22, z = -3.60, topY = 0.84, climbable: true)
  // Leaves East wall Dusche/WC door (x = 1.79, z = -4.77..-3.93) completely unobstructed!
  const dVanGroup = new THREE.Group();
  const dvCab = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.52, 0.46), mats.oak);
  dvCab.position.y = 0.08;
  const dvTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.48), mats.ceramicWhite);
  dvTop.position.y = 0.39;
  const dvTap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.14, 12), mats.chrome);
  dvTap.position.set(0, 0.49, 0.14);
  const dvSpout = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.10), mats.chrome);
  dvSpout.position.set(0, 0.55, 0.09);
  dVanGroup.add(dvCab, dvTop, dvTap, dvSpout);
  enableShadows(dVanGroup);

  registry.addStaticBox({
    size: [0.84, 0.84, 0.48],
    pos: [1.22, 0.42, -3.60],
    mesh: dVanGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'dusche_wc_vanity',
  });

  // Backlit round mirror on South wall above Dusche/WC vanity
  const roundMirror = new THREE.Group();
  roundMirror.position.set(1.22, 1.48, -3.34);
  const halo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.012, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffdf9e,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    })
  );
  halo.rotation.x = Math.PI * 0.5;
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.305, 0.018, 24),
    mats.mirror
  );
  disc.rotation.x = Math.PI * 0.5;
  disc.position.z = -0.008;
  roundMirror.add(halo, disc);
  rootGroup.add(roundMirror);

  // Fragile Glass Perfume & Skincare Bottles on Dusche/WC Vanity (scoreValue: 95, soundMaterial: 'glass')
  const perfumes = [
    { id: 'dusche_perfume_1', pos: [0.92, 0.84 + 0.075, -3.55], col: 0xf9a8d4, h: 0.15, label: 'Smashed Rose Eau de Parfum!' },
    { id: 'dusche_perfume_2', pos: [1.04, 0.84 + 0.08, -3.68], col: 0xfde047, h: 0.16, label: 'Shattered Bergamot Cologne!' },
    { id: 'dusche_skincare_1', pos: [1.44, 0.84 + 0.07, -3.54], col: 0x93c5fd, h: 0.14, label: 'Smashed Hyaluronic Glass Serum!' },
    { id: 'dusche_skincare_2', pos: [1.54, 0.84 + 0.065, -3.68], col: 0x6ee7b7, h: 0.13, label: 'Broken Botanical Toner Bottle!' },
  ];
  for (const pf of perfumes) {
    const pMesh = createBottleMesh(mats, {
      radius: 0.032,
      height: pf.h,
      color: pf.col,
      glass: true,
    });
    registry.addDynamicProp({
      id: pf.id,
      mesh: pMesh,
      cylinder: { radiusTop: 0.03, radiusBottom: 0.033, height: pf.h, segments: 10 },
      mass: 0.24,
      pos: pf.pos,
      material: registry.materials.glass,
      category: 'bathroom',
      scoreValue: 95,
      label: pf.label,
      fragile: true,
      breakBonus: 65,
      breakLabel: pf.label,
      breakEffect: 'screws',
      breakColor: pf.col,
      soundMaterial: 'glass',
    });
  }

  // Bathroom Laundry Stool in NE corner (x = 1.36, z = -5.35, topY = 0.46, climbable: true)
  const stoolGroup = new THREE.Group();
  const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 16), mats.oak);
  stoolTop.position.y = 0.205;
  stoolGroup.add(stoolTop);
  for (let l = 0; l < 4; l++) {
    const a = (l / 4) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.42, 10), mats.oak);
    leg.position.set(Math.cos(a) * 0.13, -0.01, Math.sin(a) * 0.13);
    stoolGroup.add(leg);
  }
  enableShadows(stoolGroup);
  registry.addStaticBox({
    size: [0.40, 0.46, 0.40],
    pos: [1.36, 0.23, -5.35],
    mesh: stoolGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'dusche_laundry_stool',
  });
}

// ============================================================================
// 4. L 0.04 ZIMMER 01 — MASTER BEDROOM (x: 1.94..5.35, z: -5.80..-0.74, 'bedroom')
// ============================================================================
function buildZimmer01(registry, rootGroup, mats) {
  // Soft woven bedroom area rug beneath King Platform Bed
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 0.008, 2.35),
    mats.linen
  );
  rug.position.set(3.98, 0.005, -3.65);
  rug.receiveShadow = true;
  rootGroup.add(rug);

  // 4A. Cozy King Platform Bed (center x = 4.15, z = -3.65, mattressY = 0.52, climbable: true)
  const bedGroup = new THREE.Group();
  const frameBase = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.24, 1.84), mats.oak);
  frameBase.position.y = -0.10;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.24, 1.74), mats.linen);
  mattress.position.y = 0.14;
  const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 1.78), mats.duvet);
  duvet.position.set(-0.22, 0.245, 0);
  const footThrow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 1.79), mats.daybedFabric);
  footThrow.position.set(-0.78, 0.25, 0);
  bedGroup.add(frameBase, mattress, duvet, footThrow);

  // Plump sleeping & accent pillows against East headboard
  for (const pz of [-0.46, 0.46]) {
    const pBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.68), mats.linen);
    pBack.position.set(0.82, 0.32, pz);
    pBack.rotation.z = 0.22;
    const pFront = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.52), mats.velvet);
    pFront.position.set(0.62, 0.30, pz);
    pFront.rotation.z = 0.16;
    bedGroup.add(pBack, pFront);
  }
  enableShadows(bedGroup);

  registry.addStaticBox({
    size: [2.10, 0.52, 1.82],
    pos: [4.15, 0.26, -3.65],
    mesh: bedGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer01_king_bed',
  });

  // Upholstered Tufted Headboard against East wall (x = 5.24)
  const headboardGroup = new THREE.Group();
  const hbPad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.18, 1.94), mats.velvet);
  const hbTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.22, 1.98), mats.oak);
  hbTrim.position.x = 0.02;
  headboardGroup.add(hbTrim, hbPad);
  enableShadows(headboardGroup);

  registry.addStaticBox({
    size: [0.14, 1.20, 1.96],
    pos: [5.24, 0.60, -3.65],
    mesh: headboardGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer01_headboard',
  });

  // 4B. 2 Oak Nightstands (x = 4.88, z = -4.85 and x = 4.88, z = -2.45, topY = 0.54, climbable: true)
  for (const [idx, nz] of [[0, -4.85], [1, -2.45]]) {
    const nsGroup = new THREE.Group();
    const nsBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.38, 0.48), mats.oak);
    nsBody.position.y = 0.08;
    const nsDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.42), mats.matteWhite);
    nsDrawer.position.set(-0.26, 0.10, 0);
    const nsKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.025, 10), mats.brass);
    nsKnob.rotation.z = Math.PI * 0.5;
    nsKnob.position.set(-0.275, 0.10, 0);
    nsGroup.add(nsBody, nsDrawer, nsKnob);
    for (const lx of [-0.21, 0.21]) {
      for (const lz of [-0.19, 0.19]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.16, 8), mats.darkOak);
        leg.position.set(lx, -0.19, lz);
        nsGroup.add(leg);
      }
    }
    enableShadows(nsGroup);

    registry.addStaticBox({
      size: [0.52, 0.54, 0.48],
      pos: [4.88, 0.27, nz],
      mesh: nsGroup,
      material: registry.materials.wood,
      climbable: true,
      tag: `zimmer01_nightstand_${idx}`,
    });
  }

  // Glowing Warm Bedside Lamp ('flat_bed_lamp') on North Nightstand (x = 4.84, z = -4.90)
  // ZERO PointLight — uses rich golden emissive linen shade!
  const lampGroup = new THREE.Group();
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.082, 0.14, 16),
    mats.ceramicWhite
  );
  lampBase.position.y = -0.11;
  const lampNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.08, 10),
    mats.brass
  );
  lampNeck.position.y = -0.01;
  const bedShadeMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6,
    emissive: 0xffae42,
    emissiveIntensity: 1.35,
    roughness: 0.55,
  });
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.115, 0.16, 18),
    bedShadeMat
  );
  lampShade.position.y = 0.095;
  lampGroup.add(lampBase, lampNeck, lampShade);
  enableShadows(lampGroup);

  let bedLampPowered = true;
  const bedLampRecord = registry.addDynamicProp({
    id: 'flat_bed_lamp',
    mesh: lampGroup,
    cylinder: { radiusTop: 0.085, radiusBottom: 0.095, height: 0.36, segments: 12 },
    mass: 0.55,
    pos: [4.84, 0.54 + 0.18, -4.90],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 135,
    label: 'Knocked Over Bedside Lamp!',
    fragile: true,
    breakBonus: 75,
    breakLabel: 'Smashed Ceramic Bedside Lamp!',
    soundMaterial: 'ceramic',
    onBreak: () => {
      bedShadeMat.emissiveIntensity = 0.08;
    },
  });

  registry.registerDevice('flat_bed_lamp', {
    setPowered(powered) {
      bedLampPowered = Boolean(powered);
      bedShadeMat.emissiveIntensity = bedLampPowered && !bedLampRecord.broken ? 1.35 : 0.04;
    },
  });

  // Digital Alarm Clock on North Nightstand
  const clockGroup = new THREE.Group();
  const clockBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.13), mats.charcoalPlastic);
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.045),
    new THREE.MeshStandardMaterial({
      color: 0xff5533,
      emissive: 0xff3b1f,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    })
  );
  clockFace.rotation.y = -Math.PI * 0.5;
  clockFace.position.set(-0.038, 0.004, 0);
  clockGroup.add(clockBody, clockFace);
  enableShadows(clockGroup);

  registry.addDynamicProp({
    id: 'z01_alarm_clock',
    mesh: clockGroup,
    boxSize: [0.08, 0.065, 0.13],
    mass: 0.24,
    pos: [4.76, 0.54 + 0.033, -4.70],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 75,
    label: 'Silenced Digital Alarm Clock!',
    soundMaterial: 'plastic',
  });

  // South Nightstand props: Glass Water Carafe (fragile: true), Hardcover Book, Charging Smartphone
  const carafeMesh = createBottleMesh(mats, {
    radius: 0.046,
    height: 0.21,
    color: 0xbae6fd,
    capColor: 0xd9a441,
    glass: true,
  });
  registry.addDynamicProp({
    id: 'z01_water_carafe',
    mesh: carafeMesh,
    cylinder: { radiusTop: 0.036, radiusBottom: 0.048, height: 0.21, segments: 12 },
    mass: 0.38,
    pos: [4.90, 0.54 + 0.105, -2.52],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 115,
    label: 'Knocked Over Bedside Water Carafe!',
    fragile: true,
    breakBonus: 75,
    breakLabel: 'Shattered Glass Water Carafe!',
    breakEffect: 'screws',
    breakColor: 0xbae6fd,
    soundMaterial: 'glass',
  });

  const bookMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.036, 0.23),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 })
  );
  enableShadows(bookMesh);
  registry.addDynamicProp({
    id: 'z01_bedside_book',
    mesh: bookMesh,
    boxSize: [0.18, 0.036, 0.23],
    mass: 0.32,
    pos: [4.80, 0.54 + 0.018, -2.32],
    rot: [0, 0.18, 0],
    material: registry.materials.wood,
    category: 'bedroom',
    scoreValue: 65,
    label: 'Batted Bedtime Novel Off Nightstand!',
    soundMaterial: 'cardboard',
  });

  const phoneGroup = new THREE.Group();
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.155), mats.darkMetal);
  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.072, 0.142),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.18,
    })
  );
  phoneScreen.rotation.x = -Math.PI * 0.5;
  phoneScreen.position.y = 0.0065;
  phoneGroup.add(phoneBody, phoneScreen);
  enableShadows(phoneGroup);
  registry.addDynamicProp({
    id: 'z01_smartphone',
    mesh: phoneGroup,
    boxSize: [0.08, 0.015, 0.155],
    mass: 0.18,
    pos: [4.76, 0.54 + 0.045, -2.32],
    rot: [0, -0.1, 0],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 95,
    label: 'Swiped Charging Smartphone!',
    soundMaterial: 'plastic',
  });

  // 4C. Blueprint 2.50m Built-in Floor-to-Ceiling Wardrobe along South-East niche
  // Spans x = 3.35 .. 5.25 (width 1.90m), z = -1.12 (depth 0.58m -> z: -1.41..-0.83), leaving zimmer01 door at x=2.48 completely clear!
  const wardGroup = new THREE.Group();
  const wardCarcass = new THREE.Mesh(new THREE.BoxGeometry(1.90, 2.50, 0.56), mats.matteWhite);
  wardGroup.add(wardCarcass);

  const doorW = 0.455;
  for (let d = 0; d < 4; d++) {
    const dx = -0.705 + d * 0.47;
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(doorW, 2.42, 0.022), mats.matteWhite);
    doorPanel.position.set(dx, 0.02, -0.29);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.48, 0.032), mats.oak);
    pull.position.set(dx + (d % 2 === 0 ? 0.18 : -0.18), -0.1, -0.305);
    wardGroup.add(doorPanel, pull);
  }
  enableShadows(wardGroup);

  registry.addStaticBox({
    size: [1.90, 2.50, 0.58],
    pos: [4.30, 1.25, -1.12],
    mesh: wardGroup,
    material: registry.materials.wood,
    climbable: false,
    tag: 'zimmer01_wardrobe',
  });

  registry.registerReset(() => {
    bedLampPowered = true;
    bedShadeMat.emissiveIntensity = 1.35;
  });

  return { bedLampRecord };
}

// ============================================================================
// 5. L 0.05 ZIMMER 02 — HOME OFFICE STUDIO (x: -1.82..+0.885, z: 0.89..6.12, 'bedroom')
// ============================================================================
function buildZimmer02(registry, rootGroup, mats) {
  // 5A. Workstation Desk along West wall (x = -1.35, z = 3.45, width: 0.82, depth: 1.85, topY = 0.75)
  // Legs placed at North/South ends ONLY so under-desk floor [-1.55, 0.04, 3.05..3.65] stays wide open for cables!
  const deskTopGroup = new THREE.Group();
  const deskSlab = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.046, 1.85), mats.oak);
  const deskMatPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.006, 0.88),
    mats.charcoalPlastic
  );
  deskMatPad.position.set(0.14, 0.026, 0.02);
  deskTopGroup.add(deskSlab, deskMatPad);
  enableShadows(deskTopGroup);

  registry.addStaticBox({
    size: [0.82, 0.048, 1.85],
    pos: [-1.35, 0.726, 3.45],
    mesh: deskTopGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer02_office_desk',
  });

  for (const lz of [2.58, 4.32]) {
    const legFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.70, 0.05), mats.darkMetal);
    enableShadows(legFrame);
    registry.addStaticBox({
      size: [0.76, 0.70, 0.05],
      pos: [-1.35, 0.35, lz],
      mesh: legFrame,
      material: registry.materials.metal,
      climbable: false,
      tag: 'zimmer02_desk_leg',
    });
  }

  // 5B. Swivel Office Chair (x = -0.55, z = 3.45, topY = 0.46, climbable: true)
  const chairX = -0.55;
  const chairZ = 3.45;
  const chairBase = new THREE.Group();
  chairBase.position.set(chairX, 0, chairZ);
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.36, 12), mats.darkMetal);
  piston.position.y = 0.22;
  chairBase.add(piston);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.28), mats.darkMetal);
    leg.position.set(Math.sin(ang) * 0.14, 0.06, Math.cos(ang) * 0.14);
    leg.rotation.y = ang;
    chairBase.add(leg);
  }
  enableShadows(chairBase);
  rootGroup.add(chairBase);

  const chairUpper = new THREE.Group();
  chairUpper.position.set(chairX, 0.46, chairZ);
  let chairYaw = -Math.PI * 0.5; // Facing -X toward Workstation Desk
  let chairSpinVel = 0;
  let chairScored = false;
  chairUpper.rotation.y = chairYaw;

  const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.48), mats.charcoalPlastic);
  seatCushion.position.y = -0.035;
  const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.065), mats.velvet);
  backRest.position.set(0, 0.29, -0.22);
  chairUpper.add(seatCushion, backRest);
  enableShadows(chairUpper);
  rootGroup.add(chairUpper);

  registry.addStaticBox({
    size: [0.50, 0.08, 0.50],
    pos: [chairX, 0.42, chairZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'zimmer02_office_chair',
  });

  registry.registerInteractable({
    id: 'spin_flat_office_chair',
    type: 'swipeable',
    radius: 0.85,
    prompt: 'Spin Swivel Office Chair!',
    getWorldPos: (out = new THREE.Vector3()) => out.set(chairX, 0.50, chairZ),
    canInteract: () => true,
    onInteract: () => {
      chairSpinVel += 12.0;
      const worldPos = { x: chairX, y: 0.50, z: chairZ };
      registry.events.emit('impact:sound', { material: 'plastic', intensity: 0.55, worldPos });
      if (!chairScored) {
        chairScored = true;
        registry.events.emit('chaos:score', {
          points: 75,
          label: 'Spun Home Office Swivel Chair!',
          category: 'bedroom',
          worldPos,
          itemId: 'spin_flat_office_chair',
        });
      }
    },
    onReset: () => {
      chairYaw = -Math.PI * 0.5;
      chairSpinVel = 0;
      chairScored = false;
      chairUpper.rotation.y = chairYaw;
    },
  });

  // 5C. Workstation Tower ('flat_office_pc')
  const pcGroup = new THREE.Group();
  const pcChassis = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.42, 0.40), mats.darkMetal);
  const pcGlassSide = new THREE.Mesh(new THREE.BoxGeometry(0.216, 0.36, 0.34), mats.glassClear);
  pcGlassSide.userData.noShadow = true;
  const pcRgbMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const pcGpuBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.24), pcRgbMat);
  pcGpuBar.position.set(0.02, 0.03, 0);
  const pcFans = [];
  for (let f = 0; f < 2; f++) {
    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 16), pcRgbMat);
    fanRing.rotation.y = Math.PI * 0.5;
    fanRing.position.set(0.106, -0.08 + f * 0.15, 0.12);
    pcGroup.add(fanRing);
    pcFans.push(fanRing);
  }
  pcGroup.add(pcChassis, pcGlassSide, pcGpuBar);
  enableShadows(pcGroup);

  let pcPowered = true;
  const officePcRecord = registry.addDynamicProp({
    id: 'flat_office_pc',
    mesh: pcGroup,
    boxSize: [0.21, 0.42, 0.40],
    mass: 2.2,
    pos: [-1.48, 0.75 + 0.21, 2.82],
    material: registry.materials.metal,
    category: 'bedroom',
    scoreValue: 185,
    label: 'Toppled Workstation PC Tower!',
    soundMaterial: 'metal',
  });

  registry.registerDevice('flat_office_pc', {
    setPowered(powered) {
      pcPowered = Boolean(powered);
      pcRgbMat.emissiveIntensity = pcPowered ? 1.5 : 0.04;
    },
  });

  // 5D. Dual Widescreen Monitors ('flat_office_monitors' + secondary monitor)
  const texCad = createOfficeScreenTexture('cad');
  const texCode = createOfficeScreenTexture('code');
  const texNoSignal = createOfficeScreenTexture('nosignal');
  const texCracked = createOfficeScreenTexture('cracked');

  const monScreenMat1 = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texCad,
    emissive: 0x1d4ed8,
    emissiveMap: texCad,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const monScreenMat2 = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texCode,
    emissive: 0x0e7490,
    emissiveMap: texCode,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  function createMonitorAssembly(screenMat) {
    const mg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.22), mats.darkMetal);
    base.position.y = -0.203;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.04), mats.darkMetal);
    stand.position.set(-0.04, -0.10, 0);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.31, 0.56), mats.charcoalPlastic);
    bezel.position.set(0, 0.055, 0);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.28), screenMat);
    panel.rotation.y = Math.PI * 0.5;
    panel.position.set(0.017, 0.055, 0);
    mg.add(base, stand, bezel, panel);
    enableShadows(mg);
    return mg;
  }

  let monitorsPowered = true;
  function syncMonitorScreens(m1Broken, m2Broken) {
    if (m1Broken) {
      monScreenMat1.map = texCracked;
      monScreenMat1.emissiveMap = texCracked;
      monScreenMat1.emissiveIntensity = 0.5;
    } else if (!monitorsPowered) {
      monScreenMat1.map = texNoSignal;
      monScreenMat1.emissiveMap = texNoSignal;
      monScreenMat1.emissiveIntensity = 0.45;
    } else {
      monScreenMat1.map = texCad;
      monScreenMat1.emissiveMap = texCad;
      monScreenMat1.emissiveIntensity = 0.65;
    }
    monScreenMat1.needsUpdate = true;

    if (m2Broken) {
      monScreenMat2.map = texCracked;
      monScreenMat2.emissiveMap = texCracked;
      monScreenMat2.emissiveIntensity = 0.5;
    } else if (!monitorsPowered) {
      monScreenMat2.map = texNoSignal;
      monScreenMat2.emissiveMap = texNoSignal;
      monScreenMat2.emissiveIntensity = 0.45;
    } else {
      monScreenMat2.map = texCode;
      monScreenMat2.emissiveMap = texCode;
      monScreenMat2.emissiveIntensity = 0.65;
    }
    monScreenMat2.needsUpdate = true;
  }

  let officeMon2Record = null;
  const officeMon1Record = registry.addDynamicProp({
    id: 'flat_office_monitors',
    mesh: createMonitorAssembly(monScreenMat1),
    boxSize: [0.18, 0.42, 0.56],
    mass: 1.05,
    pos: [-1.50, 0.75 + 0.21, 3.38],
    rot: [0, 0.06, 0],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 175,
    label: 'Knocked Over Primary Widescreen Monitor!',
    fragile: true,
    breakBonus: 95,
    breakLabel: 'Smashed Primary Widescreen Monitor!',
    breakEffect: 'sparks',
    soundMaterial: 'plastic',
    onBreak: () => syncMonitorScreens(true, officeMon2Record ? officeMon2Record.broken : false),
  });

  officeMon2Record = registry.addDynamicProp({
    id: 'flat_office_monitor_2',
    mesh: createMonitorAssembly(monScreenMat2),
    boxSize: [0.18, 0.42, 0.56],
    mass: 1.05,
    pos: [-1.46, 0.75 + 0.21, 3.98],
    rot: [0, -0.22, 0],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 175,
    label: 'Knocked Over Secondary Widescreen Monitor!',
    fragile: true,
    breakBonus: 95,
    breakLabel: 'Smashed Dual Monitor Display!',
    breakEffect: 'sparks',
    soundMaterial: 'plastic',
    onBreak: () => syncMonitorScreens(officeMon1Record.broken, true),
  });

  registry.registerDevice('flat_office_monitors', {
    setPowered(powered) {
      monitorsPowered = Boolean(powered);
      syncMonitorScreens(officeMon1Record.broken, officeMon2Record.broken);
    },
  });

  // 5E. Mechanical Keyboard (fragile: true, breakEffect: 'keycaps', scoreValue: 95) + Mouse + Coffee Mug
  const kbGroup = new THREE.Group();
  const kbCase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.36), mats.darkMetal);
  const kbKeys = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.014, 0.335),
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.22,
      roughness: 0.45,
    })
  );
  kbKeys.position.y = 0.014;
  kbGroup.add(kbCase, kbKeys);
  enableShadows(kbGroup);

  registry.addDynamicProp({
    id: 'z02_mech_keyboard',
    mesh: kbGroup,
    boxSize: [0.14, 0.036, 0.36],
    mass: 0.48,
    pos: [-1.14, 0.75 + 0.018, 3.42],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 95,
    label: 'Swiped Mechanical Keyboard!',
    fragile: true,
    breakBonus: 70,
    breakLabel: 'Scattered Custom Mechanical Keycaps!',
    breakEffect: 'keycaps',
    soundMaterial: 'plastic',
  });

  const mouseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.034, 0.064), mats.charcoalPlastic);
  enableShadows(mouseMesh);
  registry.addDynamicProp({
    id: 'z02_office_mouse',
    mesh: mouseMesh,
    boxSize: [0.11, 0.034, 0.064],
    mass: 0.14,
    pos: [-1.14, 0.75 + 0.017, 3.74],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 65,
    label: 'Batted Wireless Office Mouse!',
    soundMaterial: 'plastic',
  });

  // Coffee Mug (coffee_spill)
  const mugGroup = new THREE.Group();
  const mugCup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.10, 14), mats.ceramicWhite);
  const espressoTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.008, 12),
    new THREE.MeshStandardMaterial({ color: 0x2c1608, roughness: 0.12 })
  );
  espressoTop.position.y = 0.044;
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 12), mats.ceramicWhite);
  mugHandle.position.set(0.048, 0, 0);
  mugGroup.add(mugCup, espressoTop, mugHandle);
  enableShadows(mugGroup);

  registry.addDynamicProp({
    id: 'z02_coffee_mug',
    mesh: mugGroup,
    cylinder: { radiusTop: 0.046, radiusBottom: 0.042, height: 0.10, segments: 12 },
    mass: 0.34,
    pos: [-1.08, 0.75 + 0.05, 4.02],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 105,
    label: 'Knocked Over Office Coffee Mug!',
    fragile: true,
    breakBonus: 85,
    breakLabel: 'Hot Espresso Spilled Across Home Office!',
    breakEffect: 'coffee_spill',
    breakColor: 0x2c1608,
    soundMaterial: 'ceramic',
  });

  // 5F. Fiber Wi-Fi Router ('flat_router') with blinking cyan LEDs (scoreValue: 190)
  const routerGroup = new THREE.Group();
  const routerBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.24), mats.charcoalPlastic);
  routerBody.position.y = -0.02;
  routerGroup.add(routerBody);

  for (const az of [-0.09, -0.03, 0.03, 0.09]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.15, 8), mats.darkMetal);
    ant.position.set(-0.075, 0.06, az);
    ant.rotation.z = 0.18;
    routerGroup.add(ant);
  }

  const routerLeds = [];
  for (let l = 0; l < 5; l++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.014), lMat);
    dot.position.set(0.088, -0.002, -0.06 + l * 0.03);
    routerGroup.add(dot);
    routerLeds.push({ mat: lMat, speed: 5.5 + l * 2.1, phase: l * 1.1 });
  }
  enableShadows(routerGroup);

  let routerPowered = true;
  const officeRouterRecord = registry.addDynamicProp({
    id: 'flat_router',
    mesh: routerGroup,
    boxSize: [0.19, 0.14, 0.24],
    mass: 0.42,
    pos: [-1.14, 0.75 + 0.07, 2.74],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 190,
    label: 'Knocked Fiber Wi-Fi Router Off Desk!',
    soundMaterial: 'plastic',
  });

  registry.registerDevice('flat_router', {
    setPowered(powered) {
      routerPowered = Boolean(powered);
      if (!routerPowered) {
        for (const rl of routerLeds) {
          rl.mat.color.setHex(0x0f172a);
          rl.mat.emissiveIntensity = 0.02;
        }
      }
    },
  });

  // 5G. Stepped Bookcase along East wall (x = 0.62, z = 3.65, climbable: true tiers)
  const bcX = 0.62;
  const steps = [
    { z: 2.92, d: 0.46, topY: 0.50 },
    { z: 3.40, d: 0.48, topY: 0.96 },
    { z: 3.90, d: 0.50, topY: 1.42 },
    { z: 4.42, d: 0.52, topY: 1.88 },
  ];
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.40, st.topY, st.d), mats.oak);
    enableShadows(colMesh);
    registry.addStaticBox({
      size: [0.40, st.topY, st.d],
      pos: [bcX, st.topY * 0.5, st.z],
      mesh: colMesh,
      material: registry.materials.wood,
      climbable: true,
      tag: `zimmer02_bookcase_step_${i}`,
    });
  }

  // Knockable Books, Globe, and 2 Mini Cactus Pots on Stepped Bookcase
  const bookCols = [0xdc2626, 0x2563eb, 0xd97706, 0x059669, 0x7c3aed, 0x0f766e];
  const bookSpots = [
    [bcX, 0.50 + 0.11, 2.84],
    [bcX, 0.50 + 0.11, 2.98],
    [bcX, 0.96 + 0.11, 3.30],
    [bcX, 0.96 + 0.11, 3.44],
    [bcX, 1.42 + 0.11, 3.82],
    [bcX, 1.42 + 0.11, 3.96],
  ];
  bookSpots.forEach((bp, idx) => {
    const bm = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.22, 0.044),
      new THREE.MeshStandardMaterial({ color: bookCols[idx % bookCols.length], roughness: 0.62 })
    );
    enableShadows(bm);
    registry.addDynamicProp({
      id: `z02_book_${idx}`,
      mesh: bm,
      boxSize: [0.17, 0.22, 0.045],
      mass: 0.28,
      pos: bp,
      material: registry.materials.wood,
      category: 'bedroom',
      scoreValue: 60,
      label: 'Pulled Hardcover Book Off Shelf!',
      soundMaterial: 'cardboard',
    });
  });

  // Desktop Globe on Tier 2
  const globeGroup = new THREE.Group();
  const gBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.025, 14), mats.brass);
  gBase.position.y = -0.115;
  const gOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
  );
  gOrb.position.y = 0.01;
  const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.007, 8, 20), mats.brass);
  gRing.position.y = 0.01;
  gRing.rotation.z = 0.4;
  globeGroup.add(gBase, gOrb, gRing);
  enableShadows(globeGroup);

  registry.addDynamicProp({
    id: 'z02_globe',
    mesh: globeGroup,
    sphereRadius: 0.11,
    mass: 0.42,
    pos: [bcX, 0.96 + 0.125, 3.56],
    material: registry.materials.plastic,
    category: 'bedroom',
    scoreValue: 115,
    label: 'Sent World Globe Rolling!',
    soundMaterial: 'plastic',
  });

  // 2 Mini Cactus Pots on Stepped Bookcase
  for (const [idx, cp] of [[0, [bcX, 1.42 + 0.09, 4.08]], [1, [bcX, 1.88 + 0.09, 4.42]]]) {
    const cGroup = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.09, 12), mats.terracotta);
    pot.position.y = -0.045;
    const cactus = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.10, 10), mats.foliage);
    cactus.position.y = 0.04;
    const cactusTop = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), mats.foliage);
    cactusTop.position.y = 0.09;
    cGroup.add(pot, cactus, cactusTop);
    enableShadows(cGroup);

    registry.addDynamicProp({
      id: `z02_mini_cactus_${idx}`,
      mesh: cGroup,
      cylinder: { radiusTop: 0.055, radiusBottom: 0.045, height: 0.18, segments: 10 },
      mass: 0.32,
      pos: cp,
      material: registry.materials.glass,
      category: 'bedroom',
      scoreValue: 90,
      label: 'Smashed Mini Terracotta Cactus Pot!',
      fragile: true,
      breakBonus: 65,
      breakLabel: 'Shattered Mini Cactus Pot!',
      breakEffect: 'screws',
      breakColor: 0x6b4423,
      soundMaterial: 'ceramic',
    });
  }

  // Zimmer 02 updatables (chair spin, PC fans, router LEDs)
  registry.registerUpdatable((dt, elapsed) => {
    if (Math.abs(chairSpinVel) > 0.02) {
      chairYaw += chairSpinVel * dt;
      chairSpinVel *= Math.exp(-2.4 * dt);
      chairUpper.rotation.y = chairYaw;
    }
    if (pcPowered) {
      for (let i = 0; i < pcFans.length; i++) {
        pcFans[i].rotation.x += dt * (11.0 + i * 2.0);
      }
    }
    if (routerPowered) {
      for (let i = 0; i < routerLeds.length; i++) {
        const rl = routerLeds[i];
        const on = Math.sin(elapsed * rl.speed + rl.phase) > -0.2;
        rl.mat.color.setHex(on ? 0x22d3ee : 0x0c2430);
        rl.mat.emissiveIntensity = on ? 1.5 : 0.08;
      }
    }
  });

  registry.registerReset(() => {
    pcPowered = true;
    monitorsPowered = true;
    routerPowered = true;
    pcRgbMat.emissiveIntensity = 1.5;
    syncMonitorScreens(false, false);
  });

  return {
    officePcRecord,
    officeMon1Record,
    officeRouterRecord,
  };
}

// ============================================================================
// 6. L 0.06 ZIMMER 03 — HOBBY, MUSIC & LAVA LAMP ROOM (x: 1.035..3.84, z: 0.89..6.12)
// ============================================================================
function buildZimmer03(registry, rootGroup, mats) {
  // Colorful mid-century patterned hobby rug (512x512 canvas)
  const hobbyRugTex = createHobbyRugTexture();
  const hobbyRug = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.008, 2.45),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hobbyRugTex,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  hobbyRug.position.set(2.42, 0.005, 3.85);
  hobbyRug.receiveShadow = true;
  rootGroup.add(hobbyRug);

  // 6A. Cozy Daybed / Beanbag Lounge (x = 1.65, z = 4.25, topY = 0.44, climbable: true)
  const daybedGroup = new THREE.Group();
  const dbBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 1.78), mats.oak);
  dbBase.position.y = -0.11;
  const dbMattress = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.22, 1.72), mats.daybedFabric);
  dbMattress.position.y = 0.11;
  const dbBackBolster = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.30, 1.68), mats.velvet);
  dbBackBolster.position.set(-0.34, 0.32, 0);
  const dbRollN = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.72, 14), mats.linen);
  dbRollN.rotation.z = Math.PI * 0.5;
  dbRollN.position.set(0.04, 0.28, -0.72);
  const dbRollS = dbRollN.clone();
  dbRollS.position.z = 0.72;
  daybedGroup.add(dbBase, dbMattress, dbBackBolster, dbRollN, dbRollS);
  enableShadows(daybedGroup);

  registry.addStaticBox({
    size: [0.92, 0.44, 1.78],
    pos: [1.65, 0.22, 4.25],
    mesh: daybedGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer03_daybed',
  });

  // Plump Beanbag Pouf beside Daybed (climbable: true)
  const poufMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), mats.velvet);
  poufMesh.scale.set(1.1, 0.65, 1.1);
  enableShadows(poufMesh);
  registry.addStaticBox({
    size: [0.56, 0.38, 0.56],
    pos: [2.38, 0.19, 4.82],
    mesh: poufMesh,
    material: registry.materials.plastic,
    climbable: true,
    tag: 'zimmer03_beanbag',
  });

  // 6B. Acoustic Guitar on A-Frame Stand (x = 1.54, z = 2.38, scoreValue: 140, label: 'Toppled Acoustic Guitar!')
  const standGroup = new THREE.Group();
  standGroup.position.set(1.54, 0, 2.38);
  for (const sx of [-0.14, 0.14]) {
    const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.52, 8), mats.darkMetal);
    sLeg.position.set(sx, 0.24, 0);
    sLeg.rotation.z = sx * -0.45;
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.18), mats.darkMetal);
    hook.position.set(sx * 0.85, 0.08, 0.06);
    standGroup.add(sLeg, hook);
  }
  enableShadows(standGroup);
  rootGroup.add(standGroup);

  const guitarGroup = new THREE.Group();
  const spruceMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.32, metalness: 0.05 });
  const mahoganyMat = new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.42 });

  const lowerBout = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.10, 18), spruceMat);
  lowerBout.rotation.x = Math.PI * 0.5;
  lowerBout.position.y = -0.24;
  const upperBout = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.095, 18), spruceMat);
  upperBout.rotation.x = Math.PI * 0.5;
  upperBout.position.y = -0.04;
  const soundHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.104, 16),
    mats.charcoalPlastic
  );
  soundHole.rotation.x = Math.PI * 0.5;
  soundHole.position.y = -0.08;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.016), mahoganyMat);
  bridge.position.set(0, -0.25, 0.052);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.44, 0.026), mahoganyMat);
  neck.position.set(0, 0.24, 0.01);
  const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.13, 0.022), mahoganyMat);
  headstock.position.set(0, 0.49, 0.005);
  guitarGroup.add(lowerBout, upperBout, soundHole, bridge, neck, headstock);
  enableShadows(guitarGroup);

  registry.addDynamicProp({
    id: 'z03_acoustic_guitar',
    mesh: guitarGroup,
    boxSize: [0.36, 0.96, 0.12],
    mass: 0.85,
    pos: [1.54, 0.50, 2.40],
    rot: [-0.14, 0.35, 0],
    material: registry.materials.wood,
    category: 'bedroom',
    scoreValue: 140,
    label: 'Toppled Acoustic Guitar!',
    soundMaterial: 'wood',
  });

  // 6C. Kallax-style Cube Shelf along East wall (x = 3.42, z = 3.35, climbable: true)
  const kallaxX = 3.44;
  const kallaxZ = 3.32;
  const kallaxW = 0.42;
  const kallaxD = 1.48;
  const kallaxH = 0.90;

  const kallaxGroup = new THREE.Group();
  // Outer panels + 2 horizontal shelf tiers + 3 vertical cube dividers
  const topPlank = new THREE.Mesh(new THREE.BoxGeometry(kallaxW, 0.04, kallaxD), mats.matteWhite);
  topPlank.position.y = kallaxH * 0.5 - 0.02;
  const midPlank = new THREE.Mesh(new THREE.BoxGeometry(kallaxW - 0.02, 0.03, kallaxD - 0.04), mats.matteWhite);
  midPlank.position.y = 0;
  const botPlank = new THREE.Mesh(new THREE.BoxGeometry(kallaxW, 0.04, kallaxD), mats.matteWhite);
  botPlank.position.y = -kallaxH * 0.5 + 0.02;
  kallaxGroup.add(topPlank, midPlank, botPlank);

  for (const dz of [-0.72, -0.24, 0.24, 0.72]) {
    const vDiv = new THREE.Mesh(new THREE.BoxGeometry(kallaxW - 0.01, kallaxH - 0.04, 0.032), mats.matteWhite);
    vDiv.position.z = dz;
    kallaxGroup.add(vDiv);
  }
  enableShadows(kallaxGroup);

  registry.addStaticBox({
    size: [kallaxW, kallaxH, kallaxD],
    pos: [kallaxX, kallaxH * 0.5, kallaxZ],
    mesh: kallaxGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer03_kallax_shelf',
  });

  // Single-cube Kallax step bench right on the South end (topY = 0.46, climbable: true) so cats hop effortlessly onto y=0.90!
  const stepCubeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.44), mats.oak);
  enableShadows(stepCubeMesh);
  registry.addStaticBox({
    size: [0.42, 0.46, 0.44],
    pos: [kallaxX, 0.23, 4.32],
    mesh: stepCubeMesh,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer03_kallax_step',
  });

  // Board Game Boxes on Kallax top
  const boardGames = [
    { id: 'z03_game_1', pos: [kallaxX, kallaxH + 0.032, 3.68], title: 'CATAN-STROPHE', col: '#dc2626', bg: '#fef2f2' },
    { id: 'z03_game_2', pos: [kallaxX - 0.01, kallaxH + 0.096, 3.66], title: 'MEOW-NOPOLY', col: '#0284c7', bg: '#f0f9ff' },
    { id: 'z03_game_3', pos: [kallaxX, kallaxH + 0.032, 3.96], title: 'ZOOMIE QUEST', col: '#d97706', bg: '#fffbeb' },
  ];
  for (const bg of boardGames) {
    const tex = createLabelTexture({
      bg: bg.bg,
      border: bg.col,
      title: bg.title,
      sub: '2-4 FELINES',
      textColor: '#0f172a',
    });
    const boxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.062, 0.26),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.52 })
    );
    enableShadows(boxMesh);
    registry.addDynamicProp({
      id: bg.id,
      mesh: boxMesh,
      boxSize: [0.26, 0.062, 0.26],
      mass: 0.34,
      pos: bg.pos,
      rot: [0, 0.08, 0],
      material: registry.materials.wood,
      category: 'bedroom',
      scoreValue: 75,
      label: `Scattered ${bg.title} Board Game!`,
      soundMaterial: 'cardboard',
    });
  }

  // Stacked Wooden Toy Blocks on Kallax center
  const blockPalette = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xa855f7];
  const blockCoords = [
    [kallaxX - 0.04, kallaxH + 0.032, 3.24],
    [kallaxX + 0.04, kallaxH + 0.032, 3.24],
    [kallaxX, kallaxH + 0.096, 3.24],
    [kallaxX, kallaxH + 0.160, 3.24],
    [kallaxX, 0.46 + 0.032, 4.30],
  ];
  blockCoords.forEach((bp, idx) => {
    const blk = new THREE.Mesh(
      new THREE.BoxGeometry(0.064, 0.064, 0.064),
      new THREE.MeshStandardMaterial({ color: blockPalette[idx % blockPalette.length], roughness: 0.45 })
    );
    enableShadows(blk);
    registry.addDynamicProp({
      id: `z03_toy_block_${idx}`,
      mesh: blk,
      boxSize: [0.064, 0.064, 0.064],
      mass: 0.16,
      pos: bp,
      material: registry.materials.wood,
      category: 'bedroom',
      scoreValue: 60,
      label: 'Toppled Wooden Toy Block Tower!',
      soundMaterial: 'wood',
    });
  });

  // Model Train (Swiss SBB Red Locomotive) & Retro Robot Figurine
  const trainGroup = new THREE.Group();
  const locoBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.068, 0.20),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.25 })
  );
  locoBody.position.y = 0.01;
  const locoRoof = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.18), mats.brushedSteel);
  locoRoof.position.y = 0.052;
  trainGroup.add(locoBody, locoRoof);
  for (const wz of [-0.065, 0, 0.065]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.084, 10), mats.darkMetal);
    axle.rotation.z = Math.PI * 0.5;
    axle.position.set(0, -0.026, wz);
    trainGroup.add(axle);
  }
  enableShadows(trainGroup);
  registry.addDynamicProp({
    id: 'z03_model_train',
    mesh: trainGroup,
    boxSize: [0.085, 0.09, 0.20],
    mass: 0.30,
    pos: [kallaxX - 0.08, kallaxH + 0.045, 3.00],
    material: registry.materials.metal,
    category: 'bedroom',
    scoreValue: 95,
    label: 'Derailed Swiss Model Locomotive!',
    soundMaterial: 'metal',
  });

  const robotGroup = new THREE.Group();
  const botMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.65 });
  const botTorso = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.10, 0.065), botMat);
  const botHead = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.055, 0.055), mats.brushedSteel);
  botHead.position.y = 0.082;
  const botEyes = new THREE.Mesh(
    new THREE.BoxGeometry(0.046, 0.014, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.4 })
  );
  botEyes.position.set(-0.028, 0.084, 0);
  botEyes.rotation.y = Math.PI * 0.5;
  const botLegs = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.075, 0.052), mats.darkMetal);
  botLegs.position.y = -0.085;
  robotGroup.add(botTorso, botHead, botEyes, botLegs);
  enableShadows(robotGroup);
  registry.addDynamicProp({
    id: 'z03_robot_figurine',
    mesh: robotGroup,
    boxSize: [0.09, 0.24, 0.08],
    mass: 0.28,
    pos: [kallaxX + 0.07, kallaxH + 0.12, 3.44],
    material: registry.materials.metal,
    category: 'bedroom',
    scoreValue: 95,
    label: 'Dethroned Vintage Tin Robot!',
    soundMaterial: 'metal',
  });

  // 6D. Animated Glowing Sunset Lava Lamp (category: 'bedroom', fragile: true, breakEffect: 'lava_goo', scoreValue: 175)
  // ZERO PointLight & ZERO MeshPhysicalMaterial!
  const lavaGroup = new THREE.Group();
  const lavaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.092, 0.11, 18), mats.brass);
  lavaBase.position.y = -0.155;
  const lavaCradle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.052, 0.055, 18), mats.brass);
  lavaCradle.position.y = -0.072;
  const lavaCap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.052, 0.068, 18), mats.brass);
  lavaCap.position.y = 0.176;

  const sunsetGlassMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xff4d1a,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.36,
    roughness: 0.12,
    metalness: 0.06,
    depthWrite: false,
  });
  const lavaBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.08, 0.188, 18),
    sunsetGlassMat
  );
  lavaBottle.position.y = 0.048;
  lavaBottle.userData.noShadow = true;

  const sunsetWaxMat = new THREE.MeshStandardMaterial({
    color: 0xff5e2b,
    emissive: 0xff6b2b,
    emissiveIntensity: 1.6,
    roughness: 0.22,
    metalness: 0.05,
  });
  const waxBlobs = [];
  const blobSphere = new THREE.SphereGeometry(1, 12, 10);
  for (let b = 0; b < 5; b++) {
    const bm = new THREE.Mesh(blobSphere, sunsetWaxMat);
    const r = 0.017 + (b % 3) * 0.004;
    bm.scale.setScalar(r);
    lavaGroup.add(bm);
    waxBlobs.push({ mesh: bm, r, speed: 0.42 + b * 0.13, phase: b * 1.25 });
  }
  lavaGroup.add(lavaBase, lavaCradle, lavaBottle, lavaCap);
  enableShadows(lavaGroup);

  const hobbyLavaRecord = registry.addDynamicProp({
    id: 'z03_sunset_lava_lamp',
    mesh: lavaGroup,
    cylinder: { radiusTop: 0.058, radiusBottom: 0.092, height: 0.42, segments: 12 },
    mass: 0.85,
    pos: [kallaxX, kallaxH + 0.21, 2.74],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 175,
    label: 'Toppled Sunset Lava Lamp!',
    fragile: true,
    breakBonus: 120,
    breakLabel: 'Sunset Lava Lamp Groovy Meltdown!',
    breakEffect: 'lava_goo',
    breakColor: 0xff5e2b,
    soundMaterial: 'glass',
    onBreak: () => {
      sunsetWaxMat.emissiveIntensity = 0.45;
      sunsetGlassMat.opacity = 0.55;
    },
  });

  registry.registerUpdatable((_dt, elapsed) => {
    if (hobbyLavaRecord.broken) return;
    for (let i = 0; i < waxBlobs.length; i++) {
      const wb = waxBlobs[i];
      const u = 0.5 + 0.5 * Math.sin(elapsed * wb.speed + wb.phase);
      const y = THREE.MathUtils.lerp(-0.025, 0.12, u);
      const stretch = 1.0 + Math.sin(u * Math.PI) * 0.42;
      const squash = 1.0 / Math.sqrt(stretch);
      const rad = THREE.MathUtils.lerp(0.032, 0.014, u);
      wb.mesh.position.set(
        Math.cos(elapsed * 0.5 + wb.phase) * rad,
        y,
        Math.sin(elapsed * 0.5 + wb.phase) * rad
      );
      wb.mesh.scale.set(wb.r * squash, wb.r * stretch, wb.r * squash);
    }
  });

  registry.registerReset(() => {
    sunsetWaxMat.emissiveIntensity = 1.6;
    sunsetGlassMat.opacity = 0.36;
  });
}

// ============================================================================
// 7. L 0.07 ZIMMER 04 — SUNNY GARDEN LOUNGE & CAT ROOM
//    Neck (x: 3.99..5.35, z: 0.89..2.74) + Main (x: 3.99..6.935, z: 2.74..6.12)
// ============================================================================
function buildZimmer04(registry, rootGroup, mats) {
  // Round woven jute rug under reading nook
  const nookRug = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.008, 28),
    mats.seagrass
  );
  nookRug.position.set(5.95, 0.005, 3.95);
  nookRug.receiveShadow = true;
  rootGroup.add(nookRug);

  // 7A. Cozy Velvet Reading Armchair + Ottoman (x = 6.15, z = 3.65, topY = 0.45, climbable: true)
  const chairYaw = -0.52; // Angled toward the 2.00m South garden French window!
  const armGroup = new THREE.Group();
  const seatBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.74), mats.velvet);
  seatBox.position.y = 0.08;
  const backCushion = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.54, 0.18), mats.velvet);
  backCushion.position.set(0, 0.42, -0.28);
  backCushion.rotation.x = -0.14;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.72), mats.velvet);
  armL.position.set(-0.36, 0.22, 0);
  const armR = armL.clone();
  armR.position.x = 0.36;
  armGroup.add(seatBox, backCushion, armL, armR);
  for (const lx of [-0.30, 0.30]) {
    for (const lz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.18, 8), mats.oak);
      leg.position.set(lx, -0.135, lz);
      armGroup.add(leg);
    }
  }
  enableShadows(armGroup);

  registry.addStaticBox({
    size: [0.82, 0.45, 0.76],
    pos: [6.15, 0.225, 3.65],
    rot: [0, chairYaw, 0],
    mesh: armGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_velvet_armchair',
  });

  // Matching Velvet Ottoman Footstool (climbable: true)
  const ottoGroup = new THREE.Group();
  const ottoTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20), mats.velvet);
  ottoTop.position.y = 0.08;
  const ottoRim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.16, 16), mats.oak);
  ottoRim.position.y = -0.11;
  ottoGroup.add(ottoTop, ottoRim);
  enableShadows(ottoGroup);

  registry.addStaticBox({
    size: [0.54, 0.38, 0.54],
    pos: [5.72, 0.19, 4.35],
    mesh: ottoGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_ottoman',
  });

  // Cozy Sisal Cat Scratching Perch overlooking the sunny South French Window!
  const catTreeGroup = new THREE.Group();
  const ctBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.48), mats.linen);
  ctBase.position.y = -0.30;
  const ctPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.58, 14), mats.seagrass);
  ctPost.position.y = 0;
  const ctDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 18), mats.linen);
  ctDeck.position.y = 0.295;
  catTreeGroup.add(ctBase, ctPost, ctDeck);
  enableShadows(catTreeGroup);

  registry.addStaticBox({
    size: [0.48, 0.64, 0.48],
    pos: [6.48, 0.32, 5.45],
    mesh: catTreeGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_cat_perch',
  });

  // 7B. Oak Dresser / Sideboard along West wall (x = 4.42, z = 4.35, topY = 0.82, climbable: true)
  const dresserGroup = new THREE.Group();
  const drBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.70, 1.56), mats.oak);
  drBody.position.y = 0.06;
  dresserGroup.add(drBody);

  for (const rowY of [-0.10, 0.20]) {
    for (const colZ of [-0.48, 0, 0.48]) {
      const dFront = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.46), mats.matteWhite);
      dFront.position.set(0.285, rowY, colZ);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.026, 10), mats.brass);
      knob.rotation.z = Math.PI * 0.5;
      knob.position.set(0.302, rowY, colZ);
      dresserGroup.add(dFront, knob);
    }
  }
  enableShadows(dresserGroup);

  registry.addStaticBox({
    size: [0.58, 0.82, 1.56],
    pos: [4.42, 0.41, 4.35],
    mesh: dresserGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_oak_dresser',
  });

  // Low Padded Bench Step right beside Dresser (x = 4.38, z = 3.28, topY = 0.44, climbable: true)
  const stepBench = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.44), mats.oak);
  enableShadows(stepBench);
  registry.addStaticBox({
    size: [0.46, 0.44, 0.44],
    pos: [4.38, 0.22, 3.28],
    mesh: stepBench,
    material: registry.materials.wood,
    climbable: true,
    tag: 'zimmer04_dresser_step',
  });

  // Glass Cat Treats Jar on Oak Dresser (fragile: true, breakEffect: 'screws', scoreValue: 165, breakLabel: 'Stolen Upstairs Catnip Stash!')
  const jarGroup = new THREE.Group();
  const jarBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.068, 0.165, 16),
    mats.glassClear
  );
  jarBody.position.y = -0.01;
  jarBody.userData.noShadow = true;
  const jarLid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.028, 16), mats.brass);
  jarLid.position.y = 0.084;
  const jarLabelTex = createLabelTexture({
    bg: '#fffbeb',
    border: '#d97706',
    title: 'CATNIP',
    sub: 'UPSTAIRS STASH',
    textColor: '#7c2d12',
  });
  const jarLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.067, 0.068, 0.072, 16, 1, true, -1.2, 2.4),
    new THREE.MeshStandardMaterial({ map: jarLabelTex, roughness: 0.55, side: THREE.DoubleSide })
  );
  jarLabel.rotation.y = Math.PI * 0.5;
  jarGroup.add(jarBody, jarLid, jarLabel);

  const kibbleGeo = new THREE.DodecahedronGeometry(0.013, 0);
  const kibbleCols = [0xd98a3c, 0xb45309, 0x65a30d, 0xeab308];
  for (let k = 0; k < 18; k++) {
    const km = new THREE.Mesh(
      kibbleGeo,
      new THREE.MeshStandardMaterial({ color: kibbleCols[k % 4], roughness: 0.78 })
    );
    const ang = (k % 6) * (Math.PI / 3);
    const layer = Math.floor(k / 6);
    km.position.set(Math.cos(ang) * 0.032, -0.06 + layer * 0.03, Math.sin(ang) * 0.032);
    jarGroup.add(km);
  }
  enableShadows(jarGroup);

  registry.addDynamicProp({
    id: 'z04_cat_treats_jar',
    mesh: jarGroup,
    cylinder: { radiusTop: 0.064, radiusBottom: 0.068, height: 0.19, segments: 12 },
    mass: 0.52,
    pos: [4.54, 0.82 + 0.095, 3.86],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 165,
    label: 'Knocked Cat Treats Jar Off Dresser!',
    fragile: true,
    breakBonus: 110,
    breakLabel: 'Stolen Upstairs Catnip Stash!',
    breakEffect: 'screws',
    breakColor: 0xd98a3c,
    soundMaterial: 'glass',
  });

  // Jewelry Box on Oak Dresser
  const jBoxGroup = new THREE.Group();
  const jBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.24), mats.darkOak);
  const jTrim = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.014, 0.246), mats.brass);
  jTrim.position.y = 0.022;
  const jClasp = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.032), mats.brass);
  jClasp.position.set(0.092, 0.015, 0);
  jBoxGroup.add(jBase, jTrim, jClasp);
  enableShadows(jBoxGroup);

  registry.addDynamicProp({
    id: 'z04_jewelry_box',
    mesh: jBoxGroup,
    boxSize: [0.185, 0.08, 0.245],
    mass: 0.36,
    pos: [4.46, 0.82 + 0.04, 4.22],
    material: registry.materials.wood,
    category: 'bedroom',
    scoreValue: 110,
    label: 'Swiped Wooden Jewelry Box!',
    fragile: true,
    breakBonus: 75,
    breakLabel: 'Jewelry Box Trinkets Scattered!',
    breakEffect: 'screws',
    breakColor: 0xfbbf24,
    soundMaterial: 'wood',
  });

  // 2 Framed Cat Photos on Oak Dresser
  for (let p = 0; p < 2; p++) {
    const fGroup = new THREE.Group();
    const frameBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.18, 0.15),
      p === 0 ? mats.brass : mats.darkOak
    );
    const photoArt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.15),
      new THREE.MeshStandardMaterial({ map: createPhotoCanvasTexture(p), roughness: 0.4 })
    );
    photoArt.rotation.y = Math.PI * 0.5;
    photoArt.position.x = 0.013;
    fGroup.add(frameBorder, photoArt);
    enableShadows(fGroup);

    registry.addDynamicProp({
      id: `z04_framed_photo_${p}`,
      mesh: fGroup,
      boxSize: [0.04, 0.18, 0.15],
      mass: 0.22,
      pos: [4.38, 0.82 + 0.09, 4.54 + p * 0.22],
      rot: [0, p === 0 ? -0.22 : 0.18, 0],
      material: registry.materials.glass,
      category: 'bedroom',
      scoreValue: 80,
      label: 'Toppled Framed Cat Portrait!',
      soundMaterial: 'glass',
    });
  }

  // Ceramic Table Lamp on Oak Dresser (emissive warm shade, ZERO PointLight!)
  const cLampGroup = new THREE.Group();
  const cLampBody = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), mats.terracotta);
  cLampBody.scale.set(1, 1.2, 1);
  cLampBody.position.y = -0.09;
  const cLampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.125, 0.16, 18),
    new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffb347,
      emissiveIntensity: 1.15,
      roughness: 0.6,
    })
  );
  cLampShade.position.y = 0.095;
  cLampGroup.add(cLampBody, cLampShade);
  enableShadows(cLampGroup);

  registry.addDynamicProp({
    id: 'z04_ceramic_lamp',
    mesh: cLampGroup,
    cylinder: { radiusTop: 0.09, radiusBottom: 0.10, height: 0.36, segments: 12 },
    mass: 0.58,
    pos: [4.42, 0.82 + 0.18, 4.96],
    material: registry.materials.glass,
    category: 'bedroom',
    scoreValue: 120,
    label: 'Knocked Over Ceramic Lounge Lamp!',
    fragile: true,
    breakBonus: 70,
    breakLabel: 'Smashed Ceramic Lounge Lamp!',
    soundMaterial: 'ceramic',
  });

  // 7C. 2 Potted Plants on Stands + Woven Laundry Hamper (scoreValue: 85)
  const plantLocations = [
    [6.54, 3.02], // NE corner of Zimmer 04 Main
    [4.28, 5.66], // SW corner beside French garden window (clear of win_z04_south x:4.38..6.38)
  ];
  plantLocations.forEach(([px, pz], idx) => {
    const standMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.30, 12), mats.oak);
    enableShadows(standMesh);
    registry.addStaticBox({
      size: [0.34, 0.30, 0.34],
      pos: [px, 0.15, pz],
      mesh: standMesh,
      material: registry.materials.wood,
      climbable: true,
      tag: `zimmer04_plant_stand_${idx}`,
    });

    const pGroup = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.22, 14), mats.ceramicWhite);
    pot.position.y = -0.08;
    pGroup.add(pot);
    for (let l = 0; l < 6; l++) {
      const a = (l / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mats.foliage);
      leaf.scale.set(1.2, 0.35, 0.75);
      leaf.position.set(Math.cos(a) * 0.09, 0.09 + (l % 2) * 0.05, Math.sin(a) * 0.09);
      leaf.rotation.set(0.3, -a, 0.35);
      pGroup.add(leaf);
    }
    enableShadows(pGroup);

    registry.addDynamicProp({
      id: `z04_potted_plant_${idx}`,
      mesh: pGroup,
      cylinder: { radiusTop: 0.13, radiusBottom: 0.10, height: 0.38, segments: 12 },
      mass: 0.68,
      pos: [px, 0.30 + 0.19, pz],
      material: registry.materials.glass,
      category: 'bedroom',
      scoreValue: 95,
      label: 'Toppled Lounge Houseplant!',
      fragile: true,
      breakBonus: 70,
      breakLabel: 'Smashed Ceramic Plant Pot & Potting Soil!',
      breakEffect: 'screws',
      breakColor: 0x5c3a21,
      soundMaterial: 'ceramic',
    });
  });

  // Woven Seagrass Laundry Hamper (scoreValue: 85)
  const hamperGroup = new THREE.Group();
  const hBasket = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.17, 0.48, 16), mats.seagrass);
  const hLid = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.036, 16), mats.oak);
  hLid.position.y = 0.25;
  hamperGroup.add(hBasket, hLid);
  enableShadows(hamperGroup);

  registry.addDynamicProp({
    id: 'z04_laundry_hamper',
    mesh: hamperGroup,
    cylinder: { radiusTop: 0.20, radiusBottom: 0.17, height: 0.52, segments: 12 },
    mass: 0.65,
    pos: [6.56, 0.26, 4.58],
    material: registry.materials.wood,
    category: 'bedroom',
    scoreValue: 85,
    label: 'Toppled Woven Laundry Hamper!',
    soundMaterial: 'cardboard',
  });
}

// ============================================================================
// MAIN EXPORT — buildFlatRoomsAndBaths(registry)
// ============================================================================
export function buildFlatRoomsAndBaths(registry) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'FlatRoomsAndBathsRoot';
  registry.scene.add(rootGroup);

  const mats = createSharedMaterials();

  buildAbstellraum(registry, rootGroup, mats);
  buildBadWc(registry, rootGroup, mats);
  buildDuscheWc(registry, rootGroup, mats);
  const { bedLampRecord } = buildZimmer01(registry, rootGroup, mats);
  const { officePcRecord, officeMon1Record, officeRouterRecord } = buildZimmer02(
    registry,
    rootGroup,
    mats
  );
  buildZimmer03(registry, rootGroup, mats);
  buildZimmer04(registry, rootGroup, mats);

  // Live world THREE.Vector3 plug positions for FlatCableSystem
  const anchors = {
    flat_bed_lamp: new THREE.Vector3(4.76, 0.56, -4.96),
    flat_office_pc: new THREE.Vector3(-1.58, 0.84, 2.82),
    flat_office_monitors: new THREE.Vector3(-1.58, 0.84, 3.38),
    flat_router: new THREE.Vector3(-1.23, 0.79, 2.74),
  };

  const socketOffsets = {
    flat_bed_lamp: { record: bedLampRecord, local: new THREE.Vector3(-0.08, -0.16, -0.06) },
    flat_office_pc: { record: officePcRecord, local: new THREE.Vector3(-0.10, -0.12, 0.0) },
    flat_office_monitors: { record: officeMon1Record, local: new THREE.Vector3(-0.08, -0.12, 0.0) },
    flat_router: { record: officeRouterRecord, local: new THREE.Vector3(-0.09, -0.03, 0.0) },
  };

  function getAnchor(deviceId, out = new THREE.Vector3()) {
    const entry = socketOffsets[deviceId];
    if (!entry || !entry.record) return null;
    _tmpVec.copy(entry.local).applyQuaternion(entry.record.mesh.quaternion);
    return out.copy(entry.record.mesh.position).add(_tmpVec);
  }

  function syncAnchors() {
    getAnchor('flat_bed_lamp', anchors.flat_bed_lamp);
    getAnchor('flat_office_pc', anchors.flat_office_pc);
    getAnchor('flat_office_monitors', anchors.flat_office_monitors);
    getAnchor('flat_router', anchors.flat_router);
  }

  syncAnchors();
  registry.registerUpdatable(() => {
    syncAnchors();
  });
  registry.registerReset(() => {
    syncAnchors();
  });

  return {
    anchors,
    getAnchor,
  };
}
