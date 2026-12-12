import * as THREE from 'three';
import { makeCanvas } from '../core/gfxUtils.js';

/**
 * Vertical offset from the cat's physics body origin (0, 0, 0) to the bottom
 * of its paws. Matches the bottom of the physics collider sphere (-0.20m) so
 * both Byte and Orange stand flush on floors, desks, benches, and shelves.
 */
export const CAT_FOOT_OFFSET_Y = -0.20;
export const CAT_COLLIDER_RADIUS = 0.19;

const _textureCache = new Map();

function getTabbyBodyTexture() {
  if (_textureCache.has('orange_body')) return _textureCache.get('orange_body');
  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Warm marmalade base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 512, 512);
  baseGrad.addColorStop(0, '#eb8628');
  baseGrad.addColorStop(0.5, '#e67e22');
  baseGrad.addColorStop(1, '#dc7218');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle golden fur mottling
  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
    const y = (Math.sin(i * 78.233) * 0.5 + 0.5) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(248, 168, 72, 0.16)' : 'rgba(184, 75, 11, 0.10)';
    ctx.fillRect(x, y, 3, 14);
  }

  // Dorsal spine band + mackerel tabby vertical/curved tiger stripes
  ctx.strokeStyle = '#b84b0b';
  ctx.lineCap = 'round';
  for (let s = 0; s < 14; s++) {
    const y = 24 + s * 36;
    ctx.lineWidth = 13 + (s % 3) * 3;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(140, y - 16, 372, y + 16, 512, y);
    ctx.stroke();

    // Secondary thinner dark ginger accent stripe
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(0, y + 15);
    ctx.bezierCurveTo(170, y + 7, 340, y + 23, 512, y + 15);
    ctx.stroke();
  }

  // Dorsal dark ginger stripe along top seam
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#a84208';
  ctx.fillRect(236, 0, 40, 512);
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  _textureCache.set('orange_body', tex);
  return tex;
}

function getTabbyHeadTexture() {
  if (_textureCache.has('orange_head')) return _textureCache.get('orange_head');
  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e67e22';
  ctx.fillRect(0, 0, 256, 256);

  // Warm crown & cheek stripes across spherical UV
  ctx.strokeStyle = '#b84b0b';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < 7; i++) {
    const y = 24 + i * 30;
    ctx.lineWidth = 7;
    ctx.globalAlpha = 0.58;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(128, y - 10, 256, y);
    ctx.stroke();
  }

  // Iconic Tabby Forehead "M" centered on front UV hemisphere (u ~ 0.25 & 0.75, draw at center too)
  const drawForeheadM = (cx, cy, w, h) => {
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#9e3b06';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, cy + h * 0.45);
    ctx.lineTo(cx - w * 0.24, cy - h * 0.45);
    ctx.lineTo(cx, cy + h * 0.12);
    ctx.lineTo(cx + w * 0.24, cy - h * 0.45);
    ctx.lineTo(cx + w * 0.5, cy + h * 0.45);
    ctx.stroke();
  };

  drawForeheadM(128, 92, 54, 34);
  drawForeheadM(64, 92, 46, 30);
  drawForeheadM(192, 92, 46, 30);
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  _textureCache.set('orange_head', tex);
  return tex;
}

function getRussianBlueTexture() {
  if (_textureCache.has('byte_coat')) return _textureCache.get('byte_coat');
  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Plush neutral silver-ash grey gradient matching real Byte's coat
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#a8abb1');
  grad.addColorStop(0.52, '#96999f');
  grad.addColorStop(1, '#85888e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Frosted silver-tipped guard hair micro-flecks + soft ash undercoat
  for (let i = 0; i < 850; i++) {
    const x = (Math.sin(i * 41.31) * 0.5 + 0.5) * 256;
    const y = (Math.sin(i * 93.17) * 0.5 + 0.5) * 256;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(222, 225, 230, 0.22)' : 'rgba(112, 116, 122, 0.14)';
    ctx.fillRect(x, y, 2, 7);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  _textureCache.set('byte_coat', tex);
  return tex;
}

function getIndicatorRingTexture() {
  if (_textureCache.has('indicator_ring')) return _textureCache.get('indicator_ring');
  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const cx = 128;
  const cy = 128;

  // Soft radial ring glow
  const grad = ctx.createRadialGradient(cx, cy, 42, cx, cy, 122);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.76, 'rgba(255,255,255,0.68)');
  grad.addColorStop(0.84, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.94, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Forward chevron at bottom of canvas (+Z when laid flat with rotation.x = -PI/2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.moveTo(cx, 250);
  ctx.lineTo(cx - 24, 218);
  ctx.lineTo(cx - 10, 218);
  ctx.lineTo(cx, 232);
  ctx.lineTo(cx + 10, 218);
  ctx.lineTo(cx + 24, 218);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  _textureCache.set('indicator_ring', tex);
  return tex;
}

function getSwipeSlashTexture() {
  if (_textureCache.has('swipe_slash')) return _textureCache.get('swipe_slash');
  const canvas = makeCanvas(256, 128);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Horizontal alpha taper (fades at tail, bright razor tip at leading edge)
  const horiz = ctx.createLinearGradient(0, 0, 256, 0);
  horiz.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  horiz.addColorStop(0.25, 'rgba(255,255,255,0.28)');
  horiz.addColorStop(0.78, 'rgba(255,255,255,0.95)');
  horiz.addColorStop(0.95, 'rgba(255,255,255,1.0)');
  horiz.addColorStop(1.0, 'rgba(255,255,255,0.0)');

  ctx.fillStyle = horiz;
  // Three claw-mark ribbons across the radial width
  ctx.fillRect(8, 16, 240, 22);
  ctx.fillRect(18, 52, 230, 26);
  ctx.fillRect(30, 90, 216, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  _textureCache.set('swipe_slash', tex);
  return tex;
}

function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh && !child.userData.noShadow) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/**
 * Builds an articulated, expressive 3D cat rig from a normalized character descriptor.
 *
 * Coordinate alignment:
 * - Returned `THREE.Group` origin `(0, 0, 0)` sits at the physics collider center.
 * - Paws rest cleanly at local `y = -0.20` (`CAT_FOOT_OFFSET_Y`) for all cats.
 * - Forward direction is `+Z`.
 * - Approximate base length ~0.52m, shoulder height ~0.28m above paws, scaled by `spec.scale`.
 */
export function createCatModel(spec) {
  const app = spec.appearance || {};
  const vfx = spec.vfx || {};
  const isTabbyCoat = app.coatStyle === 'tabby';
  const isChonky = app.bodyBuild === 'chonky';
  const hasFluffyBib = Boolean(app.hasFluffyBib);
  const hasTabbyM = Boolean(app.hasTabbyM);
  const hasSocks = Boolean(app.hasSocks);
  const tailStyle = app.tailStyle || 'solid_tip';
  const collar = app.collar || null;
  const meowHeadTiltSign = app.meowHeadTiltSign === -1 ? -1 : 1;

  const root = new THREE.Group();
  root.name = `cat_${spec.id}`;

  // Shared materials per cat instance (white multiplier preserves true sRGB texture brightness)
  const coatMap = isTabbyCoat ? getTabbyBodyTexture() : getRussianBlueTexture();
  const headMap = isTabbyCoat ? getTabbyHeadTexture() : coatMap;

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: coatMap,
    roughness: isTabbyCoat ? 0.62 : 0.56,
    metalness: isTabbyCoat ? 0.04 : 0.06,
  });

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: headMap,
    roughness: isTabbyCoat ? 0.6 : 0.54,
    metalness: isTabbyCoat ? 0.04 : 0.06,
  });

  const stripeDarkMat = new THREE.MeshStandardMaterial({
    color: spec.coatSecondary,
    roughness: isTabbyCoat ? 0.65 : 0.54,
    metalness: isTabbyCoat ? 0.03 : 0.06,
  });

  const creamOrBellyMat = new THREE.MeshStandardMaterial({
    color: spec.coatBelly,
    roughness: isTabbyCoat ? 0.72 : 0.48,
    metalness: isTabbyCoat ? 0.02 : 0.1,
  });

  const innerEarMat = new THREE.MeshStandardMaterial({
    color: spec.innerEarColor,
    roughness: 0.65,
    metalness: 0.02,
  });

  const noseMat = new THREE.MeshStandardMaterial({
    color: spec.noseColor,
    roughness: 0.34,
    metalness: 0.05,
  });

  const eyeIrisMat = new THREE.MeshStandardMaterial({
    color: spec.eyeColor,
    emissive: spec.eyeColor,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.08,
  });

  const pupilMat = new THREE.MeshBasicMaterial({
    color: 0x090d12,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });

  const whiskerMat = new THREE.MeshStandardMaterial({
    color: spec.whiskerColor ?? (isTabbyCoat ? 0xfff8ee : 0xdde7f5),
    roughness: 0.35,
    metalness: 0.1,
  });

  // =========================================================================
  // 1. Subtle Glowing Active-Cat Floor Ring + Forward Chevron Indicator
  // =========================================================================
  const indicatorGroup = new THREE.Group();
  indicatorGroup.position.set(0, CAT_FOOT_OFFSET_Y + 0.007, 0.01);
  const indicatorColor = vfx.indicatorColor ?? 0x38e58c;

  const ringMat = new THREE.MeshBasicMaterial({
    color: indicatorColor,
    map: getIndicatorRingTexture(),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), ringMat);
  ringDisc.rotation.x = -Math.PI * 0.5;
  ringDisc.userData.noShadow = true;
  indicatorGroup.add(ringDisc);

  // Crisp subtle inner halo torus
  const innerHaloMat = new THREE.MeshBasicMaterial({
    color: indicatorColor,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.21, 0.235, 36),
    innerHaloMat
  );
  innerHalo.rotation.x = -Math.PI * 0.5;
  innerHalo.position.y = 0.002;
  innerHalo.userData.noShadow = true;
  indicatorGroup.add(innerHalo);

  root.add(indicatorGroup);

  // =========================================================================
  // 2. Animated Paw Swipe Slash Arc VFX Mesh
  // =========================================================================
  const swipeArcGroup = new THREE.Group();
  swipeArcGroup.position.set(0, 0.02, 0.18);
  swipeArcGroup.visible = false;

  const slashMat = new THREE.MeshBasicMaterial({
    color: vfx.slashColor ?? 0x9ef7d4,
    map: getSwipeSlashTexture(),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const slashGeom = new THREE.RingGeometry(
    0.20,
    0.52,
    28,
    1,
    -Math.PI * 0.42,
    Math.PI * 0.84
  );
  const slashMesh = new THREE.Mesh(slashGeom, slashMat);
  // Orient ring so angle=0 points forward (+Z) in horizontal plane
  slashMesh.rotation.x = -Math.PI * 0.5;
  slashMesh.rotation.z = -Math.PI * 0.5;
  slashMesh.userData.noShadow = true;
  swipeArcGroup.add(slashMesh);

  const slashCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const slashCore = new THREE.Mesh(
    new THREE.RingGeometry(0.33, 0.41, 24, 1, -Math.PI * 0.34, Math.PI * 0.68),
    slashCoreMat
  );
  slashCore.rotation.x = -Math.PI * 0.5;
  slashCore.rotation.z = -Math.PI * 0.5;
  slashCore.position.y = 0.004;
  slashCore.userData.noShadow = true;
  swipeArcGroup.add(slashCore);

  root.add(swipeArcGroup);

  // =========================================================================
  // 3. Scaled Ground-Anchored Articulated Cat Rig
  // =========================================================================
  const scaleGroup = new THREE.Group();
  scaleGroup.position.set(0, CAT_FOOT_OFFSET_Y, 0);
  if (Array.isArray(spec.scale)) {
    scaleGroup.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
  }
  root.add(scaleGroup);

  // Main body pivot: standing y = 0.205 above ground
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.205, 0);
  scaleGroup.add(bodyGroup);

  // --- Torso Group (sculpted chest, waist, rump, belly, chest ruff) ---
  const torsoGroup = new THREE.Group();
  bodyGroup.add(torsoGroup);

  const torsoRadius = isChonky ? 0.098 : 0.082;
  const mainTorso = new THREE.Mesh(
    new THREE.CapsuleGeometry(torsoRadius, 0.23, 10, 18),
    coatMat
  );
  mainTorso.rotation.x = Math.PI * 0.5;
  mainTorso.scale.set(isChonky ? 1.06 : 0.94, 1.0, 1.02);
  mainTorso.position.set(0, 0.012, 0.0);
  torsoGroup.add(mainTorso);

  // Chest / front ribcage fullness
  const chestMesh = new THREE.Mesh(
    new THREE.SphereGeometry(isChonky ? 0.102 : 0.086, 16, 14),
    coatMat
  );
  chestMesh.scale.set(0.96, 1.04, 1.08);
  chestMesh.position.set(0, 0.015, 0.125);
  torsoGroup.add(chestMesh);

  // Rounded feline haunches / rump
  const rumpMesh = new THREE.Mesh(
    new THREE.SphereGeometry(isChonky ? 0.104 : 0.086, 16, 14),
    coatMat
  );
  rumpMesh.scale.set(1.0, 1.05, 1.1);
  rumpMesh.position.set(0, 0.022, -0.13);
  torsoGroup.add(rumpMesh);

  // Underbelly
  const bellyMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(isChonky ? 0.082 : 0.064, 0.19, 8, 14),
    creamOrBellyMat
  );
  bellyMesh.rotation.x = Math.PI * 0.5;
  bellyMesh.scale.set(1.02, 0.72, 1.0);
  bellyMesh.position.set(0, isChonky ? -0.036 : -0.024, -0.005);
  torsoGroup.add(bellyMesh);

  // Subtle shoulder blades that give feline poise
  const scapulaGeom = new THREE.SphereGeometry(0.038, 10, 10);
  const scapulaL = new THREE.Mesh(scapulaGeom, coatMat);
  scapulaL.scale.set(0.55, 1.15, 1.35);
  scapulaL.position.set(0.058, 0.058, 0.12);
  const scapulaR = scapulaL.clone();
  scapulaR.position.x = -0.058;
  torsoGroup.add(scapulaL, scapulaR);

  if (hasFluffyBib) {
    // Fluffy chest bib / ruff
    const bibMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.078, 14, 12),
      creamOrBellyMat
    );
    bibMain.scale.set(0.95, 1.12, 0.78);
    bibMain.position.set(0, 0.005, 0.195);
    torsoGroup.add(bibMain);

    const bibLower = new THREE.Mesh(
      new THREE.ConeGeometry(0.056, 0.085, 12),
      creamOrBellyMat
    );
    bibLower.rotation.x = Math.PI * 0.88;
    bibLower.position.set(0, -0.042, 0.212);
    torsoGroup.add(bibLower);
  } else {
    // Sleek chest crest
    const sleekBib = new THREE.Mesh(
      new THREE.SphereGeometry(0.064, 12, 12),
      creamOrBellyMat
    );
    sleekBib.scale.set(0.84, 1.05, 0.72);
    sleekBib.position.set(0, 0.008, 0.178);
    torsoGroup.add(sleekBib);
  }

  // =========================================================================
  // 4. Neck, Head, Face, Eyes, Ears & Whiskers
  // =========================================================================
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.068, 0.175);
  bodyGroup.add(neckPivot);

  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      isChonky ? 0.062 : 0.048,
      isChonky ? 0.076 : 0.058,
      0.085,
      14
    ),
    coatMat
  );
  neckMesh.rotation.x = 0.42;
  neckMesh.position.set(0, 0.025, 0.02);
  neckPivot.add(neckMesh);

  // Optional collar (rendered only when descriptor defines `appearance.collar`)
  if (collar) {
    const collarGroup = new THREE.Group();
    collarGroup.name = 'cat_collar';
    collarGroup.position.set(0, 0.016, 0.017);
    collarGroup.rotation.x = 0.42;

    const collarBandMat = new THREE.MeshStandardMaterial({
      color: collar.color,
      roughness: 0.56,
      metalness: 0.08,
    });
    const collarBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.0555, 0.0105, 10, 22),
      collarBandMat
    );
    collarBand.rotation.x = Math.PI * 0.5;
    collarGroup.add(collarBand);

    // Reflective trim across the front arc (+Z)
    const trimMat = new THREE.MeshStandardMaterial({
      color: collar.trimColor,
      emissive: collar.trimEmissive,
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.22,
    });
    const frontTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.058, 0.0042, 8, 16, Math.PI * 0.78),
      trimMat
    );
    frontTrim.rotation.x = Math.PI * 0.5;
    frontTrim.rotation.z = Math.PI * 0.11;
    collarGroup.add(frontTrim);

    // Side buckle clasp
    const claspMat = new THREE.MeshStandardMaterial({
      color: collar.claspColor,
      emissive: collar.claspEmissive,
      emissiveIntensity: 0.18,
      roughness: 0.36,
      metalness: 0.06,
    });
    const clasp = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.019, 0.022),
      claspMat
    );
    clasp.position.set(0.054, 0.002, 0.016);
    clasp.rotation.y = 0.32;
    collarGroup.add(clasp);

    neckPivot.add(collarGroup);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.065, 0.045);
  neckPivot.add(headGroup);

  // Main cranium
  const headRadius = isChonky ? 0.092 : 0.081;
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(headRadius, 20, 18),
    headMat
  );
  // Rotate Y by -PI/2 so UV center (u=0.5) faces directly forward (+Z) showing the tabby "M"!
  cranium.rotation.y = -Math.PI * 0.5;
  cranium.scale.set(1.04, 0.94, isChonky ? 1.08 : 0.96);
  headGroup.add(cranium);

  // Cheek tufts (extra chonky round cheeks vs angular wedge cheekbones)
  const cheekGeom = new THREE.SphereGeometry(isChonky ? 0.052 : 0.038, 12, 10);
  const cheekMat = isChonky ? creamOrBellyMat : coatMat;
  const cheekL = new THREE.Mesh(cheekGeom, cheekMat);
  cheekL.scale.set(1.12, 0.84, 0.92);
  cheekL.position.set(isChonky ? 0.056 : 0.046, -0.018, 0.028);
  const cheekR = cheekL.clone();
  cheekR.position.x = -cheekL.position.x;
  headGroup.add(cheekL, cheekR);

  // Forehead M 3D subtle fur ridge accent for tabby characters
  if (hasTabbyM) {
    const mStrokeGeom = new THREE.BoxGeometry(0.008, 0.026, 0.008);
    const strokes = [
      { x: -0.024, y: 0.048, z: 0.079, rz: -0.26 },
      { x: -0.009, y: 0.051, z: 0.082, rz: 0.32 },
      { x: 0.009, y: 0.051, z: 0.082, rz: -0.32 },
      { x: 0.024, y: 0.048, z: 0.079, rz: 0.26 },
    ];
    for (const st of strokes) {
      const bar = new THREE.Mesh(mStrokeGeom, stripeDarkMat);
      bar.position.set(st.x, st.y, st.z);
      bar.rotation.z = st.rz;
      bar.rotation.x = -0.35;
      headGroup.add(bar);
    }
  }

  // Muzzle & peanut whisker pads
  const muzzleMat = isChonky ? creamOrBellyMat : stripeDarkMat;
  const padGeom = new THREE.SphereGeometry(isChonky ? 0.029 : 0.024, 12, 10);
  const muzzleL = new THREE.Mesh(padGeom, muzzleMat);
  muzzleL.scale.set(1.05, 0.85, 1.05);
  muzzleL.position.set(0.021, -0.022, headRadius * 0.86);
  const muzzleR = muzzleL.clone();
  muzzleR.position.x = -0.021;
  headGroup.add(muzzleL, muzzleR);

  // Bridge of nose
  const noseBridge = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.018, 0.028, 6, 10),
    coatMat
  );
  noseBridge.rotation.x = 1.05;
  noseBridge.position.set(0, 0.004, headRadius * 0.84);
  headGroup.add(noseBridge);

  // Cute triangular feline nose
  const noseMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.014, 0.014, 3),
    noseMat
  );
  noseMesh.rotation.x = Math.PI * 0.5;
  noseMesh.rotation.z = Math.PI;
  noseMesh.scale.set(1.25, 1.0, 0.85);
  noseMesh.position.set(0, -0.008, headRadius * 1.05);
  headGroup.add(noseMesh);

  // Articulated lower jaw / chin (opens for meow & bite-yank!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.032, headRadius * 0.58);
  headGroup.add(jawPivot);

  const chinMesh = new THREE.Mesh(
    new THREE.SphereGeometry(isChonky ? 0.024 : 0.020, 10, 10),
    creamOrBellyMat
  );
  chinMesh.scale.set(1.1, 0.65, 1.25);
  chinMesh.position.set(0, -0.004, 0.024);
  jawPivot.add(chinMesh);

  const mouthPink = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe36b7a })
  );
  mouthPink.scale.set(1.0, 0.4, 1.1);
  mouthPink.position.set(0, 0.004, 0.026);
  mouthPink.userData.noShadow = true;
  jawPivot.add(mouthPink);

  // --- Expressive Eyes ---
  function createEye(sideSign) {
    const eyeSocket = new THREE.Group();
    const ex = sideSign * (isChonky ? 0.038 : 0.034);
    const ey = 0.012;
    const ez = headRadius * 0.83;
    eyeSocket.position.set(ex, ey, ez);
    eyeSocket.rotation.y = sideSign * 0.28;
    eyeSocket.rotation.x = -0.06;

    // Dark eyeliner rim so eyes pop warmly
    const rim = new THREE.Mesh(
      new THREE.SphereGeometry(0.0225, 14, 12),
      pupilMat
    );
    rim.scale.set(1.04, 0.96, 0.55);
    rim.userData.noShadow = true;
    eyeSocket.add(rim);

    // Vivid glowing iris
    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(0.0205, 16, 14),
      eyeIrisMat
    );
    iris.scale.set(1.0, 0.94, 0.62);
    iris.position.z = 0.003;
    iris.userData.noShadow = true;
    eyeSocket.add(iris);

    // Vertical dark slit pupil (dilates wider during sprint/swipe/pounce!)
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 12, 12),
      pupilMat
    );
    pupil.scale.set(isChonky ? 0.36 : 0.28, 0.88, 0.35);
    pupil.position.set(0, 0, 0.0125);
    pupil.userData.noShadow = true;
    eyeSocket.add(pupil);

    // Primary + secondary white catchlights
    const catchMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.0048, 8, 8),
      catchlightMat
    );
    catchMain.position.set(0.0065, 0.0068, 0.0165);
    catchMain.userData.noShadow = true;
    eyeSocket.add(catchMain);

    const catchTiny = new THREE.Mesh(
      new THREE.SphereGeometry(0.0024, 6, 6),
      catchlightMat
    );
    catchTiny.position.set(-0.0055, -0.0055, 0.0162);
    catchTiny.userData.noShadow = true;
    eyeSocket.add(catchTiny);

    // Blinking upper eyelid
    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.023, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      coatMat
    );
    eyelid.rotation.x = -Math.PI * 0.48;
    eyelid.position.z = 0.002;
    eyelid.userData.noShadow = true;
    eyeSocket.add(eyelid);

    headGroup.add(eyeSocket);
    return { eyeSocket, pupil, eyelid };
  }

  const eyeL = createEye(1);
  const eyeR = createEye(-1);

  // --- Pointed Articulated Ears with Inner Triangles ---
  function createEar(sideSign) {
    const earPivot = new THREE.Group();
    const earH = isChonky ? 0.072 : 0.086; // Sleek builds have tall graceful pointed ears
    const earR = isChonky ? 0.038 : 0.036;
    earPivot.position.set(sideSign * 0.048, headRadius * 0.68, -0.006);
    earPivot.rotation.z = -sideSign * (isChonky ? 0.28 : 0.20);
    earPivot.rotation.x = 0.16;
    earPivot.rotation.y = sideSign * 0.22;

    const outerCone = new THREE.Mesh(
      new THREE.ConeGeometry(earR, earH, 4),
      coatMat
    );
    outerCone.rotation.y = Math.PI * 0.25;
    outerCone.scale.set(0.95, 1.0, 0.62);
    outerCone.position.set(0, earH * 0.44, 0);
    earPivot.add(outerCone);

    const innerTriangle = new THREE.Mesh(
      new THREE.ConeGeometry(earR * 0.64, earH * 0.74, 3),
      innerEarMat
    );
    innerTriangle.rotation.y = Math.PI;
    innerTriangle.scale.set(0.92, 1.0, 0.32);
    innerTriangle.position.set(0, earH * 0.40, 0.011);
    earPivot.add(innerTriangle);

    headGroup.add(earPivot);
    return {
      pivot: earPivot,
      baseRotX: earPivot.rotation.x,
      baseRotY: earPivot.rotation.y,
      baseRotZ: earPivot.rotation.z,
      sideSign,
    };
  }

  const earL = createEar(1);
  const earR = createEar(-1);

  // --- Delicate Whiskers (3 per cheek + brow whiskers) ---
  function createWhiskerCluster(sideSign) {
    const cluster = new THREE.Group();
    cluster.position.set(sideSign * 0.032, -0.020, headRadius * 0.88);
    const angles = [0.16, -0.02, -0.18];
    const whiskerLen = isChonky ? 0.095 : 0.088;
    const whiskerGeom = new THREE.CylinderGeometry(0.0007, 0.0016, whiskerLen, 5);

    for (let i = 0; i < angles.length; i++) {
      const w = new THREE.Mesh(whiskerGeom, whiskerMat);
      w.userData.noShadow = true;
      w.rotation.z = -sideSign * (Math.PI * 0.5 + angles[i]);
      w.rotation.y = -sideSign * (0.22 - i * 0.06);
      w.position.set(
        sideSign * whiskerLen * 0.46,
        angles[i] * 0.028,
        -0.006 * i
      );
      cluster.add(w);
    }
    headGroup.add(cluster);
    return cluster;
  }

  const whiskersL = createWhiskerCluster(1);
  const whiskersR = createWhiskerCluster(-1);

  // =========================================================================
  // 5. Four Articulated Legs + Rounded Paws (Exact Standing Ground = y:0.000)
  // =========================================================================
  function createLeg({ isFront, sideSign }) {
    const upperPivot = new THREE.Group();
    const xPos = sideSign * (isFront ? 0.066 : 0.072) * (isChonky ? 1.06 : 0.96);
    const yPos = isFront ? 0.015 : 0.020; // -> 0.220 (front) / 0.225 (hind) above ground
    const zPos = isFront ? 0.150 : -0.148;
    upperPivot.position.set(xPos, yPos, zPos);
    bodyGroup.add(upperPivot);

    if (!isFront) {
      // Sculpted feline thigh / haunch muscle
      const haunch = new THREE.Mesh(
        new THREE.SphereGeometry(isChonky ? 0.052 : 0.043, 12, 10),
        coatMat
      );
      haunch.scale.set(0.76, 1.25, 1.18);
      haunch.position.set(0, -0.032, 0.008);
      upperPivot.add(haunch);
    }

    const upperMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFront ? 0.027 : 0.030, 0.068, 7, 10),
      coatMat
    );
    upperMesh.position.set(0, -0.052, isFront ? 0.002 : 0.012);
    upperMesh.rotation.x = isFront ? 0.04 : -0.20;
    upperPivot.add(upperMesh);

    const lowerPivot = new THREE.Group();
    // Front: 0.220 - 0.105 = 0.115; Hind: 0.225 - 0.108 = 0.117
    lowerPivot.position.set(0, isFront ? -0.105 : -0.108, isFront ? 0.004 : 0.020);
    upperPivot.add(lowerPivot);

    // Optional socks on lower legs & paws
    const lowerMat = hasSocks ? creamOrBellyMat : coatMat;
    const lowerMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFront ? 0.022 : 0.023, 0.064, 7, 10),
      lowerMat
    );
    lowerMesh.position.set(0, -0.050, isFront ? 0.003 : -0.008);
    lowerMesh.rotation.x = isFront ? -0.05 : 0.16;
    lowerPivot.add(lowerMesh);

    // Rounded paw + 3 cute front toes; paw center at y = 0.017, half-height = 0.017 -> bottom = 0.000!
    const pawPivot = new THREE.Group();
    pawPivot.position.set(0, isFront ? -0.098 : -0.100, isFront ? 0.012 : -0.004);
    lowerPivot.add(pawPivot);

    const pawMat = hasSocks ? creamOrBellyMat : stripeDarkMat;
    const pawMain = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 12, 10),
      pawMat
    );
    pawMain.scale.set(isChonky ? 1.12 : 0.98, 0.68, 1.26);
    pawPivot.add(pawMain);

    const toeGeom = new THREE.SphereGeometry(0.0088, 8, 8);
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(toeGeom, pawMat);
      toe.scale.set(0.95, 0.78, 1.15);
      toe.position.set(t * 0.011, -0.004, 0.023 - Math.abs(t) * 0.003);
      pawPivot.add(toe);
    }

    return {
      upperPivot,
      lowerPivot,
      pawPivot,
      isFront,
      sideSign,
      basePos: upperPivot.position.clone(),
    };
  }

  const frontLeft = createLeg({ isFront: true, sideSign: 1 });
  const frontRight = createLeg({ isFront: true, sideSign: -1 });
  const backLeft = createLeg({ isFront: false, sideSign: 1 });
  const backRight = createLeg({ isFront: false, sideSign: -1 });

  // =========================================================================
  // 6. Five-Segment Articulated Swishing Tail
  // =========================================================================
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.052, -0.215);
  bodyGroup.add(tailBase);

  const tailSegments = [];
  let parentTailNode = tailBase;
  const segLen = 0.068;

  for (let i = 0; i < 5; i++) {
    const segPivot = new THREE.Group();
    segPivot.position.set(0, i === 0 ? 0 : segLen * 0.92, 0);
    parentTailNode.add(segPivot);

    const t = i / 4;
    const baseR = isChonky ? 0.027 : 0.020;
    const tipR = isChonky ? 0.019 : 0.011;
    const r0 = THREE.MathUtils.lerp(baseR, tipR, t);
    const r1 = THREE.MathUtils.lerp(baseR, tipR, Math.min(1, t + 0.25));

    // Ringed tail (alternating bands + light tip) vs solid tail with darker tip
    let segMat = coatMat;
    if (tailStyle === 'ringed') {
      if (i === 4) segMat = creamOrBellyMat;
      else if (i % 2 === 1) segMat = stripeDarkMat;
    } else if (i === 4) {
      segMat = stripeDarkMat;
    }

    const segMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry((r0 + r1) * 0.5, segLen * 0.72, 6, 10),
      segMat
    );
    segMesh.position.set(0, segLen * 0.46, 0);
    segPivot.add(segMesh);

    tailSegments.push(segPivot);
    parentTailNode = segPivot;
  }

  enableShadows(scaleGroup);

  // =========================================================================
  // 7. Expressive Animation State & `animate(state, dt, elapsed)`
  // =========================================================================
  const animInternal = {
    stridePhase: Math.random() * Math.PI * 2,
    blinkTimer: 1.8 + Math.random() * 2.5,
    blinkAmount: 0,
    earTwitchTimer: 1.4 + Math.random() * 2.8,
    earTwitchSide: 1,
    earTwitchPulse: 0,
    pupilDilate: 0,
    smoothSpeed: 0,
    smoothCrouch: 0,
  };

  root.setActiveIndicator = (visible) => {
    indicatorGroup.visible = Boolean(visible);
  };

  /**
   * Animates the cat rig for the current frame.
   * @param {object} state
   * @param {number} dt
   * @param {number} elapsed
   */
  root.animate = (state = {}, dt = 0.016, elapsed = 0) => {
    const clampedDt = Math.min(0.05, Math.max(0.0001, dt));
    const {
      speed = 0,
      verticalVelocity = 0,
      isGrounded = true,
      isSprinting = false,
      isCrouching = false,
      isActive = false,
      turnRate = 0,
      swipeProgress = 0, // 0 when inactive, (0..1] during swipe
      swipeSide = 1, // 1 = left paw, -1 = right paw
      yankProgress = 0, // (0..1] during bite & yank
      meowProgress = 0, // (0..1] during meow
      landingSquash = 0, // [0..1] landing cushion
    } = state;

    // 1. Active indicator ring visibility & gentle pulse
    indicatorGroup.visible = Boolean(isActive);
    if (isActive) {
      const pulse = 0.88 + Math.sin(elapsed * 3.8) * 0.08;
      ringDisc.scale.set(pulse, pulse, 1);
      ringMat.opacity = 0.62 + Math.sin(elapsed * 3.8) * 0.14;
      innerHaloMat.opacity = 0.34 + Math.cos(elapsed * 3.8) * 0.1;
    }

    // Smooth velocity & crouch transitions
    const lerpFast = 1 - Math.exp(-14 * clampedDt);
    const lerpMed = 1 - Math.exp(-9 * clampedDt);
    animInternal.smoothSpeed = THREE.MathUtils.lerp(
      animInternal.smoothSpeed,
      speed,
      lerpFast
    );
    animInternal.smoothCrouch = THREE.MathUtils.lerp(
      animInternal.smoothCrouch,
      isCrouching ? 1 : 0,
      lerpFast
    );

    const sSpeed = animInternal.smoothSpeed;
    const moveFactor = THREE.MathUtils.clamp(sSpeed / 5.2, 0, 1.6);
    const gallopBlend = isSprinting
      ? THREE.MathUtils.clamp((sSpeed - 4.2) / 3.2, 0, 1)
      : 0;

    // Advance stride phase proportionally to travel speed
    if (isGrounded && sSpeed > 0.08) {
      const freq = isSprinting ? 2.55 : 2.95;
      animInternal.stridePhase += clampedDt * (3.2 + sSpeed * freq);
    }

    // 2. Idle Blinking & Random Ear Twitches
    animInternal.blinkTimer -= clampedDt;
    if (animInternal.blinkTimer <= 0) {
      animInternal.blinkTimer = 2.4 + Math.random() * 3.6;
      animInternal.blinkAmount = 1.0;
    }
    if (animInternal.blinkAmount > 0) {
      animInternal.blinkAmount = Math.max(0, animInternal.blinkAmount - clampedDt * 8.5);
    }
    const blinkClose = Math.sin(animInternal.blinkAmount * Math.PI);
    const lidRotX = THREE.MathUtils.lerp(-Math.PI * 0.48, 0.08, blinkClose);
    eyeL.eyelid.rotation.x = lidRotX;
    eyeR.eyelid.rotation.x = lidRotX;

    animInternal.earTwitchTimer -= clampedDt;
    if (animInternal.earTwitchTimer <= 0) {
      animInternal.earTwitchTimer = 1.8 + Math.random() * 3.8;
      animInternal.earTwitchSide = Math.random() < 0.5 ? 1 : -1;
      animInternal.earTwitchPulse = 1.0;
    }
    if (animInternal.earTwitchPulse > 0) {
      animInternal.earTwitchPulse = Math.max(
        0,
        animInternal.earTwitchPulse - clampedDt * 6.5
      );
    }

    // Pupil dilation during zoomies, swipe, pounce, or yank!
    const excited =
      gallopBlend > 0.25 ||
      swipeProgress > 0 ||
      isCrouching ||
      yankProgress > 0
        ? 1.0
        : 0.0;
    animInternal.pupilDilate = THREE.MathUtils.lerp(
      animInternal.pupilDilate,
      excited,
      lerpMed
    );
    const baseSlit = isChonky ? 0.36 : 0.27;
    const slitWidth = THREE.MathUtils.lerp(baseSlit, 0.72, animInternal.pupilDilate);
    eyeL.pupil.scale.x = slitWidth;
    eyeR.pupil.scale.x = slitWidth;

    // 3. Body Posture: Breathing, Bobbing, Gallop Rock, Airborne Arch, Crouch Butt-Wiggle
    const phase = animInternal.stridePhase;
    const breathe = Math.sin(elapsed * 2.7) * 0.018;
    torsoGroup.scale.set(
      1 + breathe * 0.8,
      1 + breathe * 0.9 - landingSquash * 0.12,
      1 + gallopBlend * 0.05 + landingSquash * 0.06
    );

    let bodyY = 0.205;
    let bodyPitch = 0;
    let bodyRoll = THREE.MathUtils.clamp(-turnRate * 0.045, -0.18, 0.18);
    let bodyYawOffset = 0;
    let bodyZOffset = 0;

    const crouch = animInternal.smoothCrouch;
    if (!isGrounded) {
      // Airborne pose: stretched upward when rising, arched/landing reach when falling
      const vyNorm = THREE.MathUtils.clamp(verticalVelocity / 5.5, -1, 1);
      bodyPitch = -vyNorm * 0.34;
      bodyY = 0.215;
    } else {
      // Grounded bob (trot 2x per cycle vs gallop 1x big bound)
      const trotBob = Math.abs(Math.sin(phase)) * 0.016 * Math.min(1, moveFactor);
      const gallopBob = Math.sin(phase) * 0.026 * gallopBlend;
      bodyY =
        0.205 +
        THREE.MathUtils.lerp(trotBob, gallopBob, gallopBlend) -
        crouch * 0.068 -
        landingSquash * 0.045;

      // Spine pitch rock in sprint gallop + crouch butt-high pounce tilt
      bodyPitch =
        Math.cos(phase) * 0.11 * gallopBlend +
        crouch * 0.13 +
        landingSquash * 0.06;

      // Adorable pounce butt-wiggle when crouching!
      if (crouch > 0.15) {
        const wiggle = Math.sin(elapsed * 28.0) * 0.085 * crouch;
        bodyRoll += wiggle;
        bodyYawOffset += wiggle * 0.55;
      }
    }

    // Bite & Yank tug motion
    if (yankProgress > 0) {
      const tugWave = Math.sin(yankProgress * Math.PI * 2.5);
      bodyZOffset -= Math.abs(Math.sin(yankProgress * Math.PI)) * 0.045;
      bodyPitch += 0.14 * Math.sin(yankProgress * Math.PI);
      bodyYawOffset += tugWave * 0.08;
    }

    // Swipe upper-body windup & twist
    if (swipeProgress > 0) {
      const slashCurve = Math.sin(swipeProgress * Math.PI);
      bodyYawOffset -= swipeSide * slashCurve * 0.18;
      bodyPitch -= slashCurve * 0.08;
    }

    bodyGroup.position.set(0, bodyY, bodyZOffset);
    bodyGroup.rotation.set(bodyPitch, bodyYawOffset, bodyRoll);

    // 4. Head, Ears, & Jaw Expressiveness
    let headPitch = -bodyPitch * 0.55 + Math.sin(elapsed * 1.5) * 0.025;
    let headYaw = Math.sin(elapsed * 0.95) * 0.04 * (1 - Math.min(1, moveFactor));
    let headRoll = -bodyRoll * 0.4;
    let jawOpen = 0;

    // Sprint forward focus
    headPitch -= gallopBlend * 0.08;

    // Cute Meow head tilt + two-part "mew!" jaw movement
    if (meowProgress > 0) {
      const meowEnv = Math.sin(meowProgress * Math.PI);
      headRoll += 0.28 * meowEnv * meowHeadTiltSign;
      headPitch -= 0.10 * meowEnv;
      jawOpen = Math.max(
        jawOpen,
        0.38 * meowEnv * (0.65 + 0.35 * Math.sin(meowProgress * Math.PI * 3))
      );
    }

    // Yank bite jaw grip
    if (yankProgress > 0) {
      jawOpen = Math.max(jawOpen, 0.32 * Math.sin(yankProgress * Math.PI));
      headRoll += Math.sin(yankProgress * Math.PI * 4) * 0.12;
    }

    headGroup.rotation.set(headPitch, headYaw, headRoll);
    jawPivot.rotation.x = jawOpen;

    // Ears: alert idle + random ear twitch + flattened airplane zoomies ears!
    const flatten = THREE.MathUtils.clamp(
      gallopBlend * 0.95 + crouch * 0.55 + (yankProgress > 0 ? 0.45 : 0),
      0,
      1
    );
    for (const ear of [earL, earR]) {
      const twitch =
        ear.sideSign === animInternal.earTwitchSide
          ? Math.sin(animInternal.earTwitchPulse * Math.PI * 2) *
            0.28 *
            animInternal.earTwitchPulse
          : 0;
      const meowPerk = meowProgress > 0 ? Math.sin(meowProgress * Math.PI) * 0.12 : 0;
      ear.pivot.rotation.x = ear.baseRotX - flatten * 0.52 + meowPerk;
      ear.pivot.rotation.z =
        ear.baseRotZ - ear.sideSign * (flatten * 0.62 + twitch);
      ear.pivot.rotation.y = ear.baseRotY - ear.sideSign * flatten * 0.28;
    }

    // Subtle whisker flare when excited
    const whiskerFlare = animInternal.pupilDilate * 0.12;
    whiskersL.rotation.y = whiskerFlare;
    whiskersR.rotation.y = -whiskerFlare;

    // 5. Four Articulated Legs + Paw Swipe + Airborne + Crouch Compensation
    const legs = [
      { leg: frontLeft, trotOffset: 0, gallopOffset: 0.0 },
      { leg: frontRight, trotOffset: Math.PI, gallopOffset: 0.55 },
      { leg: backLeft, trotOffset: Math.PI, gallopOffset: Math.PI + 0.25 },
      { leg: backRight, trotOffset: 0, gallopOffset: Math.PI + 0.75 },
    ];

    const crouchBend = crouch * 0.52 + landingSquash * 0.28;

    for (const item of legs) {
      const { leg, trotOffset, gallopOffset } = item;
      let upperX = 0;
      let upperZ = 0;
      let lowerX = 0;
      let pawX = 0;

      if (!isGrounded) {
        // Airborne pose:
        // Rising (vy > 0): front paws stretched forward & up, hind legs pushing back!
        // Falling (vy < 0): front paws tucked then reaching down to land, hind legs tucked!
        const vyNorm = THREE.MathUtils.clamp(verticalVelocity / 5.0, -1, 1);
        if (leg.isFront) {
          if (vyNorm >= 0) {
            upperX = -0.78 * vyNorm - 0.25;
            lowerX = 0.22 * (1 - vyNorm);
          } else {
            const fallAmt = -vyNorm;
            upperX = THREE.MathUtils.lerp(-0.35, -0.58, fallAmt);
            lowerX = THREE.MathUtils.lerp(0.65, 0.18, fallAmt);
          }
        } else {
          if (vyNorm >= 0) {
            upperX = 0.72 * vyNorm + 0.18;
            lowerX = 0.25;
          } else {
            const fallAmt = -vyNorm;
            upperX = THREE.MathUtils.lerp(0.15, -0.32, fallAmt);
            lowerX = THREE.MathUtils.lerp(0.75, 0.42, fallAmt);
          }
        }
      } else {
        // Grounded walk/trot blended smoothly into sprint rotary gallop
        const pTrot = phase + trotOffset;
        const pGallop = phase + gallopOffset;

        const ampTrot = 0.52 * Math.min(1, moveFactor);
        const ampGallop = 0.86 * Math.min(1.25, moveFactor);

        const swingTrot = -Math.sin(pTrot) * ampTrot;
        const liftTrot = Math.max(0, Math.cos(pTrot)) * 0.58 * Math.min(1, moveFactor);

        const swingGallop = -Math.sin(pGallop) * ampGallop;
        const liftGallop = Math.max(0, Math.cos(pGallop)) * 0.72;

        upperX = THREE.MathUtils.lerp(swingTrot, swingGallop, gallopBlend);
        lowerX = THREE.MathUtils.lerp(liftTrot, liftGallop, gallopBlend);

        // Inverse-bend crouch so paws stay planted on the ground when crouching!
        if (crouchBend > 0.001) {
          upperX += leg.isFront ? -crouchBend * 0.75 : -crouchBend * 0.65;
          lowerX += crouchBend * 1.45;
        }

        pawX = -(upperX + lowerX) * 0.55;
      }

      // Subtle scapula shift on front legs
      if (leg.isFront) {
        const scap = leg.sideSign > 0 ? scapulaL : scapulaR;
        scap.position.y = 0.058 + Math.max(0, -upperX) * 0.018;
      }

      // Override active front paw during Paw Swipe!
      if (swipeProgress > 0 && leg.isFront && leg.sideSign === swipeSide) {
        // Wind up (0..0.28), fast slash across (0.28..0.72), recover (0.72..1.0)
        const s = swipeProgress;
        const liftEnv = Math.sin(Math.min(1, s * 1.15) * Math.PI);
        const sweepAngle = Math.cos(s * Math.PI) * 0.85;
        upperX = -1.32 * liftEnv;
        upperZ = leg.sideSign * sweepAngle * 0.78;
        lowerX = -0.25 * liftEnv;
        pawX = 0.35 * liftEnv;
      }

      leg.upperPivot.rotation.set(upperX, 0, upperZ);
      leg.lowerPivot.rotation.set(lowerX, 0, 0);
      leg.pawPivot.rotation.set(pawX, 0, 0);
    }

    // 6. Animated Paw Swipe Slash Arc VFX
    if (swipeProgress > 0.05 && swipeProgress < 0.96) {
      swipeArcGroup.visible = true;
      const t = (swipeProgress - 0.05) / 0.91;
      const alpha = Math.sin(t * Math.PI);
      slashMat.opacity = alpha * 0.88;
      slashCoreMat.opacity = alpha * 0.62;

      // Sweep slash arc across the front of the cat matching the swiping paw
      swipeArcGroup.rotation.y = swipeSide * THREE.MathUtils.lerp(0.68, -0.78, t);
      swipeArcGroup.rotation.z = swipeSide * 0.14;
      const arcScale = 0.78 + t * 0.42;
      swipeArcGroup.scale.set(arcScale, 1, arcScale * (swipeSide > 0 ? 1 : -1));
    } else {
      swipeArcGroup.visible = false;
    }

    // 7. Five-Segment Articulated Swishing Tail
    // Upright happy curve when strolling/idle, sleek horizontal balance stream in sprint/jump!
    const streamBlend = !isGrounded ? 0.9 : gallopBlend * 0.82;
    const basePitch = THREE.MathUtils.lerp(-0.55, -1.32, streamBlend);
    tailBase.rotation.x = basePitch;

    const swishFreq = crouch > 0.2 ? 9.5 : 2.3 + moveFactor * 1.9;
    const swishAmp = crouch > 0.2 ? 0.24 : 0.16 + (1 - streamBlend) * 0.09;

    for (let i = 0; i < tailSegments.length; i++) {
      const seg = tailSegments[i];
      const lag = i * 0.58;
      const waveZ = Math.sin(elapsed * swishFreq - lag) * swishAmp * (0.55 + i * 0.16);
      // Question-mark tip curl when idle/prowling
      const questionCurl =
        (i >= 2 ? 0.22 : -0.10) * (1 - streamBlend) +
        Math.cos(elapsed * 1.9 - lag) * 0.04;
      seg.rotation.z = waveZ;
      seg.rotation.x = questionCurl;
    }
  };

  // Initialize neutral rest pose immediately
  root.animate({ isActive: false, isGrounded: true, speed: 0 }, 0.016, 0);

  return root;
}
