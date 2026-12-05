import * as THREE from 'three';
import { COLLISION_GROUPS } from '../core/constants.js';

const _tmpOffset = new THREE.Vector3();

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
  root.traverse((child) => {
    if (child.isMesh && !child.userData.noShadow) {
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
  return root;
}

function createWalnutDeskTexture() {
  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#271b14';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal walnut wood planks & grain lines
  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * 512;
    const tone = i % 2 === 0 ? 'rgba(66, 45, 33, 0.24)' : 'rgba(24, 15, 10, 0.22)';
    ctx.fillStyle = tone;
    ctx.fillRect(0, y, 512, 1.5 + (i % 3));
  }

  // Organic wood cathedral grain arcs
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 28; k++) {
    const baseY = (k * 19 + 7) % 512;
    ctx.strokeStyle = k % 2 === 0 ? 'rgba(84, 58, 42, 0.22)' : 'rgba(18, 11, 8, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.bezierCurveTo(170, baseY + ((k % 5) - 2) * 8, 340, baseY - ((k % 4) - 2) * 8, 512, baseY + 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIdeScreenTexture() {
  const canvas = makeCanvas(640, 320);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Deep charcoal editor background
  ctx.fillStyle = '#11161d';
  ctx.fillRect(0, 0, 640, 320);

  // Top title bar
  ctx.fillStyle = '#19212c';
  ctx.fillRect(0, 0, 640, 24);
  const dots = ['#ef4444', '#f59e0b', '#22c55e'];
  dots.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(16 + i * 14, 12, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#9fb0c2';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('basement-homelab — cat_intrusion_guard.js', 72, 16);

  // Left file explorer sidebar
  ctx.fillStyle = '#151c25';
  ctx.fillRect(0, 24, 132, 278);
  ctx.strokeStyle = '#232f3e';
  ctx.strokeRect(0, 24, 132, 278);

  const files = [
    ['src/', '#eab308'],
    ['  cat_guard.js', '#38bdf8'],
    ['  ups_daemon.rs', '#f97316'],
    ['  printer_cam.py', '#34d399'],
    ['  lava_temp.sh', '#fb923c'],
    ['  todo_urgent.md', '#facc15'],
    ['logs/', '#eab308'],
    ['  panic.log', '#ef4444'],
  ];
  ctx.font = '10px monospace';
  files.forEach(([name, col], idx) => {
    if (idx === 1) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(4, 34 + idx * 20, 124, 17);
    }
    ctx.fillStyle = col;
    ctx.fillText(name, 10, 46 + idx * 20);
  });

  // Main IDE code pane (top)
  const codeLines = [
    [['export async function ', '#f59e0b'], ['detectDeskFeline', '#38bdf8'], ['(sensors) {', '#e5e7eb']],
    [['  const ', '#f59e0b'], ['weightKg = ', '#cbd5e1'], ['await sensors.readDeskScale();', '#34d399']],
    [['  if (weightKg > ', '#f59e0b'], ['3.8', '#fb923c'], [') {', '#e5e7eb']],
    [['    const ', '#f59e0b'], ['suspect = weightKg > ', '#cbd5e1'], ['5.2 ? "ORANGE" : "BYTE";', '#fde047']],
    [['    console.warn(', '#38bdf8'], ['`[ALERT] ${suspect} ON BATTLESTATION!`', '#34d399'], [');', '#e5e7eb']],
    [['    await lockKeyboard(', '#38bdf8'], ['true', '#fb923c'], ['); // TODO: cats ignore this', '#64748b']],
    [['  }', '#e5e7eb']],
    [['  return ', '#f59e0b'], ['{ status: "DEFCON_MEOW", coffeeSafe: false };', '#34d399']],
    [['}', '#e5e7eb']],
  ];

  ctx.font = '11px monospace';
  codeLines.forEach((segments, row) => {
    const y = 46 + row * 17;
    ctx.fillStyle = '#475569';
    ctx.fillText(String(row + 1).padStart(2, ' '), 142, y);
    let x = 166;
    for (const [txt, color] of segments) {
      ctx.fillStyle = color;
      ctx.fillText(txt, x, y);
      x += ctx.measureText(txt).width;
    }
  });

  // Right mini-metrics panel inside ultrawide
  ctx.fillStyle = '#151d27';
  ctx.fillRect(486, 30, 146, 166);
  ctx.strokeStyle = '#263547';
  ctx.strokeRect(486, 30, 146, 166);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('GPU 0: RTX 5090', 496, 48);
  ctx.fillStyle = '#34d399';
  ctx.fillText('TEMP: 64°C | 98%', 496, 64);

  // Sparkline bars
  for (let b = 0; b < 14; b++) {
    const bh = 22 + ((b * 17) % 58);
    ctx.fillStyle = b > 10 ? '#f59e0b' : '#22d3ee';
    ctx.fillRect(496 + b * 9, 146 - bh, 6, bh);
  }
  ctx.fillStyle = '#fb923c';
  ctx.fillText('UPS LOAD: 640W', 496, 168);
  ctx.fillStyle = '#22c55e';
  ctx.fillText('RAIDZ2: ONLINE', 496, 184);

  // Bottom integrated live terminal
  ctx.fillStyle = '#0c1016';
  ctx.fillRect(132, 204, 508, 98);
  ctx.strokeStyle = '#243242';
  ctx.strokeRect(132, 204, 508, 98);

  const term = [
    ['$ tail -f /var/log/basement-sensors.log', '#38bdf8'],
    ['[02:44:10] INFO  3d_printer_west: layer 142/320 nominal (210C)', '#34d399'],
    ['[02:44:14] WARN  motion_north: 2 pairs of glowing eyes detected', '#f59e0b'],
    ['[02:44:19] CRIT  mug_proximity: ESPRESSO SPILL PROBABILITY 99.4%!', '#ef4444'],
  ];
  ctx.font = '10.5px monospace';
  term.forEach(([line, col], i) => {
    ctx.fillStyle = col;
    ctx.fillText(line, 144, 224 + i * 19);
  });

  // Status bar bottom
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 302, 640, 18);
  ctx.fillStyle = '#081018';
  ctx.font = 'bold 10px monospace';
  ctx.fillText(' MAIN* | UTF-8 | NODE v22 | SERVER RACK: 192.168.1.10 (CONNECTED)', 10, 314);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCatScanTexture() {
  // Portrait monitor texture (320 x 512)
  const canvas = makeCanvas(320, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0d141b';
  ctx.fillRect(0, 0, 320, 512);

  // Blueprint grid
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 320; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y < 512; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(320, y);
    ctx.stroke();
  }

  // Header banner
  ctx.fillStyle = '#13222e';
  ctx.fillRect(12, 12, 296, 36);
  ctx.strokeStyle = '#22d3ee';
  ctx.strokeRect(12, 12, 296, 36);
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('FELINE WIREFRAME SCAN v4.2', 24, 35);

  // Target reticle circle
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(160, 175, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(160, 175, 68, 0, Math.PI * 2);
  ctx.stroke();

  // Wireframe Cat Silhouette + Internal Mesh Lines!
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2.0;
  const pts = [
    [118, 125], [108, 86], [136, 108], // left ear
    [184, 108], [212, 86], [202, 125], // right ear
    [214, 152], [196, 182], // right cheek
    [220, 228], [212, 256], // chest/body right
    [252, 240], [268, 206], [258, 198], [242, 232], // tail
    [108, 256], [100, 228], [124, 182], [106, 152], // left body/cheek
  ];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();

  // Wireframe triangulation lines inside cat
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
  ctx.lineWidth = 1.1;
  const links = [
    [[136, 108], [160, 145]], [[184, 108], [160, 145]],
    [[106, 152], [160, 145]], [[214, 152], [160, 145]],
    [[124, 182], [196, 182]], [[160, 145], [160, 250]],
    [[124, 182], [160, 220]], [[196, 182], [160, 220]],
    [[100, 228], [160, 220]], [[220, 228], [160, 220]],
  ];
  for (const [a, b] of links) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }

  // Glowing amber eyes on wireframe cat
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(140, 148, 5, 0, Math.PI * 2);
  ctx.arc(180, 148, 5, 0, Math.PI * 2);
  ctx.fill();

  // Telemetry stats box
  ctx.fillStyle = '#121d26';
  ctx.fillRect(16, 292, 288, 96);
  ctx.strokeStyle = '#f59e0b';
  ctx.strokeRect(16, 292, 288, 96);

  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('ACTIVE BRAINCELLS : 01 (SHARED)', 28, 314);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('SWIPE VELOCITY    : 9.4 m/s', 28, 334);
  ctx.fillStyle = '#34d399';
  ctx.fillText('CABLE CHEW RISK   : CRITICAL', 28, 354);
  ctx.fillStyle = '#fb7185';
  ctx.fillText('GRAVITY TEST MODE : ENABLED', 28, 374);

  // Bottom system waveform & CPU bars
  ctx.fillStyle = '#111a22';
  ctx.fillRect(16, 402, 288, 94);
  ctx.strokeStyle = '#263849';
  ctx.strokeRect(16, 402, 288, 94);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 24; x <= 294; x += 6) {
    const y = 448 + Math.sin(x * 0.09) * 18 + Math.cos(x * 0.23) * 9;
    if (x === 24) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px monospace';
  ctx.fillText('NET I/O: 9.8 Gbps | PACKET LOSS: 0.0%', 26, 486);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNoSignalTexture() {
  const canvas = makeCanvas(512, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#07090c';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#11161d';
  ctx.fillRect(106, 78, 300, 100);
  ctx.strokeRect(106, 78, 300, 100);

  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NO SIGNAL', 256, 120);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('CHECK CABLE', 256, 150);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrackedScreenTexture() {
  const canvas = makeCanvas(512, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#080a0e';
  ctx.fillRect(0, 0, 512, 256);

  // Broken LCD color bleed bars
  const glitchCols = ['#22d3ee', '#f59e0b', '#ef4444', '#34d399', '#e2e8f0'];
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = glitchCols[i % glitchCols.length];
    ctx.globalAlpha = 0.35;
    ctx.fillRect(140 + ((i * 29) % 210), 0, 3 + (i % 5), 256);
  }
  ctx.globalAlpha = 1.0;

  // Spiderweb cracks from impact point
  const cx = 230;
  const cy = 122;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.8;
  for (let r = 0; r < 16; r++) {
    const ang = (r / 16) * Math.PI * 2 + (r % 3) * 0.08;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    let px = cx;
    let py = cy;
    for (let s = 1; s <= 5; s++) {
      px += Math.cos(ang + Math.sin(s * r) * 0.16) * 44;
      py += Math.sin(ang + Math.cos(s * r) * 0.16) * 34;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEnergyCanTexture(variant = 0) {
  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  const bg = variant === 0 ? '#111a14' : '#101b24';
  const accent = variant === 0 ? '#84cc16' : '#22d3ee';
  const stripe = variant === 0 ? '#facc15' : '#f97316';
  const title = variant === 0 ? 'ZOOMIE' : '9 LIVES';
  const sub = variant === 0 ? 'LIME SURGE' : 'MANGO NITRO';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 18, 256, 18);
  ctx.fillRect(0, 220, 256, 18);

  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.moveTo(110, 48);
  ctx.lineTo(156, 48);
  ctx.lineTo(128, 118);
  ctx.lineTo(164, 118);
  ctx.lineTo(96, 206);
  ctx.lineTo(120, 134);
  ctx.lineTo(88, 134);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 116);
  ctx.fillStyle = accent;
  ctx.font = 'bold 16px monospace';
  ctx.fillText(sub, 128, 146);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHardwareBoxTexture(title, subtitle, accentHex) {
  const canvas = makeCanvas(256, 192);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 256, 192);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(14, 148, 228, 26);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 176);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(title, 20, 74);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(subtitle, 20, 102);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('HANDLE WITH CARE - FRAGILE PCB', 22, 165);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildComputerZone(registry) {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'ComputerZoneStaticDecor';
  registry.scene.add(zoneGroup);

  // Shared materials
  const walnutTex = createWalnutDeskTexture();
  const deskWoodMat = new THREE.MeshStandardMaterial({
    color: walnutTex ? 0xd8c8bc : 0x3b281e,
    map: walnutTex,
    roughness: 0.48,
    metalness: 0.08,
  });
  const deskEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.55,
    metalness: 0.25,
  });
  const blackSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1d2128,
    roughness: 0.38,
    metalness: 0.72,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x2f3640,
    roughness: 0.34,
    metalness: 0.68,
  });
  const brushedSilverMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2cc,
    roughness: 0.26,
    metalness: 0.82,
  });
  const darkPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x171a20,
    roughness: 0.52,
    metalness: 0.16,
  });
  const chairLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x20242c,
    roughness: 0.44,
    metalness: 0.1,
  });
  const chairAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd96b1f, // Warm tabby marmalade/burnt-orange racing trim
    roughness: 0.42,
    metalness: 0.12,
  });

  // =========================================================================
  // 1. L-SHAPED BATTLESTATION DESK + ERGONOMIC GAMING CHAIR
  // =========================================================================
  // Main Desk Top: center x = -2.2, z = -4.55, width = 3.2, depth = 0.90, topY = 0.76 (thickness 0.05)
  const mainDeskMesh = new THREE.Group();
  const mainTopSlab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.044, 0.9), deskWoodMat);
  mainTopSlab.position.y = 0.003;
  const mainEdgeTrim = new THREE.Mesh(new THREE.BoxGeometry(3.21, 0.05, 0.91), deskEdgeMat);
  mainEdgeTrim.scale.set(1, 0.45, 1);
  mainEdgeTrim.position.y = -0.012;
  mainDeskMesh.add(mainTopSlab, mainEdgeTrim);

  // Extended microfiber desk pad visual on main desk
  const deskMatPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.94, 0.005, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x151920, roughness: 0.85, metalness: 0.04 })
  );
  deskMatPad.position.set(0.14, 0.026, 0.22); // world x = -2.06, y = 0.761, z = -4.33
  const deskMatBorder = new THREE.Mesh(
    new THREE.BoxGeometry(0.952, 0.004, 0.392),
    new THREE.MeshStandardMaterial({
      color: 0xe87a24,
      emissive: 0xe87a24,
      emissiveIntensity: 0.2,
      roughness: 0.6,
    })
  );
  deskMatBorder.position.set(0.14, 0.0255, 0.22);
  mainDeskMesh.add(deskMatBorder, deskMatPad);
  enableShadows(mainDeskMesh);

  registry.addStaticBox({
    size: [3.2, 0.05, 0.9],
    pos: [-2.2, 0.735, -4.55],
    mesh: mainDeskMesh,
    material: registry.materials.wood,
    climbable: true,
    tag: 'computer_desk',
  });

  // Left Return Wing: center x = -3.85, z = -3.25, width = 0.86, depth = 1.70, topY = 0.76
  const wingDeskMesh = new THREE.Group();
  const wingTopSlab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.044, 1.7), deskWoodMat);
  wingTopSlab.position.y = 0.003;
  const wingEdgeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.87, 0.024, 1.71), deskEdgeMat);
  wingEdgeTrim.position.y = -0.012;
  wingDeskMesh.add(wingTopSlab, wingEdgeTrim);
  enableShadows(wingDeskMesh);

  registry.addStaticBox({
    size: [0.86, 0.05, 1.7],
    pos: [-3.85, 0.735, -3.25],
    mesh: wingDeskMesh,
    material: registry.materials.wood,
    climbable: true,
    tag: 'computer_desk_wing',
  });

  // Seamless outer-corner slab completing x: [-4.28, -3.80], z: [-5.00, -4.10] at topY = 0.76
  // Leaves [-3.75, -4.25] completely flat and unobstructed for Lava Lamp #1!
  const cornerSlabMesh = new THREE.Group();
  const cornerWood = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.044, 0.9), deskWoodMat);
  cornerWood.position.y = 0.003;
  const cornerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.024, 0.91), deskEdgeMat);
  cornerTrim.position.y = -0.012;
  cornerSlabMesh.add(cornerWood, cornerTrim);
  enableShadows(cornerSlabMesh);

  registry.addStaticBox({
    size: [0.48, 0.05, 0.9],
    pos: [-4.04, 0.735, -4.55],
    mesh: cornerSlabMesh,
    material: registry.materials.wood,
    climbable: false,
    tag: 'computer_desk_corner',
  });

  // Sturdy Tubular Steel Desk Frame & Legs
  // Carefully routed to leave under-desk [-1.35, 0.04, -4.35] wide open for Strip A!
  const deskFrameGroup = new THREE.Group();
  const legGeom = new THREE.BoxGeometry(0.055, 0.71, 0.055);
  const legPositions = [
    [-0.68, 0.355, -4.92], // Right-back leg
    [-0.68, 0.355, -4.18], // Right-front leg
    [-2.58, 0.355, -4.93], // Mid-back leg (far from x = -1.35!)
    [-4.20, 0.355, -4.92], // Corner-back leg
    [-3.47, 0.355, -4.05], // Inner L-corner leg
    [-4.20, 0.355, -2.48], // Wing front-outer leg
    [-3.50, 0.355, -2.48], // Wing front-inner leg
  ];
  for (const [lx, ly, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeom, blackSteelMat);
    leg.position.set(lx, ly, lz);
    deskFrameGroup.add(leg);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.018, 12), gunmetalMat);
    foot.position.set(lx, 0.009, lz);
    deskFrameGroup.add(foot);
  }

  // Right U-frame bottom runner & Wing front U-frame bottom runner
  const rightRunner = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.8), blackSteelMat);
  rightRunner.position.set(-0.68, 0.025, -4.55);
  const wingRunner = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.035, 0.055), blackSteelMat);
  wingRunner.position.set(-3.85, 0.025, -2.48);
  // High under-desk cable management tray & rear crossbar
  const rearApron = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.05, 0.04), blackSteelMat);
  rearApron.position.set(-2.44, 0.68, -4.93);
  const cableTray = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.045, 0.12), gunmetalMat);
  cableTray.position.set(-2.1, 0.65, -4.88);
  // Warm cyan/amber bias LED bar behind main desk
  const deskLedStripMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  const deskLedStrip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.014, 0.014), deskLedStripMat);
  deskLedStrip.position.set(-2.15, 0.73, -5.005);
  deskFrameGroup.add(rightRunner, wingRunner, rearApron, cableTray, deskLedStrip);
  enableShadows(deskFrameGroup);
  zoneGroup.add(deskFrameGroup);

  // Add subtle colliders only on the outer end legs so under-desk remains spacious
  registry.addStaticBox({
    size: [0.06, 0.71, 0.8],
    pos: [-0.68, 0.355, -4.55],
    material: registry.materials.metal,
    tag: 'desk_leg_right',
  });
  registry.addStaticBox({
    size: [0.76, 0.71, 0.06],
    pos: [-3.85, 0.355, -2.48],
    material: registry.materials.metal,
    tag: 'desk_leg_wing',
  });

  // -------------------------------------------------------------------------
  // Ergonomic Gaming Chair at x = -2.1, z = -3.25 (seat top at y = 0.46)
  // Static climbable seat platform + interactive swiveling upper racing seat!
  // -------------------------------------------------------------------------
  const chairX = -2.1;
  const chairZ = -3.25;
  const chairBaseGroup = new THREE.Group();
  chairBaseGroup.position.set(chairX, 0, chairZ);

  // Central gas lift piston + telescoping shroud
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.36, 14), blackSteelMat);
  piston.position.y = 0.24;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.07, 14), gunmetalMat);
  hub.position.y = 0.085;
  chairBaseGroup.add(piston, hub);

  // 5-star caster base + dual-wheel casters
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.2;
    const armGroup = new THREE.Group();
    armGroup.rotation.y = angle;

    const legArm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.33), blackSteelMat);
    legArm.position.set(0, 0.075, 0.165);
    legArm.rotation.x = 0.09;

    const casterStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), brushedSilverMat);
    casterStem.position.set(0, 0.045, 0.31);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.036, 12), darkPlasticMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(0, 0.028, 0.31);

    armGroup.add(legArm, casterStem, wheel);
    chairBaseGroup.add(armGroup);
  }
  enableShadows(chairBaseGroup);
  zoneGroup.add(chairBaseGroup);

  // Upper swiveling chair assembly (pivots at y = 0.46)
  const chairUpperGroup = new THREE.Group();
  chairUpperGroup.position.set(chairX, 0.46, chairZ);
  const initChairYaw = 0.12; // Slightly angled toward ultrawide monitor
  let chairYaw = initChairYaw;
  let chairSpinVel = 0;
  let chairSpinScored = false;
  chairUpperGroup.rotation.y = chairYaw;

  // Seat cushion (top flush at local y = 0, i.e., world y = 0.46)
  const seatPan = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.075, 0.5), chairLeatherMat);
  seatPan.position.set(0, -0.038, 0);
  // Racing side thigh bolsters (subtle so seat stays comfy to stand on)
  const bolsterGeom = new THREE.BoxGeometry(0.065, 0.045, 0.48);
  const leftBolster = new THREE.Mesh(bolsterGeom, chairAccentMat);
  leftBolster.position.set(-0.24, -0.01, 0);
  leftBolster.rotation.z = -0.25;
  const rightBolster = new THREE.Mesh(bolsterGeom, chairAccentMat);
  rightBolster.position.set(0.24, -0.01, 0);
  rightBolster.rotation.z = 0.25;

  // 4D T-Armrests
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.045), blackSteelMat);
    post.position.set(side * 0.275, 0.09, 0.02);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.026, 0.25), darkPlasticMat);
    pad.position.set(side * 0.275, 0.205, 0.01);
    chairUpperGroup.add(post, pad);
  }

  // Winged Racing Backrest on +Z side (so -Z faces the desk!)
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.0, 0.23);
  backrestGroup.rotation.x = 0.1; // Slight ergonomic recline

  const backMain = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.075), chairLeatherMat);
  backMain.position.set(0, 0.36, 0);
  const backWingGeom = new THREE.BoxGeometry(0.075, 0.62, 0.08);
  const backWingL = new THREE.Mesh(backWingGeom, chairAccentMat);
  backWingL.position.set(-0.23, 0.35, -0.02);
  backWingL.rotation.y = 0.32;
  const backWingR = new THREE.Mesh(backWingGeom, chairAccentMat);
  backWingR.position.set(0.23, 0.35, -0.02);
  backWingR.rotation.y = -0.32;

  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.07), chairLeatherMat);
  headrest.position.set(0, 0.76, -0.01);
  const neckPillow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.065), chairAccentMat);
  neckPillow.position.set(0, 0.64, -0.048);
  const lumbarPillow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.065), chairAccentMat);
  lumbarPillow.position.set(0, 0.14, -0.045);

  backrestGroup.add(backMain, backWingL, backWingR, headrest, neckPillow, lumbarPillow);
  chairUpperGroup.add(seatPan, leftBolster, rightBolster, backrestGroup);
  enableShadows(chairUpperGroup);
  zoneGroup.add(chairUpperGroup);

  // Climbable static seat collider (top surface at exact y = 0.46!)
  registry.addStaticBox({
    size: [0.54, 0.08, 0.54],
    pos: [chairX, 0.42, chairZ],
    material: registry.materials.plastic,
    climbable: true,
    tag: 'gaming_chair',
  });
  // Base column collider
  registry.addStaticBox({
    size: [0.46, 0.36, 0.46],
    pos: [chairX, 0.18, chairZ],
    material: registry.materials.metal,
    climbable: false,
    tag: 'gaming_chair_base',
  });
  // Backrest collider synced with chair swivel yaw
  const chairBackBody = registry.addStaticBox({
    size: [0.48, 0.72, 0.09],
    pos: [
      chairX + Math.sin(chairYaw) * 0.25,
      0.82,
      chairZ + Math.cos(chairYaw) * 0.25,
    ],
    rot: [0, chairYaw, 0],
    material: registry.materials.plastic,
    climbable: false,
    tag: 'gaming_chair_back',
  });

  function syncChairTransform() {
    chairUpperGroup.rotation.y = chairYaw;
    const bx = chairX + Math.sin(chairYaw) * 0.25;
    const bz = chairZ + Math.cos(chairYaw) * 0.25;
    chairBackBody.position.set(bx, 0.82, bz);
    const q = _ChairQuat.setFromAxisAngle(_YAxis, chairYaw);
    chairBackBody.quaternion.set(q.x, q.y, q.z, q.w);
  }
  const _ChairQuat = new THREE.Quaternion();
  const _YAxis = new THREE.Vector3(0, 1, 0);

  registry.registerInteractable({
    id: 'spin_gaming_chair',
    type: 'swipeable',
    radius: 0.82,
    prompt: 'Spin Ergonomic Gaming Chair!',
    getWorldPos: (out) => out.set(chairX, 0.52, chairZ),
    canInteract: () => true,
    onInteract: () => {
      chairSpinVel += (chairSpinVel >= 0 ? 1 : -1) * 11.5;
      registry.events.emit('impact:sound', {
        material: 'plastic',
        intensity: 0.55,
        worldPos: { x: chairX, y: 0.52, z: chairZ },
      });
      if (!chairSpinScored) {
        chairSpinScored = true;
        registry.events.emit('chaos:score', {
          points: 70,
          label: '360° Gaming Chair Spin!',
          category: 'desk',
          worldPos: { x: chairX, y: 0.65, z: chairZ },
          itemId: 'spin_gaming_chair',
        });
      }
    },
    onReset: () => {
      chairYaw = initChairYaw;
      chairSpinVel = 0;
      chairSpinScored = false;
      syncChairTransform();
    },
  });

  // =========================================================================
  // 2. FULL-TOWER GLASS-PANEL RGB GAMING PC (`pc_rig`)
  // =========================================================================
  // Pos: [-0.88, 0.76 + 0.25, -4.55], size: [0.24, 0.50, 0.48]
  const pcGroup = new THREE.Group();
  const pcW = 0.24;
  const pcH = 0.5;
  const pcD = 0.48;

  // Chassis panels surrounding open left (-X) tempered glass interior
  const pcTopPanel = new THREE.Mesh(new THREE.BoxGeometry(pcW, 0.022, pcD), blackSteelMat);
  pcTopPanel.position.y = pcH * 0.5 - 0.011;
  const pcBottomPanel = new THREE.Mesh(new THREE.BoxGeometry(pcW, 0.045, pcD), blackSteelMat);
  pcBottomPanel.position.y = -pcH * 0.5 + 0.0225;
  const pcRightSide = new THREE.Mesh(new THREE.BoxGeometry(0.018, pcH, pcD), blackSteelMat);
  pcRightSide.position.x = pcW * 0.5 - 0.009;
  const pcRearPanel = new THREE.Mesh(new THREE.BoxGeometry(pcW, pcH, 0.02), gunmetalMat);
  pcRearPanel.position.z = -pcD * 0.5 + 0.01;
  const pcFrontFrame = new THREE.Mesh(new THREE.BoxGeometry(pcW, pcH, 0.022), darkPlasticMat);
  pcFrontFrame.position.z = pcD * 0.5 - 0.011;
  pcGroup.add(pcTopPanel, pcBottomPanel, pcRightSide, pcRearPanel, pcFrontFrame);

  // PSU bottom shroud + motherboard tray inside
  const psuShroud = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.43), gunmetalMat);
  psuShroud.position.set(0.01, -0.17, 0);
  const moboPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.31, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.4, metalness: 0.5 })
  );
  moboPlate.position.set(0.075, 0.04, -0.03);
  pcGroup.add(psuShroud, moboPlate);

  // Emissive internal RGB materials (controlled by setPowered)
  const pcGpuLedMat = new THREE.MeshStandardMaterial({
    color: 0xff7a18,
    emissive: 0xff7a18,
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });
  const pcAioLedMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const pcRamLedMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x34d399,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  // Triple-slot horizontal GPU with glowing amber-orange LED bar
  const gpuBody = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.052, 0.28), gunmetalMat);
  gpuBody.position.set(0.0, -0.02, -0.04);
  const gpuLedBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.26), pcGpuLedMat);
  gpuLedBar.position.set(-0.066, -0.01, -0.04);
  pcGroup.add(gpuBody, gpuLedBar);

  // AIO Liquid CPU Cooler Block + Glowing Ring + RAM RGB bars
  const cpuBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 16), darkPlasticMat);
  cpuBlock.rotation.z = Math.PI * 0.5;
  cpuBlock.position.set(0.052, 0.095, -0.06);
  const cpuRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 8, 20), pcAioLedMat);
  cpuRing.rotation.y = Math.PI * 0.5;
  cpuRing.position.set(0.034, 0.095, -0.06);
  pcGroup.add(cpuBlock, cpuRing);

  for (let r = 0; r < 2; r++) {
    const ramStick = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.095, 0.007), pcRamLedMat);
    ramStick.position.set(0.055, 0.095, 0.015 + r * 0.016);
    pcGroup.add(ramStick);
  }

  // 3 Animated Spinning RGB Intake Fans (Cyan, Emerald, Warm Gold — ZERO purple!)
  const fanColors = [0x22d3ee, 0x34d399, 0xf59e0b];
  const pcFanRotors = [];
  const pcFanRingMats = [];

  for (let f = 0; f < 3; f++) {
    const fy = -0.13 + f * 0.135;
    const fz = pcD * 0.5 - 0.024;
    const ringMat = new THREE.MeshStandardMaterial({
      color: fanColors[f],
      emissive: fanColors[f],
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });
    pcFanRingMats.push(ringMat);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.006, 8, 20), ringMat);
    haloRing.position.set(0, fy, fz);
    pcGroup.add(haloRing);

    const rotor = new THREE.Group();
    rotor.position.set(0, fy, fz);
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 10), darkPlasticMat);
    hubCap.rotation.x = Math.PI * 0.5;
    rotor.add(hubCap);

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: fanColors[f],
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.82,
      roughness: 0.3,
    });
    pcFanRingMats.push(bladeMat);

    for (let b = 0; b < 7; b++) {
      const bAng = (b / 7) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.004), bladeMat);
      blade.position.set(Math.cos(bAng) * 0.03, Math.sin(bAng) * 0.03, 0);
      blade.rotation.z = bAng + 0.35;
      blade.rotation.y = 0.38;
      rotor.add(blade);
    }
    pcFanRotors.push(rotor);
    pcGroup.add(rotor);
  }

  // Tinted Tempered Glass Left Side Window (-X)
  const glassWindow = new THREE.Mesh(
    new THREE.BoxGeometry(0.006, pcH - 0.05, pcD - 0.05),
    new THREE.MeshStandardMaterial({
      color: 0x1a2630,
      transparent: true,
      opacity: 0.32,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  glassWindow.position.set(-pcW * 0.5 + 0.004, 0.005, 0);
  glassWindow.userData.noShadow = true;
  pcGroup.add(glassWindow);

  // Stub light state (RGB fans & bars already use vivid emissive materials)
  const pcPointLight = { intensity: 0.9 };

  enableShadows(pcGroup);

  const pcRigRecord = registry.addDynamicProp({
    id: 'pc_rig',
    mesh: pcGroup,
    boxSize: [pcW, pcH, pcD],
    mass: 4.5,
    pos: [-0.88, 0.76 + 0.25, -4.55],
    material: registry.materials.metal,
    linearDamping: 0.16,
    angularDamping: 0.2,
    scoreValue: 300,
    label: 'Toppled $3,000 Gaming Rig!',
    category: 'desk',
    soundMaterial: 'electronics',
    toppleAngleDeg: 46,
    fallDropThreshold: 0.28,
  });

  // =========================================================================
  // 3. DUAL WIDESCREEN MONITORS (`monitor_cluster`)
  // =========================================================================
  const ideTex = createIdeScreenTexture();
  const catScanTex = createCatScanTexture();
  const noSignalTex = createNoSignalTexture();
  const crackedTex = createCrackedScreenTexture();

  const mainScreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ideTex,
    emissive: 0xffffff,
    emissiveMap: ideTex,
    emissiveIntensity: 0.85,
    roughness: 0.24,
    metalness: 0.05,
  });

  const coderScreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: catScanTex,
    emissive: 0xffffff,
    emissiveMap: catScanTex,
    emissiveIntensity: 0.85,
    roughness: 0.24,
    metalness: 0.05,
  });

  const monitorPowerLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.2,
  });

  function buildMonitorMesh({ panelW, panelH, panelYOffset }) {
    const g = new THREE.Group();
    // Weighted flat V/rectangular stand base sitting at y = -halfH
    const base = new THREE.Mesh(new THREE.BoxGeometry(Math.min(0.28, panelW * 0.55), 0.016, 0.17), gunmetalMat);
    base.position.set(0, -panelYOffset + 0.008, 0.01);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.048, panelYOffset * 1.1, 0.036), blackSteelMat);
    neck.position.set(0, -panelYOffset * 0.45, -0.045);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(panelW, panelH, 0.026), darkPlasticMat);
    bezel.position.set(0, panelYOffset - panelH * 0.5 + 0.08, -0.01);
    // Re-center panel cleanly within total height = panelYOffset * 2
    const panelCenterY = panelYOffset - panelH * 0.5;
    bezel.position.set(0, panelCenterY, 0.0);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(panelW - 0.024, panelH - 0.026),
      panelW > panelH ? mainScreenMat : coderScreenMat
    );
    screen.position.set(0, panelCenterY, 0.014);
    screen.userData.noShadow = true;

    const led = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.005), monitorPowerLedMat);
    led.position.set(panelW * 0.5 - 0.03, panelCenterY - panelH * 0.5 + 0.008, 0.014);

    g.add(base, neck, bezel, screen, led);
    enableShadows(g);
    return { group: g, screen };
  }

  // Main Ultrawide Monitor at [-2.15, 0.76 + 0.24, -4.72] (total H = 0.48 -> halfH = 0.24)
  const mainMonObj = buildMonitorMesh({ panelW: 0.76, panelH: 0.35, panelYOffset: 0.24 });
  // Vertical/Angled Coder Monitor at [-2.95, 0.76 + 0.25, -4.65] (total H = 0.50 -> halfH = 0.25)
  const coderMonObj = buildMonitorMesh({ panelW: 0.32, panelH: 0.42, panelYOffset: 0.25 });

  let pcPowered = true;
  let monitorsPowered = true;

  function refreshMonitorsVisual() {
    const showLive = pcPowered && monitorsPowered;
    if (!mainMonitorRecord.broken) {
      const tex = showLive ? ideTex : noSignalTex;
      mainScreenMat.map = tex;
      mainScreenMat.emissiveMap = tex;
      mainScreenMat.emissiveIntensity = showLive ? 0.85 : monitorsPowered ? 0.52 : 0.22;
      mainScreenMat.needsUpdate = true;
    }
    if (!coderMonitorRecord.broken) {
      const tex = showLive ? catScanTex : noSignalTex;
      coderScreenMat.map = tex;
      coderScreenMat.emissiveMap = tex;
      coderScreenMat.emissiveIntensity = showLive ? 0.85 : monitorsPowered ? 0.52 : 0.22;
      coderScreenMat.needsUpdate = true;
    }
    if (!monitorsPowered) {
      monitorPowerLedMat.color.setHex(0x1f2937);
      monitorPowerLedMat.emissiveIntensity = 0.0;
    } else if (!pcPowered) {
      monitorPowerLedMat.color.setHex(0xf59e0b);
      monitorPowerLedMat.emissive.setHex(0xf59e0b);
      monitorPowerLedMat.emissiveIntensity = 0.9;
    } else {
      monitorPowerLedMat.color.setHex(0x22c55e);
      monitorPowerLedMat.emissive.setHex(0x22c55e);
      monitorPowerLedMat.emissiveIntensity = 1.2;
    }
  }

  const mainMonitorRecord = registry.addDynamicProp({
    id: 'monitor_main',
    mesh: mainMonObj.group,
    boxSize: [0.76, 0.48, 0.18],
    mass: 1.5,
    pos: [-2.15, 0.76 + 0.24, -4.72],
    material: registry.materials.plastic,
    scoreValue: 180,
    label: 'Toppled Ultrawide Monitor!',
    category: 'desk',
    soundMaterial: 'electronics',
    fragile: true,
    breakBonus: 120,
    breakLabel: 'Cracked Widescreen Monitor!',
    breakEffect: 'sparks',
    breakColor: 0x38bdf8,
    onBreak: () => {
      mainScreenMat.map = crackedTex;
      mainScreenMat.emissiveMap = crackedTex;
      mainScreenMat.emissiveIntensity = 0.55;
      mainScreenMat.needsUpdate = true;
    },
  });

  const coderMonitorRecord = registry.addDynamicProp({
    id: 'monitor_coder',
    mesh: coderMonObj.group,
    boxSize: [0.32, 0.5, 0.18],
    mass: 1.5,
    pos: [-2.95, 0.76 + 0.25, -4.65],
    rot: [0, 0.34, 0],
    material: registry.materials.plastic,
    scoreValue: 180,
    label: 'Toppled Vertical Coder Monitor!',
    category: 'desk',
    soundMaterial: 'electronics',
    fragile: true,
    breakBonus: 120,
    breakLabel: 'Cracked Widescreen Monitor!',
    breakEffect: 'sparks',
    breakColor: 0x34d399,
    onBreak: () => {
      coderScreenMat.map = crackedTex;
      coderScreenMat.emissiveMap = crackedTex;
      coderScreenMat.emissiveIntensity = 0.55;
      coderScreenMat.needsUpdate = true;
    },
  });

  // Register 'pc_rig' and 'monitor_cluster' power devices
  registry.registerDevice('pc_rig', {
    setPowered(powered) {
      pcPowered = Boolean(powered);
      pcGpuLedMat.emissiveIntensity = pcPowered ? 1.35 : 0.0;
      pcAioLedMat.emissiveIntensity = pcPowered ? 1.4 : 0.0;
      pcRamLedMat.emissiveIntensity = pcPowered ? 1.25 : 0.0;
      for (const m of pcFanRingMats) {
        m.emissiveIntensity = pcPowered ? 1.1 : 0.0;
      }
      pcPointLight.intensity = pcPowered ? 0.9 : 0.0;
      deskLedStripMat.emissiveIntensity = pcPowered ? 0.75 : 0.0;
      refreshMonitorsVisual();
    },
  });

  registry.registerDevice('monitor_cluster', {
    setPowered(powered) {
      monitorsPowered = Boolean(powered);
      refreshMonitorsVisual();
    },
  });

  // =========================================================================
  // 4. RICH KNOCKABLE DESK PROPS (`category: 'desk'`)
  // =========================================================================

  // 4a. Mechanical RGB Keyboard (`mech_keyboard`) at x = -2.15, z = -4.32
  const kbGroup = new THREE.Group();
  const kbCase = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.022, 0.135), gunmetalMat);
  kbCase.position.y = -0.004;
  const kbGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const kbGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.355, 0.008, 0.122), kbGlowMat);
  kbGlowStrip.position.y = 0.004;
  kbGroup.add(kbCase, kbGlowStrip);

  const keycapAlphaMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.45 });
  const keycapAccentMat = new THREE.MeshStandardMaterial({ color: 0xe87a24, roughness: 0.4 });
  const keycapModMat = new THREE.MeshStandardMaterial({ color: 0x4b657d, roughness: 0.45 });
  const poppableKeycaps = [];
  const capGeom = new THREE.BoxGeometry(0.017, 0.011, 0.017);

  for (let row = 0; row < 5; row++) {
    const kz = -0.048 + row * 0.024;
    for (let col = 0; col < 14; col++) {
      // Spacebar on bottom row
      if (row === 4 && col >= 4 && col <= 8) {
        if (col === 6) {
          const spaceCap = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.011, 0.017), keycapAccentMat);
          spaceCap.position.set(-0.156 + col * 0.024, 0.012, kz);
          kbGroup.add(spaceCap);
          poppableKeycaps.push(spaceCap);
        }
        continue;
      }
      const isEscOrEnter = (row === 0 && col === 0) || (row === 2 && col === 13);
      const isMod = col === 0 || col === 13 || row === 4;
      const mat = isEscOrEnter ? keycapAccentMat : isMod ? keycapModMat : keycapAlphaMat;
      const cap = new THREE.Mesh(capGeom, mat);
      cap.position.set(-0.156 + col * 0.024, 0.012, kz);
      kbGroup.add(cap);
      if ((row + col) % 2 === 0) poppableKeycaps.push(cap);
    }
  }
  enableShadows(kbGroup);

  let keyboardPopped = false;
  function hideSomeKeycaps() {
    keyboardPopped = true;
    for (const cap of poppableKeycaps) {
      cap.visible = false;
    }
  }

  const kbRecord = registry.addDynamicProp({
    id: 'mech_keyboard',
    mesh: kbGroup,
    boxSize: [0.37, 0.034, 0.135],
    mass: 0.55,
    pos: [-2.15, 0.76 + 0.018, -4.32],
    material: registry.materials.plastic,
    scoreValue: 90,
    label: 'Keyboard Keycap Explosion!',
    category: 'desk',
    soundMaterial: 'plastic',
    fragile: true,
    breakBonus: 0,
    breakLabel: 'Keyboard Keycap Explosion!',
    breakEffect: 'keycaps',
    breakColor: 0xf59e0b,
    onBreak: hideSomeKeycaps,
  });

  function popKeyboardKeycaps() {
    if (keyboardPopped) return;
    hideSomeKeycaps();
    kbRecord.body.wakeUp();
    kbRecord.body.velocity.y = Math.max(kbRecord.body.velocity.y, 1.8);
    kbRecord.body.angularVelocity.set(
      (Math.random() - 0.5) * 4,
      (Math.random() - 0.5) * 5,
      (Math.random() - 0.5) * 4
    );
    registry.triggerPropChaos('mech_keyboard', 'Keyboard Keycap Explosion!');
  }

  // Stepping directly on the keyboard also pops keycaps!
  kbRecord.body.addEventListener('collide', (ev) => {
    if (keyboardPopped || registry._elapsed < 0.8) return;
    if (ev.body && (ev.body.collisionFilterGroup & COLLISION_GROUPS.CAT) !== 0) {
      popKeyboardKeycaps();
    }
  });

  registry.registerInteractable({
    id: 'swipe_mech_keyboard',
    type: 'swipeable',
    radius: 0.92,
    prompt: 'Mash & Pop Mechanical Keycaps!',
    getWorldPos: (out) =>
      out.set(kbRecord.body.position.x, kbRecord.body.position.y, kbRecord.body.position.z),
    canInteract: () => !keyboardPopped,
    onInteract: () => popKeyboardKeycaps(),
    onReset: () => {
      keyboardPopped = false;
      for (const cap of poppableKeycaps) cap.visible = true;
    },
  });

  // 4b. Wireless RGB Gaming Mouse (`gaming_mouse`)
  const mouseGroup = new THREE.Group();
  const mouseShell = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.034, 0.115), darkPlasticMat);
  const mouseWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.008, 10),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.1,
    })
  );
  mouseWheel.rotation.z = Math.PI * 0.5;
  mouseWheel.position.set(0, 0.016, -0.028);
  mouseGroup.add(mouseShell, mouseWheel);
  enableShadows(mouseGroup);

  registry.addDynamicProp({
    id: 'gaming_mouse',
    mesh: mouseGroup,
    boxSize: [0.066, 0.036, 0.116],
    mass: 0.18,
    pos: [-1.76, 0.76 + 0.019, -4.32],
    material: registry.materials.plastic,
    scoreValue: 65,
    label: 'Batted Wireless Gaming Mouse!',
    category: 'desk',
    soundMaterial: 'plastic',
  });

  // 4c. Steaming Ceramic Coffee Mug (`desk_coffee_mug`) at [-1.55, 0.76 + 0.06, -4.28]
  const mugGroup = new THREE.Group();
  const mugCeramicMat = new THREE.MeshStandardMaterial({
    color: 0xf3e9dc,
    roughness: 0.25,
    metalness: 0.04,
  });
  const mugStripeMat = new THREE.MeshStandardMaterial({
    color: 0xd96b1f,
    roughness: 0.3,
  });
  const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.043, 0.116, 16), mugCeramicMat);
  const mugBand = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.028, 16), mugStripeMat);
  mugBand.position.y = -0.005;
  const coffeeSurface = new THREE.Mesh(
    new THREE.CircleGeometry(0.041, 16),
    new THREE.MeshStandardMaterial({ color: 0x2a1509, roughness: 0.12, metalness: 0.1 })
  );
  coffeeSurface.rotation.x = -Math.PI * 0.5;
  coffeeSurface.position.y = 0.048;
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 14, Math.PI), mugCeramicMat);
  mugHandle.rotation.z = -Math.PI * 0.5;
  mugHandle.position.set(0.046, 0.0, 0);
  mugGroup.add(mugBody, mugBand, coffeeSurface, mugHandle);

  // Rising steam wisps above the mug
  const steamWisps = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let s = 0; s < 3; s++) {
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.016 + s * 0.004, 8, 8), steamMat);
    wisp.userData.noShadow = true;
    wisp.position.set(0, 0.075 + s * 0.035, 0);
    mugGroup.add(wisp);
    steamWisps.push(wisp);
  }
  enableShadows(mugGroup);

  const mugRecord = registry.addDynamicProp({
    id: 'desk_coffee_mug',
    mesh: mugGroup,
    cylinder: { radiusTop: 0.048, radiusBottom: 0.044, height: 0.116, segments: 14 },
    mass: 0.38,
    pos: [-1.55, 0.76 + 0.06, -4.28],
    material: registry.materials.glass,
    scoreValue: 120,
    label: 'Knocked Over Hot Espresso!',
    category: 'desk',
    soundMaterial: 'ceramic',
    fragile: true,
    breakBonus: 100,
    breakLabel: 'Spilled Hot Espresso on Desk!',
    breakEffect: 'coffee_spill',
    breakColor: 0x3a2010,
    onBreak: () => {
      coffeeSurface.visible = false;
      for (const w of steamWisps) w.visible = false;
    },
  });

  // 4d. 2 Neon Energy Drink Cans (`energy_can_1`, `energy_can_2`)
  const canConfigs = [
    { id: 'energy_can_1', pos: [-1.36, 0.76 + 0.08, -4.24], variant: 0, label: 'Sent Zoomie Fuel Can Flying!' },
    { id: 'energy_can_2', pos: [-1.24, 0.76 + 0.08, -4.36], variant: 1, label: 'Knocked Over Energy Drink Can!' },
  ];
  for (const cfg of canConfigs) {
    const canGroup = new THREE.Group();
    const canTex = createEnergyCanTexture(cfg.variant);
    const labelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: canTex,
      roughness: 0.32,
      metalness: 0.45,
    });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.142, 16, 1, true), labelMat);
    const topRim = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.032, 0.012, 16), brushedSilverMat);
    topRim.position.y = 0.074;
    const botRim = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.029, 0.01, 16), brushedSilverMat);
    botRim.position.y = -0.073;
    canGroup.add(cyl, topRim, botRim);
    enableShadows(canGroup);

    registry.addDynamicProp({
      id: cfg.id,
      mesh: canGroup,
      cylinder: { radiusTop: 0.033, radiusBottom: 0.033, height: 0.16, segments: 12 },
      mass: 0.28,
      pos: cfg.pos,
      rot: [0, cfg.variant * 0.9, 0],
      material: registry.materials.metal,
      scoreValue: 65,
      label: cfg.label,
      category: 'desk',
      soundMaterial: 'metal',
    });
  }

  // 4e. Studio Bookshelf Speakers (Left & Right)
  const wooferConeMat = new THREE.MeshStandardMaterial({
    color: 0xd97706, // Classic Kevlar amber/copper studio cone
    roughness: 0.38,
    metalness: 0.25,
  });
  function buildStudioSpeaker() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.18), darkPlasticMat);
    const woodSideL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.236, 0.176), deskWoodMat);
    woodSideL.position.x = -0.076;
    const woodSideR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.236, 0.176), deskWoodMat);
    woodSideR.position.x = 0.076;

    const wooferRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 18), gunmetalMat);
    wooferRing.position.set(0, -0.035, 0.091);
    const wooferCone = new THREE.Mesh(new THREE.CircleGeometry(0.043, 18), wooferConeMat);
    wooferCone.position.set(0, -0.035, 0.091);
    const dustCap = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), darkPlasticMat);
    dustCap.scale.z = 0.45;
    dustCap.position.set(0, -0.035, 0.092);

    const tweeter = new THREE.Mesh(new THREE.CircleGeometry(0.022, 14), gunmetalMat);
    tweeter.position.set(0, 0.062, 0.091);

    g.add(box, woodSideL, woodSideR, wooferRing, wooferCone, dustCap, tweeter);
    enableShadows(g);
    return g;
  }

  registry.addDynamicProp({
    id: 'speaker_left',
    mesh: buildStudioSpeaker(),
    boxSize: [0.155, 0.24, 0.18],
    mass: 1.15,
    pos: [-3.38, 0.76 + 0.12, -4.72],
    rot: [0, 0.28, 0],
    material: registry.materials.wood,
    scoreValue: 110,
    label: 'Toppled Left Studio Monitor!',
    category: 'desk',
    soundMaterial: 'electronics',
  });

  registry.addDynamicProp({
    id: 'speaker_right',
    mesh: buildStudioSpeaker(),
    boxSize: [0.155, 0.24, 0.18],
    mass: 1.15,
    pos: [-1.48, 0.76 + 0.12, -4.74],
    rot: [0, -0.22, 0],
    material: registry.materials.wood,
    scoreValue: 110,
    label: 'Toppled Right Studio Monitor!',
    category: 'desk',
    soundMaterial: 'electronics',
  });

  // 4f. USB Condenser Microphone on Stand (`usb_microphone`)
  const micGroup = new THREE.Group();
  const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.016, 16), blackSteelMat);
  micBase.position.y = -0.132;
  const micArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 8), blackSteelMat);
  micArm1.position.set(-0.015, -0.06, -0.01);
  micArm1.rotation.z = -0.22;
  const micBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.1, 14), gunmetalMat);
  micBody.position.set(0.005, 0.04, 0);
  const micGrille = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.7 })
  );
  micGrille.scale.y = 1.35;
  micGrille.position.set(0.005, 0.105, 0);
  const micMuteLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.005, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.2 })
  );
  micMuteLed.position.set(0.005, 0.04, 0.025);
  micGroup.add(micBase, micArm1, micBody, micGrille, micMuteLed);
  enableShadows(micGroup);

  registry.addDynamicProp({
    id: 'usb_microphone',
    mesh: micGroup,
    boxSize: [0.11, 0.28, 0.11],
    mass: 0.52,
    pos: [-2.62, 0.76 + 0.14, -4.3],
    material: registry.materials.metal,
    scoreValue: 95,
    label: 'Knocked Over Podcast Microphone!',
    category: 'desk',
    soundMaterial: 'metal',
  });

  // 4g. Cup of Pens & Styluses (`pen_cup`)
  const cupGroup = new THREE.Group();
  const cupMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.105, 14), gunmetalMat);
  cupMesh.position.y = -0.012;
  cupGroup.add(cupMesh);
  const penColors = [0xe87a24, 0x38bdf8, 0xfacc15, 0xef4444, 0x34d399, 0xe2e8f0];
  for (let p = 0; p < 6; p++) {
    const ang = (p / 6) * Math.PI * 2;
    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.004, 0.135, 8),
      new THREE.MeshStandardMaterial({ color: penColors[p], roughness: 0.35 })
    );
    pen.position.set(Math.cos(ang) * 0.016, 0.022, Math.sin(ang) * 0.016);
    pen.rotation.set(Math.sin(ang) * 0.18, 0, -Math.cos(ang) * 0.18);
    cupGroup.add(pen);
  }
  enableShadows(cupGroup);

  registry.addDynamicProp({
    id: 'pen_cup',
    mesh: cupGroup,
    cylinder: { radiusTop: 0.044, radiusBottom: 0.039, height: 0.13, segments: 12 },
    mass: 0.3,
    pos: [-1.22, 0.76 + 0.065, -4.62],
    material: registry.materials.metal,
    scoreValue: 75,
    label: 'Scattered Cup of Pens & Styluses!',
    category: 'desk',
    soundMaterial: 'plastic',
  });

  // 4h. Headphone Stand + Wireless Headphones on Left Return Wing
  // (Kept well south of z = -3.90 so [-3.75, -4.25] stays 100% open for Lava Lamp #1!)
  function createHeadphonesVisual() {
    const hp = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 8, 18, Math.PI), darkPlasticMat);
    band.position.y = 0.02;
    const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 14), chairLeatherMat);
    cupL.rotation.z = Math.PI * 0.5;
    cupL.position.set(-0.082, 0.01, 0);
    const cupR = cupL.clone();
    cupR.position.set(0.082, 0.01, 0);
    const trimL = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.004, 6, 14), chairAccentMat);
    trimL.rotation.y = Math.PI * 0.5;
    trimL.position.set(-0.098, 0.01, 0);
    const trimR = trimL.clone();
    trimR.position.set(0.098, 0.01, 0);
    hp.add(band, cupL, cupR, trimL, trimR);
    return hp;
  }

  const hpStandGroup = new THREE.Group();
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.014, 16), brushedSilverMat);
  standBase.position.y = -0.133;
  const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.25, 10), brushedSilverMat);
  standStem.position.y = -0.005;
  const standCradle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.042), darkPlasticMat);
  standCradle.position.y = 0.122;
  const mountedHp = createHeadphonesVisual();
  mountedHp.position.y = 0.035;
  hpStandGroup.add(standBase, standStem, standCradle, mountedHp);
  enableShadows(hpStandGroup);

  registry.addDynamicProp({
    id: 'headphone_stand',
    mesh: hpStandGroup,
    boxSize: [0.19, 0.28, 0.13],
    mass: 0.65,
    pos: [-3.92, 0.76 + 0.14, -3.55],
    rot: [0, 1.35, 0],
    material: registry.materials.metal,
    scoreValue: 115,
    label: 'Toppled Studio Headphones & Stand!',
    category: 'desk',
    soundMaterial: 'metal',
  });

  // Spare Wireless Headphones lying flat near front of return wing
  const flatHpGroup = createHeadphonesVisual();
  flatHpGroup.rotation.x = Math.PI * 0.5;
  enableShadows(flatHpGroup);

  registry.addDynamicProp({
    id: 'wireless_headphones',
    mesh: flatHpGroup,
    boxSize: [0.2, 0.085, 0.19],
    mass: 0.34,
    pos: [-3.82, 0.76 + 0.044, -2.62],
    rot: [0, 0.45, 0],
    material: registry.materials.plastic,
    scoreValue: 105,
    label: 'Knocked Off Wireless Headphones!',
    category: 'desk',
    soundMaterial: 'electronics',
  });

  // 4i. External Hard Drives (x2) on Return Wing Edge
  const hddSpecs = [
    { id: 'ext_hdd_1', pos: [-3.6, 0.76 + 0.016, -3.12], rotY: 0.08, bumper: 0xe87a24, label: '4TB Rugged Backup Drive Knocked Off!' },
    { id: 'ext_hdd_2', pos: [-3.64, 0.76 + 0.016, -2.9], rotY: -0.22, bumper: 0x38bdf8, label: 'External NVMe Drive Sent Flying!' },
  ];
  for (const spec of hddSpecs) {
    const hddGroup = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.022, 0.13), gunmetalMat);
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.094, 0.026, 0.14),
      new THREE.MeshStandardMaterial({ color: spec.bumper, roughness: 0.7 })
    );
    core.scale.set(1.01, 1.12, 1.01);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.004, 0.005),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.0 })
    );
    led.position.set(0.02, 0.014, 0.055);
    hddGroup.add(bumper, core, led);
    enableShadows(hddGroup);

    registry.addDynamicProp({
      id: spec.id,
      mesh: hddGroup,
      boxSize: [0.095, 0.028, 0.14],
      mass: 0.26,
      pos: spec.pos,
      rot: [0, spec.rotY, 0],
      material: registry.materials.rubber,
      scoreValue: 85,
      label: spec.label,
      category: 'desk',
      soundMaterial: 'electronics',
    });
  }

  // =========================================================================
  // 5. 19" SERVER RACK, UPS STEPPING TOWER & WI-FI 7 ROUTER (`x = 2.0, z = -4.75`)
  // =========================================================================

  // Intermediate Enterprise UPS Battery Tower at [0.45, 0.66, -4.78] (topY = 1.32)
  // Bridges Desk (y = 0.76) -> UPS (y = 1.32) -> Server Rack Top (y = 1.85) effortlessly,
  // while keeping [1.35, 0.04, -4.65] completely open on the floor for Strip B!
  const upsGroup = new THREE.Group();
  const upsBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.3, 0.54), blackSteelMat);
  const upsBezel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.22, 0.025), darkPlasticMat);
  upsBezel.position.z = 0.27;
  const upsLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.075),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.75,
    })
  );
  upsLcd.position.set(0, 0.42, 0.285);
  upsGroup.add(upsBody, upsBezel, upsLcd);
  for (let v = 0; v < 6; v++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.015), gunmetalMat);
    louver.position.set(0, -0.35 + v * 0.1, 0.282);
    upsGroup.add(louver);
  }
  enableShadows(upsGroup);

  registry.addStaticBox({
    size: [0.58, 1.32, 0.56],
    pos: [0.45, 0.66, -4.78],
    mesh: upsGroup,
    material: registry.materials.metal,
    climbable: true,
    tag: 'server_ups_pedestal',
  });

  // Tall Perforated Black Steel 19" Server Rack
  // width: 0.78, height: 1.85, depth: 0.78, pos: [2.0, 0.925, -4.75], topY = 1.85
  const rackW = 0.78;
  const rackH = 1.85;
  const rackD = 0.78;
  const rackGroup = new THREE.Group();

  // Outer frame + recessed interior cavity so 5 rackmount blades & patch cables show cleanly!
  const rackTop = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.055, rackD), blackSteelMat);
  rackTop.position.y = rackH * 0.5 - 0.0275;
  const rackBottom = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.08, rackD), blackSteelMat);
  rackBottom.position.y = -rackH * 0.5 + 0.04;
  const rackLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, rackH, rackD), blackSteelMat);
  rackLeft.position.x = -rackW * 0.5 + 0.03;
  const rackRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, rackH, rackD), blackSteelMat);
  rackRight.position.x = rackW * 0.5 - 0.03;
  const rackBack = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.08, rackH - 0.08, 0.04), gunmetalMat);
  rackBack.position.z = -rackD * 0.5 + 0.02;
  const rackCoreShadow = new THREE.Mesh(
    new THREE.BoxGeometry(rackW - 0.12, rackH - 0.14, rackD - 0.12),
    new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.8 })
  );
  rackCoreShadow.position.z = -0.04;
  rackGroup.add(rackTop, rackBottom, rackLeft, rackRight, rackBack, rackCoreShadow);

  // Vertical EIA 19" brushed steel rack rails
  for (const rx of [-0.29, 0.29]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.035, rackH - 0.16, 0.025), gunmetalMat);
    rail.position.set(rx, 0, rackD * 0.5 - 0.065);
    rackGroup.add(rail);
  }

  // 5 Rackmount Server Blades + Blinking Green/Amber Activity LEDs + Cat6 Patch Loops
  const serverLeds = [];
  let serverPowered = true;
  const bladeConfigs = [
    { y: -0.62, h: 0.24, type: 'storage', title: 'NAS-SAN-12BAY' },
    { y: -0.31, h: 0.18, type: 'compute', title: 'HYPERVISOR-01' },
    { y: -0.04, h: 0.14, type: 'switch', title: '24P-PATCH-SW' },
    { y: 0.22, h: 0.18, type: 'compute', title: 'K8S-WORKER-02' },
    { y: 0.52, h: 0.22, type: 'gpu', title: 'AI-NODE-4X' },
  ];

  const patchColors = [0x22d3ee, 0xf59e0b, 0x34d399, 0xef4444, 0x38bdf8, 0xfb923c];

  for (let bi = 0; bi < bladeConfigs.length; bi++) {
    const b = bladeConfigs[bi];
    const fz = rackD * 0.5 - 0.045;
    const faceplate = new THREE.Mesh(new THREE.BoxGeometry(0.61, b.h - 0.015, 0.04), darkPlasticMat);
    faceplate.position.set(0, b.y, fz);
    rackGroup.add(faceplate);

    // Rack handles
    for (const hx of [-0.285, 0.285]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.016, b.h * 0.65, 0.032), brushedSilverMat);
      handle.position.set(hx, b.y, fz + 0.028);
      rackGroup.add(handle);
    }

    // Drive caddies on bottom storage blade
    if (b.type === 'storage') {
      for (let col = 0; col < 4; col++) {
        for (let row = 0; row < 3; row++) {
          const caddy = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.055, 0.015), gunmetalMat);
          caddy.position.set(-0.185 + col * 0.124, b.y - 0.065 + row * 0.065, fz + 0.022);
          rackGroup.add(caddy);
        }
      }
    }

    // Patch cables looping on the switch blade
    if (b.type === 'switch') {
      for (let p = 0; p < 8; p++) {
        const px = -0.21 + p * 0.06;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(px, b.y + 0.032, fz + 0.02),
          new THREE.Vector3(px + 0.01, b.y + 0.002, fz + 0.075 + (p % 2) * 0.016),
          new THREE.Vector3(px + 0.015, b.y - 0.032, fz + 0.02),
        ]);
        const patchGeom = new THREE.TubeGeometry(curve, 10, 0.0055, 6, false);
        const patchMat = new THREE.MeshStandardMaterial({
          color: patchColors[p % patchColors.length],
          roughness: 0.45,
        });
        const patchMesh = new THREE.Mesh(patchGeom, patchMat);
        rackGroup.add(patchMesh);
      }
    }

    // Activity & status LEDs per blade
    const ledCount = 5;
    for (let li = 0; li < ledCount; li++) {
      const isAmber = (bi + li) % 3 === 0;
      const baseHex = isAmber ? 0xf59e0b : 0x22c55e;
      const ledMat = new THREE.MeshStandardMaterial({
        color: baseHex,
        emissive: baseHex,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      });
      const ledMesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.009, 0.008), ledMat);
      ledMesh.position.set(
        -0.23 + li * 0.028,
        b.y + b.h * 0.5 - 0.028,
        fz + 0.024
      );
      ledMesh.userData.noShadow = true;
      rackGroup.add(ledMesh);
      serverLeds.push({
        mat: ledMat,
        baseHex,
        isFaultLed: li === 0,
        speed: 4.5 + ((bi * 7 + li * 13) % 11) * 1.4,
        phase: bi * 1.3 + li * 0.85,
      });
    }
  }

  // Smoked translucent front rack door glass panel
  const rackDoorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(rackW - 0.14, rackH - 0.18),
    new THREE.MeshStandardMaterial({
      color: 0x101820,
      transparent: true,
      opacity: 0.22,
      roughness: 0.15,
      metalness: 0.1,
    })
  );
  rackDoorGlass.position.set(0, 0, rackD * 0.5 - 0.005);
  rackDoorGlass.userData.noShadow = true;
  rackGroup.add(rackDoorGlass);

  enableShadows(rackGroup);

  registry.addStaticBox({
    size: [rackW, rackH, rackD],
    pos: [2.0, 0.925, -4.75],
    mesh: rackGroup,
    material: registry.materials.metal,
    climbable: true,
    tag: 'server_rack',
  });

  registry.registerDevice('server_rack', {
    setPowered(powered) {
      serverPowered = Boolean(powered);
      if (!serverPowered) {
        for (const led of serverLeds) {
          if (led.isFaultLed) {
            led.mat.color.setHex(0xef4444);
            led.mat.emissive.setHex(0xef4444);
            led.mat.emissiveIntensity = 0.9;
          } else {
            led.mat.color.setHex(0x14181f);
            led.mat.emissiveIntensity = 0.0;
          }
        }
      }
    },
  });

  // -------------------------------------------------------------------------
  // Props on Top of the Server Rack (`y = 1.85`)
  // -------------------------------------------------------------------------

  // 5a. Multi-Antenna Wi-Fi 7 Router (`wifi_router`) at [1.85, 1.85 + 0.05, -4.65]
  const routerGroup = new THREE.Group();
  const routerBody = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.046, 0.16), darkPlasticMat);
  routerBody.position.y = -0.022;
  const routerAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.01, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.7 })
  );
  routerAccent.position.y = 0.004;
  routerGroup.add(routerBody, routerAccent);

  // 4 Angled High-Gain Paddle Antennas
  const antennaOffsets = [
    [-0.105, -0.07, 0.16, 0, 0.22],
    [0.105, -0.07, 0.16, 0, -0.22],
    [-0.065, -0.08, 0.22, 0, 0.08],
    [0.065, -0.08, 0.22, 0, -0.08],
  ];
  for (const [ax, az, rx, ry, rz] of antennaOffsets) {
    const ant = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.15, 0.008), darkPlasticMat);
    ant.position.set(ax, 0.052, az);
    ant.rotation.set(-rx, ry, rz);
    routerGroup.add(ant);
  }

  // Blinking Cyan Router Status LEDs
  const routerLeds = [];
  let routerPowered = true;
  for (let i = 0; i < 6; i++) {
    const rMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
    });
    const rLed = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.005, 0.006), rMat);
    rLed.position.set(-0.065 + i * 0.026, -0.012, 0.081);
    rLed.userData.noShadow = true;
    routerGroup.add(rLed);
    routerLeds.push({ mat: rMat, phase: i * 0.9, speed: 6 + (i % 3) * 3 });
  }
  enableShadows(routerGroup);

  const wifiRouterRecord = registry.addDynamicProp({
    id: 'wifi_router',
    mesh: routerGroup,
    boxSize: [0.24, 0.1, 0.18],
    mass: 0.65,
    pos: [1.85, 1.85 + 0.05, -4.65],
    material: registry.materials.plastic,
    scoreValue: 220,
    label: 'Wi-Fi Router Knocked Offline!',
    category: 'desk',
    soundMaterial: 'electronics',
  });

  registry.registerDevice('wifi_router', {
    setPowered(powered) {
      routerPowered = Boolean(powered);
      if (!routerPowered) {
        routerLeds.forEach((l, idx) => {
          if (idx === 0) {
            l.mat.color.setHex(0xef4444);
            l.mat.emissive.setHex(0xef4444);
            l.mat.emissiveIntensity = 0.75;
          } else {
            l.mat.color.setHex(0x111827);
            l.mat.emissiveIntensity = 0.0;
          }
        });
      }
    },
  });

  // 5b. 4-Bay NAS Drive Bay (`nas_drive_bay`)
  const nasGroup = new THREE.Group();
  const nasShell = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.22), darkPlasticMat);
  nasGroup.add(nasShell);
  for (let sled = 0; sled < 4; sled++) {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.145, 0.012), gunmetalMat);
    bay.position.set(-0.06 + sled * 0.04, 0, 0.108);
    const sledLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.006, 0.004),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.1 })
    );
    sledLed.position.set(-0.06 + sled * 0.04, 0.056, 0.115);
    nasGroup.add(bay, sledLed);
  }
  enableShadows(nasGroup);

  registry.addDynamicProp({
    id: 'nas_drive_bay',
    mesh: nasGroup,
    boxSize: [0.18, 0.18, 0.22],
    mass: 1.2,
    pos: [2.2, 1.85 + 0.09, -4.62],
    material: registry.materials.plastic,
    scoreValue: 175,
    label: '16TB NAS Drive Bay Toppled!',
    category: 'desk',
    soundMaterial: 'electronics',
  });

  // 5c. Mini Gigabit Network Switch (`mini_network_switch`)
  const swGroup = new THREE.Group();
  const swCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.038, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x233549, roughness: 0.36, metalness: 0.72 })
  );
  swGroup.add(swCase);
  for (let pt = 0; pt < 8; pt++) {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.008), brushedSilverMat);
    port.position.set(-0.063 + pt * 0.018, -0.002, 0.054);
    swGroup.add(port);
  }
  enableShadows(swGroup);

  registry.addDynamicProp({
    id: 'mini_network_switch',
    mesh: swGroup,
    boxSize: [0.18, 0.04, 0.11],
    mass: 0.36,
    pos: [1.84, 1.85 + 0.02, -4.44],
    material: registry.materials.metal,
    scoreValue: 110,
    label: 'Mini Network Switch Knocked Off!',
    category: 'desk',
    soundMaterial: 'electronics',
  });

  // 5d. Spare Cardboard Motherboard / Hardware Boxes (stacked on top of Server Rack)
  const moboTex1 = createHardwareBoxTexture('Z890 CAT-APEX', 'ATX GAMING MOTHERBOARD', '#dc2626');
  const moboTex2 = createHardwareBoxTexture('RTX 5090 OC', '32GB GDDR7 EDITION', '#16a34a');

  const box1Mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.09, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: moboTex1, roughness: 0.65 })
  );
  enableShadows(box1Mesh);
  registry.addDynamicProp({
    id: 'mobo_box_1',
    mesh: box1Mesh,
    boxSize: [0.32, 0.09, 0.26],
    mass: 0.35,
    pos: [2.02, 1.85 + 0.045, -4.96],
    rot: [0, 0.06, 0],
    material: registry.materials.wood,
    scoreValue: 75,
    label: 'Motherboard Box Knocked Off Rack!',
    category: 'desk',
    soundMaterial: 'cardboard',
  });

  const box2Mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.08, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: moboTex2, roughness: 0.62 })
  );
  enableShadows(box2Mesh);
  registry.addDynamicProp({
    id: 'mobo_box_2',
    mesh: box2Mesh,
    boxSize: [0.28, 0.08, 0.22],
    mass: 0.3,
    pos: [2.04, 1.85 + 0.09 + 0.04, -4.95],
    rot: [0, -0.18, 0],
    material: registry.materials.wood,
    scoreValue: 80,
    label: 'GPU Collector Box Sent Flying!',
    category: 'desk',
    soundMaterial: 'cardboard',
  });

  // =========================================================================
  // 6. DYNAMIC CABLE ANCHORS & ANIMATION LOOP + RESET HOOKS
  // =========================================================================
  const anchors = {
    pc_rig: new THREE.Vector3(-0.88, 0.88, -4.78),
    monitor_cluster: new THREE.Vector3(-2.35, 0.84, -4.82),
    server_rack: new THREE.Vector3(2.0, 0.35, -4.95),
    wifi_router: new THREE.Vector3(1.85, 1.87, -4.82),
  };

  // Local rear-socket offsets relative to each prop's center so live positions match initial anchors cleanly
  const socketOffsets = {
    pc_rig: { record: pcRigRecord, local: new THREE.Vector3(0, -0.13, -0.23) },
    monitor_cluster: { record: mainMonitorRecord, local: new THREE.Vector3(-0.2, -0.16, -0.1) },
    wifi_router: { record: wifiRouterRecord, local: new THREE.Vector3(0, -0.03, -0.17) },
  };

  function getAnchor(id, out = new THREE.Vector3()) {
    if (id === 'server_rack') {
      return out.set(2.0, 0.35, -4.95);
    }
    const entry = socketOffsets[id];
    if (entry) {
      _tmpOffset.copy(entry.local).applyQuaternion(entry.record.mesh.quaternion);
      return out.copy(entry.record.mesh.position).add(_tmpOffset);
    }
    return null;
  }

  function syncAllAnchors() {
    getAnchor('pc_rig', anchors.pc_rig);
    getAnchor('monitor_cluster', anchors.monitor_cluster);
    getAnchor('wifi_router', anchors.wifi_router);
    anchors.server_rack.set(2.0, 0.35, -4.95);
  }

  registry.registerUpdatable((dt, elapsed) => {
    // 1. Update live cable socket anchors
    syncAllAnchors();

    // 2. Spin Gaming Chair when swiped
    if (Math.abs(chairSpinVel) > 0.02) {
      chairYaw += chairSpinVel * dt;
      chairSpinVel *= Math.exp(-2.3 * dt);
      syncChairTransform();
    } else if (chairSpinVel !== 0) {
      chairSpinVel = 0;
    }

    // 3. Spin RGB Gaming PC intake fans + gentle internal light pulse
    if (pcPowered) {
      for (let i = 0; i < pcFanRotors.length; i++) {
        pcFanRotors[i].rotation.z -= dt * (13.0 + i * 1.2);
      }
      pcPointLight.intensity = 0.85 + Math.sin(elapsed * 3.1) * 0.12;
    }

    // 4. Animate rising coffee steam wisps while mug is unbroken
    if (!mugRecord.broken) {
      for (let s = 0; s < steamWisps.length; s++) {
        const phase = (elapsed * 0.75 + s * 0.33) % 1.0;
        const w = steamWisps[s];
        w.position.y = 0.065 + phase * 0.13;
        w.position.x = Math.sin(elapsed * 2.4 + s * 1.7) * 0.014;
        w.position.z = Math.cos(elapsed * 2.1 + s * 1.4) * 0.012;
        const sc = 0.7 + phase * 0.85;
        w.scale.setScalar(sc);
      }
    }

    // 5. Blink 19" Server Rack activity LEDs
    if (serverPowered) {
      for (let i = 0; i < serverLeds.length; i++) {
        const led = serverLeds[i];
        const wave = Math.sin(elapsed * led.speed + led.phase);
        const on = wave > -0.15;
        led.mat.color.setHex(on ? led.baseHex : 0x16201a);
        led.mat.emissive.setHex(led.baseHex);
        led.mat.emissiveIntensity = on ? 1.35 : 0.08;
      }
    }

    // 6. Blink Wi-Fi 7 Router cyan telemetry LEDs
    if (routerPowered) {
      for (let i = 0; i < routerLeds.length; i++) {
        const rl = routerLeds[i];
        const on = Math.sin(elapsed * rl.speed + rl.phase) > -0.25;
        rl.mat.color.setHex(on ? 0x22d3ee : 0x102830);
        rl.mat.emissive.setHex(0x22d3ee);
        rl.mat.emissiveIntensity = on ? 1.4 : 0.1;
      }
    }
  });

  // Restore cracked monitor textures, mug steam, and anchors on room reset
  registry.registerReset(() => {
    coffeeSurface.visible = true;
    for (const w of steamWisps) w.visible = true;
    refreshMonitorsVisual();
    syncAllAnchors();
  });

  return {
    anchors,
    getAnchor,
  };
}
