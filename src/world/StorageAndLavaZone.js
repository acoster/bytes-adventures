import * as THREE from 'three';
import {
  makeCanvas,
  finalizeCanvasTexture,
  enableSmartShadows,
} from '../core/gfxUtils.js';
import { createLavaLampProp } from './shared/LavaLampProp.js';
import { getLabelTexture } from './props/PropLibrary.js';
import { spawnProps } from './props/spawnProps.js';

const _storageTexCache = new Map();

/** Box/jar label art now lives in the shared prop library (cached & shared). */
const createLabelTexture = (params) => getLabelTexture('tag', params);

function createFridgeNoteTexture() {
  const cacheKey = 'fridge_note';
  if (_storageTexCache.has(cacheKey)) return _storageTexCache.get(cacheKey);

  const canvas = makeCanvas(192, 192);
  if (!canvas) return null;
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

  const tex = finalizeCanvasTexture(canvas, { srgb: true });
  _storageTexCache.set(cacheKey, tex);
  return tex;
}

function createCrtScreenTexture() {
  const cacheKey = 'crt_screen';
  if (_storageTexCache.has(cacheKey)) return _storageTexCache.get(cacheKey);

  const canvas = makeCanvas(256, 192);
  if (!canvas) return null;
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

  const tex = finalizeCanvasTexture(canvas, { srgb: true });
  _storageTexCache.set(cacheKey, tex);
  return tex;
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

  enableSmartShadows(cartGroup, true, true);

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

  enableSmartShadows(fridgeGroup, true, true);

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
  enableSmartShadows(jarGroup, true, true);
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
  spawnProps(registry, [
    { type: 'can', id: 'fridge_soda_1', pos: [4.37, 0.94 + 0.06, 4.52], color: 0xdc2626, bandColor: 0xfef2f2, label: 'Cherry Fizz Can Sent Flying!' },
    { type: 'can', id: 'fridge_soda_2', pos: [4.39, 0.94 + 0.06, 4.67], color: 0x16a34a, bandColor: 0xfef08a, label: 'Citrus Volt Can Sent Flying!' },
    { type: 'can', id: 'fridge_soda_3', pos: [4.34, 0.94 + 0.06, 4.82], color: 0xeab308, bandColor: 0x1e293b, label: 'Ginger Spark Can Sent Flying!' },
  ]);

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

  enableSmartShadows(frameGroup, true, true);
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

    enableSmartShadows(tierGroup, true, true);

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

    enableSmartShadows(group, true, true);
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
// ---------------------------------------------------------------------------
// Declarative storage-rack contents (38 props). `onSurface: true` → pos[1] is the
// tier's top surface; the prop is lifted by its half-height + 2 mm.
// ---------------------------------------------------------------------------
const ARCHIVE = { type: 'cardboardBox', boxName: 'Archive Box', lid: true, tape: true, onSurface: true };
const PAINT = { type: 'paintCan', onSurface: true };
const BIN = { type: 'storageBin', onSurface: true };
const ORGANIZER = { type: 'partsOrganizer', onSurface: true };
const CONSOLE = { type: 'gameConsole', onSurface: true };
const SPARE_KB = { type: 'keyboard', onSurface: true };
const TAPE = { type: 'tapeRoll', onSurface: true };
const WRAP = { type: 'bubbleWrap', onSurface: true };

const STORAGE_RACK_PROPS = [
  // ---------------- STORAGE RACK SOUTH (20 props across 4 tiers) ----------------
  // Tier 1 (y = 0.16)
  { ...ARCHIVE, id: 'archive_box_1', pos: [-0.02, 0.16, 4.72], size: [0.36, 0.26, 0.30], color: 0xa97c48, labelText: 'TAXES' },
  { ...PAINT, id: 'paint_can_2', pos: [0.48, 0.16, 4.64], paintColor: 0xef4444 },
  { ...PAINT, id: 'paint_can_3', pos: [0.72, 0.16, 4.68], paintColor: 0xf59e0b },
  { ...BIN, id: 'storage_bin_4', pos: [1.35, 0.16, 4.72], size: [0.38, 0.22, 0.28], lidColor: 0xf59e0b },
  { ...ARCHIVE, id: 'archive_box_5', pos: [2.25, 0.16, 4.72], size: [0.38, 0.26, 0.30], color: 0xa97c48, labelText: 'CABLES 2008' },
  // Tier 2 (y = 0.94) — retro CRT monitor at [1.85, 0.94, 4.72] is built in code
  { ...ORGANIZER, id: 'parts_organizer_6', pos: [0.02, 0.94, 4.68], size: [0.30, 0.09, 0.24] },
  { ...CONSOLE, id: 'retro_console_7', pos: [0.56, 0.94, 4.66], variant: 0 },
  { ...SPARE_KB, id: 'spare_keyboard_8', pos: [1.12, 0.94, 4.64], style: 'vintage' },
  { ...TAPE, id: 'duct_tape_9', pos: [2.46, 0.94, 4.64], color: 0x9ca3af },
  // Tier 3 (y = 1.70)
  { ...ARCHIVE, id: 'archive_box_10', pos: [0.00, 1.70, 4.72], size: [0.36, 0.25, 0.30], color: 0xc49a68, labelText: 'OLD GPUs' },
  { ...TAPE, id: 'duct_tape_11', pos: [0.55, 1.70, 4.64], color: 0x2563eb },
  { ...ORGANIZER, id: 'parts_organizer_12', pos: [1.05, 1.70, 4.68], size: [0.30, 0.09, 0.24] },
  { ...BIN, id: 'storage_bin_13', pos: [1.68, 1.70, 4.72], size: [0.36, 0.22, 0.28], lidColor: 0x10b981 },
  { ...CONSOLE, id: 'retro_console_14', pos: [2.34, 1.70, 4.66], variant: 1 },
  // Tier 4 (y = 2.46)
  { ...WRAP, id: 'bubble_wrap_15', pos: [-0.02, 2.46, 4.68] },
  { ...ARCHIVE, id: 'archive_box_16', pos: [0.56, 2.46, 4.72], size: [0.36, 0.26, 0.30], color: 0xb98b56, labelText: 'FRAGILE' },
  { ...SPARE_KB, id: 'spare_keyboard_17', pos: [1.18, 2.46, 4.64], style: 'modern' },
  { ...ARCHIVE, id: 'archive_box_18', pos: [1.82, 2.46, 4.72], size: [0.36, 0.26, 0.30], color: 0xc49a68, labelText: 'DO NOT DROP' },
  { ...PAINT, id: 'paint_can_19', pos: [2.45, 2.46, 4.66], paintColor: 0x06b6d4 },

  // ---------------- STORAGE RACK EAST (18 props across 4 tiers) ----------------
  // Tier 1 (y = 0.16)
  { ...BIN, id: 'storage_bin_20', pos: [6.26, 0.16, 0.85], size: [0.28, 0.22, 0.38], lidColor: 0xef4444 },
  { ...PAINT, id: 'paint_can_21', pos: [6.18, 0.16, 1.55], paintColor: 0x84cc16 },
  { ...PAINT, id: 'paint_can_22', pos: [6.20, 0.16, 1.82], paintColor: 0xf8fafc },
  { ...ARCHIVE, id: 'archive_box_23', pos: [6.26, 0.16, 2.65], size: [0.30, 0.26, 0.38], color: 0x9e7240, labelText: 'CABLES 2008', faceAxis: '-x' },
  { ...BIN, id: 'storage_bin_24', pos: [6.24, 0.16, 3.45], size: [0.28, 0.22, 0.36], lidColor: 0xf59e0b },
  // Tier 2 (y = 0.94)
  { ...ORGANIZER, id: 'parts_organizer_25', pos: [6.22, 0.94, 0.85], size: [0.24, 0.09, 0.30] },
  { ...SPARE_KB, id: 'spare_keyboard_26', pos: [6.18, 0.94, 1.50], style: 'vintage', size: [0.16, 0.048, 0.42] },
  { ...ARCHIVE, id: 'archive_box_27', pos: [6.24, 0.94, 2.30], size: [0.30, 0.25, 0.36], color: 0x9e7240, labelText: 'OLD GPUs', faceAxis: '-x' },
  { ...TAPE, id: 'duct_tape_28', pos: [6.18, 0.94, 3.05], color: 0x9ca3af },
  { ...CONSOLE, id: 'retro_console_29', pos: [6.20, 0.94, 3.55], variant: 2 },
  // Tier 3 (y = 1.70)
  { ...WRAP, id: 'bubble_wrap_30', pos: [6.20, 1.70, 0.82] },
  { ...ARCHIVE, id: 'archive_box_31', pos: [6.24, 1.70, 1.55], size: [0.30, 0.26, 0.36], color: 0x9e7240, labelText: 'TAXES', faceAxis: '-x' },
  { ...ORGANIZER, id: 'parts_organizer_32', pos: [6.20, 1.70, 2.35], size: [0.24, 0.09, 0.30] },
  { ...BIN, id: 'storage_bin_33', pos: [6.24, 1.70, 3.18], size: [0.28, 0.22, 0.36], lidColor: 0x38bdf8 },
  // Tier 4 (y = 2.46)
  { ...ARCHIVE, id: 'archive_box_34', pos: [6.24, 2.46, 0.88], size: [0.30, 0.26, 0.36], color: 0xc49a68, labelText: 'DO NOT DROP', faceAxis: '-x' },
  { ...TAPE, id: 'duct_tape_35', pos: [6.18, 2.46, 1.65], color: 0x9ca3af },
  { ...ARCHIVE, id: 'archive_box_36', pos: [6.24, 2.46, 2.42], size: [0.30, 0.26, 0.36], color: 0xb98b56, labelText: 'FRAGILE', faceAxis: '-x' },
  { ...WRAP, id: 'bubble_wrap_37', pos: [6.20, 2.46, 3.25] },
];

/**
 * Heavy Retro Beige CRT Monitor (unique hero prop, kept as code).
 * `pos[1]` is the shelf surface Y.
 */
function spawnRetroCrtMonitor(registry, pos) {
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

  enableSmartShadows(group, true, true);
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
}

function populateStorageRacks(registry) {
  // Spawn order matches the original layout so prop ids & registry order stay stable.
  const splitAt = STORAGE_RACK_PROPS.findIndex((p) => p.id === 'duct_tape_9');
  spawnProps(registry, STORAGE_RACK_PROPS.slice(0, splitAt));
  spawnRetroCrtMonitor(registry, [1.85, 0.94, 4.72]);
  spawnProps(registry, STORAGE_RACK_PROPS.slice(splitAt));
}

export function buildStorageAndLavaZone(registry) {
  // 1. Small Metal Rolling Shop Cart beside the Red Tool Chest
  buildRollingShopCart(registry);

  // 2. Basement Mini-Fridge + Deluxe Cat Treats Jar + 3 Soda Cans
  const miniFridgeAnchor = buildMiniFridgeAndTopProps(registry);

  // 3. Three Signature Animated Glowing Lava Lamps
  const lamp1 = createLavaLampProp(registry, {
    id: 'lava_lamp_1',
    pos: [-3.75, 0.76 + 0.21, -4.25],
    waxHex: 0xff5522,
    liquidHex: 0xffaa44,
    metalHex: 0xd0d6df,
    metalRoughness: 0.24,
    plugDirZ: -1, // faces North wall / under-desk strip
  });

  const lamp2 = createLavaLampProp(registry, {
    id: 'lava_lamp_2',
    pos: [-1.65, 0.90 + 0.21, 4.75],
    waxHex: 0x10e8b5,
    liquidHex: 0x84ff33,
    metalHex: 0x222730,
    metalRoughness: 0.32,
    plugDirZ: 1, // faces South wall outlet
  });

  const lamp3 = createLavaLampProp(registry, {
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
