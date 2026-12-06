import * as THREE from 'three';
import { enableSmartShadows } from '../../core/gfxUtils.js';
import {
  sharedGeometry as G,
  sharedStandardMaterial,
} from '../props/PropLibrary.js';
import { createSwivelChair } from '../shared/SwivelChair.js';
import { createEspressoMachine } from '../shared/EspressoMachine.js';
import { createToiletPaperHolder } from '../shared/ToiletPaperHolder.js';
import { createSignPlaque } from '../shared/SignPlaque.js';
import {
  createOfficeMonitor,
  getMonitorPresetByIndex,
} from '../shared/OfficeMonitor.js';
import {
  createCarpetTileTextures,
  createOfficeWalkwayTextures,
} from './OfficeTextures.js';
import { createSichtbetonTextures } from '../flat/FlatTextures.js';

export const OFFICE_WALL_H = 3.0;
export const OFFICE_DESK_H = 0.74;
export const OFFICE_CHAIR_H = 0.46;
export const OFFICE_COUNTER_H = 0.9;
export const OFFICE_VANITY_H = 0.84;

// Trapezoidal open-plan tech-office footprint
const Z_MIN = -12.0;
const Z_MAX = 12.0;
const X_EAST = 10.5;
const X_NW = -4.0;
const X_SW = -11.5;

export function westWallX(z) {
  const t = (z - Z_MIN) / (Z_MAX - Z_MIN);
  return X_NW + t * (X_SW - X_NW);
}

// Vibrant four-color tech-office palette for the 4 seating-section carpets
const TECH_OFFICE_CARPET_COLORS = {
  blue: 0x4285f4,
  red: 0xea4335,
  yellow: 0xfbbc05,
  green: 0x34a853,
};

/**
 * Helper to create a flat horizontal polygon mesh from 2D [x, z] points.
 * With `faceDown = true`, the FrontSide normal points -Y (downward) so ceilings
 * render cleanly from inside while staying see-through from overhead cameras.
 */
function makePolygonFloorMesh(pointsXZ, y, material, uvScale = 0.35, faceDown = false) {
  const shape = new THREE.Shape();
  if (faceDown) {
    // Shape in XY (+Z normal) rotated +PI/2 around X maps (x, z, 0) -> (x, 0, z) with -Y normal
    shape.moveTo(pointsXZ[0][0], pointsXZ[0][1]);
    for (let i = 1; i < pointsXZ.length; i++) {
      shape.lineTo(pointsXZ[i][0], pointsXZ[i][1]);
    }
  } else {
    // Shape in XY (+Z normal) rotated -PI/2 around X maps (x, -z, 0) -> (x, 0, z) with +Y normal
    shape.moveTo(pointsXZ[0][0], -pointsXZ[0][1]);
    for (let i = 1; i < pointsXZ.length; i++) {
      shape.lineTo(pointsXZ[i][0], -pointsXZ[i][1]);
    }
  }
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  // Normalize UVs to world meters for uniform carpet/terrazzo/Sichtbeton tiling
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    uvAttr.setXY(
      i,
      posAttr.getX(i) * uvScale,
      (faceDown ? posAttr.getY(i) : -posAttr.getY(i)) * uvScale
    );
  }
  uvAttr.needsUpdate = true;

  geo.rotateX(faceDown ? Math.PI / 2 : -Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/**
 * Builds the tech-company office architectural shell, colorful carpet seating sections,
 * glass perimeter & cat-themed meeting-room partitions, central core (restrooms,
 * microkitchen, elevator lobby, stairwell), and climbable office furniture.
 */
export function buildOfficeShell(registry) {
  const { scene } = registry;
  const root = new THREE.Group();
  root.name = 'office_shell_root';
  scene.add(root);

  // ─── Shared Materials (no MeshPhysicalMaterial, all batch-friendly) ────────
  const walkwayTex = createOfficeWalkwayTextures([1, 1]);
  const walkwayMat = new THREE.MeshStandardMaterial({
    map: walkwayTex.map,
    bumpMap: walkwayTex.bumpMap,
    bumpScale: 0.008,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
  });

  const carpetTex = createCarpetTileTextures([1, 1]);
  const makeCarpetMat = (hex) =>
    new THREE.MeshStandardMaterial({
      map: carpetTex.map,
      bumpMap: carpetTex.bumpMap,
      bumpScale: 0.018,
      color: hex,
      roughness: 0.92,
      metalness: 0.01,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

  const carpetBlueMat = makeCarpetMat(TECH_OFFICE_CARPET_COLORS.blue);
  const carpetRedMat = makeCarpetMat(TECH_OFFICE_CARPET_COLORS.red);
  const carpetGreenMat = makeCarpetMat(TECH_OFFICE_CARPET_COLORS.green);
  const carpetYellowMat = makeCarpetMat(TECH_OFFICE_CARPET_COLORS.yellow);

  const restroomFloorMat = sharedStandardMaterial({
    color: 0xd9d2e6,
    roughness: 0.58,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const microkitchenFloorMat = sharedStandardMaterial({
    color: 0xedd6c2,
    roughness: 0.62,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const coreWallMat = sharedStandardMaterial({
    color: 0xdcd8d0,
    roughness: 0.86,
    metalness: 0.02,
  });
  const peachAccentMat = sharedStandardMaterial({
    color: 0xe6a782,
    roughness: 0.78,
    metalness: 0.02,
  });
  const mullionMat = sharedStandardMaterial({
    color: 0x2b313a,
    roughness: 0.42,
    metalness: 0.55,
  });
  const stainlessMat = sharedStandardMaterial({
    color: 0xbec5cc,
    roughness: 0.34,
    metalness: 0.72,
  });
  const glassPaneMat = sharedStandardMaterial({
    color: 0xcbe8f8,
    transparent: true,
    opacity: 0.2,
    roughness: 0.12,
    metalness: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glassFrostMat = sharedStandardMaterial({
    color: 0xeaf4fa,
    transparent: true,
    opacity: 0.34,
    roughness: 0.35,
    metalness: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const deskTopMat = sharedStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.52,
    metalness: 0.04,
  });
  const confTableMat = sharedStandardMaterial({
    color: 0xc6996b,
    roughness: 0.56,
    metalness: 0.04,
  });
  const deskLegMat = sharedStandardMaterial({
    color: 0x454c56,
    roughness: 0.45,
    metalness: 0.48,
  });
  const dividerFeltMat = sharedStandardMaterial({
    color: 0x6b7785,
    roughness: 0.92,
    metalness: 0.01,
  });
  const chairSeatMat = sharedStandardMaterial({
    color: 0x303640,
    roughness: 0.8,
    metalness: 0.05,
  });
  const monitorBezelMat = sharedStandardMaterial({
    color: 0x1e2329,
    roughness: 0.38,
    metalness: 0.3,
  });
  const monitorScreenMat = sharedStandardMaterial({
    color: 0x26384f,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.22,
    roughness: 0.25,
    metalness: 0.1,
  });
  const counterTopMat = sharedStandardMaterial({
    color: 0xf2eee6,
    roughness: 0.4,
    metalness: 0.06,
  });
  const cabinetMat = sharedStandardMaterial({
    color: 0x4d5661,
    roughness: 0.65,
    metalness: 0.08,
  });
  const boothFabricMat = sharedStandardMaterial({
    color: 0x3b6ea5,
    roughness: 0.88,
    metalness: 0.02,
  });
  const redPinMat = sharedStandardMaterial({
    color: 0xea4335,
    roughness: 0.36,
    metalness: 0.12,
  });
  const exteriorPlinthMat = sharedStandardMaterial({
    color: 0xc8cdd3,
    roughness: 0.88,
    metalness: 0.02,
  });
  const skylineBuildingMat = sharedStandardMaterial({
    color: 0xd5dce3,
    roughness: 0.78,
    metalness: 0.05,
  });

  // ─── 1. Master Ground Collider & Trapezoidal Floor Slab ────────────────────
  // Invisible master ground collider spanning the whole office footprint
  registry.addStaticBox({
    size: [26, 0.5, 28],
    pos: [-0.5, -0.25, 0],
    mesh: null,
    material: registry.materials.floor,
    climbable: false,
    tag: 'floor:office_master',
  });

  // Main trapezoidal concrete/terrazzo architectural floor
  const floorPoly = [
    [X_NW, Z_MIN],
    [X_EAST, Z_MIN],
    [X_EAST, Z_MAX],
    [X_SW, Z_MAX],
  ];
  const mainFloorMesh = makePolygonFloorMesh(floorPoly, 0.0, walkwayMat, 0.25);
  mainFloorMesh.name = 'office_floor_slab';
  root.add(mainFloorMesh);

  // Subtle floor slab underside/edge plinth (well below y=0 to avoid any z-fighting)
  const plinthMesh = new THREE.Mesh(G.box(38, 0.4, 38), exteriorPlinthMat);
  plinthMesh.position.set(-0.5, -0.26, 0);
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);

  // 3.0m Exposed Sichtbeton architectural concrete ceiling (downward-facing FrontSide
  // so it renders authentically from inside while staying see-through from overhead cameras)
  const sichtbetonTex = createSichtbetonTextures([1, 1]);
  const sichtbetonCeilMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sichtbetonTex.map,
    bumpMap: sichtbetonTex.bumpMap,
    bumpScale: 0.011,
    roughness: 0.82,
    metalness: 0.04,
    side: THREE.FrontSide,
  });
  const ceilingMesh = makePolygonFloorMesh(
    floorPoly,
    OFFICE_WALL_H,
    sichtbetonCeilMat,
    1 / 2.6,
    true
  );
  ceilingMesh.name = 'office_sichtbeton_ceiling';
  root.add(ceilingMesh);

  // Sleek recessed/surface-mounted linear LED ceiling strips (emissive only, 0 extra lights!)
  const ledStripMat = sharedStandardMaterial({
    color: 0xf8fbff,
    emissive: 0xfff8eb,
    emissiveIntensity: 0.9,
    roughness: 0.3,
    metalness: 0.05,
  });
  const ceilingLights = [
    [-0.3, -9.35, 5.2, 0.12], // North Blue seating
    [7.2, -3.4, 0.12, 6.2], // East Red seating (upper)
    [7.2, 5.0, 0.12, 7.2], // East Red seating (lower)
    [-6.3, 4.4, 0.12, 5.4], // West Green seating
    [-6.0, 9.85, 6.0, 0.12], // Southwest Yellow seating
    [-0.1, 0.85, 4.2, 0.12], // Microkitchen
    [8.45, -9.6, 0.12, 2.4], // Purr-ich meeting room
    [0.05, 10.2, 0.12, 1.8], // Catnip meeting room
  ];
  for (const [lx, lz, lw, ld] of ceilingLights) {
    const strip = new THREE.Mesh(G.box(lw, 0.035, ld), ledStripMat);
    strip.position.set(lx, OFFICE_WALL_H - 0.025, lz);
    strip.castShadow = false;
    strip.receiveShadow = false;
    root.add(strip);
  }

  // ─── 2. Colorful Tech-Office Carpet Seating Sections ───────────────────────
  // Elevated slightly + polygonOffset so carpets never z-fight with the floor slab
  const CARPET_Y = 0.016;

  // North Seating Section — Blue (#4285F4)
  root.add(
    makePolygonFloorMesh(
      [
        [westWallX(-11.6) + 0.3, -11.6],
        [3.2, -11.6],
        [3.2, -7.0],
        [westWallX(-7.0) + 0.3, -7.0],
      ],
      CARPET_Y,
      carpetBlueMat,
      0.7
    )
  );

  // East Seating Section — Red (#EA4335)
  root.add(
    makePolygonFloorMesh(
      [
        [4.2, -6.5],
        [10.15, -6.5],
        [10.15, 11.55],
        [4.2, 11.55],
      ],
      CARPET_Y,
      carpetRedMat,
      0.7
    )
  );

  // West Seating Section — Green (#34A853)
  root.add(
    makePolygonFloorMesh(
      [
        [westWallX(0.6) + 0.3, 0.6],
        [-3.6, 0.6],
        [-3.6, 7.65],
        [westWallX(7.65) + 0.3, 7.65],
      ],
      CARPET_Y,
      carpetGreenMat,
      0.7
    )
  );

  // Southwest Seating Section — Yellow (#FBBC05)
  root.add(
    makePolygonFloorMesh(
      [
        [westWallX(8.1) + 0.3, 8.1],
        [-2.0, 8.1],
        [-2.0, 11.6],
        [westWallX(11.6) + 0.3, 11.6],
      ],
      CARPET_Y,
      carpetYellowMat,
      0.7
    )
  );

  // Restrooms (lavender-grey tile) & Microkitchen (warm peach tile) floor inlays
  root.add(
    makePolygonFloorMesh(
      [
        [-2.75, -3.15],
        [2.55, -3.15],
        [2.55, -0.45],
        [-2.75, -0.45],
      ],
      0.018,
      restroomFloorMat,
      0.5
    )
  );
  root.add(
    makePolygonFloorMesh(
      [
        [-2.75, -0.35],
        [2.55, -0.35],
        [2.55, 2.2],
        [-2.75, 2.2],
      ],
      0.018,
      microkitchenFloorMat,
      0.5
    )
  );

  // ─── 3. Glass Wall & Solid Wall Builders ───────────────────────────────────
  /**
   * Builds a floor-to-ceiling glass wall segment from (x1, z1) to (x2, z2)
   * with dark aluminum mullions, top/bottom rails, optional frosted privacy band,
   * and a `tag: 'window_glass'` collider so the cat camera sees right through it!
   *
   * Endpoints can be trimmed via `trimStart` / `trimEnd` so perpendicular tracks
   * and mullions butt cleanly without overlapping (preventing z-fighting).
   */
  function addGlassWall(
    x1,
    z1,
    x2,
    z2,
    {
      frostedBand = false,
      mullionStep = 2.2,
      height = OFFICE_WALL_H,
      trimStart = 0,
      trimEnd = 0,
      skipStartMullion = false,
      skipEndMullion = false,
      isInterior = false,
    } = {}
  ) {
    const rawDx = x2 - x1;
    const rawDz = z2 - z1;
    const rawLen = Math.hypot(rawDx, rawDz);
    if (rawLen < 0.12) return;

    const ux = rawDx / rawLen;
    const uz = rawDz / rawLen;
    const sx = x1 + ux * trimStart;
    const sz = z1 + uz * trimStart;
    const ex = x2 - ux * trimEnd;
    const ez = z2 - uz * trimEnd;

    const dx = ex - sx;
    const dz = ez - sz;
    const len = Math.hypot(dx, dz);
    if (len < 0.08) return;

    const cx = (sx + ex) * 0.5;
    const cz = (sz + ez) * 0.5;
    const rotY = Math.atan2(-dz, dx);

    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;

    const trackT = isInterior ? 0.08 : 0.092;
    const botH = isInterior ? 0.064 : 0.072;
    const topH = isInterior ? 0.084 : 0.092;

    // Transparent glass pane (inset cleanly between bottom & top tracks)
    const paneH = height - botH - topH - 0.02;
    const pane = new THREE.Mesh(G.box(Math.max(0.04, len - 0.02), paneH, 0.036), glassPaneMat);
    pane.position.y = botH + 0.01 + paneH * 0.5;
    pane.castShadow = false;
    pane.receiveShadow = false;
    g.add(pane);

    // Optional frosted privacy band on interior meeting-room glass (proud of pane to prevent z-fighting)
    if (frostedBand) {
      const band = new THREE.Mesh(G.box(Math.max(0.04, len - 0.08), 0.44, 0.062), glassFrostMat);
      band.position.y = 1.2;
      band.castShadow = false;
      band.receiveShadow = false;
      g.add(band);
    }

    // Bottom & top aluminum tracks
    const botTrack = new THREE.Mesh(G.box(len, botH, trackT), mullionMat);
    botTrack.position.y = botH * 0.5;
    const topTrack = new THREE.Mesh(G.box(len, topH, trackT), mullionMat);
    topTrack.position.y = height - topH * 0.5;
    g.add(botTrack, topTrack);

    // Vertical aluminum mullions (spanning cleanly between bottom and top tracks)
    const mulH = height - botH - topH;
    const mulY = botH + mulH * 0.5;
    const segments = Math.max(1, Math.round(len / mullionStep));
    for (let i = 0; i <= segments; i++) {
      if (i === 0 && skipStartMullion) continue;
      if (i === segments && skipEndMullion) continue;
      const lx = -len * 0.5 + (i / segments) * len;
      const mullion = new THREE.Mesh(G.box(0.06, mulH, trackT + 0.008), mullionMat);
      mullion.position.set(lx, mulY, 0);
      g.add(mullion);
    }

    root.add(g);

    // Physics collider tagged 'window_glass' (solid to cats & props, transparent to camera!)
    registry.addStaticBox({
      size: [len, height, 0.12],
      pos: [cx, height * 0.5, cz],
      rot: [0, rotY, 0],
      mesh: null,
      material: registry.materials.glass,
      climbable: false,
      tag: 'window_glass',
    });
  }

  /**
   * Builds a glass wall with a clean open doorway gap [doorStart..doorEnd] along its length.
   */
  function addGlassWallWithDoor(x1, z1, x2, z2, doorOffset, doorWidth = 1.25, opts = {}) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    const d0 = Math.max(0, doorOffset - doorWidth * 0.5);
    const d1 = Math.min(len, doorOffset + doorWidth * 0.5);

    if (d0 > 0.14) {
      addGlassWall(x1, z1, x1 + ux * d0, z1 + uz * d0, {
        ...opts,
        trimEnd: 0.0,
      });
    }
    if (len - d1 > 0.14) {
      addGlassWall(x1 + ux * d1, z1 + uz * d1, x2, z2, {
        ...opts,
        trimStart: 0.0,
      });
    }

    // Sleek overhead glass transom above the doorway (inset cleanly inside the door-jamb mullions)
    const span = Math.max(0.1, d1 - d0 - 0.07);
    const cx = x1 + ux * ((d0 + d1) * 0.5);
    const cz = z1 + uz * ((d0 + d1) * 0.5);
    const rotY = Math.atan2(-dz, dx);
    const headerY = 2.22;
    const transomH = OFFICE_WALL_H - headerY - 0.14;

    const transom = new THREE.Mesh(G.box(span, transomH, 0.036), glassPaneMat);
    transom.position.set(cx, headerY + 0.04 + transomH * 0.5, cz);
    transom.rotation.y = rotY;
    root.add(transom);

    const headerBar = new THREE.Mesh(G.box(span, 0.056, 0.078), mullionMat);
    headerBar.position.set(cx, headerY, cz);
    headerBar.rotation.y = rotY;
    root.add(headerBar);

    const topBar = new THREE.Mesh(G.box(span, 0.084, 0.078), mullionMat);
    topBar.position.set(cx, OFFICE_WALL_H - 0.042, cz);
    topBar.rotation.y = rotY;
    root.add(topBar);
  }

  /**
   * Builds a solid architectural core wall (camera pulls in front of `tag: 'wall'`).
   */
  function addSolidWall(cx, cz, w, d, { h = OFFICE_WALL_H, mat = coreWallMat, y = null } = {}) {
    const cy = y != null ? y : h * 0.5;
    const mesh = new THREE.Mesh(G.box(w, h, d), mat);
    enableSmartShadows(mesh, true, true);
    registry.addStaticBox({
      size: [w, h, d],
      pos: [cx, cy, cz],
      mesh,
      material: registry.materials.wood,
      climbable: false,
      tag: 'wall',
    });
  }

  function addSignPlaque(title, pos, rotY = 0, opts = {}) {
    createSignPlaque(registry, { title, pos, rotY, ...opts, parent: root });
  }

  // ─── 4. Exterior Perimeter Glass Curtain Walls ─────────────────────────────
  // Trim North & South corners slightly so perpendicular curtain-wall mullions never overlap
  addGlassWall(X_EAST, Z_MIN, X_EAST, Z_MAX, { mullionStep: 2.4 }); // East
  addGlassWall(X_SW, Z_MAX, X_NW, Z_MIN, { mullionStep: 2.4 }); // Slanted West
  addGlassWall(X_NW, Z_MIN, X_EAST, Z_MIN, {
    mullionStep: 2.4,
    trimStart: 0.09,
    trimEnd: 0.09,
    skipStartMullion: true,
    skipEndMullion: true,
  }); // North
  addGlassWall(X_EAST, Z_MAX, X_SW, Z_MAX, {
    mullionStep: 2.4,
    trimStart: 0.09,
    trimEnd: 0.09,
    skipStartMullion: true,
    skipEndMullion: true,
  }); // South

  // ─── 5. All Interior Cat-Themed Meeting Room Glass Partitions ──────────────
  const glassRoomOpts = { frostedBand: true, mullionStep: 1.8, isInterior: true };

  // Purr-ich (NE large conference room: x ∈ [6.4, 10.5], z ∈ [-12.0, -7.2])
  addGlassWall(6.4, -12.0, 6.4, -7.2, { ...glassRoomOpts, trimStart: 0.09, skipStartMullion: true });
  addGlassWallWithDoor(6.4, -7.2, 10.5, -7.2, 0.95, 1.3, {
    ...glassRoomOpts,
    trimStart: 0.06,
    trimEnd: 0.09,
    skipStartMullion: true,
    skipEndMullion: true,
  });
  addSignPlaque('Purr-ich', [8.15, 1.65, -7.12], 0, { accent: '#4285f4' });

  // NE Huddle Room (next to Purr-ich: x ∈ [3.6, 6.4], z ∈ [-12.0, -7.6])
  addGlassWall(3.6, -12.0, 3.6, -7.6, { ...glassRoomOpts, trimStart: 0.09, skipStartMullion: true });
  addGlassWallWithDoor(3.6, -7.6, 6.4, -7.6, 1.9, 1.2, {
    ...glassRoomOpts,
    trimStart: 0.06,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });

  // Whiskers (NW slanted huddle room: z ∈ [-7.4, -5.0], east glass at x = -3.9)
  addGlassWall(westWallX(-7.4), -7.4, -3.9, -7.4, {
    ...glassRoomOpts,
    trimStart: 0.1,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });
  addGlassWall(westWallX(-5.0), -5.0, -3.9, -5.0, {
    ...glassRoomOpts,
    trimStart: 0.1,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });
  addGlassWallWithDoor(-3.9, -7.4, -3.9, -5.0, 1.7, 1.15, glassRoomOpts);
  addSignPlaque('Whiskers', [-3.82, 1.65, -6.9], Math.PI * 0.5, { accent: '#34a853' });

  // West Phone Booths 1 & 2 (z ∈ [-5.0, -2.4], east glass at x = -4.2)
  addGlassWall(westWallX(-3.7), -3.7, -4.2, -3.7, {
    ...glassRoomOpts,
    trimStart: 0.1,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });
  addGlassWall(westWallX(-2.4), -2.4, -4.2, -2.4, {
    ...glassRoomOpts,
    trimStart: 0.1,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });
  addGlassWallWithDoor(-4.2, -5.0, -4.2, -3.7, 0.65, 0.95, {
    ...glassRoomOpts,
    trimStart: 0.06,
    skipStartMullion: true,
  });
  addGlassWallWithDoor(-4.2, -3.7, -4.2, -2.4, 0.65, 0.95, {
    ...glassRoomOpts,
    trimStart: 0.06,
    skipStartMullion: true,
  });

  // Clawdorf (West slanted meeting room: z ∈ [-2.4, +0.2], east glass at x = -4.2)
  addGlassWall(westWallX(0.2), 0.2, -4.2, 0.2, {
    ...glassRoomOpts,
    trimStart: 0.1,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });
  addGlassWallWithDoor(-4.2, -2.4, -4.2, 0.2, 1.85, 1.2, {
    ...glassRoomOpts,
    trimStart: 0.06,
    skipStartMullion: true,
  });
  addSignPlaque('Clawdorf', [-4.12, 1.65, -1.75], Math.PI * 0.5, { accent: '#fbbc05' });

  // Catnip (South conference room: x ∈ [-1.6, +1.8], z ∈ [+8.4, +12.0])
  addGlassWall(-1.6, 8.4, -1.6, 12.0, { ...glassRoomOpts, trimEnd: 0.09, skipEndMullion: true });
  addGlassWall(1.8, 8.4, 1.8, 12.0, { ...glassRoomOpts, trimEnd: 0.09, skipEndMullion: true });
  addGlassWallWithDoor(-1.6, 8.4, 1.8, 8.4, 2.55, 1.3, {
    ...glassRoomOpts,
    trimStart: 0.06,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });
  addSignPlaque('Catnip', [-0.45, 1.65, 8.32], Math.PI, { accent: '#ea4335' });

  // SE Huddle Room (next to Catnip: x ∈ [+1.8, +3.9], z ∈ [+9.0, +12.0])
  addGlassWall(3.9, 9.0, 3.9, 12.0, { ...glassRoomOpts, trimEnd: 0.09, skipEndMullion: true });
  addGlassWallWithDoor(1.8, 9.0, 3.9, 9.0, 1.05, 1.15, {
    ...glassRoomOpts,
    trimStart: 0.06,
    trimEnd: 0.06,
    skipStartMullion: true,
    skipEndMullion: true,
  });

  // ─── 6. Central Architectural Core (exact non-overlapping butt-joints) ──────
  // 6a. North Core Block (Print & Collab Room: x ∈ [-2.8, 2.6], z ∈ [-6.11, -3.09])
  addSolidWall(-0.1, -6.0, 5.4, 0.22); // North core wall (z ∈ [-6.11, -5.89])
  addSolidWall(-0.1, -3.2, 5.4, 0.22); // Divider wall (z ∈ [-3.31, -3.09])
  addSolidWall(2.49, -4.6, 0.22, 2.56); // East core wall (z ∈ [-5.88, -3.32])
  addSolidWall(-2.69, -4.6, 0.22, 2.56); // West core wall (z ∈ [-5.88, -3.32])

  // North Core Lounge Booths facing North Seating (3 cozy alcove seats)
  for (let i = -1; i <= 1; i++) {
    const bx = -0.1 + i * 1.55;
    const seatMesh = new THREE.Mesh(G.box(1.25, 0.44, 0.64), boothFabricMat);
    enableSmartShadows(seatMesh, true, true);
    registry.addStaticBox({
      size: [1.25, 0.44, 0.64],
      pos: [bx, 0.22, -6.48],
      mesh: seatMesh,
      material: registry.materials.wood,
      climbable: true,
      tag: 'block:north_booth',
    });
    const backMesh = new THREE.Mesh(G.box(1.25, 0.95, 0.12), boothFabricMat);
    backMesh.position.set(bx, 0.55, -6.2); // Cleanly clear of north core wall (-6.11)
    root.add(backMesh);
  }

  // 6b. Women & Men Restrooms (x ∈ [-2.8, 2.6], z ∈ [-3.09, -0.54])
  addSolidWall(-0.1, -1.815, 0.2, 2.52); // Central spine wall
  addSolidWall(-0.1, -0.42, 5.4, 0.24); // South restroom wall (z ∈ [-0.54, -0.30])
  addSolidWall(-2.7, -2.47, 0.2, 1.22); // West privacy baffle
  addSolidWall(2.5, -2.47, 0.2, 1.22); // East privacy baffle

  addSignPlaque('Women', [-2.83, 1.72, -2.4], -Math.PI * 0.5, { accent: '#9333ea', width: 0.6 });
  addSignPlaque('Men', [2.63, 1.72, -2.4], Math.PI * 0.5, { accent: '#9333ea', width: 0.52 });

  // Restroom Vanity Counters (climbable, top at y = OFFICE_VANITY_H = 0.84)
  for (const vx of [-1.4, 1.2]) {
    const vanity = new THREE.Mesh(G.box(1.9, OFFICE_VANITY_H, 0.54), counterTopMat);
    enableSmartShadows(vanity, true, true);
    registry.addStaticBox({
      size: [1.9, OFFICE_VANITY_H, 0.54],
      pos: [vx, OFFICE_VANITY_H * 0.5, -0.83],
      mesh: vanity,
      material: registry.materials.wood,
      climbable: true,
      tag: 'block:restroom_vanity',
    });
    // Mirror mounted cleanly proud of south restroom wall (-0.54)
    const mirror = new THREE.Mesh(G.box(1.6, 0.9, 0.03), stainlessMat);
    mirror.position.set(vx, 1.55, -0.57);
    root.add(mirror);
  }

  // Interactive shreddable Toilet Paper Holders in both Women & Men restrooms
  createToiletPaperHolder(registry, {
    id: 'unroll_tp_office_women',
    pos: [-0.22, 0.64, -2.15],
    rotY: -Math.PI * 0.5,
    prompt: 'Shred Office Toilet Paper!',
    scoreValue: 140,
    scoreLabel: 'Shredded Office Restroom TP!',
    category: 'shelf_fall',
    parent: root,
  });
  createToiletPaperHolder(registry, {
    id: 'unroll_tp_office_men',
    pos: [0.02, 0.64, -2.15],
    rotY: Math.PI * 0.5,
    prompt: 'Shred Office Toilet Paper!',
    scoreValue: 140,
    scoreLabel: 'Shredded Office Restroom TP!',
    category: 'shelf_fall',
    parent: root,
  });

  // 6c. Microkitchen / Coffee Bar (x ∈ [-2.8, 2.6], z ∈ [-0.30, +2.2])
  // Warm peach accent backsplash mounted cleanly proud of south restroom wall (-0.30)
  const backsplash = new THREE.Mesh(G.box(5.1, 1.4, 0.04), peachAccentMat);
  backsplash.position.set(-0.1, 1.45, -0.26);
  root.add(backsplash);

  // Long climbable Microkitchen Counter (top y = OFFICE_COUNTER_H = 0.90)
  const mkBase = new THREE.Mesh(G.box(4.6, OFFICE_COUNTER_H - 0.06, 0.72), cabinetMat);
  mkBase.position.set(-0.1, (OFFICE_COUNTER_H - 0.06) * 0.5, 0.14);
  root.add(mkBase);

  const mkTop = new THREE.Mesh(G.box(4.68, 0.06, 0.78), counterTopMat);
  enableSmartShadows(mkTop, true, true);
  registry.addStaticBox({
    size: [4.68, OFFICE_COUNTER_H, 0.78],
    pos: [-0.1, OFFICE_COUNTER_H * 0.5, 0.14],
    mesh: null,
    material: registry.materials.wood,
    climbable: true,
    tag: 'block:microkitchen_counter',
  });
  mkTop.position.set(-0.1, OFFICE_COUNTER_H - 0.03, 0.14);
  root.add(mkTop);

  // Knockable Chrome Barista Espresso Machine on east end of microkitchen counter
  createEspressoMachine(registry, {
    id: 'office_espresso',
    pos: [1.65, OFFICE_COUNTER_H, 0.08],
    rot: [0, 0, 0],
    onSurface: true,
    category: 'kitchen',
    scoreValue: 165,
    label: 'Wrecked Microkitchen Espresso Machine!',
  });

  // Two microkitchen bistro tables (top y = OFFICE_DESK_H = 0.74)
  for (const tx of [-1.25, 1.05]) {
    addRoundTable(tx, 1.52, 0.46, OFFICE_DESK_H);
  }

  // 6d. Elevator Lobby (z ∈ [+2.22, +4.97])
  addSolidWall(-0.85, 3.6, 3.9, 2.75); // Elevator shaft core block (x ∈ [-2.8, +1.1])
  // Brushed stainless elevator doors proudly layered in front of frames (no coplanar overlap!)
  for (const ez of [2.9, 4.3]) {
    const frame = new THREE.Mesh(G.box(0.06, 2.25, 1.1), mullionMat);
    frame.position.set(1.13, 1.125, ez); // x ∈ [1.10, 1.16]
    const doorL = new THREE.Mesh(G.box(0.03, 2.15, 0.48), stainlessMat);
    doorL.position.set(1.18, 1.075, ez - 0.25); // x ∈ [1.165, 1.195]
    const doorR = new THREE.Mesh(G.box(0.03, 2.15, 0.48), stainlessMat);
    doorR.position.set(1.18, 1.075, ez + 0.25);
    root.add(frame, doorL, doorR);
  }
  addSignPlaque('TECH HQ · 4F', [1.15, 2.05, 3.6], Math.PI * 0.5, {
    subtitle: 'Zürich · Open Floor',
    accent: '#4285f4',
    width: 1.25,
    height: 0.36,
  });

  // 6e. Stairwell (z ∈ [+5.0, +7.4], x ∈ [-2.8, +2.6])
  addSolidWall(-2.7, 6.18, 0.22, 2.32); // West stair core wall (cleanly between elevator & glass)
  addGlassWall(-2.58, 7.4, 2.6, 7.4, {
    mullionStep: 1.8,
    isInterior: true,
    trimEnd: 0.06,
    skipEndMullion: true,
  }); // South glass viewing wall
  addGlassWallWithDoor(2.6, 5.0, 2.6, 7.4, 1.2, 1.25, {
    mullionStep: 1.6,
    isInterior: true,
  }); // East entry

  // Climbable architectural stair steps inside the stairwell
  for (let s = 0; s < 6; s++) {
    const sh = 0.22 * (s + 1);
    const stepMesh = new THREE.Mesh(G.box(0.45, sh, 1.8), coreWallMat);
    enableSmartShadows(stepMesh, true, true);
    registry.addStaticBox({
      size: [0.45, sh, 1.8],
      pos: [-2.1 + s * 0.45, sh * 0.5, 6.2],
      mesh: stepMesh,
      material: registry.materials.floor,
      climbable: true,
      tag: 'block:stair_step',
    });
  }

  // ─── 7. Reusable Office Furniture Builders ─────────────────────────────────
  let chairIdx = 0;
  function addOfficeChair(x, z, rotY = 0) {
    createSwivelChair(registry, {
      id: `office_chair_${++chairIdx}`,
      pos: [x, 0, z],
      rotY,
      accentColor: 0x3f4958,
      bodyColor: 0x2b303a,
      metalColor: 0x353b45,
      spinnable: true,
      prompt: 'Spin Office Chair!',
      scoreValue: 40,
      scoreLabel: 'Spun Office Swivel Chair!',
      category: 'desk',
      tag: 'block:office_chair',
      parent: root,
    });
  }

  function addRoundTable(x, z, radius, height) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const top = new THREE.Mesh(G.cyl(radius, radius, 0.05, 16), confTableMat);
    top.position.y = height - 0.025;
    const stem = new THREE.Mesh(G.cyl(0.045, 0.045, height - 0.06, 10), deskLegMat);
    stem.position.y = (height - 0.06) * 0.5;
    const foot = new THREE.Mesh(G.cyl(radius * 0.55, radius * 0.6, 0.03, 12), deskLegMat);
    foot.position.y = 0.015;
    g.add(top, stem, foot);
    enableSmartShadows(g, true, true);
    root.add(g);

    registry.addStaticBox({
      size: [radius * 1.85, height, radius * 1.85],
      pos: [x, height * 0.5, z],
      mesh: null,
      material: registry.materials.wood,
      climbable: true,
      tag: 'block:bistro_table',
    });
  }

  function addConferenceTable(cx, cz, w, d, chairsPerSide = 2, orientation = 'ew') {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    const top = new THREE.Mesh(G.box(w, 0.06, d), confTableMat);
    top.position.y = OFFICE_DESK_H - 0.03;
    g.add(top);

    const lx = Math.max(0.2, w * 0.5 - 0.16);
    const lz = Math.max(0.2, d * 0.5 - 0.16);
    for (const sx of [-lx, lx]) {
      for (const sz of [-lz, lz]) {
        const leg = new THREE.Mesh(G.box(0.06, OFFICE_DESK_H - 0.06, 0.06), deskLegMat);
        leg.position.set(sx, (OFFICE_DESK_H - 0.06) * 0.5, sz);
        g.add(leg);
      }
    }
    enableSmartShadows(g, true, true);
    root.add(g);

    registry.addStaticBox({
      size: [w, OFFICE_DESK_H, d],
      pos: [cx, OFFICE_DESK_H * 0.5, cz],
      mesh: null,
      material: registry.materials.wood,
      climbable: true,
      tag: 'block:conference_table',
    });

    // Place climbable chairs neatly along the long edges
    if (orientation === 'ew') {
      const span = w * 0.72;
      for (let i = 0; i < chairsPerSide; i++) {
        const t = chairsPerSide === 1 ? 0 : i / (chairsPerSide - 1) - 0.5;
        const x = cx + t * span;
        addOfficeChair(x, cz - d * 0.5 - 0.36, 0);
        addOfficeChair(x, cz + d * 0.5 + 0.36, Math.PI);
      }
    } else {
      const span = d * 0.72;
      for (let i = 0; i < chairsPerSide; i++) {
        const t = chairsPerSide === 1 ? 0 : i / (chairsPerSide - 1) - 0.5;
        const z = cz + t * span;
        addOfficeChair(cx - w * 0.5 - 0.36, z, Math.PI * 0.5);
        addOfficeChair(cx + w * 0.5 + 0.36, z, -Math.PI * 0.5);
      }
    }
  }

  let monitorIdx = 0;

  /**
   * Builds a back-to-back paired workstation bank (pairs × 2 seats),
   * oriented either 'ew' (rows running West-East) or 'ns' (banks running North-South).
   */
  function addDeskBank(cx, cz, pairs = 2, orientation = 'ew', { withRedPin = false } = {}) {
    const seatW = 1.45;
    const bankLen = pairs * seatW;
    const bankDepth = 1.48; // 2 facing desks of 0.74m each
    const w = orientation === 'ew' ? bankLen : bankDepth;
    const d = orientation === 'ew' ? bankDepth : bankLen;

    const g = new THREE.Group();
    g.position.set(cx, 0, cz);

    // Tabletop
    const top = new THREE.Mesh(G.box(w, 0.05, d), deskTopMat);
    top.position.y = OFFICE_DESK_H - 0.025;
    g.add(top);

    // Center acoustic felt privacy screen
    const divW = orientation === 'ew' ? bankLen - 0.1 : 0.04;
    const divD = orientation === 'ew' ? 0.04 : bankLen - 0.1;
    const divider = new THREE.Mesh(G.box(divW, 0.34, divD), dividerFeltMat);
    divider.position.y = OFFICE_DESK_H + 0.175;
    g.add(divider);

    // Steel frame legs
    const lx = w * 0.5 - 0.12;
    const lz = d * 0.5 - 0.12;
    for (const sx of [-lx, lx]) {
      for (const sz of [-lz, lz]) {
        const leg = new THREE.Mesh(G.box(0.05, OFFICE_DESK_H - 0.05, 0.05), deskLegMat);
        leg.position.set(sx, (OFFICE_DESK_H - 0.05) * 0.5, sz);
        g.add(leg);
      }
    }

    // Fun desk Easter egg: Red location-pin trophy on East Row 4
    if (withRedPin) {
      const pinBase = new THREE.Mesh(G.cyl(0.14, 0.18, 0.04, 14), deskLegMat);
      pinBase.position.set(w * 0.5 - 0.22, OFFICE_DESK_H + 0.02, 0);
      const pinCone = new THREE.Mesh(G.cone(0.16, 0.36, 14), redPinMat);
      pinCone.rotation.x = Math.PI;
      pinCone.position.set(w * 0.5 - 0.22, OFFICE_DESK_H + 0.22, 0);
      const pinHead = new THREE.Mesh(G.sphere(0.17, 14, 12), redPinMat);
      pinHead.position.set(w * 0.5 - 0.22, OFFICE_DESK_H + 0.44, 0);
      g.add(pinBase, pinCone, pinHead);
    }

    enableSmartShadows(g, true, true);
    root.add(g);

    // Single clean climbable collider for the desk bank
    registry.addStaticBox({
      size: [w, OFFICE_DESK_H, d],
      pos: [cx, OFFICE_DESK_H * 0.5, cz],
      mesh: null,
      material: registry.materials.wood,
      climbable: true,
      tag: 'block:desk_bank',
    });

    // Knockable dynamic monitors + climbable office chairs per workstation
    const monDist = 0.2;
    for (let i = 0; i < pairs; i++) {
      const offset = (i - (pairs - 1) * 0.5) * seatW;
      for (const side of [-1, 1]) {
        let mx;
        let mz;
        let mRotY;
        if (orientation === 'ew') {
          mx = cx + offset;
          mz = cz + side * monDist;
          mRotY = side > 0 ? 0 : Math.PI;
          addOfficeChair(cx + offset, cz + side * (bankDepth * 0.5 + 0.36), side > 0 ? Math.PI : 0);
        } else {
          mx = cx + side * monDist;
          mz = cz + offset;
          mRotY = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          addOfficeChair(cx + side * (bankDepth * 0.5 + 0.36), cz + offset, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
        }

        createOfficeMonitor(registry, {
          id: `office_monitor_${++monitorIdx}`,
          pos: [mx, OFFICE_DESK_H, mz],
          rot: [0, mRotY, 0],
          screenPreset: getMonitorPresetByIndex(monitorIdx),
        });
      }
    }
  }

  // ─── 8. Populate All 4 Colored Carpet Seating Sections ─────────────────────
  // North Seating (Blue carpet): 2 N-S desk banks
  addDeskBank(-1.85, -9.35, 2, 'ns');
  addDeskBank(1.25, -9.35, 2, 'ns');

  // East Seating (Red carpet): 5 E-W desk rows
  addDeskBank(7.2, -5.0, 2, 'ew');
  addDeskBank(7.2, -1.7, 2, 'ew');
  addDeskBank(7.2, 1.6, 2, 'ew');
  addDeskBank(7.2, 4.9, 2, 'ew', { withRedPin: true });
  addDeskBank(7.2, 8.8, 2, 'ew');

  // West Seating (Green carpet): 3 widening E-W desk rows
  addDeskBank(-6.0, 2.0, 2, 'ew');
  addDeskBank(-6.45, 4.45, 2, 'ew');
  addDeskBank(-7.05, 6.65, 3, 'ew');

  // Southwest Seating (Yellow carpet): 3 N-S desk banks
  addDeskBank(-8.6, 9.85, 2, 'ns');
  addDeskBank(-6.0, 9.85, 2, 'ns');
  addDeskBank(-3.45, 9.85, 2, 'ns');

  // ─── 9. Populate All Glass-Walled Meeting Rooms ────────────────────────────
  // Purr-ich (NE)
  addConferenceTable(8.45, -9.6, 1.55, 2.85, 3, 'ns');
  // NE Huddle Room
  addConferenceTable(4.95, -9.75, 1.15, 1.6, 2, 'ns');
  // Whiskers (NW slanted)
  addConferenceTable(-4.95, -6.2, 1.05, 1.15, 1, 'ns');
  // Phone Booths 1 & 2
  addConferenceTable(-5.15, -4.35, 0.95, 0.65, 1, 'ew');
  addConferenceTable(-5.35, -3.05, 0.95, 0.65, 1, 'ew');
  // Clawdorf (West slanted)
  addConferenceTable(-5.7, -1.1, 1.6, 1.15, 2, 'ew');
  // Catnip (South)
  addConferenceTable(0.05, 10.2, 1.35, 2.05, 2, 'ns');
  // SE Huddle Room
  addConferenceTable(2.9, 10.65, 1.1, 1.05, 1, 'ew');

  // ─── 10. Subtle Exterior City-Block Context Beyond the Glass ───────────────
  const contextBuildings = [
    [-19.5, 5.5, -6.0, 6.0, 11.0, 16.0],
    [18.5, 6.0, -4.0, 6.5, 12.0, 18.0],
    [18.5, 4.5, 11.0, 6.0, 9.0, 9.0],
    [2.0, 5.0, -21.0, 18.0, 10.0, 6.0],
    [-4.0, 4.5, 21.5, 20.0, 9.0, 5.5],
  ];
  for (const [bx, by, bz, bw, bh, bd] of contextBuildings) {
    const bMesh = new THREE.Mesh(G.box(bw, bh, bd), skylineBuildingMat);
    bMesh.position.set(bx, by, bz);
    bMesh.castShadow = false;
    bMesh.receiveShadow = false;
    root.add(bMesh);
  }

  return { mesh: root };
}
