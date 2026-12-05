/**
 * Level registry — the single place that maps a level id (see `LEVELS` in
 * core/constants.js) to the code that builds its world.
 *
 * To add a level:
 *   1. Add a config entry to `LEVELS` in src/core/constants.js (name, bounds,
 *      spawn points, sky/fog, objectives, menu + game-over copy).
 *   2. Create src/levels/<id>.js exporting a level definition (see below).
 *   3. Import it and add it to `LEVEL_DEFINITIONS` here.
 * main.js, the HUD level picker, and `npm test` all pick it up automatically.
 *
 * A level definition is plain data:
 *   {
 *     id:     'basement',
 *     shell:  (registry) => roomInfo,          // walls/floor/lights (static)
 *     zones:  [(registry) => zoneInfo, ...],   // furniture & props; may return
 *                                              // { anchors, getAnchor } for cables
 *     cables: (registry, { getDevicePlugPos }) => cableSystem  // optional
 *   }
 */
import * as THREE from 'three';
import { LEVELS, DEFAULT_LEVEL_ID } from '../core/constants.js';
import flat from './flat.js';
import basement from './basement.js';

export const LEVEL_DEFINITIONS = { flat, basement };

for (const id of Object.keys(LEVELS)) {
  if (!LEVEL_DEFINITIONS[id]) {
    throw new Error(`[levels] LEVELS.${id} has no level definition in src/levels/index.js`);
  }
}

/** Finds a cable plug anchor exported by any zone, falling back to a prop's body position. */
export function resolveAnchor(zones, registry, deviceId) {
  for (const z of zones) {
    if (typeof z.getAnchor === 'function') {
      const v = z.getAnchor(deviceId);
      if (v) return v;
    }
    if (z.anchors && z.anchors[deviceId]) return z.anchors[deviceId];
  }
  const prop = registry.propById.get(deviceId);
  if (prop) {
    const p = prop.body.position;
    return new THREE.Vector3(p.x, p.y, p.z);
  }
  return null;
}

/**
 * Builds a level into an (already cleared) registry.
 * @returns {{ config: object, roomInfo: any, zones: object[], cableSystem: any }}
 */
export function buildLevel(levelId, registry) {
  const config = LEVELS[levelId] || LEVELS[DEFAULT_LEVEL_ID];
  const def = LEVEL_DEFINITIONS[config.id];

  const roomInfo = def.shell ? def.shell(registry) : null;
  const zones = (def.zones || []).map((build) => build(registry) || {});
  const cableSystem = def.cables
    ? def.cables(registry, {
        getDevicePlugPos: (deviceId) => resolveAnchor(zones, registry, deviceId),
      })
    : null;

  return { config, roomInfo, zones, cableSystem };
}
