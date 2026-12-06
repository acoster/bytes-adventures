# Prop Library (`src/world/props/`)

Knockable level props are described as **plain data** and built by reusable **prop types**.

```js
import { spawnProps } from './props/spawnProps.js';

const PROPS = [
  { type: 'mug', id: 'desk_mug', pos: [-1.55, 0.82, -4.28], steam: true, category: 'desk' },
  { type: 'cardboardBox', id: 'box_taxes', pos: [0, 0.16, 4.72], onSurface: true,
    size: [0.36, 0.26, 0.30], lid: true, tape: true, labelText: 'TAXES' },
];
const records = spawnProps(registry, PROPS, { defaults: { category: 'shelf_fall' } });
records.byId.desk_mug.parts.steamWisps; // named sub-meshes exposed by the type
```

## Def format

| key | meaning |
| --- | --- |
| `type` | **required**. Name of a registered prop type. An unknown type throws an `Error` listing the known ones. |
| `id` | Stable prop id (used by objectives, cables and scoring). Duplicate ids throw. |
| `pos` | **required** `[x, y, z]`, the body center. With `onSurface: true`, `y` is the top of the supporting surface instead. |
| `rot` | Euler `[x, y, z]` (overrides the type's default, e.g. `filamentSpool` lies on its rim). |
| `onSurface`, `surfaceGap` | Lift the body by its resting half-height + `surfaceGap` (default `0.002`). |
| `onReset(record)` | Extra reset hook (chained after the type's own). |
| any `addDynamicProp` key | `mass, material, linearDamping, angularDamping, scoreValue, label, category, soundMaterial, fragile, breakBonus, breakLabel, breakEffect, breakColor, toppleAngleDeg, fallDropThreshold, sleepInitially, onBreak, onUpdate`. `material` may be a string (`'wood' \| 'plastic' \| 'metal' \| 'glass' \| 'rubber' \| 'floor'`). |
| `boxSize` / `cylinder` / `sphereRadius` / `shapes` | Replace the type's physics shape entirely. |
| everything else | Visual options passed to the type factory (see the table below). |

Precedence, lowest to highest: type defaults, then `spawnProps(..., { defaults })`, then the def.
A type's `onBreak`/`onUpdate` and the def's are **chained**, so the type's runs first and
neither replaces the other. To share settings across defs, spread a plain preset object, e.g.
`const JAR = { type: 'jar', category: 'tool_chest' }; [{ ...JAR, id, pos }]`.

## Built-in types

| type | options (defaults) | physics |
| --- | --- | --- |
| `mug` | `color`, `bandColor` (null = none), `coffee`, `coffeeColor`, `steam` (animated wisps), `scale` | cylinder; fragile, `coffee_spill`, hides coffee/steam on break, restores on reset |
| `can` | `radius`, `height`, `color`, `bandColor` (painted soda) **or** `art: { style: 'energy' \| 'band', bg, accent, stripe, title, sub }` (printed wrap), `scale` | cylinder |
| `sprayCan` | `art` (band label), `color`, `capColor`, `straw`, `scale` | cylinder |
| `paintCan` | `paintColor`, `tinColor`, `scale` | cylinder |
| `bottle` | `style: 'cap' \| 'spray'`, `radiusTop`, `radiusBottom`, `height`, `color`, `opacity`, `art`, `neckColor`, `capColor`, `scale` | cylinder |
| `jug` | `color`, `opacity`, `height`, `radius`, `scale` | cylinder; fragile |
| `jar` | `contents: 'brass' \| 'chrome' \| hex`, `lidColor`, `glassColor`, `glassOpacity`, `scale` | cylinder; fragile `screws` |
| `penCup` | `cupColor`, `penColors[]`, `scale` | cylinder |
| `book` | `size [w,h,d]`, `coverColor`, `pageColor` | box |
| `bookStack` | `count`, `size` (per book), `colors[]`, `pageColor`, `seed` | box |
| `pottedPlant` | `potColor`, `foliageColor`, `leaves`, `scale` | cylinder; fragile |
| `cardboardBox` | `size`, `color`, `roughness`, `lid`, `tape`, `labelText`, `labelSubtext`, `labelUrgent`, `faceAxis: '-z' \| '-x'`, `sticker` (side swatch hex), `print: { title, subtitle, accent }` (retail art), `boxName` (used in the score label) | box; FRAGILE/DO NOT DROP labels score 95 |
| `storageBin` | `size`, `lidColor`, `tubColor` | box |
| `partsOrganizer` | `size`, `caseColor`, `latchColor` | box; fragile `screws` |
| `keyboard` | `size`, `style: 'vintage' \| 'modern'`, `chassisColor`, `keysColor` | box; fragile `keycaps` |
| `mouse` | `shellColor`, `wheelColor` | box |
| `externalDrive` | `bumperColor`, `ledColor` | box |
| `gameConsole` | `variant` (0..2), `size`, `bodyColor`, `accentColor` | box |
| `gameCase` | `size`, `color`, `accent`, `title`, `shellColor` | box |
| `tapeRoll` | `color`, `scale` | cylinder |
| `bubbleWrap` | `bandColor`, `scale` | cylinder |
| `filamentSpool` | `color` (default `rot` lays it on its rim, low damping) | cylinder |
| `toyBlock` | `size`, `color`, `bandColor` (dark inset band = calibration cube), `roughness` | box |
| `fruit` | `kind: 'orange' \| 'apple' \| 'greenApple' \| 'lemon' \| 'lime' \| 'peach'`, `color`, `radius` | sphere |
| `plate` | `color`, `rimColor`, `radius`, `scale` | cylinder; fragile |
| `bowl` | `color`, `innerColor`, `radiusTop`, `radiusBottom`, `height`, `scale` | cylinder; fragile |
| `guitar` | `style: 'acoustic' \| 'electric'`, `bodyColor`, `topColor`, `neckColor`, `scale` | box |
| `christmasTree` | `scale` (1 = 1.72m full tree), `color`, `skirtColor`, `starColor`, `lit` (twinkling fairy lights), `snowy`, `gifts`, `seed` | cylinder; fragile `sparks`, pops ornaments & dims lights on break, restores on reset |
| `officeMonitor` | `screenText`, `screenTitle`, `screenBg`, `screenFg`, `screenAccent`, `screenTexture` (image URL or `THREE.Texture`), `screenPreset: 'code' \| 'dashboard' \| 'chat' \| 'slides' \| 'terminal'` | box; fragile `sparks`, turns screen dark on break, restores on reset |

Each type also provides sensible gameplay defaults (`mass`, `material`, `scoreValue`, `label`,
`soundMaterial`, break settings). Override any of them per def.

## Registering a custom type

```js
import { registerPropType, sharedStandardMaterial, sharedGeometry as G } from './props/PropLibrary.js';

registerPropType('rubberDuck', ({ color = 0xfacc15 }) => {
  const mesh = new THREE.Group();
  mesh.add(new THREE.Mesh(G.sphere(0.05, 14, 12), sharedStandardMaterial({ color, roughness: 0.4 })));
  return {
    mesh,
    physics: { sphereRadius: 0.05 },        // or boxSize / cylinder / shapes
    defaults: { mass: 0.1, material: 'rubber', scoreValue: 40, label: 'Duck Launched!' },
    // optional: halfHeight (for onSurface), parts (→ record.parts), onReset(record)
  };
});
```

A factory receives `(opts, { registry })`, where `opts` is the full def. Registering a name that
already exists replaces it. For a real example, see `catBenchy` in `MakerAndToolZone.js`.

## Resource sharing

Geometries (`sharedGeometry`), materials (`sharedStandardMaterial`) and canvas label textures
(`getLabelTexture(style, params)`, with styles `tag`, `band`, `energy`, `hardware`, `cover`) are
cached at module scope and flagged `userData.shared = true`. `disposeHierarchy()` therefore keeps
them across level switches, and identical props reuse the same GPU resources. **Never mutate a
shared material per prop.** To animate one instance, toggle `visible` or transforms instead, or
build that part with a private material inside your factory.
Rules: no `MeshPhysicalMaterial`/transmission, and no lights in props.

## Draw call batching

After a level builds, `MeshBatcher` (`src/core/MeshBatcher.js`) merges static scenery per
material, and merges each prop's sub-meshes per material inside that prop. Opaque meshes only;
transparent ones are left alone. You do not need to do anything for animated parts: the original
meshes stay in the scene, and any mesh whose transform, visibility, parent, material or geometry
changes after the merge is cut out of its batch and drawn on its own again. Set
`userData.noBatch = true` on an object to keep it and its children out of batching, and add
`?batch=0` to the URL to compare against the unbatched scene.

## Texture memory

`finalizeCanvasTexture()` gives every texture made from the same canvas one shared source, so a
surface used at several repeats is uploaded to the GPU once. Reuse the canvas rather than
redrawing it per repeat. Linear (`srgb: false`) canvases that are pure greyscale, such as bump
maps, are uploaded as one-channel textures; their pixels are read once, so pass
`singleChannel: false` for a linear canvas that you redraw at runtime.
