import * as THREE from 'three';
import { ROOM } from '../core/constants.js';
import {
  createCinderblockTextures,
  createConcreteFloorTextures,
  createWoodTexture,
  createRugTextures,
  createPosterTexture,
  createCardboardTexture,
  createCatCondoTextures,
  createStarryTwilightTexture,
} from './textures.js';

function createSoftDotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 250, 238, 1)');
  g.addColorStop(0.4, 'rgba(255, 244, 222, 0.55)');
  g.addColorStop(1, 'rgba(255, 244, 222, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeamGradientTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(185, 218, 255, 0.55)');
  vGrad.addColorStop(0.45, 'rgba(165, 205, 255, 0.24)');
  vGrad.addColorStop(1, 'rgba(150, 195, 255, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Feather left/right edges so volumetric beam has soft edges
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.22, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.78, 'rgba(255,255,255,1)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorSpillTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(256, 128, 8, 256, 128, 235);
  g.addColorStop(0, 'rgba(255, 214, 122, 0.72)');
  g.addColorStop(0.35, 'rgba(255, 182, 72, 0.34)');
  g.addColorStop(1, 'rgba(255, 165, 48, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWallSegmentMesh(w, h, d, repeatX, repeatY) {
  const { map, bumpMap } = createCinderblockTextures([repeatX, repeatY]);
  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.022,
    roughness: 0.84,
    metalness: 0.03,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/**
 * Builds the entire cozy-underground basement architectural shell, egress window,
 * wooden staircase + upstairs door, center lounge (rug, untouched cat condo, cardboard box, toys),
 * cat stepping-stones, framed posters, ceiling utilities, dust motes, and lighting.
 */
export function buildBasementRoom(registry) {
  const { scene } = registry;
  const root = new THREE.Group();
  root.name = 'BasementRoomShell';
  scene.add(root);

  const W = ROOM.width; // 14.0
  const D = ROOM.depth; // 11.0
  const H = ROOM.height; // 3.6
  const halfW = ROOM.halfW; // 7.0
  const halfD = ROOM.halfD; // 5.5
  const wallT = ROOM.wallThickness; // 0.3
  const innerX = halfW - wallT * 0.5; // 6.85
  const innerZ = halfD - wallT * 0.5; // 5.35

  // Subtle cozy background tint in case sky/clear color shows anywhere
  if (!scene.background) {
    scene.background = new THREE.Color(0x161920);
  }

  // =========================================================================
  // 1. SEALED CONCRETE FLOOR & 4 PERIMETER WALL COLLIDERS + MESHES
  // =========================================================================
  const floorTex = createConcreteFloorTextures([4.5, 3.6]);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.014,
    roughness: 0.72,
    metalness: 0.05,
  });
  const floorThickness = 0.4;
  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(W + wallT * 2, floorThickness, D + wallT * 2),
    floorMat
  );
  floorMesh.receiveShadow = true;
  floorMesh.castShadow = false;

  registry.addStaticBox({
    size: [W + wallT * 2, floorThickness, D + wallT * 2],
    pos: [0, -floorThickness * 0.5, 0],
    mesh: floorMesh,
    material: registry.materials.floor,
    tag: 'floor',
  });

  // Physics perimeter colliders (centered at x = ±7.0, z = ±5.5 so inner faces sit at ±6.85, ±5.35)
  const colliderH = H + 0.8;
  registry.addStaticBox({
    size: [W + wallT * 2, colliderH, wallT],
    pos: [0, colliderH * 0.5, -halfD],
    material: registry.materials.floor,
    tag: 'wall_north',
  });
  registry.addStaticBox({
    size: [W + wallT * 2, colliderH, wallT],
    pos: [0, colliderH * 0.5, halfD],
    material: registry.materials.floor,
    tag: 'wall_south',
  });
  registry.addStaticBox({
    size: [wallT, colliderH, D + wallT * 2],
    pos: [-halfW, colliderH * 0.5, 0],
    material: registry.materials.floor,
    tag: 'wall_west',
  });
  registry.addStaticBox({
    size: [wallT, colliderH, D + wallT * 2],
    pos: [halfW, colliderH * 0.5, 0],
    material: registry.materials.floor,
    tag: 'wall_east',
  });
  // High safety ceiling collider so launched props stay inside
  registry.addStaticBox({
    size: [W + wallT * 2, 0.3, D + wallT * 2],
    pos: [0, H + 0.75, 0],
    material: registry.materials.floor,
    tag: 'ceiling',
  });

  // South, West, East full cinderblock wall meshes
  const southWallMesh = makeWallSegmentMesh(W + wallT, H, wallT, 7.0, 2.25);
  southWallMesh.position.set(0, H * 0.5, halfD);
  root.add(southWallMesh);

  const westWallMesh = makeWallSegmentMesh(wallT, H, D, 5.5, 2.25);
  westWallMesh.position.set(-halfW, H * 0.5, 0);
  root.add(westWallMesh);

  const eastWallMesh = makeWallSegmentMesh(wallT, H, D, 5.5, 2.25);
  eastWallMesh.position.set(halfW, H * 0.5, 0);
  root.add(eastWallMesh);

  // North wall built around recessed Egress Hopper Window opening:
  // Window opening at x in [-5.68, -4.32] (center -5.0, width 1.36), y in [2.38, 3.12] (center 2.75, height 0.74)
  const winX = -5.0;
  const winY = 2.75;
  const winW = 1.36;
  const winH = 0.74;
  const winLeft = winX - winW * 0.5; // -5.68
  const winRight = winX + winW * 0.5; // -4.32
  const winBot = winY - winH * 0.5; // 2.38
  const winTop = winY + winH * 0.5; // 3.12
  const nLeftEdge = -halfW - wallT * 0.5; // -7.15
  const nRightEdge = halfW + wallT * 0.5; // +7.15

  // 1) North-West pier (nLeftEdge .. winLeft)
  const nwPierW = winLeft - nLeftEdge;
  const nwPier = makeWallSegmentMesh(nwPierW, H, wallT, nwPierW * 0.48, 2.25);
  nwPier.position.set(nLeftEdge + nwPierW * 0.5, H * 0.5, -halfD);
  root.add(nwPier);

  // 2) North-East main span (winRight .. nRightEdge)
  const neSpanW = nRightEdge - winRight;
  const neSpan = makeWallSegmentMesh(neSpanW, H, wallT, neSpanW * 0.48, 2.25);
  neSpan.position.set(winRight + neSpanW * 0.5, H * 0.5, -halfD);
  root.add(neSpan);

  // 3) Below window sill (y: 0 .. winBot)
  const nUnder = makeWallSegmentMesh(winW, winBot, wallT, winW * 0.48, (winBot / H) * 2.25);
  nUnder.position.set(winX, winBot * 0.5, -halfD);
  root.add(nUnder);

  // 4) Lintel above window (y: winTop .. H)
  const lintelH = H - winTop;
  const nLintel = makeWallSegmentMesh(winW, lintelH, wallT, winW * 0.48, (lintelH / H) * 2.25);
  nLintel.position.set(winX, winTop + lintelH * 0.5, -halfD);
  root.add(nLintel);

  // Concrete Perimeter Baseboard / Foundation Curb Trim
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0x837f78,
    roughness: 0.78,
    metalness: 0.04,
  });
  const trimH = 0.13;
  const trimD = 0.035;
  const baseboards = [
    { size: [innerX * 2, trimH, trimD], pos: [0, trimH * 0.5, -innerZ + trimD * 0.5] },
    { size: [innerX * 2, trimH, trimD], pos: [0, trimH * 0.5, innerZ - trimD * 0.5] },
    { size: [trimD, trimH, innerZ * 2], pos: [-innerX + trimD * 0.5, trimH * 0.5, 0] },
    { size: [trimD, trimH, innerZ * 2], pos: [innerX - trimD * 0.5, trimH * 0.5, 0] },
  ];
  for (const b of baseboards) {
    const bm = new THREE.Mesh(new THREE.BoxGeometry(...b.size), baseboardMat);
    bm.position.set(...b.pos);
    bm.receiveShadow = true;
    root.add(bm);
  }

  // =========================================================================
  // 2. CEILING SUBFLOOR, EXPOSED DARK-WOOD JOISTS, DUCTWORK & COPPER/PVC PIPES
  // =========================================================================
  const joistTex = createWoodTexture('dark_joist', [5, 1]);
  const joistMat = new THREE.MeshStandardMaterial({
    map: joistTex.map,
    bumpMap: joistTex.bumpMap,
    bumpScale: 0.015,
    roughness: 0.82,
    metalness: 0.04,
  });
  const subfloorMat = new THREE.MeshStandardMaterial({
    color: 0x3b291c,
    roughness: 0.9,
    metalness: 0.02,
  });

  // Leave stairwell ceiling opening over x in [4.76, 6.85], z in [-1.35, 0.02] so upstairs door stands full height!
  const wellMinX = 4.76;
  const wellMinZ = -1.35;
  const wellMaxZ = 0.02;

  // Main West/Center ceiling deck (x: -innerX .. wellMinX, full Z)
  const mainDeckW = wellMinX - -innerX;
  const mainDeck = new THREE.Mesh(
    new THREE.BoxGeometry(mainDeckW, 0.08, innerZ * 2),
    subfloorMat
  );
  mainDeck.position.set(-innerX + mainDeckW * 0.5, H + 0.04, 0);
  root.add(mainDeck);

  // North of stairwell ceiling deck (x: wellMinX .. innerX, z: -innerZ .. wellMinZ)
  const eastDeckW = innerX - wellMinX;
  const northEastDeckD = wellMinZ - -innerZ;
  const neDeck = new THREE.Mesh(
    new THREE.BoxGeometry(eastDeckW, 0.08, northEastDeckD),
    subfloorMat
  );
  neDeck.position.set(wellMinX + eastDeckW * 0.5, H + 0.04, -innerZ + northEastDeckD * 0.5);
  root.add(neDeck);

  // South of stairwell ceiling deck (x: wellMinX .. innerX, z: wellMaxZ .. innerZ)
  const southEastDeckD = innerZ - wellMaxZ;
  const seDeck = new THREE.Mesh(
    new THREE.BoxGeometry(eastDeckW, 0.08, southEastDeckD),
    subfloorMat
  );
  seDeck.position.set(wellMinX + eastDeckW * 0.5, H + 0.04, wellMaxZ + southEastDeckD * 0.5);
  root.add(seDeck);

  // Stairwell upper shaft enclosure (y: 3.6 .. 4.25) so looking up into stairwell shows warm drywall/trim
  const shaftWallMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.85,
  });
  const shaftH = 0.68;
  const shaftCap = new THREE.Mesh(
    new THREE.BoxGeometry(eastDeckW + 0.2, 0.08, wellMaxZ - wellMinZ + 0.2),
    shaftWallMat
  );
  shaftCap.position.set(wellMinX + eastDeckW * 0.5, H + shaftH, (wellMinZ + wellMaxZ) * 0.5);
  root.add(shaftCap);

  const shaftSides = [
    { size: [0.08, shaftH, wellMaxZ - wellMinZ], pos: [wellMinX, H + shaftH * 0.5, (wellMinZ + wellMaxZ) * 0.5] },
    { size: [eastDeckW, shaftH, 0.08], pos: [wellMinX + eastDeckW * 0.5, H + shaftH * 0.5, wellMinZ] },
    { size: [eastDeckW, shaftH, 0.08], pos: [wellMinX + eastDeckW * 0.5, H + shaftH * 0.5, wellMaxZ] },
    { size: [0.08, shaftH, wellMaxZ - wellMinZ + 0.16], pos: [innerX + 0.02, H + shaftH * 0.5, (wellMinZ + wellMaxZ) * 0.5] },
  ];
  for (const s of shaftSides) {
    const sm = new THREE.Mesh(new THREE.BoxGeometry(...s.size), shaftWallMat);
    sm.position.set(...s.pos);
    root.add(sm);
  }

  // Exposed Dark-Wood Ceiling Joists at y = 3.51
  for (let z = -4.85; z <= 4.95; z += 0.98) {
    const inWellZ = z > wellMinZ - 0.06 && z < wellMaxZ + 0.06;
    const jSpan = inWellZ ? wellMinX - -innerX : innerX * 2;
    const jCenterX = inWellZ ? -innerX + jSpan * 0.5 : 0;
    const joist = new THREE.Mesh(new THREE.BoxGeometry(jSpan, 0.18, 0.075), joistMat);
    joist.position.set(jCenterX, 3.51, z);
    joist.receiveShadow = true;
    root.add(joist);
  }
  // Stairwell trimmer beam along x = wellMinX
  const trimmer = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.2, wellMaxZ - wellMinZ + 0.16),
    joistMat
  );
  trimmer.position.set(wellMinX, 3.50, (wellMinZ + wellMaxZ) * 0.5);
  root.add(trimmer);

  // Galvanized HVAC Sheet-Metal Air Duct running North-South at x = -1.65, y = 3.38
  const ductMat = new THREE.MeshStandardMaterial({
    color: 0xa2abb5,
    roughness: 0.36,
    metalness: 0.62,
  });
  const ductFlangeMat = new THREE.MeshStandardMaterial({
    color: 0x7f8892,
    roughness: 0.42,
    metalness: 0.68,
  });
  const ductGroup = new THREE.Group();
  const mainDuct = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, innerZ * 1.92), ductMat);
  mainDuct.position.set(-1.65, 3.36, 0);
  ductGroup.add(mainDuct);

  for (let dz = -4.4; dz <= 4.4; dz += 1.76) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.23, 0.035), ductFlangeMat);
    collar.position.set(-1.65, 3.36, dz);
    ductGroup.add(collar);
  }
  // Branch Takeoff toward East side
  const branchDuct = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.15, 0.26), ductMat);
  branchDuct.position.set(0.75, 3.38, 2.35);
  ductGroup.add(branchDuct);
  root.add(ductGroup);

  // Twin Copper Supply Pipes + White PVC Drain Pipe near y = 3.42
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc87343,
    roughness: 0.28,
    metalness: 0.76,
  });
  const pvcMat = new THREE.MeshStandardMaterial({
    color: 0xefece4,
    roughness: 0.35,
    metalness: 0.04,
  });

  for (const [offsetZ, r] of [
    [-4.35, 0.022],
    [-4.24, 0.022],
  ]) {
    const cPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, innerX * 1.94, 12),
      copperMat
    );
    cPipe.rotation.z = Math.PI * 0.5;
    cPipe.position.set(0, 3.39, offsetZ);
    root.add(cPipe);
  }

  // PVC Horizontal Run along West ceiling + Corner Vertical Stack at (-6.68, z = -5.12)
  const pvcHoriz = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, innerZ * 1.94, 14),
    pvcMat
  );
  pvcHoriz.rotation.x = Math.PI * 0.5;
  pvcHoriz.position.set(-6.55, 3.38, 0);
  root.add(pvcHoriz);

  const pvcStack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, H, 14),
    pvcMat
  );
  pvcStack.position.set(-6.68, H * 0.5, -5.16);
  root.add(pvcStack);

  // Cleanout hub collars on PVC stack
  for (const cy of [0.55, 1.85, 3.25]) {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.08, 14), pvcMat);
    hub.position.set(-6.68, cy, -5.16);
    root.add(hub);
  }

  // =========================================================================
  // 3. HIGH BASEMENT EGRESS HOPPER WINDOW (x = -5.0, y = 2.75, z = -5.45)
  // =========================================================================
  const windowGroup = new THREE.Group();
  windowGroup.position.set(winX, winY, -5.45);

  const wellConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x9b958b,
    roughness: 0.85,
  });
  // Recessed concrete window box cheeks, lintel & sill
  const wellDepth = 0.36;
  const wellPanels = [
    { size: [winW, 0.05, wellDepth], pos: [0, -winH * 0.5 + 0.025, -0.04] },
    { size: [winW, 0.05, wellDepth], pos: [0, winH * 0.5 - 0.025, -0.04] },
    { size: [0.05, winH, wellDepth], pos: [-winW * 0.5 + 0.025, 0, -0.04] },
    { size: [0.05, winH, wellDepth], pos: [winW * 0.5 - 0.025, 0, -0.04] },
  ];
  for (const p of wellPanels) {
    const pm = new THREE.Mesh(new THREE.BoxGeometry(...p.size), wellConcreteMat);
    pm.position.set(...p.pos);
    windowGroup.add(pm);
  }

  // Starry twilight skybox diorama plane behind the window
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(winW + 0.16, winH + 0.16),
    new THREE.MeshBasicMaterial({ map: createStarryTwilightTexture() })
  );
  skyPlane.position.set(0, 0, -0.22);
  windowGroup.add(skyPlane);

  // Dark steel outer hopper frame
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x2c323a,
    roughness: 0.45,
    metalness: 0.55,
  });
  const frameBars = [
    { size: [winW + 0.06, 0.045, 0.06], pos: [0, winH * 0.5, 0.11] },
    { size: [winW + 0.08, 0.05, 0.09], pos: [0, -winH * 0.5, 0.12] },
    { size: [0.045, winH, 0.06], pos: [-winW * 0.5, 0, 0.11] },
    { size: [0.045, winH, 0.06], pos: [winW * 0.5, 0, 0.11] },
  ];
  for (const fb of frameBars) {
    const fbm = new THREE.Mesh(new THREE.BoxGeometry(...fb.size), steelFrameMat);
    fbm.position.set(...fb.pos);
    windowGroup.add(fbm);
  }

  // Tilted inward frosted hopper sash (hinged along bottom)
  const sashPivot = new THREE.Group();
  sashPivot.position.set(0, -winH * 0.5 + 0.03, 0.11);
  sashPivot.rotation.x = 0.24; // Tilted slightly open into the basement!

  const sashH = winH - 0.06;
  const sashW = winW - 0.06;
  const frostedGlassMat = new THREE.MeshStandardMaterial({
    color: 0xcbe2ff,
    emissive: 0x5c8fd6,
    emissiveIntensity: 0.34,
    roughness: 0.26,
    metalness: 0.08,
    transparent: true,
    opacity: 0.48,
  });
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(sashW, sashH), frostedGlassMat);
  glassPane.position.set(0, sashH * 0.5, 0);
  sashPivot.add(glassPane);

  // Sash perimeter & 2 vertical mullions (3 frosted panes)
  const sashBars = [
    { size: [sashW, 0.032, 0.03], pos: [0, sashH, 0] },
    { size: [sashW, 0.032, 0.03], pos: [0, 0.016, 0] },
    { size: [0.032, sashH, 0.03], pos: [-sashW * 0.5, sashH * 0.5, 0] },
    { size: [0.032, sashH, 0.03], pos: [sashW * 0.5, sashH * 0.5, 0] },
    { size: [0.024, sashH, 0.026], pos: [-sashW / 6, sashH * 0.5, 0] },
    { size: [0.024, sashH, 0.026], pos: [sashW / 6, sashH * 0.5, 0] },
  ];
  for (const sb of sashBars) {
    const sbm = new THREE.Mesh(new THREE.BoxGeometry(...sb.size), steelFrameMat);
    sbm.position.set(...sb.pos);
    sashPivot.add(sbm);
  }
  // Top cam-latch handle
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.05), steelFrameMat);
  latch.position.set(0, sashH + 0.01, 0.025);
  sashPivot.add(latch);

  windowGroup.add(sashPivot);
  root.add(windowGroup);

  // Translucent Cool Blue-Silver Moonbeam Volumetric Shaft
  const beamTex = createBeamGradientTexture();
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const moonShaftGroup = new THREE.Group();
  moonShaftGroup.position.set(winX, winY - 0.02, -5.3);
  // Two crossed soft-feathered volumetric planes slanting down-southeast into the basement
  for (const rotZ of [0, Math.PI * 0.38]) {
    const beamGeo = new THREE.PlaneGeometry(1.55, 3.7);
    beamGeo.translate(0, -1.85, 0);
    const beamPlane = new THREE.Mesh(beamGeo, beamMat);
    beamPlane.rotation.x = 0.68;
    beamPlane.rotation.z = -0.14;
    beamPlane.rotateY(rotZ);
    moonShaftGroup.add(beamPlane);
  }
  root.add(moonShaftGroup);

  // =========================================================================
  // 4. WOODEN BASEMENT STAIRCASE & UPSTAIRS DOOR (East/NE: x = 5.45, z = -3.9 -> -0.5, y = 2.25)
  // =========================================================================
  const stairGroup = new THREE.Group();
  stairGroup.name = 'WoodenStaircase';
  root.add(stairGroup);

  const stairOakTex = createWoodTexture('stair_oak', [2, 1]);
  const treadMat = new THREE.MeshStandardMaterial({
    map: stairOakTex.map,
    bumpMap: stairOakTex.bumpMap,
    bumpScale: 0.012,
    roughness: 0.56,
    metalness: 0.04,
  });
  const riserMat = new THREE.MeshStandardMaterial({
    color: 0xd8ccb8,
    roughness: 0.78,
  });
  const stringerMat = new THREE.MeshStandardMaterial({
    map: stairOakTex.map,
    color: 0xc79a6b,
    roughness: 0.68,
  });

  const stairCenterX = 5.45;
  const treadWidth = 1.32;
  const numSteps = 9;
  const stepRise = 0.225; // 9 steps -> 2.025m, 10th rise = landing at 2.25m
  const stepRun = 0.34;
  const firstStepZ = -3.9;

  for (let i = 0; i < numSteps; i++) {
    const topY = (i + 1) * stepRise;
    const stepZ = firstStepZ + i * stepRun;

    // Physics collider: flat horizontal climbable box with slight Z overlap so paws & toy balls never snag
    registry.addStaticBox({
      size: [treadWidth, stepRise, stepRun + 0.04],
      pos: [stairCenterX, topY - stepRise * 0.5, stepZ],
      material: registry.materials.wood,
      climbable: true,
      tag: 'stair',
    });

    // Visual oak bullnose tread
    const treadMesh = new THREE.Mesh(
      new THREE.BoxGeometry(treadWidth + 0.04, 0.052, stepRun + 0.035),
      treadMat
    );
    treadMesh.position.set(stairCenterX, topY - 0.026, stepZ);
    treadMesh.castShadow = true;
    treadMesh.receiveShadow = true;
    stairGroup.add(treadMesh);

    // Visual painted wood riser kickboard
    const riserMesh = new THREE.Mesh(
      new THREE.BoxGeometry(treadWidth - 0.02, stepRise - 0.04, 0.026),
      riserMat
    );
    riserMesh.position.set(stairCenterX, topY - stepRise * 0.5 - 0.015, stepZ - stepRun * 0.5 + 0.02);
    riserMesh.castShadow = true;
    riserMesh.receiveShadow = true;
    stairGroup.add(riserMesh);
  }

  // Diagonal wooden stringer beams flanking both sides of the steps
  const totalRun = numSteps * stepRun;
  const totalRise = numSteps * stepRise;
  const stringerLen = Math.hypot(totalRun + 0.35, totalRise + 0.22);
  const pitchRad = Math.atan2(stepRise, stepRun);

  for (const side of [-1, 1]) {
    const sx = stairCenterX + side * (treadWidth * 0.5 + 0.025);
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.24, stringerLen),
      stringerMat
    );
    stringer.position.set(
      sx,
      totalRise * 0.5 - 0.04,
      firstStepZ + (totalRun - stepRun) * 0.5 + 0.05
    );
    stringer.rotation.x = -pitchRad;
    stringer.castShadow = true;
    stringer.receiveShadow = true;
    stairGroup.add(stringer);
  }

  // Top Landing at y = 2.25 (spans x: 4.79 .. 6.84, z: -1.00 .. -0.04)
  const landingTopY = 2.25;
  const landingMinX = stairCenterX - treadWidth * 0.5; // 4.79
  const landingMaxX = innerX - 0.01; // 6.84
  const landingW = landingMaxX - landingMinX;
  const landingCenterX = landingMinX + landingW * 0.5;
  const landingMinZ = -1.01;
  const landingMaxZ = -0.04;
  const landingD = landingMaxZ - landingMinZ;
  const landingCenterZ = (landingMinZ + landingMaxZ) * 0.5; // -0.525

  const landingMesh = new THREE.Mesh(
    new THREE.BoxGeometry(landingW, 0.14, landingD),
    treadMat
  );
  landingMesh.castShadow = true;
  landingMesh.receiveShadow = true;

  registry.addStaticBox({
    size: [landingW, 0.14, landingD],
    pos: [landingCenterX, landingTopY - 0.07, landingCenterZ],
    mesh: landingMesh,
    material: registry.materials.wood,
    climbable: true,
    tag: 'stair_landing',
  });

  // Landing front apron riser (facing North down the stairs)
  const landingRiser = new THREE.Mesh(
    new THREE.BoxGeometry(treadWidth - 0.02, stepRise - 0.03, 0.026),
    riserMat
  );
  landingRiser.position.set(stairCenterX, landingTopY - stepRise * 0.5, landingMinZ + 0.015);
  stairGroup.add(landingRiser);

  // Support posts under the landing (tucked neatly out of the way of x = 5.8, z = 0.3 moving crate)
  const postCoords = [
    [landingMinX + 0.06, landingMaxZ - 0.06],
    [landingMaxX - 0.08, landingMaxZ - 0.06],
    [landingMaxX - 0.08, landingMinZ + 0.06],
  ];
  for (const [px, pz] of postCoords) {
    const postH = landingTopY - 0.14;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, postH, 0.085), stringerMat);
    post.position.set(px, postH * 0.5, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    stairGroup.add(post);
  }

  // Wooden Handrail, Newel Posts & Turned Balusters (visual only so cats can hop onto stairs from the side too!)
  const railX = landingMinX + 0.04;
  const railHeightAboveTread = 0.78;

  // Bottom, Top-of-stairs, and South-landing Newel Posts
  const newels = [
    { x: railX, baseY: 0, h: stepRise + railHeightAboveTread + 0.08, z: firstStepZ - 0.12 },
    { x: railX, baseY: landingTopY, h: railHeightAboveTread + 0.08, z: landingMinZ + 0.05 },
    { x: railX, baseY: landingTopY, h: railHeightAboveTread + 0.08, z: landingMaxZ - 0.05 },
  ];
  for (const nw of newels) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.075, nw.h, 0.075), treadMat);
    post.position.set(nw.x, nw.baseY + nw.h * 0.5, nw.z);
    post.castShadow = true;
    stairGroup.add(post);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), treadMat);
    cap.position.set(nw.x, nw.baseY + nw.h + 0.02, nw.z);
    stairGroup.add(cap);
  }

  // Angled Stair Handrail
  const railSpanZ = (landingMinZ + 0.05) - (firstStepZ - 0.12);
  const railSpanY = landingTopY - stepRise;
  const railLen = Math.hypot(railSpanZ, railSpanY);
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, railLen), treadMat);
  stairRail.position.set(
    railX,
    (stepRise + landingTopY) * 0.5 + railHeightAboveTread,
    (firstStepZ - 0.12 + landingMinZ + 0.05) * 0.5
  );
  stairRail.rotation.x = -Math.atan2(railSpanY, railSpanZ);
  stairRail.castShadow = true;
  stairGroup.add(stairRail);

  // Vertical balusters on steps
  const balusterMat = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.7 });
  for (let i = 0; i < numSteps; i++) {
    const bTopY = (i + 1) * stepRise + railHeightAboveTread;
    const bBotY = (i + 1) * stepRise;
    const bh = bTopY - bBotY;
    const bz = firstStepZ + i * stepRun;
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, bh, 8), balusterMat);
    bal.position.set(railX, bBotY + bh * 0.5, bz);
    stairGroup.add(bal);
  }

  // Horizontal Guardrail along West & South edges of Top Landing
  const westLandingRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.05, landingD - 0.1),
    treadMat
  );
  westLandingRail.position.set(railX, landingTopY + railHeightAboveTread, landingCenterZ);
  stairGroup.add(westLandingRail);

  const southLandingRail = new THREE.Mesh(
    new THREE.BoxGeometry(landingW - 0.08, 0.05, 0.06),
    treadMat
  );
  southLandingRail.position.set(landingCenterX, landingTopY + railHeightAboveTread, landingMaxZ - 0.05);
  stairGroup.add(southLandingRail);

  for (let lx = railX + 0.24; lx < landingMaxX - 0.12; lx += 0.24) {
    const bal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, railHeightAboveTread, 8),
      balusterMat
    );
    bal.position.set(lx, landingTopY + railHeightAboveTread * 0.5, landingMaxZ - 0.05);
    stairGroup.add(bal);
  }

  // Closed Paneled Upstairs Basement Door (on East wall of Top Landing, facing West into the room!)
  const doorTex = createWoodTexture('door_warm', [1, 2]);
  const doorMat = new THREE.MeshStandardMaterial({
    map: doorTex.map,
    bumpMap: doorTex.bumpMap,
    bumpScale: 0.012,
    roughness: 0.52,
    metalness: 0.05,
  });
  const casingMat = new THREE.MeshStandardMaterial({
    color: 0xdfd5c5,
    roughness: 0.68,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    roughness: 0.25,
    metalness: 0.85,
  });

  const doorGroup = new THREE.Group();
  const doorW = 0.84;
  const doorH = 1.84;
  // Sit flush against East wall inner face (x = 6.85), elevated 2.2cm above landing for the glowing crack underneath!
  const doorGap = 0.022;
  doorGroup.position.set(innerX - 0.02, landingTopY, landingCenterZ);

  // Door leaf
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.045, doorH, doorW), doorMat);
  doorLeaf.position.set(0, doorGap + doorH * 0.5, 0);
  doorLeaf.receiveShadow = true;
  doorGroup.add(doorLeaf);

  // 4 Recessed/Raised decorative panels on door face
  const panelCoords = [
    [0.44, -0.19, 0.52, 0.25],
    [0.44, 0.19, 0.52, 0.25],
    [1.26, -0.19, 0.66, 0.25],
    [1.26, 0.19, 0.66, 0.25],
  ];
  for (const [py, pz, ph, pw] of panelCoords) {
    const bevel = new THREE.Mesh(new THREE.BoxGeometry(0.016, ph, pw), doorMat);
    bevel.position.set(-0.024, doorGap + py, pz);
    doorGroup.add(bevel);
  }

  // Door Casing Frame (left, right, header)
  const casingParts = [
    { size: [0.05, doorH + doorGap + 0.06, 0.075], pos: [-0.01, (doorH + doorGap + 0.06) * 0.5, -doorW * 0.5 - 0.038] },
    { size: [0.05, doorH + doorGap + 0.06, 0.075], pos: [-0.01, (doorH + doorGap + 0.06) * 0.5, doorW * 0.5 + 0.038] },
    { size: [0.055, 0.085, doorW + 0.16], pos: [-0.01, doorGap + doorH + 0.04, 0] },
  ];
  for (const cp of casingParts) {
    const cm = new THREE.Mesh(new THREE.BoxGeometry(...cp.size), casingMat);
    cm.position.set(...cp.pos);
    doorGroup.add(cm);
  }

  // Brass Backplate & Doorknob
  const escutcheon = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.15, 0.05), brassMat);
  escutcheon.position.set(-0.03, 0.88, -doorW * 0.34);
  doorGroup.add(escutcheon);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 12), brassMat);
  knob.position.set(-0.068, 0.89, -doorW * 0.34);
  doorGroup.add(knob);

  // Glowing Warm Golden Crack of Hallway Light Underneath Upstairs Door!
  const crackStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, doorGap + 0.004, doorW - 0.02),
    new THREE.MeshBasicMaterial({ color: 0xffe08a })
  );
  crackStrip.position.set(0.005, doorGap * 0.5, 0);
  doorGroup.add(crackStrip);

  // Soft warm golden hallway spill plane across the landing planks
  const doorSpill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 1.15),
    new THREE.MeshBasicMaterial({
      map: createDoorSpillTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  doorSpill.rotation.x = -Math.PI * 0.5;
  doorSpill.position.set(-0.48, 0.004, 0);
  doorGroup.add(doorSpill);

  root.add(doorGroup);

  // =========================================================================
  // 5. CENTER LOUNGE AREA (x = 0, z = 0.6): RUG, DELUXE CAT CONDO, BOX & TOYS
  // =========================================================================
  const rugTex = createRugTextures();
  const rugW = 4.8;
  const rugD = 3.4;
  const rugMat = new THREE.MeshStandardMaterial({
    map: rugTex.map,
    bumpMap: rugTex.bumpMap,
    bumpScale: 0.014,
    roughness: 0.92,
    metalness: 0.0,
  });
  const rugMesh = new THREE.Mesh(new THREE.PlaneGeometry(rugW, rugD), rugMat);
  rugMesh.rotation.x = -Math.PI * 0.5;
  rugMesh.position.set(0, 0.006, 0.6);
  rugMesh.receiveShadow = true;
  root.add(rugMesh);

  // Cozy woven oatmeal fringe along West & East rug edges
  const fringeMat = new THREE.MeshStandardMaterial({ color: 0xe6d8c0, roughness: 0.95 });
  for (const fx of [-rugW * 0.5 - 0.035, rugW * 0.5 + 0.035]) {
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, rugD - 0.08), fringeMat);
    fringe.position.set(fx, 0.005, 0.6);
    fringe.receiveShadow = true;
    root.add(fringe);
  }

  // Untouched "Deluxe 3-Tier Cat Condo" at x = 1.62, z = 0.70 (climbable: true)
  const condoTex = createCatCondoTextures();
  const plushCreamMat = new THREE.MeshStandardMaterial({
    map: condoTex.plushMap,
    color: 0xe5dac8,
    roughness: 0.94,
  });
  const plushSageMat = new THREE.MeshStandardMaterial({
    map: condoTex.plushMap,
    color: 0x6b7f75,
    roughness: 0.92,
  });
  const sisalMat = new THREE.MeshStandardMaterial({
    map: condoTex.sisalMap,
    bumpMap: condoTex.sisalBump,
    bumpScale: 0.025,
    roughness: 0.9,
  });

  const condoX = 1.62;
  const condoZ = 0.7;
  const condoVisual = new THREE.Group();
  condoVisual.position.set(condoX, 0, condoZ);
  root.add(condoVisual);

  // Base plate
  const condoBase = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.055, 0.74), plushSageMat);
  condoBase.position.set(0, 0.0275, 0);
  condoBase.castShadow = true;
  condoBase.receiveShadow = true;
  condoVisual.add(condoBase);

  // Tier 1 Plush Cubby House (top surface at y = 0.48, climbable!)
  const cubbyGroup = new THREE.Group();
  const cubbyBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.52), plushCreamMat);
  cubbyBody.position.set(0.04, 0.26, 0.02);
  cubbyBody.castShadow = true;
  cubbyBody.receiveShadow = true;
  cubbyGroup.add(cubbyBody);

  // Dark cozy interior doorway arch on front (-X facing lounge)
  const cubbyHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0x221e1b, roughness: 0.95 })
  );
  cubbyHole.rotation.z = Math.PI * 0.5;
  cubbyHole.position.set(-0.225, 0.22, 0.02);
  cubbyGroup.add(cubbyHole);

  const tier1Deck = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 0.62), plushSageMat);
  tier1Deck.position.set(0.02, 0.46, 0.02);
  tier1Deck.castShadow = true;
  tier1Deck.receiveShadow = true;
  cubbyGroup.add(tier1Deck);
  condoVisual.add(cubbyGroup);

  registry.addStaticBox({
    size: [0.64, 0.48, 0.62],
    pos: [condoX + 0.02, 0.24, condoZ + 0.02],
    material: registry.materials.wood,
    climbable: true,
    tag: 'cat_condo_tier1',
  });

  // Sisal Scratching Posts
  const sisalPosts = [
    { x: -0.22, y0: 0.05, y1: 0.94, z: -0.2 },
    { x: 0.22, y0: 0.48, y1: 0.94, z: -0.2 },
    { x: 0.16, y0: 0.48, y1: 1.41, z: 0.16 },
    { x: -0.12, y0: 0.96, y1: 1.41, z: 0.16 },
  ];
  for (const sp of sisalPosts) {
    const ph = sp.y1 - sp.y0;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, ph, 14), sisalMat);
    post.position.set(sp.x, sp.y0 + ph * 0.5, sp.z);
    post.castShadow = true;
    condoVisual.add(post);
  }

  // Tier 2 Mid Lounge Platform (top at y = 0.96, climbable!)
  const tier2Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.055, 0.46), plushCreamMat);
  tier2Mesh.castShadow = true;
  tier2Mesh.receiveShadow = true;
  registry.addStaticBox({
    size: [0.5, 0.055, 0.46],
    pos: [condoX - 0.06, 0.96 - 0.0275, condoZ - 0.14],
    mesh: tier2Mesh,
    material: registry.materials.wood,
    climbable: true,
    tag: 'cat_condo_tier2',
  });

  // Tier 3 Deluxe Crown Bolster Bed (top at y = 1.44, climbable!)
  const tier3Group = new THREE.Group();
  const tier3Base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.06, 20), plushCreamMat);
  tier3Base.castShadow = true;
  tier3Base.receiveShadow = true;
  tier3Group.add(tier3Base);

  const bolsterRim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.042, 10, 22), plushSageMat);
  bolsterRim.rotation.x = Math.PI * 0.5;
  bolsterRim.position.y = 0.04;
  tier3Group.add(bolsterRim);

  // Dangling untouched pom-pom toy + retail price tag ("$189.99")
  const stringMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6),
    new THREE.MeshBasicMaterial({ color: 0xe6dcc8 })
  );
  stringMesh.position.set(-0.2, -0.12, 0);
  tier3Group.add(stringMesh);

  const pomPom = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xe87a24, roughness: 0.9 })
  );
  pomPom.position.set(-0.2, -0.23, 0);
  tier3Group.add(pomPom);

  // Crisp crimson retail hang-tag proving the cats never touched it!
  const priceTag = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.055, 0.004),
    new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.5 })
  );
  priceTag.position.set(0.22, -0.05, 0.08);
  priceTag.rotation.z = -0.25;
  tier3Group.add(priceTag);

  registry.addStaticBox({
    size: [0.46, 0.06, 0.46],
    pos: [condoX + 0.06, 1.44 - 0.03, condoZ + 0.14],
    mesh: tier3Group,
    material: registry.materials.wood,
    climbable: true,
    tag: 'cat_condo_tier3',
  });

  // Empty Cardboard Shipping Box ("If I Fits I Ships Box") right next to the cat condo!
  const shipTex = createCardboardTexture('fits_ships');
  const cardOuterMat = new THREE.MeshStandardMaterial({
    map: shipTex,
    roughness: 0.86,
    metalness: 0.0,
  });
  const cardInnerMat = new THREE.MeshStandardMaterial({
    color: 0xb28350,
    roughness: 0.9,
  });

  const boxW = 0.44;
  const boxH = 0.27;
  const boxD = 0.36;
  const tCard = 0.014;
  const shippingBoxGroup = new THREE.Group();

  // Open-top carton panels centered around [0, 0, 0]
  const cartonPanels = [
    { size: [boxW, tCard, boxD], pos: [0, -boxH * 0.5 + tCard * 0.5, 0], mat: cardInnerMat },
    { size: [boxW, boxH, tCard], pos: [0, 0, boxD * 0.5 - tCard * 0.5], mat: cardOuterMat },
    { size: [boxW, boxH, tCard], pos: [0, 0, -boxD * 0.5 + tCard * 0.5], mat: cardOuterMat },
    { size: [tCard, boxH, boxD - tCard * 2], pos: [-boxW * 0.5 + tCard * 0.5, 0, 0], mat: cardOuterMat },
    { size: [tCard, boxH, boxD - tCard * 2], pos: [boxW * 0.5 - tCard * 0.5, 0, 0], mat: cardOuterMat },
  ];
  for (const cp of cartonPanels) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...cp.size), cp.mat);
    m.position.set(...cp.pos);
    m.castShadow = true;
    m.receiveShadow = true;
    shippingBoxGroup.add(m);
  }

  // 4 Open splayed top flaps
  const flapDefs = [
    { size: [boxW - 0.01, tCard, 0.14], pos: [0, boxH * 0.5 + 0.02, boxD * 0.5 + 0.055], rx: 0.52, rz: 0 },
    { size: [boxW - 0.01, tCard, 0.14], pos: [0, boxH * 0.5 + 0.02, -boxD * 0.5 - 0.055], rx: -0.48, rz: 0 },
    { size: [0.13, tCard, boxD - 0.02], pos: [-boxW * 0.5 - 0.05, boxH * 0.5 + 0.018, 0], rx: 0, rz: 0.45 },
    { size: [0.13, tCard, boxD - 0.02], pos: [boxW * 0.5 + 0.05, boxH * 0.5 + 0.018, 0], rx: 0, rz: -0.45 },
  ];
  for (const fl of flapDefs) {
    const fm = new THREE.Mesh(new THREE.BoxGeometry(...fl.size), cardInnerMat);
    fm.position.set(...fl.pos);
    fm.rotation.set(fl.rx, 0, fl.rz);
    fm.castShadow = true;
    shippingBoxGroup.add(fm);
  }

  registry.addDynamicProp({
    id: 'fits_ships_box',
    mesh: shippingBoxGroup,
    boxSize: [boxW, boxH, boxD],
    mass: 0.42,
    pos: [0.56, boxH * 0.5 + 0.005, 1.28],
    rot: [0, 0.32, 0],
    material: registry.materials.wood,
    scoreValue: 40,
    label: 'If I Fits I Ships Box',
    category: 'shelf_fall',
    soundMaterial: 'cardboard',
    toppleAngleDeg: 42,
  });

  // Stray Cat Toy Balls (sphereRadius: 0.07, scoreValue: 25, label: 'Ignored Cat Toy')
  const toyConfigs = [
    { id: 'cat_toy_1', pos: [-0.32, 0.072, 0.22], color: 0xe87a24, bandColor: 0xf6efe4 },
    { id: 'cat_toy_2', pos: [-1.24, 0.072, 1.38], color: 0x2aa198, bandColor: 0xf5b935 },
    { id: 'cat_toy_3', pos: [1.06, 0.072, -0.06], color: 0xd62828, bandColor: 0xf6efe4 },
  ];
  for (const tc of toyConfigs) {
    const toyGroup = new THREE.Group();
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 16, 14),
      new THREE.MeshStandardMaterial({ color: tc.color, roughness: 0.45, metalness: 0.08 })
    );
    ballMesh.castShadow = true;
    ballMesh.receiveShadow = true;
    toyGroup.add(ballMesh);

    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.066, 0.008, 8, 20),
      new THREE.MeshStandardMaterial({ color: tc.bandColor, roughness: 0.5 })
    );
    toyGroup.add(stripe);

    registry.addDynamicProp({
      id: tc.id,
      mesh: toyGroup,
      sphereRadius: 0.07,
      mass: 0.12,
      pos: tc.pos,
      material: registry.materials.plastic,
      linearDamping: 0.08,
      angularDamping: 0.1,
      scoreValue: 25,
      label: 'Ignored Cat Toy',
      category: 'shelf_fall',
      soundMaterial: 'plastic',
      toppleAngleDeg: 38,
    });
  }

  // =========================================================================
  // 6. STRATEGIC CAT STEPPING-STONES (climbable: true)
  // =========================================================================
  // (A) Heavy-Duty Plastic Storage Tote near South Storage Rack & Mini-Fridge (x = 3.2, z = 4.5, topY = 0.50)
  const toteGroup = new THREE.Group();
  const toteTub = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.44, 0.41),
    new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.48, metalness: 0.08 })
  );
  toteTub.position.y = -0.03;
  toteTub.castShadow = true;
  toteTub.receiveShadow = true;
  toteGroup.add(toteTub);

  const toteLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.59, 0.065, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xe89b1e, roughness: 0.42, metalness: 0.05 })
  );
  toteLid.position.y = 0.2175;
  toteLid.castShadow = true;
  toteLid.receiveShadow = true;
  toteGroup.add(toteLid);

  registry.addStaticBox({
    size: [0.58, 0.5, 0.44],
    pos: [3.2, 0.25, 4.5],
    mesh: toteGroup,
    material: registry.materials.plastic,
    climbable: true,
    tag: 'step_plastic_tote',
  });

  // (B) Reinforced Moving Crate near East Storage Rack (x = 5.8, z = 0.28, topY = 0.52)
  const crateTex = createCardboardTexture('moving_crate');
  const crateGroup = new THREE.Group();
  const crateBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.52, 0.4),
    new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.82 })
  );
  crateBody.castShadow = true;
  crateBody.receiveShadow = true;
  crateGroup.add(crateBody);

  // Pine corner framing battens
  const battenMat = new THREE.MeshStandardMaterial({ color: 0xc89d68, roughness: 0.72 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const batten = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.522, 0.035), battenMat);
      batten.position.set(sx * 0.23, 0, sz * 0.19);
      crateGroup.add(batten);
    }
  }

  registry.addStaticBox({
    size: [0.5, 0.52, 0.42],
    pos: [5.8, 0.26, 0.28],
    mesh: crateGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'step_moving_crate',
  });

  // (C) Sturdy Workshop Step-Stool near West Maker Bench (x = -5.8, z = -1.2, topY = 0.48)
  const stoolGroup = new THREE.Group();
  const stoolSteelMat = new THREE.MeshStandardMaterial({
    color: 0x343b44,
    roughness: 0.4,
    metalness: 0.65,
  });
  const stoolTopWood = createWoodTexture('butcher', [1, 1]);
  const stoolDeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.045, 0.4),
    new THREE.MeshStandardMaterial({
      map: stoolTopWood.map,
      bumpMap: stoolTopWood.bumpMap,
      bumpScale: 0.01,
      roughness: 0.58,
    })
  );
  stoolDeck.position.y = 0.24 - 0.0225;
  stoolDeck.castShadow = true;
  stoolDeck.receiveShadow = true;
  stoolGroup.add(stoolDeck);

  // Non-slip ribbed rubber inlay + orange safety foot caps
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.92 });
  const gripPad = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.01, 0.28), gripMat);
  gripPad.position.y = 0.242;
  stoolGroup.add(gripPad);

  const footCapMat = new THREE.MeshStandardMaterial({ color: 0xe87a24, roughness: 0.65 });
  for (const lx of [-0.21, 0.21]) {
    for (const lz of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.45, 0.034), stoolSteelMat);
      leg.position.set(lx, -0.015, lz);
      leg.castShadow = true;
      stoolGroup.add(leg);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.03, 0.044), footCapMat);
      cap.position.set(lx, -0.225, lz);
      stoolGroup.add(cap);
    }
  }
  // Lower step rung on East (+X) side of step-stool
  const lowRung = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.36), stoolSteelMat);
  lowRung.position.set(0.19, -0.02, 0);
  stoolGroup.add(lowRung);

  registry.addStaticBox({
    size: [0.52, 0.48, 0.44],
    pos: [-5.8, 0.24, -1.2],
    mesh: stoolGroup,
    material: registry.materials.wood,
    climbable: true,
    tag: 'step_stool_maker',
  });

  // =========================================================================
  // 7. 4 FRAMED NERD-CAVE WALL POSTERS (y ≈ 2.1, placed in open upper wall zones)
  // =========================================================================
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x22201e,
    roughness: 0.46,
    metalness: 0.15,
  });

  const posterPlacements = [
    {
      variant: 'CTRL+Z DOES NOT WORK ON CATS',
      pos: [-2.15, 2.18, -innerZ + 0.018],
      rotY: 0,
    },
    {
      variant: 'SERVER UPTIME: 0 DAYS',
      pos: [3.55, 2.1, -innerZ + 0.018],
      rotY: 0,
    },
    {
      variant: '3D PRINT TROUBLESHOOTING',
      pos: [-innerX + 0.018, 2.1, -1.55],
      rotY: Math.PI * 0.5,
    },
    {
      variant: 'RETRO SCHEMATIC: LAVA LAMP',
      pos: [4.25, 2.12, innerZ - 0.018],
      rotY: Math.PI,
    },
  ];

  for (const pp of posterPlacements) {
    const pGroup = new THREE.Group();
    pGroup.position.set(...pp.pos);
    pGroup.rotation.y = pp.rotY;

    const pw = 0.68;
    const ph = 0.9;
    const frameBack = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.05, ph + 0.05, 0.026), frameMat);
    frameBack.castShadow = false;
    frameBack.receiveShadow = true;
    pGroup.add(frameBack);

    const artMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(pw, ph),
      new THREE.MeshStandardMaterial({
        map: createPosterTexture(pp.variant),
        roughness: 0.36,
        metalness: 0.02,
      })
    );
    artMesh.position.z = 0.015;
    artMesh.receiveShadow = true;
    pGroup.add(artMesh);

    root.add(pGroup);
  }

  // =========================================================================
  // 8. SUBTLE FLOATING DUST-MOTE PARTICLES (animated via registry.registerUpdatable)
  // =========================================================================
  const dustCount = 140;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    // Deterministic spread across the basement volume
    const h1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
    const h2 = Math.sin(i * 78.233 + 4.56) * 24634.6345;
    const h3 = Math.sin(i * 37.719 + 8.91) * 19531.1731;
    const rx = h1 - Math.floor(h1);
    const ry = h2 - Math.floor(h2);
    const rz = h3 - Math.floor(h3);

    dustPositions[i * 3] = (rx - 0.5) * 12.4;
    dustPositions[i * 3 + 1] = 0.3 + ry * 2.95;
    dustPositions[i * 3 + 2] = (rz - 0.5) * 9.6;

    dustSeeds[i * 3] = dustPositions[i * 3];
    dustSeeds[i * 3 + 1] = dustPositions[i * 3 + 1];
    dustSeeds[i * 3 + 2] = dustPositions[i * 3 + 2];
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: createSoftDotTexture(),
    color: 0xfff0d4,
    size: 0.052,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;
  root.add(dustPoints);

  registry.registerUpdatable((_dt, elapsed) => {
    const posAttr = dustGeo.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < dustCount; i++) {
      const idx = i * 3;
      const phase = i * 0.73;
      arr[idx] = dustSeeds[idx] + Math.sin(elapsed * 0.28 + phase) * 0.18;
      arr[idx + 1] =
        0.25 +
        ((dustSeeds[idx + 1] + elapsed * 0.035 + Math.sin(elapsed * 0.4 + phase) * 0.08) % 3.0);
      arr[idx + 2] = dustSeeds[idx + 2] + Math.cos(elapsed * 0.24 + phase * 1.3) * 0.18;
    }
    posAttr.needsUpdate = true;
  });

  // =========================================================================
  // 9. WARM COZY-WORKSHOP LIGHTING + 3 HANGING INDUSTRIAL SHOP LIGHTS
  // =========================================================================
  // Warm hemisphere bounce so no dark corner or Russian Blue fur ever turns pitch-black
  const hemiLight = new THREE.HemisphereLight(0xfff2de, 0x6f7786, 1.15);
  hemiLight.position.set(0, H, 0);
  scene.add(hemiLight);

  // Main shadow-casting overhead key light covering the entire 14 x 11 room cleanly
  const keyLight = new THREE.DirectionalLight(0xffe9c8, 1.75);
  keyLight.position.set(2.1, 6.4, 1.6);
  keyLight.target.position.set(-0.4, 0, 0.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 16.5;
  keyLight.shadow.camera.left = -8.2;
  keyLight.shadow.camera.right = 8.2;
  keyLight.shadow.camera.top = 6.8;
  keyLight.shadow.camera.bottom = -6.8;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.022;
  scene.add(keyLight);
  scene.add(keyLight.target);

  // 3 Hanging Industrial Pendant / LED Shop-Light Fixtures suspended from ceiling joists
  const fixtureHoodMat = new THREE.MeshStandardMaterial({
    color: 0x262a30,
    roughness: 0.38,
    metalness: 0.62,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0x777e88,
    roughness: 0.4,
    metalness: 0.75,
  });
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ec,
    emissive: 0xffdfad,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const fixturePositions = [
    [-3.55, 3.06, -0.75], // West: illuminates Battlestation + 3D Printer Maker Bench
    [0.0, 3.06, 0.45], // Center: illuminates Lounge Rug + Tool Chest + Rack South
    [3.35, 3.06, 1.25], // East: illuminates Server Corner + Stairs + Rack East
  ];

  const shopLights = [];
  for (const [fx, fy, fz] of fixturePositions) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, fy, fz);

    // Enamel trapezoid/box reflector hood (1.32m long)
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.065, 0.24), fixtureHoodMat);
    fGroup.add(hood);

    // Side wings
    for (const sz of [-0.11, 0.11]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.055, 0.018), fixtureHoodMat);
      wing.position.set(0, -0.035, sz);
      wing.rotation.x = sz < 0 ? 0.28 : -0.28;
      fGroup.add(wing);
    }

    // Twin warm glowing LED diffuser tubes
    for (const tz of [-0.048, 0.048]) {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 1.24, 10),
        tubeMat
      );
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, -0.036, tz);
      fGroup.add(tube);
    }

    // Suspension rods up to ceiling joists (y = 3.52)
    const rodH = 3.52 - fy;
    for (const rx of [-0.48, 0.48]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, rodH, 6), chainMat);
      rod.position.set(rx, rodH * 0.5, 0);
      fGroup.add(rod);
    }

    root.add(fGroup);

    // Warm workshop PointLight with gentle decay = 1.0 so ceiling isn't blown out while floor glows warmly
    const pLight = new THREE.PointLight(0xffe1b5, 2.35, 11.5, 1.0);
    pLight.position.set(fx, fy - 0.12, fz);
    scene.add(pLight);
    shopLights.push(pLight);
  }

  // Cool Blue-Silver Moonbeam SpotLight from Egress Hopper Window (always active, even if room power drops!)
  const moonSpot = new THREE.SpotLight(0x9ec8ff, 4.2, 10.5, Math.PI * 0.23, 0.58, 1.05);
  moonSpot.position.set(winX, winY + 0.02, -5.32);
  moonSpot.target.position.set(-4.05, 0.0, -2.35);
  scene.add(moonSpot);
  scene.add(moonSpot.target);

  // Warm Golden Upstairs Hallway Light leaking under the Basement Door (always active!)
  const doorCrackLight = new THREE.PointLight(0xffad3b, 2.2, 3.8, 1.15);
  doorCrackLight.position.set(innerX - 0.3, landingTopY + 0.14, landingCenterZ);
  scene.add(doorCrackLight);

  const lights = {
    hemi: hemiLight,
    key: keyLight,
    shopLights,
    moonSpot,
    doorCrackLight,
    powered: true,
  };

  function setRoomPower(on) {
    const powered = Boolean(on);
    lights.powered = powered;

    if (powered) {
      hemiLight.color.setHex(0xfff2de);
      hemiLight.groundColor.setHex(0x6f7786);
      hemiLight.intensity = 1.15;
      keyLight.color.setHex(0xffe9c8);
      keyLight.intensity = 1.75;
      tubeMat.emissiveIntensity = 1.5;
      for (const sl of shopLights) {
        sl.intensity = 2.35;
      }
      moonSpot.intensity = 4.2;
      beamMat.opacity = 0.34;
    } else {
      // Cozy emergency/moonlit mode: main shop tubes power off, twilight & upstairs door crack remain readable!
      hemiLight.color.setHex(0x8ba6cc);
      hemiLight.groundColor.setHex(0x3b4352);
      hemiLight.intensity = 0.62;
      keyLight.color.setHex(0xa8c2e8);
      keyLight.intensity = 0.42;
      tubeMat.emissiveIntensity = 0.04;
      for (const sl of shopLights) {
        sl.intensity = 0.0;
      }
      moonSpot.intensity = 5.4;
      beamMat.opacity = 0.48;
    }
  }

  registry.registerDevice('main_lights', {
    setPowered(on) {
      setRoomPower(on);
    },
  });

  return {
    lights,
    setRoomPower,
  };
}
