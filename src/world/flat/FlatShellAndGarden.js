import * as THREE from 'three';
import { enableSmartShadows } from '../../core/gfxUtils.js';
import {
  FLAT_WALL_H,
  FLAT_EXT_T,
  FLAT_INT_T,
  FLAT_ROOMS,
  FLAT_DOORS,
  FLAT_WINDOWS,
} from '../../core/flatLayout.js';
import {
  createTerrazzoTextures,
  createParquetTextures,
  createPlattenTileTextures,
  createSitzplatzPaverTextures,
  createSichtbetonTextures,
  createAbriebPlasterTextures,
  createLawnGrassTextures,
  createMulchSoilTextures,
  createHedgeFoliageTextures,
  createWoodVeneerTextures,
  createAwningStripeTexture,
  createDoormatTextures,
  createSoccerBallTexture,
} from './FlatTextures.js';

const DOOR_OPEN_H = 2.22;
const PATIO_SLIDER_TOP_Y = 2.42;

/**
 * Builds the entire Ground-Floor Swiss Flat ("Wohnung 1") architectural shell,
 * zoned floor slabs, walls with doorway & window cutouts, transparent glass panes,
 * ajar interior wooden doors + EI30 entrance door, Sichtbeton ceiling + overhanging
 * Sitzplatz soffit with ROR 159mm columns & El-Sonnenstoren striped awning,
 * sunny Grassy Garden enclosure, trees/flowerbeds/birdbath, Sitzplatz patio furniture,
 * 15 dynamic 'garden' chaos props, and the strict 3-light level lighting rig.
 */
export function buildFlatShellAndGarden(registry) {
  const { scene } = registry;
  const root = new THREE.Group();
  root.name = 'FlatShellAndGarden';
  scene.add(root);

  // Shared architectural materials (strictly MeshStandardMaterial / MeshBasicMaterial)
  const anthraciteMat = new THREE.MeshStandardMaterial({
    color: 0x2b2f35,
    roughness: 0.42,
    metalness: 0.55,
  });

  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xc8cdd3,
    roughness: 0.26,
    metalness: 0.82,
  });

  const whiteDoorMat = new THREE.MeshStandardMaterial({
    color: 0xe4e0d8,
    roughness: 0.52,
    metalness: 0.04,
  });

  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: 0xd9d4ca,
    roughness: 0.58,
    metalness: 0.04,
  });

  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xd8eef9,
    transparent: true,
    opacity: 0.16,
    roughness: 0.12,
    metalness: 0.08,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const stoneSillMat = new THREE.MeshStandardMaterial({
    color: 0x9b978f,
    roughness: 0.68,
    metalness: 0.06,
  });

  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0xd6d1c7,
    roughness: 0.6,
    metalness: 0.03,
  });

  // =========================================================================
  // 1. MASTER GROUND COLLIDERS & ZONED ARCHITECTURAL FLOOR SLABS
  // =========================================================================
  const lawnTex = createLawnGrassTextures([16, 15]);
  const lawnMat = new THREE.MeshStandardMaterial({
    map: lawnTex.map,
    bumpMap: lawnTex.bumpMap,
    bumpScale: 0.018,
    roughness: 0.88,
    metalness: 0.0,
  });

  // Vast sunlit green grassy lawn (x = -22..22, z = -20..22, top surface y = -0.03)
  const lawnW = 44.0;
  const lawnD = 42.0;
  const lawnThick = 0.5;
  const lawnMesh = new THREE.Mesh(
    new THREE.BoxGeometry(lawnW, lawnThick, lawnD),
    lawnMat
  );
  lawnMesh.receiveShadow = true;
  lawnMesh.castShadow = false;
  registry.addStaticBox({
    size: [lawnW, lawnThick, lawnD],
    pos: [0.0, -0.03 - lawnThick * 0.5, 1.0],
    mesh: lawnMesh,
    material: registry.materials.floor,
    tag: 'floor',
  });

  // Master indoor floor physics colliders (top surface at exact y = 0.00m, FB ±0.00)
  // West Wing (Kitchen + Dining/Living, north of Sitzplatz z = 3.97)
  registry.addStaticBox({
    size: [5.68, 0.4, 10.02],
    pos: [-4.66, -0.2, -1.03],
    material: registry.materials.floor,
    tag: 'floor',
  });
  // Central & East Wing (Abstellraum, Baths, Entrée, Zimmer 01, 02, 03, 04)
  registry.addStaticBox({
    size: [9.0, 0.4, 12.4],
    pos: [2.68, -0.2, 0.16],
    material: registry.materials.floor,
    tag: 'floor',
  });

  // Stepped Sitzplatz outdoor stone patio collider & slab (FB -0.01 -> topY = -0.01)
  const sp = FLAT_ROOMS.sitzplatz;
  const spW = sp.maxX - sp.minX; // 5.56m
  const spD = sp.maxZ - sp.minZ; // 3.76m
  const spTex = createSitzplatzPaverTextures([spW / 1.2, spD / 1.2]);
  const spMat = new THREE.MeshStandardMaterial({
    map: spTex.map,
    bumpMap: spTex.bumpMap,
    bumpScale: 0.016,
    roughness: 0.78,
    metalness: 0.04,
  });
  const spSlabH = 0.12;
  const spMesh = new THREE.Mesh(new THREE.BoxGeometry(spW, spSlabH, spD), spMat);
  spMesh.receiveShadow = true;
  spMesh.castShadow = false;
  registry.addStaticBox({
    size: [spW, spSlabH, spD],
    pos: [(sp.minX + sp.maxX) * 0.5, -0.01 - spSlabH * 0.5, (sp.minZ + sp.maxZ) * 0.5],
    mesh: spMesh,
    material: registry.materials.floor,
    tag: 'floor',
  });

  // Clean gravel / granite curb trim around Sitzplatz perimeter
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x7d7a73,
    roughness: 0.82,
    metalness: 0.05,
  });
  const southCurb = new THREE.Mesh(new THREE.BoxGeometry(spW + 0.12, 0.03, 0.08), curbMat);
  southCurb.position.set((sp.minX + sp.maxX) * 0.5, -0.02, sp.maxZ + 0.04);
  southCurb.receiveShadow = true;
  root.add(southCurb);

  const westCurb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, spD + 0.08), curbMat);
  westCurb.position.set(sp.minX - 0.04, -0.02, (sp.minZ + sp.maxZ) * 0.5);
  westCurb.receiveShadow = true;
  root.add(westCurb);

  // Helper for zoned indoor visual floor slabs (top surface at y = 0.004)
  function addIndoorFloorZone(minX, maxX, minZ, maxZ, kind) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    let texPair;
    let roughness = 0.52;
    let bumpScale = 0.01;

    if (kind === 'terrazzo') {
      texPair = createTerrazzoTextures([w / 2.2, d / 2.2]);
      roughness = 0.44;
      bumpScale = 0.008;
    } else if (kind === 'parquet') {
      texPair = createParquetTextures([w / 1.9, d / 1.9]);
      roughness = 0.52;
      bumpScale = 0.012;
    } else {
      texPair = createPlattenTileTextures([w / 1.8, d / 1.8]);
      roughness = 0.48;
      bumpScale = 0.011;
    }

    const mat = new THREE.MeshStandardMaterial({
      map: texPair.map,
      bumpMap: texPair.bumpMap,
      bumpScale,
      roughness,
      metalness: 0.03,
    });
    const slabT = 0.008;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, slabT, d), mat);
    mesh.position.set((minX + maxX) * 0.5, 0.004 - slabT * 0.5, (minZ + maxZ) * 0.5);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    root.add(mesh);
  }

  // Terrazzofino zones (Kitchen, Living/Dining, Entrée)
  addIndoorFloorZone(
    FLAT_ROOMS.kitchen.minX,
    -1.96,
    FLAT_ROOMS.kitchen.minZ,
    FLAT_ROOMS.kitchen.maxZ,
    'terrazzo'
  );
  addIndoorFloorZone(
    FLAT_ROOMS.livingDining.minX,
    -1.96,
    FLAT_ROOMS.livingDining.minZ,
    FLAT_ROOMS.livingDining.maxZ,
    'terrazzo'
  );
  addIndoorFloorZone(
    -1.96,
    FLAT_ROOMS.entree.maxX,
    -0.78,
    0.815,
    'terrazzo'
  );

  // Parkett zones (Zimmer 01, 02, 03, 04 Neck & Main)
  addIndoorFloorZone(1.865, FLAT_ROOMS.zimmer01.maxX, FLAT_ROOMS.zimmer01.minZ, -0.74, 'parquet');
  addIndoorFloorZone(FLAT_ROOMS.zimmer02.minX, 0.96, 0.815, FLAT_ROOMS.zimmer02.maxZ, 'parquet');
  addIndoorFloorZone(0.96, 3.915, 0.815, FLAT_ROOMS.zimmer03.maxZ, 'parquet');
  addIndoorFloorZone(3.915, FLAT_ROOMS.zimmer04Neck.maxX, 0.815, FLAT_ROOMS.zimmer04Neck.maxZ, 'parquet');
  addIndoorFloorZone(3.915, FLAT_ROOMS.zimmer04Main.maxX, FLAT_ROOMS.zimmer04Main.minZ, FLAT_ROOMS.zimmer04Main.maxZ, 'parquet');

  // Platten ceramic bath tile zones (Abstellraum, Dusche/WC, Bad/WC + doorway vestibule)
  addIndoorFloorZone(-1.96, -0.235, FLAT_ROOMS.abstellraum.minZ, -3.215, 'tile');
  addIndoorFloorZone(-0.235, 1.865, FLAT_ROOMS.duscheWc.minZ, -3.215, 'tile');
  addIndoorFloorZone(-1.96, 1.145, -3.215, -1.4, 'tile');
  addIndoorFloorZone(-0.21, 0.71, -1.4, -0.78, 'tile'); // Bad/WC doorway vestibule

  // Brushed aluminum threshold transition strips at interior doorways
  function addThresholdStrip(x, z, len, axis) {
    const w = axis === 'x' ? len : 0.032;
    const d = axis === 'x' ? 0.032 : len;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.003, d), stainlessMat);
    strip.position.set(x, 0.005, z);
    strip.receiveShadow = true;
    root.add(strip);
  }
  addThresholdStrip(FLAT_DOORS.abstellraum.x, FLAT_DOORS.abstellraum.z, FLAT_DOORS.abstellraum.width, 'z');
  addThresholdStrip(FLAT_DOORS.badWc.x, -0.78, FLAT_DOORS.badWc.width, 'x');
  addThresholdStrip(FLAT_DOORS.duscheWc.x, FLAT_DOORS.duscheWc.z, FLAT_DOORS.duscheWc.width, 'z');
  addThresholdStrip(FLAT_DOORS.zimmer01.x, FLAT_DOORS.zimmer01.z, FLAT_DOORS.zimmer01.width, 'x');
  addThresholdStrip(FLAT_DOORS.zimmer02.x, FLAT_DOORS.zimmer02.z, FLAT_DOORS.zimmer02.width, 'x');
  addThresholdStrip(FLAT_DOORS.zimmer03.x, FLAT_DOORS.zimmer03.z, FLAT_DOORS.zimmer03.width, 'x');
  addThresholdStrip(FLAT_DOORS.zimmer04.x, FLAT_DOORS.zimmer04.z, FLAT_DOORS.zimmer04.width, 'x');

  // =========================================================================
  // 2. WALL, WINDOW & DOORWAY CUTOUT SYSTEM (tag: 'wall' & tag: 'window_glass')
  // =========================================================================
  const plasterMatCache = new Map();
  function makePlasterBoxMesh(w, h, d, spanLen) {
    const repX = Math.round(Math.max(0.4, spanLen / 2.4) * 4) / 4;
    const repY = Math.round(Math.max(0.3, h / 2.4) * 4) / 4;
    const key = `${repX}_${repY}`;
    let mat = plasterMatCache.get(key);
    if (!mat) {
      const tex = createAbriebPlasterTextures([repX, repY]);
      mat = new THREE.MeshStandardMaterial({
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 0.012,
        roughness: 0.86,
        metalness: 0.02,
      });
      plasterMatCache.set(key, mat);
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function addSolidWallBox(cx, cy, cz, w, h, d, spanLen, withBaseboard = true) {
    const mesh = makePlasterBoxMesh(w, h, d, spanLen);
    registry.addStaticBox({
      size: [w, h, d],
      pos: [cx, cy, cz],
      mesh,
      material: registry.materials.wood,
      tag: 'wall',
    });

    // Subtle skirting baseboard if segment rests on floor
    if (withBaseboard && cy - h * 0.5 < 0.02 && spanLen > 0.16) {
      const skH = 0.058;
      const skMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.012, skH, d + 0.012),
        baseboardMat
      );
      skMesh.position.set(cx, skH * 0.5 + 0.004, cz);
      skMesh.receiveShadow = true;
      root.add(skMesh);
    }
  }

  /**
   * Builds a Swiss anthracite-aluminum double/single casement window assembly
   * inside an exterior wall cutout + registers a `tag: 'window_glass'` collider.
   */
  function buildWindowAssembly({ axis, fixedCoord, center, width, sillY, topY, wallT }) {
    const h = topY - sillY;
    const cy = sillY + h * 0.5;
    const cx = axis === 'x' ? center : fixedCoord;
    const cz = axis === 'x' ? fixedCoord : center;

    const group = new THREE.Group();
    group.position.set(cx, cy, cz);
    if (axis === 'z') {
      group.rotation.y = Math.PI * 0.5;
    }

    const frameT = 0.055;
    const frameDepth = Math.min(wallT * 0.55, 0.13);

    // Outer perimeter anthracite aluminum frame (top, bottom, left, right)
    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(width, frameT, frameDepth),
      anthraciteMat
    );
    topBar.position.set(0, h * 0.5 - frameT * 0.5, 0);
    topBar.castShadow = true;
    group.add(topBar);

    const botBar = new THREE.Mesh(
      new THREE.BoxGeometry(width, frameT, frameDepth),
      anthraciteMat
    );
    botBar.position.set(0, -h * 0.5 + frameT * 0.5, 0);
    botBar.castShadow = true;
    group.add(botBar);

    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(
        new THREE.BoxGeometry(frameT, h - frameT * 2, frameDepth),
        anthraciteMat
      );
      jamb.position.set(side * (width * 0.5 - frameT * 0.5), 0, 0);
      jamb.castShadow = true;
      group.add(jamb);
    }

    // Center vertical casement mullion + stainless window handle for double windows (> 1.3m)
    if (width > 1.3) {
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, h - frameT * 2, frameDepth * 0.92),
        anthraciteMat
      );
      mullion.castShadow = true;
      group.add(mullion);

      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.11, 0.035),
        stainlessMat
      );
      handle.position.set(0.025, -0.05, frameDepth * 0.45);
      group.add(handle);
    }

    // Stone / aluminum window sill ledge
    const sillLedge = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.04, 0.028, wallT + 0.055),
      stoneSillMat
    );
    sillLedge.position.set(0, -h * 0.5 - 0.012, 0);
    sillLedge.receiveShadow = true;
    group.add(sillLedge);

    // Low-opacity 0.16 transparent glass pane
    const glassPane = new THREE.Mesh(
      new THREE.PlaneGeometry(width - frameT * 1.6, h - frameT * 1.6),
      windowGlassMat
    );
    group.add(glassPane);

    root.add(group);

    // Transparent window glass static collider (`tag: 'window_glass'` so camera raycast sees through!)
    const glassBoxSize =
      axis === 'x'
        ? [width, h, 0.08]
        : [0.08, h, width];
    registry.addStaticBox({
      size: glassBoxSize,
      pos: [cx, cy, cz],
      material: registry.materials.glass,
      tag: 'window_glass',
    });
  }

  /**
   * Splits a wall along `axis` ('x' or 'z') around sorted openings (doors or windows).
   */
  function buildSegmentedWall({
    axis,
    fixedCoord,
    thickness,
    start,
    end,
    openings = [],
    withBaseboard = true,
  }) {
    const sorted = [...openings].sort((a, b) => a.center - b.center);
    let cursor = start;

    for (const op of sorted) {
      const o0 = Math.max(cursor, op.center - op.width * 0.5);
      const o1 = Math.min(end, op.center + op.width * 0.5);

      // Solid full-height wall before opening
      if (o0 - cursor > 0.01) {
        const segLen = o0 - cursor;
        const mid = (cursor + o0) * 0.5;
        const cx = axis === 'x' ? mid : fixedCoord;
        const cz = axis === 'x' ? fixedCoord : mid;
        const w = axis === 'x' ? segLen : thickness;
        const d = axis === 'x' ? thickness : segLen;
        addSolidWallBox(cx, FLAT_WALL_H * 0.5, cz, w, FLAT_WALL_H, d, segLen, withBaseboard);
      }

      // Opening span [o0, o1]
      const opLen = o1 - o0;
      if (opLen > 0.02) {
        const mid = (o0 + o1) * 0.5;
        const cx = axis === 'x' ? mid : fixedCoord;
        const cz = axis === 'x' ? fixedCoord : mid;
        const w = axis === 'x' ? opLen : thickness;
        const d = axis === 'x' ? thickness : opLen;

        // Sill wall below window
        if (op.bottomY > 0.015) {
          addSolidWallBox(cx, op.bottomY * 0.5, cz, w, op.bottomY, d, opLen, withBaseboard);
        }

        // Lintel wall above door/window
        const lintelH = FLAT_WALL_H - op.topY;
        if (lintelH > 0.015) {
          addSolidWallBox(
            cx,
            op.topY + lintelH * 0.5,
            cz,
            w,
            lintelH,
            d,
            opLen,
            false
          );
        }

        if (op.kind === 'window') {
          buildWindowAssembly({
            axis,
            fixedCoord,
            center: mid,
            width: opLen,
            sillY: op.bottomY,
            topY: op.topY,
            wallT: thickness,
          });
        }
      }

      cursor = Math.max(cursor, o1);
    }

    // Trailing full-height wall segment
    if (end - cursor > 0.01) {
      const segLen = end - cursor;
      const mid = (cursor + end) * 0.5;
      const cx = axis === 'x' ? mid : fixedCoord;
      const cz = axis === 'x' ? fixedCoord : mid;
      const w = axis === 'x' ? segLen : thickness;
      const d = axis === 'x' ? thickness : segLen;
      addSolidWallBox(cx, FLAT_WALL_H * 0.5, cz, w, FLAT_WALL_H, d, segLen, withBaseboard);
    }
  }

  // Helper to convert FLAT_WINDOWS entries into wall openings
  const winById = Object.fromEntries(FLAT_WINDOWS.map((w) => [w.id, w]));
  function winOp(id) {
    const w = winById[id];
    return {
      kind: 'window',
      center: w.axis === 'x' ? w.x : w.z,
      width: w.width,
      bottomY: w.sillY,
      topY: w.topY,
    };
  }
  function doorOp(door, h = DOOR_OPEN_H) {
    return {
      kind: 'door',
      center: door.axis === 'x' ? door.x : door.z,
      width: door.width,
      bottomY: 0,
      topY: h,
    };
  }

  // --- EXTERIOR WALLS ---
  // 1. North Exterior Wall (z inner = -5.80, center = -5.92, x = -6.31 .. 5.59)
  buildSegmentedWall({
    axis: 'x',
    fixedCoord: -5.8 - FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: -6.07 - FLAT_EXT_T,
    end: 5.35 + FLAT_EXT_T,
    openings: [winOp('win_dusche_north'), winOp('win_z01_north')],
  });

  // 2. West Kitchen Exterior Wall (x inner = -6.07, center = -6.19, z = -5.80 .. -1.00)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: -6.07 - FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: -5.8,
    end: -1.0,
    openings: [winOp('win_kitchen_west')],
  });

  // 3. West Kitchen -> Dining Step-Out Wall (z inner = -1.00, center = -1.12, x = -7.49 .. -6.07)
  buildSegmentedWall({
    axis: 'x',
    fixedCoord: -1.0 - FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: -7.25 - FLAT_EXT_T,
    end: -6.07,
    openings: [],
  });

  // 4. West Dining & Living Exterior Wall (x inner = -7.25, center = -7.37, z = -1.00 .. 4.06)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: -7.25 - FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: -1.0,
    end: 4.06,
    openings: [winOp('win_dining_west'), winOp('win_living_west')],
  });

  // 5. South Exterior Wall of Zimmer 02, 03, 04 (z inner = 6.12, center = 6.24, x = -2.00 .. 7.175)
  buildSegmentedWall({
    axis: 'x',
    fixedCoord: 6.12 + FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: -2.0,
    end: 6.935 + FLAT_EXT_T,
    openings: [winOp('win_z02_south'), winOp('win_z03_south'), winOp('win_z04_south')],
  });

  // 6. East Exterior / Core Wall (Zimmer 01 + Entrée + Zimmer 04 Neck, x inner = 5.35, center = 5.47)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: 5.35 + FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: -5.8,
    end: 2.74,
    openings: [doorOp(FLAT_DOORS.mainEntrance, DOOR_OPEN_H)],
  });

  // 7. East Zimmer 04 L-Shape Step-Out North Wall (z inner = 2.74, center = 2.62, x = 5.59 .. 7.175)
  buildSegmentedWall({
    axis: 'x',
    fixedCoord: 2.74 - FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: 5.35 + FLAT_EXT_T,
    end: 6.935 + FLAT_EXT_T,
    openings: [],
  });

  // 8. East Zimmer 04 Main Exterior Wall (x inner = 6.935, center = 7.055, z = 2.74 .. 6.12)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: 6.935 + FLAT_EXT_T * 0.5,
    thickness: FLAT_EXT_T,
    start: 2.74,
    end: 6.12,
    openings: [],
  });

  // --- 5.25m FLOOR-TO-CEILING SLIDING GLASS PATIO WALL (Wohnen <-> Sitzplatz, z = 3.97) ---
  {
    const zSlider = 3.97;
    const xLeft = -7.25;
    const xGap0 = -4.55; // open 2.0m slider gap [-4.55, -2.55]
    const xGap1 = -2.55;
    const xRight = -2.0;
    const totalW = xRight - xLeft; // 5.25m
    const lintelH = FLAT_WALL_H - PATIO_SLIDER_TOP_Y;

    // Overhead header lintel across full 5.25m width
    addSolidWallBox(
      (xLeft + xRight) * 0.5,
      PATIO_SLIDER_TOP_Y + lintelH * 0.5,
      zSlider,
      totalW,
      lintelH,
      0.18,
      totalW,
      false
    );

    // Flush recessed double aluminum floor guide rail (visual only, non-blocking)
    const floorTrack = new THREE.Mesh(
      new THREE.BoxGeometry(totalW, 0.005, 0.14),
      anthraciteMat
    );
    floorTrack.position.set((xLeft + xRight) * 0.5, 0.002, zSlider);
    floorTrack.receiveShadow = true;
    root.add(floorTrack);

    // Overhead anthracite slider track bar
    const topTrack = new THREE.Mesh(
      new THREE.BoxGeometry(totalW, 0.055, 0.15),
      anthraciteMat
    );
    topTrack.position.set((xLeft + xRight) * 0.5, PATIO_SLIDER_TOP_Y - 0.027, zSlider);
    root.add(topTrack);

    // Left fixed glass bay (x = -7.25 .. -4.55, width 2.70m)
    const leftW = xGap0 - xLeft;
    const leftCx = (xLeft + xGap0) * 0.5;
    const paneH = PATIO_SLIDER_TOP_Y - 0.055;
    const paneCy = paneH * 0.5 + 0.004;

    const leftGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(leftW - 0.08, paneH - 0.06),
      windowGlassMat
    );
    leftGlass.position.set(leftCx, paneCy, zSlider + 0.025);
    root.add(leftGlass);

    // Vertical mullions for left fixed bay (-7.22, -5.90, -4.57)
    for (const mx of [xLeft + 0.03, (xLeft + xGap0) * 0.5, xGap0 - 0.028]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, paneH, 0.065),
        anthraciteMat
      );
      post.position.set(mx, paneCy, zSlider + 0.025);
      post.castShadow = true;
      root.add(post);
    }

    // Open sliding glass door leaf neatly parked on inner rail (x = -5.62 .. -4.55, z = 3.91)
    const parkedW = 1.07;
    const parkedCx = xGap0 - parkedW * 0.5;
    const parkedGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(parkedW - 0.08, paneH - 0.08),
      windowGlassMat
    );
    parkedGlass.position.set(parkedCx, paneCy, zSlider - 0.045);
    root.add(parkedGlass);

    for (const sx of [xGap0 - parkedW + 0.025, xGap0 - 0.025]) {
      const stile = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, paneH - 0.02, 0.05),
        anthraciteMat
      );
      stile.position.set(sx, paneCy, zSlider - 0.045);
      stile.castShadow = true;
      root.add(stile);
    }
    // Vertical brushed stainless sliding-door pull bar
    const sliderHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.42, 10),
      stainlessMat
    );
    sliderHandle.position.set(xGap0 - 0.065, 1.08, zSlider - 0.09);
    root.add(sliderHandle);

    // Left fixed glass static collider (`tag: 'window_glass'`)
    registry.addStaticBox({
      size: [leftW, paneH, 0.12],
      pos: [leftCx, paneCy, zSlider],
      material: registry.materials.glass,
      tag: 'window_glass',
    });

    // Right fixed glass panel (x = -2.55 .. -2.00, width 0.55m)
    const rightW = xRight - xGap1;
    const rightCx = (xGap1 + xRight) * 0.5;
    const rightGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(rightW - 0.07, paneH - 0.06),
      windowGlassMat
    );
    rightGlass.position.set(rightCx, paneCy, zSlider + 0.025);
    root.add(rightGlass);

    for (const mx of [xGap1 + 0.028, xRight - 0.03]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, paneH, 0.065),
        anthraciteMat
      );
      post.position.set(mx, paneCy, zSlider + 0.025);
      post.castShadow = true;
      root.add(post);
    }

    registry.addStaticBox({
      size: [rightW, paneH, 0.12],
      pos: [rightCx, paneCy, zSlider],
      material: registry.materials.glass,
      tag: 'window_glass',
    });
  }

  // --- INTERIOR PARTITION WALLS ---
  // A. Kitchen East <-> Abstellraum & Bad/WC West (x = -1.96, z = -5.80 .. -1.42)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: -1.96,
    thickness: 0.1,
    start: -5.8,
    end: -1.42,
    openings: [doorOp(FLAT_DOORS.abstellraum)],
  });

  // B. Abstellraum East <-> Dusche/WC West (x = -0.235, T = 0.15, z = -5.80 .. -3.29)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: -0.235,
    thickness: FLAT_INT_T,
    start: -5.8,
    end: -3.29,
    openings: [],
  });

  // C. Abstellraum & Dusche/WC South <-> Bad/WC & Shaft North (z = -3.215, T = 0.15, x = -1.91 .. 1.79)
  buildSegmentedWall({
    axis: 'x',
    fixedCoord: -3.215,
    thickness: FLAT_INT_T,
    start: -1.91,
    end: 1.79,
    openings: [],
  });

  // D. Dusche/WC & Shaft East <-> Zimmer 01 West (x = 1.865, T = 0.15, z = -5.80 .. -0.815)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: 1.865,
    thickness: FLAT_INT_T,
    start: -5.8,
    end: -0.815,
    openings: [doorOp(FLAT_DOORS.duscheWc)],
  });

  // E. Bad/WC East <-> Built-in Closet Shaft West (x = 1.145, T = 0.15, z = -3.14 .. -1.42)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: 1.145,
    thickness: FLAT_INT_T,
    start: -3.14,
    end: -1.42,
    openings: [],
  });

  // F1. Blueprint Putz / Garderobe & Bad/WC South-Entrée North Wall Zone (z = -1.42 .. -0.74)
  {
    const badDoor = FLAT_DOORS.badWc; // { x: 0.25, z: -1.08, width: 0.88 }
    const d0 = badDoor.x - badDoor.width * 0.5; // -0.19
    const d1 = badDoor.x + badDoor.width * 0.5; // +0.69
    const zMid = -1.08;
    const zDepth = 0.68; // -1.42 .. -0.74

    // Left block: Putz | Garderobe built-in wall/joinery (x = -2.01 .. -0.19)
    const leftW = d0 - -2.01;
    addSolidWallBox(-2.01 + leftW * 0.5, FLAT_WALL_H * 0.5, zMid, leftW, FLAT_WALL_H, zDepth, leftW);

    // Flush Swiss architectural Putz / Garderobe cabinet door fronts facing Entrée (z = -0.736)
    const cabSeams = [-1.55, -1.09, -0.64];
    for (const sx of cabSeams) {
      const seam = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 2.38, 0.012),
        doorFrameMat
      );
      seam.position.set(sx, 1.22, -0.738);
      root.add(seam);

      const pull = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.18, 0.018),
        stainlessMat
      );
      pull.position.set(sx + 0.05, 1.05, -0.732);
      root.add(pull);
    }

    // Lintel over Bad/WC doorway vestibule (x = -0.19 .. 0.69, y = 2.22 .. 2.68)
    const badLintelH = FLAT_WALL_H - DOOR_OPEN_H;
    addSolidWallBox(
      badDoor.x,
      DOOR_OPEN_H + badLintelH * 0.5,
      zMid,
      badDoor.width,
      badLintelH,
      zDepth,
      badDoor.width,
      false
    );

    // Right block: Bad/WC SE corner + Hallway shaft front (x = 0.69 .. 1.94)
    const rightW = 1.94 - d1;
    addSolidWallBox(d1 + rightW * 0.5, FLAT_WALL_H * 0.5, zMid, rightW, FLAT_WALL_H, zDepth, rightW);
  }

  // F2. Zimmer 01 South <-> Entrée North Corridor Wall (z = -0.74, T = 0.15, x = 1.94 .. 5.35)
  buildSegmentedWall({
    axis: 'x',
    fixedCoord: -0.74,
    thickness: FLAT_INT_T,
    start: 1.94,
    end: 5.35,
    openings: [doorOp(FLAT_DOORS.zimmer01)],
  });

  // G. Entrée South Corridor Wall <-> Zimmer 02, 03, 04 North (z = 0.815, T = 0.15, x = -1.82 .. 5.35)
  buildSegmentedWall({
    axis: 'x',
    fixedCoord: 0.815,
    thickness: FLAT_INT_T,
    start: -1.82,
    end: 5.35,
    openings: [
      doorOp(FLAT_DOORS.zimmer02),
      doorOp(FLAT_DOORS.zimmer03),
      doorOp(FLAT_DOORS.zimmer04),
    ],
  });

  // H. Living & Sitzplatz East <-> Zimmer 02 West Wall (x = -1.91, T = 0.18, z = 0.74 .. 6.12)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: -1.91,
    thickness: 0.18,
    start: 0.74,
    end: 6.12,
    openings: [],
  });

  // I. Zimmer 02 East <-> Zimmer 03 West Wall (x = 0.96, T = 0.15, z = 0.89 .. 6.12)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: 0.96,
    thickness: FLAT_INT_T,
    start: 0.89,
    end: 6.12,
    openings: [],
  });

  // J. Zimmer 03 East <-> Zimmer 04 West Wall (x = 3.915, T = 0.15, z = 0.89 .. 6.12)
  buildSegmentedWall({
    axis: 'z',
    fixedCoord: 3.915,
    thickness: FLAT_INT_T,
    start: 0.89,
    end: 6.12,
    openings: [],
  });

  // Partial-height Platten ceramic wall tile wainscoting in Bad/WC & Dusche/WC (Wand: Abrieb / Platten)
  {
    const wainscotH = 1.28;
    const tileWallTex = createPlattenTileTextures([2.2, 1.2]);
    const tileWallMat = new THREE.MeshStandardMaterial({
      map: tileWallTex.map,
      bumpMap: tileWallTex.bumpMap,
      bumpScale: 0.009,
      roughness: 0.44,
      metalness: 0.04,
    });
    const strips = [
      // Bad/WC North & West walls
      [-0.42, wainscotH * 0.5, -3.136, 2.95, wainscotH, 0.008],
      [-1.906, wainscotH * 0.5, -2.28, 0.008, wainscotH, 1.7],
      // Dusche/WC West & South walls
      [-0.156, wainscotH * 0.5, -4.54, 0.008, wainscotH, 2.48],
      [0.81, wainscotH * 0.5, -3.294, 1.92, wainscotH, 0.008],
    ];
    for (const [wx, wy, wz, ww, wh, wd] of strips) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), tileWallMat);
      m.position.set(wx, wy, wz);
      m.receiveShadow = true;
      root.add(m);
    }
  }

  // =========================================================================
  // 3. AJAR INTERIOR WOODEN DOORS (~78°, NON-BLOCKING) & EI30 ENTRANCE DOOR
  // =========================================================================
  function buildDoorCasing(cx, cz, width, axis, frameDepth = 0.17) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    if (axis === 'z') g.rotation.y = Math.PI * 0.5;

    const jambT = 0.032;
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(
        new THREE.BoxGeometry(jambT, DOOR_OPEN_H, frameDepth),
        doorFrameMat
      );
      jamb.position.set(side * (width * 0.5 - jambT * 0.5), DOOR_OPEN_H * 0.5, 0);
      g.add(jamb);
    }
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.02, jambT, frameDepth),
      doorFrameMat
    );
    header.position.set(0, DOOR_OPEN_H - jambT * 0.5, 0);
    g.add(header);
    root.add(g);
  }

  /**
   * Decorative ~78° ajar white Swiss wooden door leaf with brushed stainless lever handles
   * on both faces. Purely visual (no physics body) so cats & AI buddy never snag!
   */
  function buildAjarInteriorDoor({ hingeX, hingeZ, leafWidth, hingeAngleRad, handleSide = 1 }) {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0.01, hingeZ);
    pivot.rotation.y = hingeAngleRad;

    const leafH = DOOR_OPEN_H - 0.035;
    const leafT = 0.042;
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(leafWidth, leafH, leafT),
      whiteDoorMat
    );
    leaf.position.set(handleSide * leafWidth * 0.5, leafH * 0.5, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);

    // Brushed stainless Swiss lever handles + rosettes on both sides
    const hx = handleSide * (leafWidth - 0.085);
    const hy = 1.03;
    for (const fz of [-1, 1]) {
      const rosette = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.008, 12),
        stainlessMat
      );
      rosette.rotation.x = Math.PI * 0.5;
      rosette.position.set(hx, hy, fz * (leafT * 0.5 + 0.004));
      pivot.add(rosette);

      const spindle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.038, 8),
        stainlessMat
      );
      spindle.rotation.x = Math.PI * 0.5;
      spindle.position.set(hx, hy, fz * (leafT * 0.5 + 0.02));
      pivot.add(spindle);

      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.016, 0.016),
        stainlessMat
      );
      lever.position.set(hx - handleSide * 0.048, hy, fz * (leafT * 0.5 + 0.038));
      pivot.add(lever);
    }

    root.add(pivot);
  }

  // 1. Abstellraum pocket door (slid into wall pocket with 0.11m visible edge & recessed pull)
  buildDoorCasing(FLAT_DOORS.abstellraum.x - 0.04, FLAT_DOORS.abstellraum.z, FLAT_DOORS.abstellraum.width, 'z', 0.12);
  {
    const pocketLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, DOOR_OPEN_H - 0.04, 0.13),
      whiteDoorMat
    );
    pocketLeaf.position.set(-1.96, (DOOR_OPEN_H - 0.04) * 0.5 + 0.01, -3.685);
    root.add(pocketLeaf);

    const pocketPull = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.095, 0.02),
      stainlessMat
    );
    pocketPull.position.set(-1.96, 1.03, -3.72);
    root.add(pocketPull);
  }

  // 2. Bad / WC ajar door (~78° open along East wall inside Bad/WC)
  buildDoorCasing(FLAT_DOORS.badWc.x, -0.82, FLAT_DOORS.badWc.width, 'x', 0.18);
  buildAjarInteriorDoor({
    hingeX: FLAT_DOORS.badWc.x + FLAT_DOORS.badWc.width * 0.5 - 0.03,
    hingeZ: -1.42,
    leafWidth: 0.8,
    hingeAngleRad: Math.PI * 0.43, // swings North along x ≈ 0.82
    handleSide: 1,
  });

  // 3. Dusche / WC ajar door (~78° open into Zimmer 01 NW clear corner)
  buildDoorCasing(FLAT_DOORS.duscheWc.x, FLAT_DOORS.duscheWc.z, FLAT_DOORS.duscheWc.width, 'z', 0.17);
  buildAjarInteriorDoor({
    hingeX: 1.94,
    hingeZ: FLAT_DOORS.duscheWc.z - FLAT_DOORS.duscheWc.width * 0.5 + 0.03,
    leafWidth: 0.78,
    hingeAngleRad: 0.21, // ~78° open from Z-wall, angled slightly toward North wall
    handleSide: 1,
  });

  // 4. Zimmer 01 ajar door (~78° open into Zimmer 01 along West partition)
  buildDoorCasing(FLAT_DOORS.zimmer01.x, FLAT_DOORS.zimmer01.z, FLAT_DOORS.zimmer01.width, 'x', 0.17);
  buildAjarInteriorDoor({
    hingeX: FLAT_DOORS.zimmer01.x - FLAT_DOORS.zimmer01.width * 0.5 + 0.03,
    hingeZ: -0.815,
    leafWidth: 0.83,
    hingeAngleRad: Math.PI * 0.56, // swings North along x ≈ 2.05
    handleSide: 1,
  });

  // 5. Zimmer 02 ajar door (~78° open into Zimmer 02 along East partition)
  buildDoorCasing(FLAT_DOORS.zimmer02.x, FLAT_DOORS.zimmer02.z, FLAT_DOORS.zimmer02.width, 'x', 0.17);
  buildAjarInteriorDoor({
    hingeX: FLAT_DOORS.zimmer02.x + FLAT_DOORS.zimmer02.width * 0.5 - 0.03,
    hingeZ: 0.89,
    leafWidth: 0.83,
    hingeAngleRad: -Math.PI * 0.44, // swings South along x ≈ 0.78
    handleSide: 1,
  });

  // 6. Zimmer 03 ajar door (~78° open into Zimmer 03 along West partition)
  buildDoorCasing(FLAT_DOORS.zimmer03.x, FLAT_DOORS.zimmer03.z, FLAT_DOORS.zimmer03.width, 'x', 0.17);
  buildAjarInteriorDoor({
    hingeX: FLAT_DOORS.zimmer03.x - FLAT_DOORS.zimmer03.width * 0.5 + 0.03,
    hingeZ: 0.89,
    leafWidth: 0.83,
    hingeAngleRad: -Math.PI * 0.56, // swings South along x ≈ 1.62
    handleSide: 1,
  });

  // 7. Zimmer 04 ajar door (~78° open into Zimmer 04 Neck along West partition)
  buildDoorCasing(FLAT_DOORS.zimmer04.x, FLAT_DOORS.zimmer04.z, FLAT_DOORS.zimmer04.width, 'x', 0.17);
  buildAjarInteriorDoor({
    hingeX: FLAT_DOORS.zimmer04.x - FLAT_DOORS.zimmer04.width * 0.5 + 0.03,
    hingeZ: 0.89,
    leafWidth: 0.83,
    hingeAngleRad: -Math.PI * 0.56, // swings South along x ≈ 4.12
    handleSide: 1,
  });

  // 8. Closed EI30 Wood-Veneered Apartment Main Entrance Door ("Wohnung 1") at x = 5.35, z = 0.0
  {
    const ent = FLAT_DOORS.mainEntrance;
    const walnutTex = createWoodVeneerTextures('walnut', [1, 2]);
    const ei30Mat = new THREE.MeshStandardMaterial({
      map: walnutTex.map,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.01,
      roughness: 0.44,
      metalness: 0.06,
    });

    buildDoorCasing(ent.x + 0.04, ent.z, ent.width, 'z', 0.24);

    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, DOOR_OPEN_H - 0.02, ent.width - 0.05),
      ei30Mat
    );
    registry.addStaticBox({
      size: [0.14, DOOR_OPEN_H, ent.width],
      pos: [ent.x + 0.05, DOOR_OPEN_H * 0.5, ent.z],
      mesh: doorLeaf,
      material: registry.materials.wood,
      tag: 'wall',
    });

    // Security escutcheon plate, stainless lever handle, thumbturn & optical peephole
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.22, 0.042),
      stainlessMat
    );
    plate.position.set(ent.x + 0.012, 1.04, ent.z + 0.38);
    root.add(plate);

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.018, 0.125),
      stainlessMat
    );
    handle.position.set(ent.x - 0.018, 1.07, ent.z + 0.34);
    root.add(handle);

    const peephole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.02, 12),
      stainlessMat
    );
    peephole.rotation.z = Math.PI * 0.5;
    peephole.position.set(ent.x + 0.01, 1.54, ent.z);
    root.add(peephole);

    // Overhead EI30 hydraulic door closer
    const closerBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.055, 0.22),
      stainlessMat
    );
    closerBody.position.set(ent.x - 0.005, 2.11, ent.z - 0.26);
    root.add(closerBody);

    // Blueprint "Schmutzschleuse 1.5m" dark ribbed recessed entrance doormat
    const matTex = createDoormatTextures([2, 1.5]);
    const doormatMat = new THREE.MeshStandardMaterial({
      map: matTex.map,
      bumpMap: matTex.bumpMap,
      bumpScale: 0.016,
      roughness: 0.92,
      metalness: 0.02,
    });
    const doormat = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.006, 1.04),
      doormatMat
    );
    doormat.position.set(ent.x - 0.78, 0.005, ent.z);
    doormat.receiveShadow = true;
    root.add(doormat);

    const matRim = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.004, 1.06),
      stainlessMat
    );
    matRim.position.set(ent.x - 0.78, 0.003, ent.z);
    root.add(matRim);
  }

  // =========================================================================
  // 4. EXPOSED SICHTBETON CEILING, SITZPLATZ SOFFIT, ROR 159MM COLUMNS & AWNING
  // =========================================================================
  // Downward-facing ceiling slabs (`castShadow: false`, `side: THREE.FrontSide`)
  function addCeilingSlab(minX, maxX, minZ, maxZ, painted = false) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const tex = createSichtbetonTextures([w / 2.6, d / 2.6]);
    const mat = new THREE.MeshStandardMaterial({
      color: painted ? 0xd2cec5 : 0xffffff,
      map: tex.map,
      bumpMap: tex.bumpMap,
      bumpScale: painted ? 0.005 : 0.011,
      roughness: 0.82,
      metalness: 0.03,
      side: THREE.FrontSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    // +PI/2 around X rotates +Z normal to -Y (facing downward into rooms, invisible from overhead!)
    plane.rotation.x = Math.PI * 0.5;
    plane.position.set((minX + maxX) * 0.5, FLAT_WALL_H, (minZ + maxZ) * 0.5);
    plane.castShadow = false;
    plane.receiveShadow = false;
    root.add(plane);
  }

  // Indoor Sichtbeton ceiling zones
  addCeilingSlab(-6.31, -1.82, -6.04, -1.0, false); // Kitchen
  addCeilingSlab(-7.49, -1.82, -1.0, 3.97, false); // Living / Dining
  addCeilingSlab(-1.82, 5.59, -6.04, 2.74, false); // Baths, Entrée, Zimmer 01, North Zimmer 02-04
  addCeilingSlab(-1.82, 7.175, 2.74, 6.36, false); // South Zimmer 02, 03, 04 Main
  // Overhanging Sitzplatz soffit ("Decke: Beton gestrichen")
  addCeilingSlab(-7.49, -1.82, 3.97, 7.73, true);

  // Exterior architectural roofline fascia band around top perimeter (y = 2.68..2.86, castShadow: false)
  {
    const fasciaMat = new THREE.MeshStandardMaterial({
      color: 0xc8c3b8,
      roughness: 0.72,
      metalness: 0.06,
    });
    const fasciaH = 0.18;
    const fasciaY = FLAT_WALL_H + fasciaH * 0.5;
    const fasciaBands = [
      // Sitzplatz South & West overhang fascia
      [(-7.49 + -1.82) * 0.5, fasciaY, 7.73 - 0.05, 5.67, fasciaH, 0.1],
      [-7.49 + 0.05, fasciaY, (3.97 + 7.73) * 0.5, 0.1, fasciaH, 3.76],
      [-1.82 - 0.05, fasciaY, (6.36 + 7.73) * 0.5, 0.1, fasciaH, 1.37],
      // South facade fascia over Zimmer 02, 03, 04
      [(-1.82 + 7.175) * 0.5, fasciaY, 6.36 - 0.05, 8.995, fasciaH, 0.1],
      // West facade fascia
      [-7.49 + 0.05, fasciaY, (-1.24 + 3.97) * 0.5, 0.1, fasciaH, 5.21],
      [-6.31 + 0.05, fasciaY, (-6.04 + -1.0) * 0.5, 0.1, fasciaH, 5.04],
      // North facade fascia
      [(-6.31 + 5.59) * 0.5, fasciaY, -6.04 + 0.05, 11.9, fasciaH, 0.1],
    ];
    for (const [fx, fy, fz, fw, fh, fd] of fasciaBands) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), fasciaMat);
      band.position.set(fx, fy, fz);
      band.castShadow = false;
      root.add(band);
    }
  }

  // Recessed warm emissive ceiling downlight discs
  const downlightLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e5,
    emissive: 0xffdfa8,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const downlightCoords = [
    [-4.35, -3.55], // Kitchen Island
    [-4.35, -5.05], // Kitchen Counter
    [-5.65, -0.15], // Dining
    [-4.65, 2.25], // Living
    [-0.85, 0.0], // Entrée West
    [1.65, 0.0], // Entrée Center
    [4.15, 0.0], // Entrée East
    [-1.1, -4.5], // Abstellraum
    [0.8, -4.5], // Dusche/WC
    [-0.4, -2.25], // Bad/WC
    [3.65, -3.25], // Zimmer 01
    [-0.45, 3.5], // Zimmer 02
    [2.44, 3.5], // Zimmer 03
    [5.45, 4.4], // Zimmer 04
    [-5.65, 5.75], // Sitzplatz West
    [-3.35, 5.75], // Sitzplatz East
  ];
  for (const [dx, dz] of downlightCoords) {
    const trim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.012, 14),
      anthraciteMat
    );
    trim.position.set(dx, FLAT_WALL_H - 0.006, dz);
    root.add(trim);

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.014, 14),
      downlightLensMat
    );
    lens.position.set(dx, FLAT_WALL_H - 0.008, dz);
    root.add(lens);
  }

  // Two Blueprint `ROR 159mm ausbetoniert (R60)` Round Concrete Columns at South corners of Sitzplatz
  {
    const colRadius = 0.08; // 159mm diameter
    const colH = FLAT_WALL_H + 0.01;
    const colTex = createSichtbetonTextures([1, 2]);
    const colMat = new THREE.MeshStandardMaterial({
      color: 0xc2beb5,
      map: colTex.map,
      bumpMap: colTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.62,
      metalness: 0.12,
    });

    for (const colX of [-7.25, -2.0]) {
      const colZ = 7.6;
      const colMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(colRadius, colRadius, colH, 20),
        colMat
      );
      colMesh.castShadow = true;
      colMesh.receiveShadow = true;

      registry.addStaticBox({
        size: [colRadius * 2.1, colH, colRadius * 2.1],
        pos: [colX, colH * 0.5 - 0.01, colZ],
        mesh: colMesh,
        material: registry.materials.metal,
        tag: 'column',
      });

      // Galvanized steel base collar plate
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.11, 0.024, 16),
        stainlessMat
      );
      collar.position.set(colX, 0.002, colZ);
      root.add(collar);
    }
  }

  // Blueprint `El-Sonnenstoren` Striped Terracotta/Cream Retractable Sun Awning
  {
    const awnX0 = -7.22;
    const awnX1 = -2.03;
    const awnW = awnX1 - awnX0; // 5.19m
    const awnCx = (awnX0 + awnX1) * 0.5;
    const awnZStart = 7.66;
    const awnExt = 1.38; // extends South over patio edge to z = 9.04
    const tiltRad = 0.24;

    // Anthracite powder-coated cassette box under South soffit beam
    const cassette = new THREE.Mesh(
      new THREE.BoxGeometry(awnW + 0.08, 0.13, 0.15),
      anthraciteMat
    );
    cassette.position.set(awnCx, FLAT_WALL_H - 0.07, awnZStart);
    cassette.castShadow = true;
    root.add(cassette);

    // Sloped striped terracotta/cream canvas canopy
    const awnTex = createAwningStripeTexture([7, 1]);
    const awnMat = new THREE.MeshStandardMaterial({
      map: awnTex.map,
      bumpMap: awnTex.bumpMap,
      bumpScale: 0.008,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const awnGroup = new THREE.Group();
    awnGroup.position.set(awnCx, FLAT_WALL_H - 0.07, awnZStart + 0.05);
    awnGroup.rotation.x = tiltRad;

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(awnW, 0.014, awnExt),
      awnMat
    );
    canopy.position.set(0, 0, awnExt * 0.5);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    awnGroup.add(canopy);

    // Front extruded aluminum drop bar + hanging terracotta/cream valance
    const frontBar = new THREE.Mesh(
      new THREE.BoxGeometry(awnW + 0.04, 0.042, 0.045),
      anthraciteMat
    );
    frontBar.position.set(0, -0.01, awnExt);
    awnGroup.add(frontBar);

    const valance = new THREE.Mesh(
      new THREE.BoxGeometry(awnW, 0.14, 0.01),
      awnMat
    );
    valance.position.set(0, -0.09, awnExt + 0.012);
    valance.rotation.x = -tiltRad; // hangs vertically
    awnGroup.add(valance);

    // Articulated folding aluminum tension arms beneath canopy
    for (const side of [-1, 1]) {
      const armBaseX = side * (awnW * 0.34);
      const arm1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.028, awnExt * 0.54),
        stainlessMat
      );
      arm1.position.set(armBaseX - side * 0.14, -0.045, awnExt * 0.26);
      arm1.rotation.y = side * 0.34;
      awnGroup.add(arm1);

      const arm2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.026, awnExt * 0.54),
        stainlessMat
      );
      arm2.position.set(armBaseX - side * 0.14, -0.045, awnExt * 0.74);
      arm2.rotation.y = -side * 0.34;
      awnGroup.add(arm2);
    }

    root.add(awnGroup);
  }

  // =========================================================================
  // 5. ENCLOSED SUNNY GRASSY GARDEN (HEDGES, TREES, FLOWERBEDS, BIRDBATH)
  // =========================================================================
  const gp = FLAT_ROOMS.gardenPlayable; // minX: -9.8, maxX: 8.2, minZ: -7.2, maxZ: 10.4
  const larchTex = createWoodVeneerTextures('larch', [3, 1]);
  const fenceWoodMat = new THREE.MeshStandardMaterial({
    map: larchTex.map,
    bumpMap: larchTex.bumpMap,
    bumpScale: 0.01,
    roughness: 0.72,
    metalness: 0.04,
  });

  const hedgeMatCache = new Map();
  /**
   * Builds a lush manicured privet hedge + low Swiss larch garden fence segment
   * with a tall static boundary collider (`tag: 'garden_hedge'`) so cats can't leap off-map.
   */
  function addGardenHedgeBorder(x0, z0, x1, z1) {
    const isX = Math.abs(z1 - z0) < 0.05;
    const len = isX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;

    const hedgeH = 1.22;
    const hedgeT = 0.58;
    const repLen = Math.max(1, Math.round((len / 1.5) * 4) / 4);
    let hedgeMat = hedgeMatCache.get(repLen);
    if (!hedgeMat) {
      const hedgeTex = createHedgeFoliageTextures([repLen, 1.2]);
      hedgeMat = new THREE.MeshStandardMaterial({
        map: hedgeTex.map,
        bumpMap: hedgeTex.bumpMap,
        bumpScale: 0.025,
        roughness: 0.88,
        metalness: 0.0,
      });
      hedgeMatCache.set(repLen, hedgeMat);
    }

    const w = isX ? len : hedgeT;
    const d = isX ? hedgeT : len;
    const hedgeMesh = new THREE.Mesh(new THREE.BoxGeometry(w, hedgeH, d), hedgeMat);
    hedgeMesh.position.set(cx, -0.03 + hedgeH * 0.5, cz);
    hedgeMesh.castShadow = true;
    hedgeMesh.receiveShadow = true;
    root.add(hedgeMesh);

    // Rounded lush hedge crown bevel
    const crownMesh = new THREE.Mesh(
      new THREE.BoxGeometry(
        isX ? len - 0.04 : hedgeT * 0.78,
        0.14,
        isX ? hedgeT * 0.78 : len - 0.04
      ),
      hedgeMat
    );
    crownMesh.position.set(cx, -0.03 + hedgeH + 0.05, cz);
    root.add(crownMesh);

    // Low horizontal Swiss larch wooden fence rails & posts on the inner garden face
    const inwardOffset =
      isX
        ? cz > 0
          ? -hedgeT * 0.52
          : hedgeT * 0.52
        : cx < 0
          ? hedgeT * 0.52
          : -hedgeT * 0.52;

    for (const railY of [0.32, 0.64]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(isX ? len : 0.035, 0.075, isX ? 0.035 : len),
        fenceWoodMat
      );
      rail.position.set(
        isX ? cx : cx + inwardOffset,
        railY,
        isX ? cz + inwardOffset : cz
      );
      rail.castShadow = true;
      root.add(rail);
    }

    const numPosts = Math.max(2, Math.round(len / 1.8) + 1);
    for (let i = 0; i < numPosts; i++) {
      const t = numPosts === 1 ? 0.5 : i / (numPosts - 1);
      const px = isX ? x0 + (x1 - x0) * t : cx + inwardOffset;
      const pz = isX ? cz + inwardOffset : z0 + (z1 - z0) * t;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.82, 0.07),
        anthraciteMat
      );
      post.position.set(px, 0.38, pz);
      root.add(post);
    }

    // Invisible-top boundary physics collider (`height = 2.9m`, `tag: 'garden_hedge'`)
    const colH = 2.9;
    registry.addStaticBox({
      size: [w, colH, d],
      pos: [cx, colH * 0.5 - 0.03, cz],
      material: registry.materials.wood,
      tag: 'garden_hedge',
    });
  }

  // Enclose playable garden around South, West, North, and East returns into building walls
  addGardenHedgeBorder(gp.minX - 0.25, gp.maxZ + 0.25, gp.maxX + 0.25, gp.maxZ + 0.25); // South
  addGardenHedgeBorder(gp.minX - 0.25, gp.minZ - 0.25, gp.minX - 0.25, gp.maxZ + 0.25); // West
  addGardenHedgeBorder(gp.minX - 0.25, gp.minZ - 0.25, 5.65, gp.minZ - 0.25); // North
  addGardenHedgeBorder(5.65, gp.minZ - 0.25, 5.65, -5.95); // NE return to Zimmer 01 corner
  addGardenHedgeBorder(gp.maxX + 0.25, 2.55, gp.maxX + 0.25, gp.maxZ + 0.25); // SE East side
  addGardenHedgeBorder(7.12, 2.55, gp.maxX + 0.25, 2.55); // SE return to Zimmer 04 corner

  // Ornamental Garden Trees (Silver Birch & Japanese Maple casting dappled shade outside windows)
  const birchTrunkMat = new THREE.MeshStandardMaterial({
    color: 0xe3dfd6,
    roughness: 0.85,
    metalness: 0.02,
  });
  const mapleTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x564134,
    roughness: 0.85,
    metalness: 0.02,
  });
  const birchCanopyPrimary = new THREE.MeshStandardMaterial({
    color: 0x5da13d,
    roughness: 0.82,
    metalness: 0.0,
  });
  const birchCanopyAccent = new THREE.MeshStandardMaterial({
    color: 0x76b84c,
    roughness: 0.82,
    metalness: 0.0,
  });
  const mapleCanopyPrimary = new THREE.MeshStandardMaterial({
    color: 0xa8382b,
    roughness: 0.82,
    metalness: 0.0,
  });
  const mapleCanopyAccent = new THREE.MeshStandardMaterial({
    color: 0xc45136,
    roughness: 0.82,
    metalness: 0.0,
  });
  const birchBandMat = new THREE.MeshStandardMaterial({
    color: 0x35322f,
    roughness: 0.9,
  });
  const treeMulchTex = createMulchSoilTextures([1, 1]);
  const treeRingMat = new THREE.MeshStandardMaterial({
    map: treeMulchTex.map,
    roughness: 0.95,
  });

  function addOrnamentalTree({ x, z, kind = 'birch', scale = 1.0, hasCollider = true }) {
    const g = new THREE.Group();
    g.position.set(x, -0.03, z);
    g.scale.setScalar(scale);

    const isBirch = kind === 'birch';
    const trunkMat = isBirch ? birchTrunkMat : mapleTrunkMat;
    const canopyPrimary = isBirch ? birchCanopyPrimary : mapleCanopyPrimary;
    const canopyAccent = isBirch ? birchCanopyAccent : mapleCanopyAccent;

    const trunkH = isBirch ? 2.55 : 1.75;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.125, trunkH, 10),
      trunkMat
    );
    trunk.position.y = trunkH * 0.5;
    trunk.rotation.z = isBirch ? 0.04 : -0.06;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    // Characteristic dark horizontal birch bark bands
    if (isBirch) {
      for (const by of [0.35, 0.72, 1.15, 1.58, 1.98]) {
        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.108 - by * 0.012, 0.11 - by * 0.012, 0.045, 9),
          birchBandMat
        );
        band.position.y = by;
        g.add(band);
      }
    }

    // Secondary forks + dappled foliage clusters
    const branches = isBirch
      ? [
          { bx: -0.35, by: 2.35, bz: 0.2, r: 0.74, mat: canopyPrimary },
          { bx: 0.38, by: 2.6, bz: -0.22, r: 0.8, mat: canopyAccent },
          { bx: 0.02, by: 3.05, bz: 0.06, r: 0.86, mat: canopyPrimary },
          { bx: -0.22, by: 2.75, bz: -0.35, r: 0.65, mat: canopyAccent },
        ]
      : [
          { bx: -0.52, by: 1.85, bz: 0.25, r: 0.78, mat: canopyPrimary },
          { bx: 0.48, by: 1.95, bz: -0.2, r: 0.82, mat: canopyAccent },
          { bx: 0.0, by: 2.32, bz: 0.08, r: 0.9, mat: canopyPrimary },
          { bx: 0.22, by: 1.72, bz: 0.46, r: 0.66, mat: canopyAccent },
        ];

    for (const br of branches) {
      const limb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.055, 0.75, 7),
        trunkMat
      );
      limb.position.set(br.bx * 0.5, trunkH - 0.15 + (br.by - trunkH) * 0.4, br.bz * 0.5);
      limb.rotation.z = -br.bx * 0.75;
      limb.rotation.x = br.bz * 0.75;
      g.add(limb);

      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(br.r, 1), br.mat);
      puff.position.set(br.bx, br.by, br.bz);
      puff.scale.set(1.12, 0.76, 1.08);
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    }

    // Mulch tree ring at base
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.025, 14), treeRingMat);
    ring.position.y = 0.012;
    ring.receiveShadow = true;
    g.add(ring);

    root.add(g);

    if (hasCollider) {
      registry.addStaticBox({
        size: [0.28 * scale, 2.2 * scale, 0.28 * scale],
        pos: [x, 1.07 * scale - 0.03, z],
        material: registry.materials.wood,
        tag: 'tree',
      });
    }
  }

  // Playable garden trees visible right outside South, West, and North windows!
  addOrnamentalTree({ x: -8.55, z: 8.55, kind: 'birch', scale: 1.05 }); // SW outside Sitzplatz
  addOrnamentalTree({ x: 1.45, z: 8.85, kind: 'maple', scale: 1.08 }); // South outside Zimmer 02 & 03
  addOrnamentalTree({ x: 6.85, z: 8.75, kind: 'birch', scale: 0.96 }); // SE outside Zimmer 04
  addOrnamentalTree({ x: -8.75, z: 0.65, kind: 'maple', scale: 0.94 }); // West outside Dining French window
  addOrnamentalTree({ x: 3.95, z: -6.62, kind: 'birch', scale: 0.9 }); // North outside Zimmer 01 window

  // Distant scenic backdrop trees outside the hedge so every window horizon feels lush
  addOrnamentalTree({ x: -13.5, z: -4.2, kind: 'birch', scale: 1.3, hasCollider: false });
  addOrnamentalTree({ x: -1.5, z: -10.8, kind: 'maple', scale: 1.25, hasCollider: false });
  addOrnamentalTree({ x: -4.2, z: 14.2, kind: 'birch', scale: 1.35, hasCollider: false });
  addOrnamentalTree({ x: 5.5, z: 14.0, kind: 'maple', scale: 1.3, hasCollider: false });

  // Blooming Garden Flowerbeds (Lavender, White/Gold Daisies, Red Swiss Geraniums)
  const soilTex = createMulchSoilTextures([3, 1]);
  const soilMat = new THREE.MeshStandardMaterial({
    map: soilTex.map,
    bumpMap: soilTex.bumpMap,
    bumpScale: 0.018,
    roughness: 0.94,
  });
  const stemGreenMat = new THREE.MeshStandardMaterial({ color: 0x3b7a31, roughness: 0.82 });
  const geraniumRedMat = new THREE.MeshStandardMaterial({ color: 0xd9342b, roughness: 0.68 });
  const daisyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f2e6, roughness: 0.65 });
  const daisyGoldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.6 });
  const lavenderMat = new THREE.MeshStandardMaterial({ color: 0x7668b8, roughness: 0.72 });

  function addFlowerbed({ cx, cz, w, d, seed = 1 }) {
    const bed = new THREE.Group();
    bed.position.set(cx, -0.03, cz);

    // Stone border + raised mulch mound
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.1, 0.085, d + 0.1),
      stoneSillMat
    );
    border.position.y = 0.042;
    border.receiveShadow = true;
    bed.add(border);

    const soil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.095, d), soilMat);
    soil.position.y = 0.048;
    soil.receiveShadow = true;
    bed.add(soil);

    const cols = Math.max(3, Math.floor(w / 0.42));
    const rows = Math.max(2, Math.floor(d / 0.42));
    let idx = seed;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        idx = (idx * 1103515245 + 12345) >>> 0;
        const jx = (((idx & 255) / 255) - 0.5) * 0.16;
        const jz = ((((idx >> 8) & 255) / 255) - 0.5) * 0.16;
        const px = -w * 0.5 + (c + 0.5) * (w / cols) + jx;
        const pz = -d * 0.5 + (r + 0.5) * (d / rows) + jz;

        const foliage = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.13, 0),
          stemGreenMat
        );
        foliage.position.set(px, 0.14, pz);
        foliage.scale.set(1.1, 0.75, 1.1);
        bed.add(foliage);

        const flowerType = (r + c + seed) % 3;
        if (flowerType === 0) {
          // Red Swiss Geranium cluster
          for (const [ox, oz] of [[-0.04, 0.02], [0.04, -0.03], [0, 0.04]]) {
            const bloom = new THREE.Mesh(
              new THREE.SphereGeometry(0.042, 7, 6),
              geraniumRedMat
            );
            bloom.position.set(px + ox, 0.23, pz + oz);
            bed.add(bloom);
          }
        } else if (flowerType === 1) {
          // Lavender spikes
          for (const [ox, oz] of [[-0.045, -0.02], [0.035, 0.03], [0.0, -0.04]]) {
            const spike = new THREE.Mesh(
              new THREE.ConeGeometry(0.026, 0.13, 6),
              lavenderMat
            );
            spike.position.set(px + ox, 0.25, pz + oz);
            bed.add(spike);
          }
        } else {
          // Meadow Daisies
          for (const [ox, oz] of [[-0.04, -0.03], [0.045, 0.02]]) {
            const petals = new THREE.Mesh(
              new THREE.CylinderGeometry(0.045, 0.045, 0.012, 8),
              daisyWhiteMat
            );
            petals.position.set(px + ox, 0.22, pz + oz);
            bed.add(petals);

            const disc = new THREE.Mesh(
              new THREE.SphereGeometry(0.018, 6, 5),
              daisyGoldMat
            );
            disc.position.set(px + ox, 0.228, pz + oz);
            bed.add(disc);
          }
        }
      }
    }

    root.add(bed);
  }

  addFlowerbed({ cx: -5.5, cz: 9.72, w: 3.4, d: 0.72, seed: 3 }); // South of Sitzplatz
  addFlowerbed({ cx: 3.85, cz: 9.72, w: 3.8, d: 0.72, seed: 8 }); // South of Zimmer 03/04
  addFlowerbed({ cx: -9.15, cz: -2.55, w: 0.72, d: 3.2, seed: 14 }); // West of Kitchen/Dining
  addFlowerbed({ cx: 0.96, cz: 6.72, w: 0.78, d: 0.56, seed: 21 }); // Pier bed between Zimmer 02 & 03
  addFlowerbed({ cx: 3.915, cz: 6.72, w: 0.78, d: 0.56, seed: 29 }); // Pier bed between Zimmer 03 & 04

  // Winding Swiss Granite Garden Stepping Stones across the Lawn
  {
    const steppingCoords = [
      [-3.55, 8.05, 0.12],
      [-2.85, 8.38, -0.18],
      [-2.05, 8.58, 0.08],
      [-1.25, 8.62, 0.24],
      [-7.75, 6.25, 0.15],
      [-8.15, 5.35, -0.1],
      [-8.35, 4.35, 0.22],
      [-8.35, 3.25, -0.14],
    ];
    for (const [sx, sz, rotY] of steppingCoords) {
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.26, 0.026, 7),
        stoneSillMat
      );
      stone.position.set(sx, -0.017, sz);
      stone.rotation.y = rotY;
      stone.scale.set(1.18, 1, 0.88);
      stone.receiveShadow = true;
      root.add(stone);
    }
  }

  // Sculpted Stone Birdbath on South Lawn (`climbable: true` so cats can hop onto it!)
  {
    const bx = -0.55;
    const bz = 8.55;
    const bathGroup = new THREE.Group();

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.29, 0.1, 14),
      stoneSillMat
    );
    base.position.y = -0.3 + 0.05;
    base.castShadow = true;
    base.receiveShadow = true;
    bathGroup.add(base);

    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.14, 0.52, 14),
      stoneSillMat
    );
    column.position.y = -0.3 + 0.34;
    column.castShadow = true;
    bathGroup.add(column);

    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.22, 0.11, 18),
      stoneSillMat
    );
    basin.position.y = -0.3 + 0.63;
    basin.castShadow = true;
    basin.receiveShadow = true;
    bathGroup.add(basin);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x6ab7dc,
      roughness: 0.14,
      metalness: 0.18,
    });
    const waterDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.33, 0.015, 18),
      waterMat
    );
    waterDisc.position.y = -0.3 + 0.682;
    bathGroup.add(waterDisc);

    registry.addStaticBox({
      size: [0.68, 0.69, 0.68],
      pos: [bx, 0.315, bz],
      mesh: bathGroup,
      material: registry.materials.floor,
      climbable: true,
      tag: 'birdbath',
    });
  }

  // =========================================================================
  // 6. L 0.10 SITZPLATZ PATIO FURNITURE (`climbable: true`) & 15 GARDEN PROPS
  // =========================================================================
  const teakTex = createWoodVeneerTextures('teak', [2, 2]);
  const teakMat = new THREE.MeshStandardMaterial({
    map: teakTex.map,
    bumpMap: teakTex.bumpMap,
    bumpScale: 0.01,
    roughness: 0.55,
    metalness: 0.04,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0d2,
    roughness: 0.85,
    metalness: 0.0,
  });

  // A. Outdoor Teak & Anthracite Aluminum Patio Dining Table (`climbable: true`, topY = 0.74)
  const tableX = -5.68;
  const tableZ = 5.75;
  const tableW = 1.64;
  const tableD = 0.92;
  const tableTopY = 0.74;
  {
    const tGroup = new THREE.Group();
    const legH = tableTopY + 0.01 - 0.045;
    // Slatted teak top
    const slats = 6;
    const slatD = (tableD - 0.08) / slats;
    for (let i = 0; i < slats; i++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(tableW - 0.04, 0.032, slatD - 0.012),
        teakMat
      );
      slat.position.set(
        0,
        tableTopY * 0.5 - 0.016,
        -tableD * 0.5 + 0.04 + (i + 0.5) * slatD
      );
      slat.castShadow = true;
      slat.receiveShadow = true;
      tGroup.add(slat);
    }

    // Anthracite aluminum apron & 4 corner legs
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(tableW, 0.042, tableD),
      anthraciteMat
    );
    apron.position.set(0, tableTopY * 0.5 - 0.04, 0);
    tGroup.add(apron);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.052, legH, 0.052),
          anthraciteMat
        );
        leg.position.set(
          sx * (tableW * 0.5 - 0.05),
          -tableTopY * 0.5 + legH * 0.5,
          sz * (tableD * 0.5 - 0.05)
        );
        leg.castShadow = true;
        tGroup.add(leg);
      }
    }

    registry.addStaticBox({
      size: [tableW, tableTopY + 0.01, tableD],
      pos: [tableX, (tableTopY - 0.01) * 0.5, tableZ],
      mesh: tGroup,
      material: registry.materials.wood,
      climbable: true,
      tag: 'patio_table',
    });
  }

  // B. 4 Climbable Outdoor Teak/Aluminum Patio Dining Chairs (`climbable: true`, seat topY = 0.44)
  function addPatioChair(cx, cz, rotY) {
    const seatH = 0.45; // from -0.01 to +0.44
    const seatW = 0.48;
    const seatD = 0.48;
    const g = new THREE.Group();

    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(seatW - 0.04, 0.045, seatD - 0.04),
      cushionMat
    );
    cushion.position.y = seatH * 0.5 - 0.022;
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    g.add(cushion);

    const seatFrame = new THREE.Mesh(
      new THREE.BoxGeometry(seatW, 0.035, seatD),
      anthraciteMat
    );
    seatFrame.position.y = seatH * 0.5 - 0.055;
    g.add(seatFrame);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.034, seatH - 0.05, 0.034),
          anthraciteMat
        );
        leg.position.set(sx * (seatW * 0.5 - 0.03), -0.025, sz * (seatD * 0.5 - 0.03));
        leg.castShadow = true;
        g.add(leg);
      }
    }

    // Slatted teak backrest (visual, sits at rear edge)
    for (const by of [0.18, 0.31]) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(seatW - 0.02, 0.075, 0.024),
        teakMat
      );
      slat.position.set(0, seatH * 0.5 + by, -seatD * 0.5 + 0.02);
      slat.castShadow = true;
      g.add(slat);
    }
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.38, 0.032),
        anthraciteMat
      );
      post.position.set(sx * (seatW * 0.5 - 0.03), seatH * 0.5 + 0.18, -seatD * 0.5 + 0.02);
      g.add(post);
    }

    registry.addStaticBox({
      size: [seatW, seatH, seatD],
      pos: [cx, seatH * 0.5 - 0.01, cz],
      rot: [0, rotY, 0],
      mesh: g,
      material: registry.materials.wood,
      climbable: true,
      tag: 'patio_chair',
    });
  }

  addPatioChair(-6.14, 4.96, 0);
  addPatioChair(-5.22, 4.96, 0);
  addPatioChair(-6.14, 6.54, Math.PI);
  addPatioChair(-5.22, 6.54, Math.PI);

  // C. Outdoor Teak & Cushion Lounge Bench along East Patio Wall (`climbable: true`, seat topY = 0.43)
  const benchX = -2.38;
  const benchZ = 5.58;
  const benchSeatTopY = 0.43;
  {
    const bw = 0.64;
    const bd = 1.48;
    const bh = benchSeatTopY + 0.01;
    const bg = new THREE.Group();

    const deck = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.045, bd), teakMat);
    deck.position.y = bh * 0.5 - 0.075;
    deck.castShadow = true;
    bg.add(deck);

    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(bw - 0.05, 0.065, bd - 0.12),
      cushionMat
    );
    pad.position.y = bh * 0.5 - 0.032;
    pad.castShadow = true;
    pad.receiveShadow = true;
    bg.add(pad);

    // Backrest & teak side armrests
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.36, bd - 0.06),
      teakMat
    );
    back.position.set(bw * 0.5 - 0.035, bh * 0.5 + 0.16, 0);
    back.castShadow = true;
    bg.add(back);

    for (const sz of [-1, 1]) {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(bw, 0.038, 0.06),
        teakMat
      );
      arm.position.set(0, bh * 0.5 + 0.12, sz * (bd * 0.5 - 0.03));
      bg.add(arm);

      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.048, bh - 0.06, 0.048),
          anthraciteMat
        );
        leg.position.set(sx * (bw * 0.5 - 0.045), -0.03, sz * (bd * 0.5 - 0.045));
        bg.add(leg);
      }
    }

    registry.addStaticBox({
      size: [bw, bh, bd],
      pos: [benchX, bh * 0.5 - 0.01, benchZ],
      mesh: bg,
      material: registry.materials.wood,
      climbable: true,
      tag: 'patio_bench',
    });
  }

  // D. Low Climbable Teak Patio Plant Stand & Gnome Plinth
  const standTopY = 0.36;
  {
    const sh = standTopY + 0.01;
    const standMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, sh, 0.44), teakMat);
    standMesh.castShadow = true;
    standMesh.receiveShadow = true;
    registry.addStaticBox({
      size: [0.56, sh, 0.44],
      pos: [-6.95, sh * 0.5 - 0.01, 4.48],
      mesh: standMesh,
      material: registry.materials.wood,
      climbable: true,
      tag: 'plant_stand',
    });

    const plinthH = 0.31;
    const plinthMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.25, plinthH, 12),
      stoneSillMat
    );
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    registry.addStaticBox({
      size: [0.44, plinthH, 0.44],
      pos: [-1.52, plinthH * 0.5 - 0.03, 7.45],
      mesh: plinthMesh,
      material: registry.materials.floor,
      climbable: true,
      tag: 'gnome_plinth',
    });
  }

  // =========================================================================
  // 7. 15 DYNAMIC GARDEN / PATIO CHAOS PROPS (`category: 'garden'`)
  // =========================================================================
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb85d38,
    roughness: 0.76,
    metalness: 0.02,
  });
  const clearDrinkGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdff2fc,
    transparent: true,
    opacity: 0.46,
    roughness: 0.14,
    metalness: 0.1,
  });
  const roseWineMat = new THREE.MeshStandardMaterial({
    color: 0xd96b68,
    transparent: true,
    opacity: 0.72,
    roughness: 0.2,
  });
  const lemonadeMat = new THREE.MeshStandardMaterial({
    color: 0xf2c94c,
    transparent: true,
    opacity: 0.78,
    roughness: 0.2,
  });

  // 1–5: Terracotta Flowerpots (4 large/medium + 1 table herb pot, fragile: true)
  const potBloomMats = new Map();
  function spawnTerracottaFlowerpot({ id, pos, scale = 1.0, flowerColor = 0xd9342b }) {
    const potH = 0.22 * scale;
    const rTop = 0.115 * scale;
    const rBot = 0.078 * scale;
    const g = new THREE.Group();

    const intact = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, potH, 14),
      terracottaMat
    );
    intact.add(body);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 1.08, rTop * 1.05, 0.034 * scale, 14),
      terracottaMat
    );
    rim.position.y = potH * 0.5 - 0.017 * scale;
    intact.add(rim);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 0.94, rTop * 0.94, 0.02 * scale, 12),
      soilMat
    );
    soil.position.y = potH * 0.5 - 0.012 * scale;
    intact.add(soil);

    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.115 * scale, 0),
      stemGreenMat
    );
    bush.position.y = potH * 0.5 + 0.075 * scale;
    intact.add(bush);

    let bloomMat = potBloomMats.get(flowerColor);
    if (!bloomMat) {
      bloomMat = new THREE.MeshStandardMaterial({ color: flowerColor, roughness: 0.65 });
      potBloomMats.set(flowerColor, bloomMat);
    }
    for (const [bx, by, bz] of [
      [-0.04, 0.14, 0.03],
      [0.045, 0.15, -0.02],
      [0.0, 0.17, 0.03],
    ]) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.032 * scale, 7, 6),
        bloomMat
      );
      fl.position.set(bx * scale, potH * 0.5 + by * scale, bz * scale);
      intact.add(fl);
    }
    g.add(intact);

    // Cracked shard + spilled soil state shown on break
    const brokenGroup = new THREE.Group();
    brokenGroup.visible = false;
    const spilledSoil = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.095 * scale, 0),
      soilMat
    );
    spilledSoil.scale.set(1.3, 0.5, 1.2);
    brokenGroup.add(spilledSoil);
    for (let s = 0; s < 3; s++) {
      const shard = new THREE.Mesh(
        new THREE.BoxGeometry(0.075 * scale, 0.018 * scale, 0.065 * scale),
        terracottaMat
      );
      shard.position.set((s - 1) * 0.06 * scale, 0.02, (s % 2) * 0.04);
      shard.rotation.set(0.3 * s, 0.9 * s, 0.4);
      brokenGroup.add(shard);
    }
    g.add(brokenGroup);
    enableSmartShadows(g);

    const rec = registry.addDynamicProp({
      id,
      mesh: g,
      cylinder: { radiusTop: rTop, radiusBottom: rBot, height: potH, segments: 10 },
      mass: 0.85 * scale,
      pos: [pos[0], pos[1] + potH * 0.5, pos[2]],
      material: registry.materials.glass,
      category: 'garden',
      scoreValue: 95,
      label: 'Smashed Terracotta Flowerpot!',
      breakLabel: 'Smashed Terracotta Flowerpot!',
      soundMaterial: 'glass',
      fragile: true,
      breakBonus: 65,
      breakEffect: 'screws',
      breakColor: 0x5c3a21,
      onBreak: () => {
        intact.visible = false;
        brokenGroup.visible = true;
      },
    });

    registry.registerReset(() => {
      intact.visible = true;
      brokenGroup.visible = false;
    });

    return rec;
  }

  spawnTerracottaFlowerpot({
    id: 'garden_pot_1',
    pos: [-6.95, standTopY, 4.38],
    scale: 1.05,
    flowerColor: 0xd9342b,
  });
  spawnTerracottaFlowerpot({
    id: 'garden_pot_2',
    pos: [benchX - 0.02, benchSeatTopY, benchZ + 0.52],
    scale: 0.92,
    flowerColor: 0xf5f2e6,
  });
  spawnTerracottaFlowerpot({
    id: 'garden_pot_3',
    pos: [-2.35, -0.01, 7.28],
    scale: 1.12,
    flowerColor: 0xd9342b,
  });
  spawnTerracottaFlowerpot({
    id: 'garden_pot_4',
    pos: [-7.05, -0.01, 7.25],
    scale: 1.1,
    flowerColor: 0x7668b8,
  });
  spawnTerracottaFlowerpot({
    id: 'garden_pot_herb_5',
    pos: [tableX - 0.55, tableTopY, tableZ - 0.22],
    scale: 0.75,
    flowerColor: 0xeab308,
  });

  // 6–8: 3 Patio Wine Glasses on the Patio Dining Table
  function spawnPatioWineGlass(id, x, z) {
    const h = 0.17;
    const g = new THREE.Group();

    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.006, 12),
      clearDrinkGlassMat
    );
    foot.position.y = -h * 0.5 + 0.003;
    g.add(foot);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.075, 8),
      clearDrinkGlassMat
    );
    stem.position.y = -h * 0.5 + 0.042;
    g.add(stem);

    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.022, 0.085, 12),
      clearDrinkGlassMat
    );
    bowl.position.y = h * 0.5 - 0.043;
    g.add(bowl);

    const wine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.02, 0.042, 10),
      roseWineMat
    );
    wine.position.y = h * 0.5 - 0.056;
    g.add(wine);
    enableSmartShadows(g);

    return registry.addDynamicProp({
      id,
      mesh: g,
      cylinder: { radiusTop: 0.038, radiusBottom: 0.036, height: h, segments: 10 },
      mass: 0.22,
      pos: [x, tableTopY + h * 0.5, z],
      material: registry.materials.glass,
      category: 'garden',
      scoreValue: 85,
      breakBonus: 65,
      label: 'Knocked Patio Wine Glass!',
      breakLabel: 'Shattered Patio Wine Glass!',
      soundMaterial: 'glass',
      fragile: true,
      breakEffect: 'sparks',
      breakColor: 0xe8f6ff,
    });
  }

  spawnPatioWineGlass('patio_wine_1', tableX - 0.22, tableZ - 0.24);
  spawnPatioWineGlass('patio_wine_2', tableX + 0.24, tableZ - 0.22);
  spawnPatioWineGlass('patio_wine_3', tableX + 0.32, tableZ + 0.22);

  // 9: Glass Patio Lemonade Pitcher on Patio Dining Table
  {
    const ph = 0.24;
    const pg = new THREE.Group();
    const vessel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.076, ph, 14),
      clearDrinkGlassMat
    );
    pg.add(vessel);

    const juice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.068, ph * 0.65, 12),
      lemonadeMat
    );
    juice.position.y = -ph * 0.14;
    pg.add(juice);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.009, 6, 12, Math.PI),
      clearDrinkGlassMat
    );
    handle.rotation.z = -Math.PI * 0.5;
    handle.position.set(0.068, 0.01, 0);
    pg.add(handle);
    enableSmartShadows(pg);

    registry.addDynamicProp({
      id: 'patio_pitcher',
      mesh: pg,
      cylinder: { radiusTop: 0.072, radiusBottom: 0.078, height: ph, segments: 12 },
      mass: 0.68,
      pos: [tableX + 0.02, tableTopY + ph * 0.5, tableZ + 0.04],
      material: registry.materials.glass,
      category: 'garden',
      scoreValue: 85,
      breakBonus: 75,
      label: 'Spilled Patio Pitcher!',
      breakLabel: 'Smashed Patio Glass Pitcher!',
      soundMaterial: 'glass',
      fragile: true,
      breakEffect: 'coffee_spill',
      breakColor: 0xf2c94c,
    });
  }

  // 10: Vintage Green Metal Garden Watering Can
  {
    const wh = 0.24;
    const wg = new THREE.Group();
    const greenMetalMat = new THREE.MeshStandardMaterial({
      color: 0x2f6e49,
      roughness: 0.38,
      metalness: 0.58,
    });
    const brassRoseMat = new THREE.MeshStandardMaterial({
      color: 0xd4a448,
      roughness: 0.32,
      metalness: 0.78,
    });

    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.105, wh, 14),
      greenMetalMat
    );
    wg.add(drum);

    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.026, 0.24, 8),
      greenMetalMat
    );
    spout.position.set(0.145, 0.02, 0);
    spout.rotation.z = -0.78;
    wg.add(spout);

    const rose = new THREE.Mesh(
      new THREE.ConeGeometry(0.038, 0.045, 10),
      brassRoseMat
    );
    rose.position.set(0.235, 0.11, 0);
    rose.rotation.z = 0.78;
    wg.add(rose);

    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.011, 6, 14, Math.PI * 1.15),
      greenMetalMat
    );
    arch.position.set(-0.025, wh * 0.46, 0);
    wg.add(arch);
    enableSmartShadows(wg);

    registry.addDynamicProp({
      id: 'garden_watering_can',
      mesh: wg,
      boxSize: [0.32, wh, 0.21],
      mass: 0.72,
      pos: [-6.92, standTopY + wh * 0.5, 4.62],
      rot: [0, 0.45, 0],
      material: registry.materials.metal,
      category: 'garden',
      scoreValue: 70,
      label: 'Toppled Garden Watering Can!',
      soundMaterial: 'metal',
    });
  }

  // 11: Cheeky Ceramic Garden Gnome perched on the Garden Plinth (`scoreValue: 180, breakBonus: 100`)
  {
    const gh = 0.38;
    const gg = new THREE.Group();

    const hatMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.45 });
    const tunicMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.52 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2bfa0, roughness: 0.55 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x2b2623, roughness: 0.65 });

    // Boots
    for (const bx of [-0.038, 0.038]) {
      const boot = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.06, 0.085),
        bootMat
      );
      boot.position.set(bx, -gh * 0.5 + 0.03, 0.015);
      gg.add(boot);
    }

    // Plump blue ceramic tunic + belt
    const belly = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.082, 0.145, 12),
      tunicMat
    );
    belly.position.y = -gh * 0.5 + 0.13;
    gg.add(belly);

    // Head, rosy bulb nose & fluffy white beard
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), skinMat);
    head.position.y = -gh * 0.5 + 0.23;
    gg.add(head);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), skinMat);
    nose.position.set(0, -gh * 0.5 + 0.23, 0.06);
    gg.add(nose);

    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.12, 10), beardMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -gh * 0.5 + 0.185, 0.028);
    gg.add(beard);

    // Tall pointy red gnome hat
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 12), hatMat);
    hat.position.y = -gh * 0.5 + 0.325;
    hat.rotation.x = -0.08;
    gg.add(hat);
    enableSmartShadows(gg);

    registry.addDynamicProp({
      id: 'ceramic_garden_gnome',
      mesh: gg,
      cylinder: { radiusTop: 0.065, radiusBottom: 0.085, height: gh, segments: 10 },
      mass: 0.95,
      pos: [-1.52, 0.28 + gh * 0.5, 7.45],
      rot: [0, -0.35, 0],
      material: registry.materials.glass,
      category: 'garden',
      scoreValue: 180,
      breakBonus: 100,
      label: 'Toppled Ceramic Garden Gnome!',
      breakLabel: 'Garden Gnome Dethroned!',
      soundMaterial: 'glass',
      fragile: true,
      breakEffect: 'screws',
      breakColor: 0xd62828,
    });
  }

  // 12: Bouncy Garden Soccer Ball on the Sunny South Lawn (`sphereRadius: 0.11, scoreValue: 60`)
  {
    const ballR = 0.11;
    const ballMat = new THREE.MeshStandardMaterial({
      map: createSoccerBallTexture(),
      roughness: 0.46,
      metalness: 0.04,
    });
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(ballR, 18, 14), ballMat);
    enableSmartShadows(ballMesh);

    registry.addDynamicProp({
      id: 'garden_soccer_ball',
      mesh: ballMesh,
      sphereRadius: ballR,
      mass: 0.36,
      pos: [-3.45, -0.03 + ballR, 8.65],
      material: registry.materials.rubber,
      linearDamping: 0.09,
      angularDamping: 0.14,
      category: 'garden',
      scoreValue: 60,
      label: 'Kicked Garden Soccer Ball!',
      soundMaterial: 'rubber',
      fallDropThreshold: 99, // scores on horizontal kick (>0.85m2) rather than vertical drop
    });
  }

  // 13: Glowing Citronella Patio Candle Lantern on Patio Dining Table
  {
    const lh = 0.18;
    const lg = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, lh, 0.11),
      clearDrinkGlassMat
    );
    lg.add(frame);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.045, 4),
      anthraciteMat
    );
    cap.rotation.y = Math.PI * 0.25;
    cap.position.y = lh * 0.5 + 0.015;
    lg.add(cap);

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.018, 0.12),
      anthraciteMat
    );
    base.position.y = -lh * 0.5 + 0.009;
    lg.add(base);

    const candleMat = new THREE.MeshStandardMaterial({
      color: 0xfff1c1,
      emissive: 0xffb340,
      emissiveIntensity: 0.85,
      roughness: 0.4,
    });
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.085, 10),
      candleMat
    );
    candle.position.y = -0.02;
    lg.add(candle);
    enableSmartShadows(lg);

    registry.addDynamicProp({
      id: 'patio_citronella_lantern',
      mesh: lg,
      boxSize: [0.12, lh, 0.12],
      mass: 0.48,
      pos: [tableX - 0.28, tableTopY + lh * 0.5, tableZ + 0.18],
      material: registry.materials.glass,
      category: 'garden',
      scoreValue: 80,
      breakBonus: 55,
      label: 'Knocked Patio Citronella Lantern!',
      breakLabel: 'Shattered Patio Lantern!',
      soundMaterial: 'glass',
      fragile: true,
      breakEffect: 'sparks',
      breakColor: 0xffc14d,
    });
  }

  // 14: Ceramic Patio Snack & Olive Bowl on Patio Dining Table
  {
    const bh = 0.075;
    const bg = new THREE.Group();
    const ceramicBowlMat = new THREE.MeshStandardMaterial({
      color: 0xe8dfd1,
      roughness: 0.42,
    });
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.055, bh, 14),
      ceramicBowlMat
    );
    bg.add(bowl);

    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x5d782e, roughness: 0.48 });
    for (const [ox, oz] of [[-0.03, 0.01], [0.028, -0.02], [0.01, 0.032], [-0.015, -0.028]]) {
      const olive = new THREE.Mesh(new THREE.SphereGeometry(0.017, 7, 6), oliveMat);
      olive.position.set(ox, bh * 0.35, oz);
      bg.add(olive);
    }
    enableSmartShadows(bg);

    registry.addDynamicProp({
      id: 'patio_olive_bowl',
      mesh: bg,
      cylinder: { radiusTop: 0.092, radiusBottom: 0.055, height: bh, segments: 10 },
      mass: 0.34,
      pos: [tableX + 0.52, tableTopY + bh * 0.5, tableZ - 0.04],
      material: registry.materials.glass,
      category: 'garden',
      scoreValue: 75,
      breakBonus: 50,
      label: 'Scattered Patio Olive Bowl!',
      breakLabel: 'Smashed Ceramic Olive Bowl!',
      soundMaterial: 'glass',
      fragile: true,
      breakEffect: 'screws',
      breakColor: 0x6b8e23,
    });
  }

  // 15: Wooden Garden Trowel & Seed Packet Caddy on Lounge Bench
  {
    const ch = 0.13;
    const cg = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, ch, 0.16),
      teakMat
    );
    cg.add(box);

    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.24, 8),
      teakMat
    );
    handleBar.rotation.z = Math.PI * 0.5;
    handleBar.position.y = ch * 0.5 + 0.04;
    cg.add(handleBar);

    const packetColors = [0xeab308, 0xef4444, 0x22c55e];
    for (let i = 0; i < 3; i++) {
      const pkt = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.085, 0.012),
        new THREE.MeshStandardMaterial({ color: packetColors[i], roughness: 0.7 })
      );
      pkt.position.set(-0.06 + i * 0.06, ch * 0.42, 0.01 * i);
      pkt.rotation.z = (i - 1) * 0.12;
      cg.add(pkt);
    }
    enableSmartShadows(cg);

    registry.addDynamicProp({
      id: 'garden_seed_caddy',
      mesh: cg,
      boxSize: [0.24, ch + 0.05, 0.16],
      mass: 0.52,
      pos: [benchX - 0.02, benchSeatTopY + (ch + 0.05) * 0.5, benchZ - 0.46],
      rot: [0, 0.2, 0],
      material: registry.materials.wood,
      category: 'garden',
      scoreValue: 70,
      label: 'Spilled Garden Seed Caddy!',
      soundMaterial: 'wood',
      fragile: true,
      breakBonus: 45,
      breakEffect: 'screws',
      breakColor: 0xd4a373,
    });
  }

  // =========================================================================
  // 8. STRICT 3-LIGHT BUDGET FOR ENTIRE FLAT & GARDEN LEVEL
  //    1 HemisphereLight + 1 1024x1024 DirectionalLight + 1 Central PointLight
  // =========================================================================
  // Light 1: Warm sunny sky-to-terrazzo/lawn HemisphereLight
  const hemiLight = new THREE.HemisphereLight(0xf2f8ff, 0x7c7a6e, 0.92);
  hemiLight.position.set(0, 12, 0);
  scene.add(hemiLight);

  // Light 2: Sunny Swiss afternoon DirectionalLight casting crisp 1024x1024 shadows
  // across [-10.5, 9.5] x [-8.5, 11.0]
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.52);
  sunLight.position.set(-6.5, 15.5, 10.25);
  sunLight.target.position.set(-0.5, 0.4, 1.25);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2.0;
  sunLight.shadow.camera.far = 33.0;
  sunLight.shadow.camera.left = -13.8;
  sunLight.shadow.camera.right = 13.8;
  sunLight.shadow.camera.top = 12.6;
  sunLight.shadow.camera.bottom = -12.6;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.024;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Light 3: Gentle central interior fill PointLight near [1.2, 2.35, -1.2]
  // Illuminates Entrée corridor & interior bathrooms warmly without blowing out
  const interiorFillLight = new THREE.PointLight(0xffe5c0, 0.72, 13.5, 1.35);
  interiorFillLight.position.set(1.2, 2.35, -1.2);
  interiorFillLight.castShadow = false;
  scene.add(interiorFillLight);

  const lights = {
    hemi: hemiLight,
    key: sunLight,
    interiorFill: interiorFillLight,
    shopLights: [interiorFillLight],
    powered: true,
  };

  function setRoomPower(on) {
    const powered = Boolean(on);
    lights.powered = powered;
    if (powered) {
      hemiLight.intensity = 0.92;
      sunLight.intensity = 1.52;
      interiorFillLight.intensity = 0.72;
      downlightLensMat.emissiveIntensity = 1.25;
    } else {
      // Natural outdoor sunshine stays present while indoor electric fill & downlights turn off
      hemiLight.intensity = 0.82;
      sunLight.intensity = 1.45;
      interiorFillLight.intensity = 0.0;
      downlightLensMat.emissiveIntensity = 0.04;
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
