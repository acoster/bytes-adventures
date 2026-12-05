# Levels

Each level has two parts:

| Part | Where | What |
|---|---|---|
| **Config** | `LEVELS` in [`src/core/constants.js`](../core/constants.js) | Data: names, menu text, play-area bounds, sky/fog, exposure, cat spawn points, menu camera orbit, objectives, game-over text |
| **Definition** | `src/levels/<id>.js` | Code: the builder functions that create the world (walls, props, cables) |

[`index.js`](./index.js) connects the two. `main.js`, the HUD level picker, the in-game "Level ⇄" button, and `npm test` all read from `LEVELS` and `LEVEL_DEFINITIONS`. None of them hard-code any level, so a new level shows up everywhere on its own.

## Adding a level (checklist)

1. **Config**: add an entry to `LEVELS` (key order = picker order; the first key is the default level):

   ```js
   attic: {
     id: 'attic',
     name: 'Dusty Attic',
     shortName: 'Attic',
     badge: 'NEW',
     badgeHighlight: true,
     pickerDescription: 'Old trunks, a rocking horse, and Christmas decorations',
     description: 'Long text shown on the start screen…',
     gameOverTitle: "TIME'S UP! ATTIC WRECKED",
     gameOverSubtitle: 'The ladder creaks… here is the official damage report:',
     bounds: { minX: -5, maxX: 5, minZ: -4, maxZ: 4, minY: 0.35, maxY: 2.4 },
     skyColor: 0x1b1712, fogColor: 0x1b1712, fogDensity: 0.02, exposure: 0.9,
     byteStart: [-0.8, 0.35, 0.8], orangeStart: [0.8, 0.35, 0.8],
     menuOrbitCenter: [0, 0.5, 0], menuOrbitRadius: 4, menuOrbitHeight: 1.9,
     objectives: ATTIC_OBJECTIVES, // [{ id, title, description, target, category }]
   },
   ```

   Objectives count props by their `category` (each prop's `category` field).

2. **Definition**: create `src/levels/attic.js`:

   ```js
   import { buildAtticShell } from '../world/attic/AtticShell.js';
   import { buildAtticProps } from '../world/attic/AtticProps.js';

   export default {
     id: 'attic',
     shell: buildAtticShell,        // (registry) => roomInfo  — walls, floor, ≤3 lights
     zones: [buildAtticProps],      // (registry) => { anchors?, getAnchor? }
     cables: null,                  // optional: (registry, { getDevicePlugPos }) => …
   };
   ```

3. **Register** it in `LEVEL_DEFINITIONS` in [`index.js`](./index.js). If you forget, startup fails with a clear error.

4. Run `npm test`. It checks every level automatically: required config fields, ≤ 3 lights, no `MeshPhysicalMaterial`, unique prop ids, and props settling without scoring spurious points.

## Building the world

- **Static geometry** (walls, furniture you can't knock over):
  `registry.addStaticBox({ size, pos, mesh, climbable })`
- **Recurring props** (mugs, books, bottles, plants, boxes, fruit…): use the data-driven prop library. See [`src/world/props/README.md`](../world/props/README.md).

  ```js
  import { spawnProps } from '../props/spawnProps.js';

  spawnProps(registry, [
    { type: 'mug', id: 'attic_mug', pos: [1.2, 0.76, -0.4], onSurface: true, color: 0xd9342b },
    { type: 'bookStack', id: 'attic_books', pos: [0.4, 0.76, -0.3], onSurface: true, count: 4 },
    { type: 'pottedPlant', id: 'attic_fern', pos: [-2, 0, 1], onSurface: true },
  ]);
  ```

- **Unique props**: build a mesh, then call `registry.addDynamicProp({ id, mesh, boxSize | cylinder | shapes, mass, scoreValue, category, fragile, … })`. If you want to reuse it, register it as a library type with `registerPropType`.
- **Lava lamps**: `createLavaLampProp(registry, opts)` from `src/world/shared/LavaLampProp.js`.
- **Cables**: write a declarative config passed to `buildLevelCables` from `src/world/shared/CableEngine.js`. Copy `src/world/CableSystem.js` as a template.

## Rendering rules (Edge/Xbox/mobile stability)

- At most **3 realtime lights** per level (hemisphere + one shadowed directional + one point). Make glowing things with `emissive` materials instead.
- **Never** use `MeshPhysicalMaterial` or `transmission` (it caused the white-screen bug).
- Cache procedural textures at module level and mark them `userData.shared = true` (`finalizeCanvasTexture` does this by default). Everything else is disposed automatically when you switch levels.

## JSON Maps & In-Browser World Editor

Levels can also be authored as pure JSON files under `src/levels/maps/<id>.json` (see [`sunroom.json`](./maps/sunroom.json) and [`JsonLevelBuilder.js`](../world/json/JsonLevelBuilder.js)) and registered in [`index.js`](./index.js) via `registerJsonLevel(mapJson)`.

To visually build or edit JSON maps in the browser:

1. Start the dev server (`npm run dev`) and open `/?edit=1` (or press **`F2`** in dev mode).
2. Use **Add / Place** to drop furniture blocks, walls, room floors, or any PropLibrary prop directly onto surfaces with click-to-place snapping.
3. Select objects in the viewport or **Outliner** to move (`W`), rotate (`E`), scale (`R`), toggle grid snap (`X`), inspect physics colliders (`C`), duplicate (`Ctrl+D`), or undo (`Ctrl+Z`).
4. Press **`Tab`** (or **Playtest**) to immediately drop in as Byte & Orange with live physics, then **`Tab`** again to return to editing.
5. Click **Save to Disk** (`Ctrl+S`) in dev mode to write directly to `src/levels/maps/<id>.json`, or **Export** / **Import** `.json` files anywhere.

