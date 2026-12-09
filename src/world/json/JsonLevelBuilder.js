import * as THREE from 'three';
import { enableSmartShadows, parseColor } from '../../core/gfxUtils.js';
import { spawnProp } from '../props/spawnProps.js';
import { buildLevelCables, resolveAnchorFromSources } from '../shared/CableEngine.js';
import { getAnchorType } from './AnchorRegistry.js';
import {
  createTerrazzoTextures,
  createParquetTextures,
  createPlattenTileTextures,
  createSitzplatzPaverTextures,
  createSichtbetonTextures,
  createAbriebPlasterTextures,
  createLawnGrassTextures,
  createWoodVeneerTextures,
} from '../flat/FlatTextures.js';
import {
  createConcreteFloorTextures,
  createCinderblockTextures,
} from '../textures.js';
import {
  createCarpetTileTextures,
  createOfficeWalkwayTextures,
} from '../office/OfficeTextures.js';

export const JSON_MAP_SCHEMA_VERSION = 1;

export const SURFACE_PRESETS = [
  'none',
  'parquet',
  'terrazzo',
  'tile',
  'pavers',
  'grass',
  'plaster',
  'concrete',
  'cinderblock',
  'wood_oak',
  'wood_teak',
  'wood_walnut',
  'carpet',
  'office_walkway',
  'glass',
];

const COLOR_OPT_KEYS = new Set([
  'color',
  'bandColor',
  'coffeeColor',
  'capColor',
  'paintColor',
  'tinColor',
  'neckColor',
  'lidColor',
  'glassColor',
  'cupColor',
  'coverColor',
  'pageColor',
  'potColor',
  'foliageColor',
  'tubColor',
  'caseColor',
  'latchColor',
  'chassisColor',
  'keysColor',
  'shellColor',
  'wheelColor',
  'bumperColor',
  'ledColor',
  'bodyColor',
  'accentColor',
  'accent',
  'rimColor',
  'innerColor',
  'sticker',
  'breakColor',
]);

export { parseColor };

/**
 * Formats a color integer or string as a lowercase "#rrggbb" hex string.
 */
export function colorToHexString(value, fallback = '#cccccc') {
  const n = parseColor(value, -1);
  if (n < 0) return fallback;
  return '#' + (n & 0xffffff).toString(16).padStart(6, '0');
}

const _surfaceTexCache = new Map();

function getSurfaceTextures(preset) {
  if (!preset || preset === 'none') return null;
  if (_surfaceTexCache.has(preset)) return _surfaceTexCache.get(preset);
  let tex = null;
  switch (preset) {
    case 'parquet':
      tex = createParquetTextures([3, 3]);
      break;
    case 'terrazzo':
      tex = createTerrazzoTextures([3, 3]);
      break;
    case 'tile':
      tex = createPlattenTileTextures([3, 3]);
      break;
    case 'pavers':
      tex = createSitzplatzPaverTextures([3, 3]);
      break;
    case 'grass':
      tex = createLawnGrassTextures([6, 6]);
      break;
    case 'plaster':
      tex = createAbriebPlasterTextures([2, 2]);
      break;
    case 'concrete':
      tex = createConcreteFloorTextures([3, 3]);
      break;
    case 'cinderblock':
      tex = createCinderblockTextures([3, 2]);
      break;
    case 'wood_oak':
      tex = createWoodVeneerTextures('oak', [2, 2]);
      break;
    case 'wood_teak':
      tex = createWoodVeneerTextures('teak', [2, 2]);
      break;
    case 'wood_walnut':
      tex = createWoodVeneerTextures('walnut', [2, 2]);
      break;
    case 'carpet':
      tex = createCarpetTileTextures([4, 4]);
      break;
    case 'office_walkway':
      tex = createOfficeWalkwayTextures([4, 4]);
      break;
    case 'glass':
      tex = null;
      break;
    default:
      tex = createSichtbetonTextures([3, 3]);
      break;
  }
  _surfaceTexCache.set(preset, tex);
  return tex;
}

function makeSurfaceMaterial({
  surface = 'none',
  color = null,
  roughness = 0.78,
  metalness = 0.04,
}) {
  const tex = getSurfaceTextures(surface);
  const params = {
    roughness,
    metalness,
  };
  if (tex?.map) {
    params.map = tex.map;
    if (tex.bumpMap) {
      params.bumpMap = tex.bumpMap;
      params.bumpScale = 0.015;
    }
    if (color != null) {
      params.color = parseColor(color, 0xffffff);
    }
  } else {
    params.color = parseColor(color, 0xd4cfc5);
  }
  return new THREE.MeshStandardMaterial(params);
}

/**
 * Rewrites a box geometry's UVs from world coordinates so a surface texture keeps the same
 * density on every face and lines up across neighbouring boxes. 3 m of world space map to one
 * UV unit, which matches a 3 m box under the default per-box mapping.
 */
const _uvEuler = new THREE.Euler();
const _uvQuat = new THREE.Quaternion();
const _uvPos = new THREE.Vector3();
const _uvNrm = new THREE.Vector3();
function applyWorldUVs(geometry, pos, rot) {
  _uvQuat.setFromEuler(_uvEuler.set(rot[0] || 0, rot[1] || 0, rot[2] || 0));
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    _uvPos.fromBufferAttribute(p, i).applyQuaternion(_uvQuat);
    _uvPos.set(_uvPos.x + pos[0], _uvPos.y + pos[1], _uvPos.z + pos[2]);
    _uvNrm.fromBufferAttribute(n, i).applyQuaternion(_uvQuat);
    const ax = Math.abs(_uvNrm.x);
    const ay = Math.abs(_uvNrm.y);
    const az = Math.abs(_uvNrm.z);
    if (ay >= ax && ay >= az) uv.setXY(i, _uvPos.x / 3, -_uvPos.z / 3);
    else if (ax >= az) uv.setXY(i, _uvPos.z / 3, _uvPos.y / 3);
    else uv.setXY(i, _uvPos.x / 3, _uvPos.y / 3);
  }
  uv.needsUpdate = true;
  return geometry;
}

/**
 * Ensures a JSON map object has all required top-level fields and valid defaults.
 */
export function normalizeJsonMap(raw) {
  const id = String(raw?.id || 'custom_map')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');

  const m = raw?.meta || {};
  const bounds = {
    minX: m.bounds?.minX ?? -5.5,
    maxX: m.bounds?.maxX ?? 5.5,
    minZ: m.bounds?.minZ ?? -4.5,
    maxZ: m.bounds?.maxZ ?? 4.5,
    minY: m.bounds?.minY ?? 0.35,
    maxY: m.bounds?.maxY ?? 2.8,
  };

  const lighting = raw?.lighting || {};
  return {
    schemaVersion: raw?.schemaVersion || JSON_MAP_SCHEMA_VERSION,
    id,
    meta: {
      name: m.name || 'Custom JSON Map',
      shortName: m.shortName || m.name || id,
      badge: m.badge || 'JSON · MAP',
      badgeHighlight: Boolean(m.badgeHighlight),
      pickerDescription: m.pickerDescription || 'Custom JSON-mapped level',
      description: m.description || 'Explore this custom JSON-mapped level and cause cat chaos!',
      gameOverTitle: m.gameOverTitle || "TIME'S UP! ROOM WRECKED",
      gameOverSubtitle: m.gameOverSubtitle || 'Here is the official damage report:',
      bounds,
      skyColor: colorToHexString(m.skyColor ?? 0xaad6f5),
      fogColor: colorToHexString(m.fogColor ?? 0xcce8fa),
      fogDensity: typeof m.fogDensity === 'number' ? m.fogDensity : 0.008,
      exposure: typeof m.exposure === 'number' ? m.exposure : 0.94,
      byteStart: Array.isArray(m.byteStart) ? [...m.byteStart] : [-0.9, 0.35, 1.2],
      orangeStart: Array.isArray(m.orangeStart) ? [...m.orangeStart] : [0.9, 0.35, 1.2],
      menuOrbitCenter: Array.isArray(m.menuOrbitCenter) ? [...m.menuOrbitCenter] : [0, 0.7, 0],
      menuOrbitRadius: typeof m.menuOrbitRadius === 'number' ? m.menuOrbitRadius : 5.0,
      menuOrbitHeight: typeof m.menuOrbitHeight === 'number' ? m.menuOrbitHeight : 2.2,
      objectives:
        Array.isArray(m.objectives) && m.objectives.length > 0
          ? m.objectives.map((o) => ({ ...o }))
          : [
              {
                id: 'shelf_chaos',
                title: 'Table & Shelf Sweep',
                description: 'Knock 5 items off furniture or shelves',
                target: 5,
                category: 'shelf_fall',
              },
              {
                id: 'desk_chaos',
                title: 'Desk Disaster',
                description: 'Wreck 4 desk items',
                target: 4,
                category: 'desk',
              },
            ],
    },
    lighting:
      raw?.lighting === null
        ? null
        : {
            hemi: {
              sky: colorToHexString(lighting.hemi?.sky ?? 0xfff8ee),
              ground: colorToHexString(lighting.hemi?.ground ?? 0x5d5347),
              intensity: lighting.hemi?.intensity ?? 0.85,
            },
            sun: {
              color: colorToHexString(lighting.sun?.color ?? 0xfff4df),
              intensity: lighting.sun?.intensity ?? 1.35,
              pos: Array.isArray(lighting.sun?.pos) ? [...lighting.sun.pos] : [6, 9, 5],
              shadowSize: lighting.sun?.shadowSize ?? 9,
            },
            point: lighting.point
              ? {
                  color: colorToHexString(lighting.point.color ?? 0xffd79b),
                  intensity: lighting.point.intensity ?? 1.0,
                  distance: lighting.point.distance ?? 12,
                  pos: Array.isArray(lighting.point.pos) ? [...lighting.point.pos] : [0, 2.4, 0],
                }
              : null,
          },
    anchors: Array.isArray(raw?.anchors)
      ? raw.anchors.map((a, i) => ({
          id: a.id || `anchor_${i + 1}`,
          ...a,
          options: a.options ? { ...a.options } : {},
        }))
      : [],
    propsManagedByJson: Boolean(raw?.propsManagedByJson),
    // Map surface textures in world space (constant density, seamless across adjacent boxes)
    // instead of stretching each texture over every box face.
    worldUVs: Boolean(raw?.worldUVs),
    overrides:
      raw?.overrides && typeof raw.overrides === 'object'
        ? JSON.parse(JSON.stringify(raw.overrides))
        : {},
    rooms: Array.isArray(raw?.rooms) ? raw.rooms.map((r) => ({ ...r })) : [],
    walls: Array.isArray(raw?.walls) ? raw.walls.map((w) => ({ ...w })) : [],
    blocks: Array.isArray(raw?.blocks) ? raw.blocks.map((b) => ({ ...b })) : [],
    props: Array.isArray(raw?.props) ? raw.props.map((p) => ({ ...p })) : [],
    cables: {
      standard: raw?.cables?.standard || 'nema',
      strips: Array.isArray(raw?.cables?.strips)
        ? raw.cables.strips.map((s, i) => ({
            id: s.id || `strip_${i + 1}`,
            ...s,
          }))
        : [],
      outlets: Array.isArray(raw?.cables?.outlets)
        ? raw.cables.outlets.map((o, i) => ({
            id: o.id || `outlet_${i + 1}`,
            ...o,
          }))
        : [],
      items: Array.isArray(raw?.cables?.items)
        ? raw.cables.items.map((c, i) => ({
            id: c.id || `cable_${i + 1}`,
            ...c,
          }))
        : [],
    },
  };
}

/**
 * Converts a normalized JSON map into a `LEVELS[id]` config entry.
 */
export function toLevelConfig(rawMap) {
  const map = normalizeJsonMap(rawMap);
  const { meta } = map;
  return {
    id: map.id,
    isJsonMap: true,
    name: meta.name,
    shortName: meta.shortName,
    badge: meta.badge,
    badgeHighlight: meta.badgeHighlight,
    pickerDescription: meta.pickerDescription,
    description: meta.description,
    gameOverTitle: meta.gameOverTitle,
    gameOverSubtitle: meta.gameOverSubtitle,
    bounds: { ...meta.bounds },
    skyColor: parseColor(meta.skyColor, 0xaad6f5),
    fogColor: parseColor(meta.fogColor, 0xcce8fa),
    fogDensity: meta.fogDensity,
    exposure: meta.exposure,
    byteStart: [...meta.byteStart],
    orangeStart: [...meta.orangeStart],
    menuOrbitCenter: [...meta.menuOrbitCenter],
    menuOrbitRadius: meta.menuOrbitRadius,
    menuOrbitHeight: meta.menuOrbitHeight,
    objectives: meta.objectives.map((o) => ({ ...o })),
  };
}

function convertPropColors(def) {
  const out = {};
  for (const [k, v] of Object.entries(def)) {
    if (v == null) continue;
    if (COLOR_OPT_KEYS.has(k) && typeof v === 'string') {
      out[k] = parseColor(v, 0xffffff);
    } else if (Array.isArray(v) && (k === 'colors' || k === 'penColors')) {
      out[k] = v.map((item) => (typeof item === 'string' ? parseColor(item, 0xffffff) : item));
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Builds a JSON-defined level into an already-cleared WorldRegistry.
 * Enforces rendering rules: <= 3 lights, zero MeshPhysicalMaterial.
 */
export function buildJsonLevel(rawMap, registry) {
  const map = normalizeJsonMap(rawMap);
  const { scene } = registry;

  // Identical surfaces share one material so MeshBatcher can merge rooms, walls and blocks
  // (it never merges different material instances).
  const materialCache = new Map();
  const surfaceMaterial = (opts) => {
    const key = JSON.stringify(opts);
    let mat = materialCache.get(key);
    if (!mat) {
      mat = makeSurfaceMaterial(opts);
      materialCache.set(key, mat);
    }
    return mat;
  };

  // 1. Lighting (strictly <= 3 realtime lights; omit when a scripted shell anchor provides lights)
  if (map.lighting) {
    const { hemi, sun, point } = map.lighting;
    const hemiLight = new THREE.HemisphereLight(
      parseColor(hemi.sky, 0xfff8ee),
      parseColor(hemi.ground, 0x5d5347),
      hemi.intensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(
      parseColor(sun.color, 0xfff4df),
      sun.intensity
    );
    sunLight.position.set(sun.pos[0], sun.pos[1], sun.pos[2]);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    const s = sun.shadowSize || 9;
    sunLight.shadow.camera.left = -s;
    sunLight.shadow.camera.right = s;
    sunLight.shadow.camera.top = s;
    sunLight.shadow.camera.bottom = -s;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 30;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    if (point) {
      const ptLight = new THREE.PointLight(
        parseColor(point.color, 0xffd79b),
        point.intensity,
        point.distance || 12
      );
      ptLight.position.set(point.pos[0], point.pos[1], point.pos[2]);
      scene.add(ptLight);
    }
  }

  const spawnMapProps = () => {
    for (const propDef of map.props) {
      const converted = convertPropColors(propDef);
      const record = spawnProp(registry, converted);
      if (record?.mesh) {
        record.mesh.name = `prop_${record.id}`;
        record.mesh.userData.editorRef = { kind: 'prop', id: record.id };
        record.mesh.traverse((child) => {
          if (child.isMesh) {
            child.userData.editorRef = { kind: 'prop', id: record.id };
          }
        });
      }
    }
  };

  // When a converted map owns its extracted props in JSON, spawn them first so
  // scripted zone anchors can look up records by id without duplicating them.
  if (map.propsManagedByJson) {
    spawnMapProps();
  }

  // 1b. Scripted anchors / set-pieces (complex interactive objects & bespoke zones)
  const anchorSources = [];
  registry.propsManagedByJson = Boolean(map.propsManagedByJson);
  try {
    for (const anchorDef of map.anchors) {
      const spec = getAnchorType(anchorDef.type);
      if (!spec) {
        throw new Error(
          `buildJsonLevel("${map.id}"): unknown scripted anchor type "${anchorDef.type}" (id "${anchorDef.id}")`
        );
      }
      const result = spec.factory(registry, anchorDef) || {};
      anchorSources.push(result);
      if (result.mesh) {
        result.mesh.name = `anchor_${anchorDef.id}`;
        result.mesh.userData.editorRef = { kind: 'anchor', id: anchorDef.id };
        result.mesh.traverse((child) => {
          if (child.isMesh) {
            child.userData.editorRef = { kind: 'anchor', id: anchorDef.id };
          }
        });
      }
    }
  } finally {
    registry.propsManagedByJson = false;
  }

  // 2. Rooms (floors + optional ceilings)
  for (const room of map.rooms) {
    const w = Math.max(0.5, room.maxX - room.minX);
    const d = Math.max(0.5, room.maxZ - room.minZ);
    const cx = (room.minX + room.maxX) * 0.5;
    const cz = (room.minZ + room.maxZ) * 0.5;
    const floorThick = 0.4;

    const floorGeo = new THREE.BoxGeometry(w, floorThick, d);
    if (map.worldUVs) applyWorldUVs(floorGeo, [cx, -floorThick * 0.5, cz], [0, 0, 0]);
    const floorMat = surfaceMaterial({
      surface: room.floor || 'parquet',
      color: room.floorColor || null,
      roughness: room.roughness ?? 0.78,
      metalness: 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    floorMesh.castShadow = false;
    floorMesh.name = `room_${room.id}`;
    floorMesh.userData.editorRef = { kind: 'room', id: room.id };

    registry.addStaticBox({
      size: [w, floorThick, d],
      pos: [cx, -floorThick * 0.5, cz],
      mesh: floorMesh,
      material: registry.materials.floor,
      climbable: false,
      tag: `floor:${room.id}`,
    });

    if (room.ceiling) {
      const ceilH = room.wallHeight || 2.8;
      const ceilT = 0.24;
      const ceilGeo = new THREE.BoxGeometry(w, ceilT, d);
      if (map.worldUVs) applyWorldUVs(ceilGeo, [cx, ceilH + ceilT * 0.5, cz], [0, 0, 0]);
      const ceilMat = surfaceMaterial({
        surface: 'plaster',
        color: room.ceilingColor || '#f2efe9',
        roughness: 0.9,
      });
      const ceilMesh = new THREE.Mesh(ceilGeo, ceilMat);
      ceilMesh.receiveShadow = true;
      ceilMesh.name = `ceiling_${room.id}`;
      registry.addStaticBox({
        size: [w, ceilT, d],
        pos: [cx, ceilH + ceilT * 0.5, cz],
        mesh: ceilMesh,
        material: registry.materials.floor,
        climbable: false,
        tag: `ceiling:${room.id}`,
      });
    }
  }

  // 3. Walls
  for (const wall of map.walls) {
    const size = wall.size || [2, 2.8, 0.2];
    const pos = wall.pos || [0, size[1] * 0.5, 0];
    const rot = wall.rot || [0, 0, 0];

    if (wall.surface === 'glass') {
      const glassGroup = new THREE.Group();
      const glassMat = new THREE.MeshStandardMaterial({
        color: parseColor(wall.color, 0xcbe8f8),
        transparent: true,
        opacity: wall.opacity ?? 0.2,
        roughness: wall.roughness ?? 0.12,
        metalness: wall.metalness ?? 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const frameMat = new THREE.MeshStandardMaterial({
        color: parseColor(wall.frameColor, 0x2b313a),
        roughness: 0.42,
        metalness: 0.55,
      });

      const isAlongX = size[0] >= size[2];
      const span = isAlongX ? size[0] : size[2];
      const thick = isAlongX ? size[2] : size[0];
      const h = size[1];
      const trackT = Math.min(thick, 0.09);

      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(
          isAlongX ? Math.max(0.04, span - 0.02) : 0.036,
          Math.max(0.1, h - 0.16),
          isAlongX ? 0.036 : Math.max(0.04, span - 0.02)
        ),
        glassMat
      );
      glassGroup.add(pane);

      const botTrack = new THREE.Mesh(
        new THREE.BoxGeometry(isAlongX ? span : trackT, 0.07, isAlongX ? trackT : span),
        frameMat
      );
      botTrack.position.y = -h * 0.5 + 0.035;
      const topTrack = new THREE.Mesh(
        new THREE.BoxGeometry(isAlongX ? span : trackT, 0.085, isAlongX ? trackT : span),
        frameMat
      );
      topTrack.position.y = h * 0.5 - 0.0425;
      glassGroup.add(botTrack, topTrack);

      const segments = Math.max(1, Math.round(span / 2.0));
      const mulH = Math.max(0.1, h - 0.155);
      for (let i = 0; i <= segments; i++) {
        const offset = -span * 0.5 + (i / segments) * span;
        const mul = new THREE.Mesh(
          new THREE.BoxGeometry(isAlongX ? 0.06 : trackT + 0.008, mulH, isAlongX ? trackT + 0.008 : 0.06),
          frameMat
        );
        if (isAlongX) mul.position.set(offset, 0, 0);
        else mul.position.set(0, 0, offset);
        glassGroup.add(mul);
      }

      glassGroup.name = `wall_${wall.id}`;
      glassGroup.userData.editorRef = { kind: 'wall', id: wall.id };
      glassGroup.traverse((child) => {
        if (child.isMesh) child.userData.editorRef = { kind: 'wall', id: wall.id };
      });

      registry.addStaticBox({
        size,
        pos,
        rot,
        mesh: glassGroup,
        material: registry.materials.glass,
        climbable: Boolean(wall.climbable),
        tag: wall.tag || 'window_glass',
      });
      continue;
    }

    const wallGeo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    if (map.worldUVs) applyWorldUVs(wallGeo, pos, rot);
    const mesh = new THREE.Mesh(
      wallGeo,
      surfaceMaterial({
        surface: wall.surface || 'plaster',
        color: wall.color || '#efeae1',
        roughness: wall.roughness ?? 0.88,
        metalness: wall.metalness ?? 0.02,
      })
    );
    mesh.name = `wall_${wall.id}`;
    mesh.userData.editorRef = { kind: 'wall', id: wall.id };
    enableSmartShadows(mesh, true, true);

    registry.addStaticBox({
      size,
      pos,
      rot,
      mesh,
      material: registry.materials[wall.physicsMaterial || 'wood'] || registry.materials.wood,
      climbable: Boolean(wall.climbable),
      tag: wall.tag || `wall:${wall.id}`,
    });
  }

  // 4. Static furniture / platform blocks
  for (const block of map.blocks) {
    const size = block.size || [1.2, 0.6, 0.8];
    const pos = block.pos || [0, size[1] * 0.5, 0];
    const rot = block.rot || [0, 0, 0];
    const blockGeo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    if (map.worldUVs) applyWorldUVs(blockGeo, pos, rot);
    const mesh = new THREE.Mesh(
      blockGeo,
      surfaceMaterial({
        surface: block.surface || 'none',
        color: block.color || '#a5744a',
        roughness: block.roughness ?? 0.68,
        metalness: block.metalness ?? 0.06,
      })
    );
    mesh.name = `block_${block.id}`;
    mesh.userData.editorRef = { kind: 'block', id: block.id };
    enableSmartShadows(mesh, true, true);

    registry.addStaticBox({
      size,
      pos,
      rot,
      mesh,
      material: registry.materials[block.physicsMaterial || 'wood'] || registry.materials.wood,
      climbable: block.climbable !== false,
      tag: block.tag || `block:${block.id}`,
    });
  }

  // 5. Dynamic knockable props via PropLibrary (if not already spawned before anchors)
  if (!map.propsManagedByJson) {
    spawnMapProps();
  }

  // 5b. Make bespoke scripted props (TV, espresso, PCs, lamps, etc.) selectable & overridable
  for (const rec of registry.dynamicProps) {
    if (!rec.mesh || rec.mesh.userData?.editorRef) continue;
    const ref = { kind: 'override', id: rec.id };
    rec.mesh.userData.editorRef = ref;
    rec.mesh.traverse((child) => {
      if (child.isMesh) child.userData.editorRef = ref;
    });

    const ov = map.overrides?.[rec.id];
    if (!ov) continue;
    if (ov.hidden) {
      rec.mesh.visible = false;
      rec.body.position.set(0, -100, 0);
      rec.body.sleep();
      rec.initPos = [0, -100, 0];
      rec.scoreValue = 0;
      continue;
    }
    if (Array.isArray(ov.pos) && ov.pos.length === 3) {
      rec.initPos = [...ov.pos];
      rec.body.position.set(ov.pos[0], ov.pos[1], ov.pos[2]);
      rec.mesh.position.set(ov.pos[0], ov.pos[1], ov.pos[2]);
    }
    if (Array.isArray(ov.rot) && ov.rot.length === 3) {
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(ov.rot[0], ov.rot[1], ov.rot[2])
      );
      rec.initQuat.copy(q);
      rec.initUp.set(0, 1, 0).applyQuaternion(q).normalize();
      rec.body.quaternion.set(q.x, q.y, q.z, q.w);
      rec.mesh.quaternion.copy(q);
    }
  }

  // 6. Power strips, outlets & interactive braided cables via CableEngine
  let cableSystem = null;
  const cableCfg = map.cables;
  if (
    cableCfg &&
    (cableCfg.strips.length > 0 ||
      cableCfg.outlets.length > 0 ||
      cableCfg.items.length > 0)
  ) {
    const startChildCount = scene.children.length;
    const cableSpecs = cableCfg.items.map((c) => ({
      ...c,
      collarColor: parseColor(c.collarColor, 0x38bdf8),
    }));

    cableSystem = buildLevelCables(registry, {
      standard: cableCfg.standard || 'nema',
      strips: cableCfg.strips,
      outlets: cableCfg.outlets,
      cables: cableSpecs,
      getDevicePlugPos: (deviceId) =>
        resolveAnchorFromSources(anchorSources, deviceId),
    });

    const tagTree = (obj, ref) => {
      if (!obj) return;
      obj.userData.editorRef = ref;
      obj.traverse((child) => {
        if (child.isMesh) child.userData.editorRef = ref;
      });
    };

    // Tag newly added strip and outlet groups by matching their world position
    const addedGroups = scene.children
      .slice(startChildCount)
      .filter((o) => o.isGroup);
    for (const strip of cableCfg.strips) {
      const grp = addedGroups.find(
        (g) =>
          !g.userData.editorRef &&
          Math.abs(g.position.x - strip.pos[0]) < 0.002 &&
          Math.abs(g.position.y - strip.pos[1]) < 0.002 &&
          Math.abs(g.position.z - strip.pos[2]) < 0.002
      );
      if (grp) {
        grp.name = `strip_${strip.id}`;
        tagTree(grp, { kind: 'strip', id: strip.id });
      }
    }
    for (const outlet of cableCfg.outlets) {
      const grp = addedGroups.find(
        (g) =>
          !g.userData.editorRef &&
          Math.abs(g.position.x - outlet.pos[0]) < 0.002 &&
          Math.abs(g.position.y - outlet.pos[1]) < 0.002 &&
          Math.abs(g.position.z - outlet.pos[2]) < 0.002
      );
      if (grp) {
        grp.name = `outlet_${outlet.id}`;
        tagTree(grp, { kind: 'outlet', id: outlet.id });
      }
    }

    // Tag cable plug groups & braided tubes
    for (let i = 0; i < cableCfg.items.length; i++) {
      const spec = cableCfg.items[i];
      const rec = cableSystem.cables[i];
      if (!rec) continue;
      const ref = { kind: 'cable', id: spec.id };
      if (rec.plugGroup) {
        rec.plugGroup.name = `cable_plug_${spec.id}`;
        tagTree(rec.plugGroup, ref);
      }
      if (rec.tubeMesh) {
        rec.tubeMesh.name = `cable_tube_${spec.id}`;
        rec.tubeMesh.userData.editorRef = ref;
      }
    }
  }

  return { map, cableSystem };
}

/**
 * Generates a starter JSON map template for the "New Map" workflow in the World Editor.
 */
export function createBlankJsonMap(id = 'my_custom_room', name = 'My Custom Room') {
  return normalizeJsonMap({
    schemaVersion: JSON_MAP_SCHEMA_VERSION,
    id,
    meta: {
      name,
      shortName: name.slice(0, 14),
      badge: 'JSON · CUSTOM',
      badgeHighlight: true,
      pickerDescription: 'Custom room built with the World Editor',
      description: `Explore ${name} — built with the JSON World Editor!`,
      gameOverTitle: `TIME'S UP! ${name.toUpperCase()} WRECKED`,
      gameOverSubtitle: 'Here is the official damage report:',
      bounds: { minX: -4.2, maxX: 4.2, minZ: -4.2, maxZ: 4.2, minY: 0.35, maxY: 2.6 },
      skyColor: '#a8d5f5',
      fogColor: '#cce8fa',
      fogDensity: 0.008,
      exposure: 0.94,
      byteStart: [-0.9, 0.35, 1.8],
      orangeStart: [0.9, 0.35, 1.8],
      menuOrbitCenter: [0, 0.65, 0],
      menuOrbitRadius: 4.8,
      menuOrbitHeight: 2.1,
      objectives: [
        {
          id: 'shelf_sweep',
          title: 'Tabletop Chaos',
          description: 'Knock 4 items off tables and shelves',
          target: 4,
          category: 'shelf_fall',
        },
        {
          id: 'desk_raid',
          title: 'Desk Raid',
          description: 'Wreck 3 desk props',
          target: 3,
          category: 'desk',
        },
      ],
    },
    lighting: {
      hemi: { sky: '#fff8ee', ground: '#5d5347', intensity: 0.88 },
      sun: { color: '#fff4df', intensity: 1.35, pos: [5, 8.5, 4.5], shadowSize: 8 },
      point: { color: '#ffd9a0', intensity: 0.9, distance: 11, pos: [0, 2.3, 0] },
    },
    rooms: [
      {
        id: 'main_floor',
        minX: -4.5,
        maxX: 4.5,
        minZ: -4.5,
        maxZ: 4.5,
        floor: 'parquet',
        floorColor: '#d9be9b',
        wallHeight: 2.8,
        ceiling: false,
      },
    ],
    walls: [
      { id: 'wall_north', pos: [0, 1.4, -4.5], size: [9.2, 2.8, 0.2], rot: [0, 0, 0], color: '#f1ece2', surface: 'plaster' },
      { id: 'wall_south', pos: [0, 1.4, 4.5], size: [9.2, 2.8, 0.2], rot: [0, 0, 0], color: '#f1ece2', surface: 'plaster' },
      { id: 'wall_west', pos: [-4.5, 1.4, 0], size: [0.2, 2.8, 9.0], rot: [0, 0, 0], color: '#ece6db', surface: 'plaster' },
      { id: 'wall_east', pos: [4.5, 1.4, 0], size: [0.2, 2.8, 9.0], rot: [0, 0, 0], color: '#ece6db', surface: 'plaster' },
    ],
    blocks: [
      {
        id: 'center_table',
        label: 'Oak Coffee Table',
        pos: [0, 0.26, 0],
        size: [1.6, 0.52, 0.95],
        rot: [0, 0, 0],
        color: '#b8875a',
        surface: 'wood_oak',
        roughness: 0.65,
        climbable: true,
        physicsMaterial: 'wood',
      },
    ],
    props: [
      {
        id: 'starter_mug',
        type: 'mug',
        pos: [-0.35, 0.52, 0.05],
        rot: [0, 0.4, 0],
        onSurface: true,
        category: 'desk',
        color: '#d9342b',
        steam: true,
      },
      {
        id: 'starter_plant',
        type: 'pottedPlant',
        pos: [0.42, 0.52, -0.1],
        rot: [0, 0, 0],
        onSurface: true,
        category: 'shelf_fall',
      },
    ],
  });
}
