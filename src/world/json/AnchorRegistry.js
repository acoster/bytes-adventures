import { parseColor } from '../../core/gfxUtils.js';
import { createLavaLampProp } from '../shared/LavaLampProp.js';
import { createSwivelChair } from '../shared/SwivelChair.js';
import { buildBasementRoom } from '../BasementRoom.js';
import { buildComputerZone } from '../ComputerZone.js';
import { buildMakerAndToolZone } from '../MakerAndToolZone.js';
import { buildStorageAndLavaZone } from '../StorageAndLavaZone.js';
import { buildFlatShellAndGarden } from '../flat/FlatShellAndGarden.js';
import { buildFlatLivingAndKitchen } from '../flat/FlatLivingAndKitchen.js';
import { buildFlatRoomsAndBaths } from '../flat/FlatRoomsAndBaths.js';
import { buildOfficeShell } from '../office/OfficeShell.js';

const _anchors = new Map();

/**
 * Registers a scripted anchor / set-piece builder that JSON maps can invoke
 * via `anchors: [{ id, type, pos?, rot?, options? }]`.
 *
 * `factory(registry, anchorDef)` may return:
 *   - `{ mesh?, anchors?, getAnchor? }` (for cable plug resolution & editor selection)
 */
export function registerAnchorType(type, factory, meta = {}) {
  _anchors.set(type, {
    type,
    factory,
    label: meta.label || type,
    placeable: Boolean(meta.placeable),
    defaultOptions: meta.defaultOptions || {},
  });
}

export function getAnchorType(type) {
  return _anchors.get(type) || null;
}

export function listAnchorTypes({ placeableOnly = false } = {}) {
  const all = Array.from(_anchors.values());
  return placeableOnly ? all.filter((a) => a.placeable) : all;
}

// ─── Reusable placeable scripted prefabs ────────────────────────────────────

registerAnchorType(
  'lava_lamp',
  (registry, def) => {
    const opts = def.options || {};
    const pos = def.pos || [0, 0.22, 0];
    const y = def.onSurface ? pos[1] + 0.212 : pos[1];
    const lamp = createLavaLampProp(registry, {
      id: opts.propId || def.id,
      pos: [pos[0], y, pos[2]],
      waxHex: parseColor(opts.waxColor, 0xff5522),
      liquidHex: parseColor(opts.liquidColor, 0x3b1228),
      metalHex: parseColor(opts.metalColor, 0xc8cfd8),
      category: opts.category || 'lava_lamp',
      scoreValue: opts.scoreValue ?? 180,
      label: opts.label || 'Groovy Lava Lamp Toppled!',
    });
    const mesh = lamp?.propRecord?.mesh || null;
    return {
      mesh,
      getAnchor: (deviceId) =>
        deviceId === (opts.propId || def.id) && lamp?.getPlugWorldPos
          ? lamp.getPlugWorldPos()
          : null,
    };
  },
  {
    label: 'Lava Lamp (Scripted)',
    placeable: true,
    defaultOptions: {
      waxColor: '#ff5522',
      liquidColor: '#3b1228',
      metalColor: '#c8cfd8',
      category: 'lava_lamp',
    },
  }
);

registerAnchorType(
  'swivel_chair',
  (registry, def) => {
    const opts = def.options || {};
    const pos = def.pos || [0, 0, 0];
    const rotY = Array.isArray(def.rot) ? def.rot[1] || 0 : 0;
    const chair = createSwivelChair(registry, {
      id: opts.interactableId || def.id,
      pos,
      rotY,
      accentColor: opts.accentColor ?? '#3b4452',
      bodyColor: opts.bodyColor ?? '#2b303a',
      metalColor: opts.metalColor ?? '#353b45',
      spinnable: opts.spinnable !== false,
      prompt: opts.prompt || 'Spin Swivel Chair!',
      scoreValue: opts.scoreValue ?? 50,
      scoreLabel: opts.scoreLabel || 'Spun Swivel Chair!',
      category: opts.category || 'desk',
    });
    return { mesh: chair.mesh };
  },
  {
    label: 'Swivel Office Chair (Interactive)',
    placeable: true,
    defaultOptions: {
      accentColor: '#3b4452',
      bodyColor: '#2b303a',
      category: 'desk',
      spinnable: true,
    },
  }
);

// ─── Basement Workshop scripted zone anchors ────────────────────────────────

registerAnchorType('basement_shell', (registry) => buildBasementRoom(registry), {
  label: 'Basement Shell & Lights',
});
registerAnchorType('basement_computer_zone', (registry) => buildComputerZone(registry), {
  label: 'Basement Computer & Server Zone',
});
registerAnchorType('basement_maker_zone', (registry) => buildMakerAndToolZone(registry), {
  label: 'Basement 3D Printers & Tool Chest',
});
registerAnchorType('basement_storage_zone', (registry) => buildStorageAndLavaZone(registry), {
  label: 'Basement Storage Racks & Lava Lamps',
});

// ─── Ground-Floor Flat scripted zone anchors ────────────────────────────────

registerAnchorType('flat_shell', (registry) => buildFlatShellAndGarden(registry), {
  label: 'Flat Blueprint Shell & Garden',
});
registerAnchorType('flat_living_kitchen', (registry) => buildFlatLivingAndKitchen(registry), {
  label: 'Flat Living, Kitchen & Entrée',
});
registerAnchorType('flat_rooms_baths', (registry) => buildFlatRoomsAndBaths(registry), {
  label: 'Flat Bedrooms & Bathrooms',
});

// ─── Tech Company Office scripted shell anchor ──────────────────────────────

registerAnchorType('office_shell', (registry) => buildOfficeShell(registry), {
  label: 'Tech Company Office Shell & Furniture',
});
