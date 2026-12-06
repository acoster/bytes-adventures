# Map Editing & Interactive Assets Guide

This guide explains how to edit existing levels, create new JSON maps using the in-browser **3D World Editor**, and build reusable **knockable props** and **interactive scripted assets**.

---

## 1. Quick Start: World Editor

1. Start the Vite dev server:
   ```bash
   npm run dev
   ```
2. Open the World Editor in your browser:
   - `http://127.0.0.1:5173/?edit=1` (opens the active JSON map)
   - `http://127.0.0.1:5173/?edit=1&level=sunroom` (or `flat`, `basement`)
   - Or press **`F2`** anytime during `npm run dev` to toggle the editor on/off.

All levels ([`flat.json`](src/levels/maps/flat.json), [`basement.json`](src/levels/maps/basement.json), [`sunroom.json`](src/levels/maps/sunroom.json)) are JSON maps and can be edited directly.

---

## 2. World Editor Controls & Workflow

### Camera & Gizmos

| Action | Control |
| --- | --- |
| Orbit camera | Left-click + drag |
| Pan camera | Right-click + drag |
| Zoom | Mouse wheel |
| Select object | Left-click in viewport or **Outliner** |
| Move / Rotate / Scale gizmo | `W` / `E` / `R` |
| Toggle grid snap (`0.05m` / `15°`) | `X` |
| Toggle physics collider wireframes | `C` *(green = climbable, blue = static, orange = dynamic prop)* |
| Focus camera on selected object | `F` |
| Duplicate selected | `Ctrl+D` |
| Delete selected | `Delete` / `Backspace` |
| Undo (up to 40 steps) | `Ctrl+Z` |
| Cancel Place mode / Deselect | `Esc` or `Q` |
| **Live Playtest** (drop in as Byte & Orange) | `Tab` (or **▶ Playtest** button) |
| **Save to Disk** (dev server only) | `Ctrl+S` (or **💾 Save to Disk**) |

### Click-to-Place Workflow
1. Open the **Add / Place** tab on the left panel.
2. Click any item to arm placement mode:
   - **Architecture & Furniture**: `+ Block / Table`, `+ Wall`, `+ Room Floor`
   - **Power & Cables**: `+ Power Strip`, `+ Wall Outlet`, `+ Cable` *(if a prop is currently selected when placing a cable, the cable auto-links to that prop)*
   - **Scripted Anchors (Interactive)**: e.g., `+ Lava Lamp (Scripted)`
   - **Knockable Props**: filter and pick any type from [`PropLibrary`](src/world/props/README.md) (`mug`, `pottedPlant`, `bookStack`, `keyboard`, `cardboardBox`, `fruit`, etc.)
3. Hover over any floor, table, counter, or shelf — an amber ring snaps to the surface. Left-click to place. Press `Esc` to exit placement mode.

### Playtesting & Saving
- Press **`Tab`** to test cat jumps, climbables, knockables, and cables immediately with live physics. Press **`Tab`** again to reset the room and return to the editor.
- Click **💾 Save to Disk** (`Ctrl+S`) in dev mode to write directly to `src/levels/maps/<id>.json` (via the dev-only Vite middleware in [`vite.config.js`](vite.config.js)).
- Outside dev mode (e.g., static build), use **Export** / **Copy** / **Import** to download or load `.json` files.

---

## 3. Creating & Registering a New JSON Map

1. In the World Editor top bar, click **`+ New Map`**, enter a lowercase id (e.g. `attic`) and display name.
2. Build your rooms, walls, climbable furniture, props, cables, and scripted anchors.
3. Click **💾 Save to Disk** to write `src/levels/maps/attic.json`.
4. Register it in [`src/levels/index.js`](src/levels/index.js):
   ```js
   import atticMap from './maps/attic.json' with { type: 'json' };
   // ...
   registerJsonLevel(atticMap);
   ```
5. Run `npm test` — the smoke test automatically validates required config fields, ≤ 3 lights, zero `MeshPhysicalMaterial`, unique prop IDs, and 0 spurious settle scores.

---

## 4. JSON Map Schema Reference

Maps live in `src/levels/maps/<id>.json` and are built by [`JsonLevelBuilder.js`](src/world/json/JsonLevelBuilder.js). Colors accept `"#rrggbb"` hex strings or numeric hex (`0xrrggbb`).

```json
{
  "schemaVersion": 1,
  "id": "attic",
  "meta": {
    "name": "Dusty Attic",
    "shortName": "Attic",
    "pickerDescription": "Old trunks, shelves & cozy rafters",
    "description": "Long start-screen description...",
    "gameOverTitle": "TIME'S UP! ATTIC WRECKED",
    "gameOverSubtitle": "Here is the official damage report:",
    "bounds": { "minX": -5, "maxX": 5, "minZ": -4, "maxZ": 4, "minY": 0.35, "maxY": 2.8 },
    "skyColor": "#a8d5f5",
    "fogColor": "#cce8fa",
    "fogDensity": 0.008,
    "exposure": 0.94,
    "byteStart": [-1.0, 0.35, 1.5],
    "orangeStart": [1.0, 0.35, 1.5],
    "menuOrbitCenter": [0, 0.7, 0],
    "menuOrbitRadius": 5.0,
    "menuOrbitHeight": 2.1,
    "objectives": [
      { "id": "attic_sweep", "title": "Shelf Sweep", "description": "Knock 5 items", "target": 5, "category": "shelf_fall" }
    ]
  },
  "lighting": {
    "hemi": { "sky": "#fff8ee", "ground": "#5d5347", "intensity": 0.85 },
    "sun": { "color": "#fff4df", "intensity": 1.35, "pos": [6, 9, 5], "shadowSize": 9 },
    "point": { "color": "#ffd79b", "intensity": 1.0, "distance": 12, "pos": [0, 2.4, 0] }
  },
  "anchors": [
    { "id": "lava_1", "type": "lava_lamp", "pos": [0.2, 0.52, 0], "onSurface": true, "options": { "waxColor": "#ff5522" } }
  ],
  "rooms": [
    { "id": "main_floor", "minX": -4.5, "maxX": 4.5, "minZ": -4.5, "maxZ": 4.5, "floor": "parquet", "floorColor": "#d9be9b", "ceiling": false }
  ],
  "walls": [
    { "id": "wall_n", "pos": [0, 1.4, -4.5], "size": [9.2, 2.8, 0.2], "rot": [0, 0, 0], "color": "#f1ece2", "surface": "plaster" }
  ],
  "blocks": [
    { "id": "table_1", "label": "Oak Table", "pos": [0, 0.26, 0], "size": [1.6, 0.52, 0.95], "rot": [0, 0, 0], "color": "#b8875a", "surface": "wood_oak", "climbable": true, "physicsMaterial": "wood" }
  ],
  "props": [
    { "id": "mug_1", "type": "mug", "pos": [-0.3, 0.52, 0], "rot": [0, 0.4, 0], "onSurface": true, "category": "desk", "color": "#d9342b", "steam": true }
  ],
  "cables": {
    "standard": "type_j",
    "strips": [{ "id": "strip_1", "pos": [-1.2, 0.04, -3.0], "rotY": 0, "feedTarget": [-1.2, 0.28, -4.3] }],
    "outlets": [{ "id": "outlet_1", "pos": [-1.2, 0.28, -4.3], "rotY": 0 }],
    "items": [
      {
        "id": "cable_1",
        "deviceId": "lava_1",
        "friendlyName": "Lava Lamp",
        "chaosLabel": "Unplugged Lava Lamp!",
        "socketPos": [-1.2, 0.046, -3.0],
        "unpluggedPos": [-1.2, 0.025, -2.5],
        "fallbackAnchor": [0.2, 0.6, 0],
        "socketType": "strip",
        "collarColor": "#ff5522",
        "isDynamic": true
      }
    ]
  }
}
```

### Built-in Surface Presets (`floor` / `surface`)
`none`, `parquet`, `terrazzo`, `tile`, `pavers`, `grass`, `plaster`, `concrete`, `cinderblock`, `wood_oak`, `wood_teak`, `wood_walnut`, `carpet`, `office_walkway`, `glass`.

- **`carpet`**: Tintable woven commercial carpet-tile texture — pair with any `floorColor` (e.g. `"#4285f4"`, `"#ea4335"`, `"#fbbc05"`, `"#34a853"`).
- **`glass`** (on `walls[]`): Builds a mullioned transparent glass partition (`MeshStandardMaterial`, no `MeshPhysicalMaterial`) tagged `window_glass` so the cat camera sees right through it. Supports optional `opacity` and `frameColor`.

### Built-in Placeable Scripted Anchors (`anchors[]`)
Available in the World Editor under **Scripted Anchors (Interactive)** and usable in any JSON map:
- `lava_lamp` — Groovy Lava Lamp with cable power support (`waxColor`, `liquidColor`, `metalColor`)
- `swivel_chair` — 5-star climbable swivel office/gaming chair with swipe-to-spin (`accentColor`, `bodyColor`, `spinnable`)
- `espresso_machine` — Knockable chrome barista espresso machine with power LED & cable plug (`category`, `scoreValue`)
- `toilet_paper_holder` — Wall-mounted interactive toilet paper roll that shreds into a floor pile when swiped (`category`, `scoreValue`)
- `office_sign` — Architectural wall/glass room sign plaque (`title`, `subtitle`, `accent`, `bg`, `fg`, `width`, `height`)
- `office_monitor` — Knockable office monitor with custom screen text, image texture, or preset (see below)

### Customizing Monitor Screens (`officeMonitor` / `office_monitor`)
Office monitors ([`OfficeMonitor.js`](src/world/shared/OfficeMonitor.js)) are fragile, knockable desk props that spark and go dark when toppled, and reset cleanly. You can display **custom multi-line text**, an **image/texture**, or a **built-in preset** on any monitor:

#### 1. Custom Text (JSON `props[]`, `anchors[]`, or World Editor Inspector)
```json
{
  "id": "my_monitor",
  "type": "officeMonitor",
  "pos": [0, 0.74, 0],
  "rot": [0, 0, 0],
  "onSurface": true,
  "category": "desk",
  "screenTitle": "notes.md",
  "screenText": "Hello from Byte!\nDo NOT touch the cables.",
  "screenBg": "#0f172a",
  "screenFg": "#e2e8f0",
  "screenAccent": "#38bdf8"
}
```
- `screenTitle` — optional window titlebar label
- `screenText` — body text (supports `\n` line breaks and automatic word wrapping)
- `screenBg`, `screenFg`, `screenAccent` — hex colors for background, text, and top accent strip

#### 2. Custom Image or Texture (`screenTexture`)
```json
{
  "id": "photo_monitor",
  "type": "officeMonitor",
  "pos": [0.8, 0.74, 0],
  "onSurface": true,
  "category": "desk",
  "screenTexture": "/og-image.jpg"
}
```
- Pass any image path under `public/` (e.g. `"/og-image.jpg"`), an image URL, a `data:image/...` URI, or (from JS via `createOfficeMonitor`) a `THREE.Texture` instance directly. Textures are cached and shared automatically.

#### 3. Built-in Screen Presets (`screenPreset`)
Set `"screenPreset"` to one of: `"code"`, `"dashboard"`, `"chat"`, `"slides"`, or `"terminal"`.

#### 4. Editing Live in the World Editor (`?edit=1`)
- Select any `officeMonitor` prop to edit **Monitor Screen Title**, **Monitor Screen Text**, and **Monitor Screen Texture URL** directly in the Inspector panel, or place an **Office Monitor (Custom Text / Texture)** anchor to edit all options in JSON.

> **Tip:** Set `"lighting": null` if a scripted zone anchor (like `flat_shell` or `basement_shell`) already creates its own 3 lights.

---

## 5. Creating Custom Knockable Props

For simple physics props (knockable, fragile, break effects, resettable), register a reusable type in [`src/world/props/PropLibrary.js`](src/world/props/PropLibrary.js) (see [`src/world/props/README.md`](src/world/props/README.md) for the full list of built-in types):

```js
import * as THREE from 'three';
import { registerPropType, sharedStandardMaterial, sharedGeometry as G } from './PropLibrary.js';

registerPropType('rubberDuck', ({ color = 0xfacc15, scale = 1 }) => {
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(
    G.sphere(0.055 * scale, 12, 10),
    sharedStandardMaterial({ color, roughness: 0.42 })
  );
  mesh.add(body);
  return {
    mesh,
    physics: { sphereRadius: 0.055 * scale },
    halfHeight: 0.055 * scale, // enables onSurface: true
    defaults: {
      mass: 0.12,
      material: 'rubber',
      scoreValue: 45,
      label: 'Rubber Duck Launched!',
      soundMaterial: 'plastic',
    },
  };
});
```

Any registered prop type automatically appears in the World Editor's **Knockable Props** palette and can be placed in any JSON map.

---

## 6. Creating Interactive / Scripted Assets (Scripted Anchors)

When an asset needs **complex behavior** — animations, interact prompts (`E` / touch button), power state tied to a cable, custom VFX, or multi-part moving meshes — register it as a **Scripted Anchor** in [`src/world/json/AnchorRegistry.js`](src/world/json/AnchorRegistry.js).

### What a Scripted Anchor Can Hook Into

| Registry API | Purpose |
| --- | --- |
| `registry.addStaticBox(...)` | Static/climbable colliders (e.g., cabinet, appliance base) |
| `registry.addDynamicProp(...)` | Knockable/breakable rigid-body parts |
| `registry.registerInteractable(...)` | Press `E` / tap prompt when a cat walks nearby |
| `registry.registerDevice(deviceId, { setPowered(bool) })` | React when a linked cable is unplugged or reset |
| `registry.registerUpdatable((dt, elapsed) => ...)` | Per-frame animation (glow pulses, spinning fans, pop-up toast) |
| `registry.registerReset(() => ...)` | Cleanly restore state on room reset / exiting Playtest |

### Complete Example: Interactive Desk Lamp with Power Cable Support

Add this to [`src/world/json/AnchorRegistry.js`](src/world/json/AnchorRegistry.js):

```js
registerAnchorType(
  'interactive_lamp',
  (registry, def) => {
    const opts = def.options || {};
    const pos = def.pos || [0, 0.78, 0];
    const halfH = 0.2;
    const centerY = def.onSurface ? pos[1] + halfH : pos[1];
    const deviceId = opts.deviceId || def.id;

    // 1. Build mesh (use emissive, never add extra PointLights!)
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.4, metalness: 0.6 })
    );
    base.position.y = -halfH + 0.02;

    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffb84d,
      emissiveIntensity: 0.9,
      roughness: 0.5,
    });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 16, 1, true), shadeMat);
    shade.position.y = 0.1;
    group.add(base, shade);

    // 2. Register as a dynamic knockable prop
    const rec = registry.addDynamicProp({
      id: deviceId,
      mesh: group,
      cylinder: { radiusTop: 0.1, radiusBottom: 0.1, height: halfH * 2, segments: 12 },
      pos: [pos[0], centerY, pos[2]],
      mass: 0.65,
      scoreValue: 90,
      category: opts.category || 'desk',
      label: 'Desk Lamp Knocked Over!',
    });

    // 3. Track power & switch state
    let powered = true;
    let switchOn = true;
    const syncGlow = () => {
      shadeMat.emissiveIntensity = powered && switchOn ? 0.9 : 0.0;
    };

    // React when a linked cable is yanked out
    registry.registerDevice(deviceId, {
      setPowered(isOn) {
        powered = isOn;
        syncGlow();
      },
    });

    // 4. Add cat interact prompt ("Paw Lamp Switch")
    registry.registerInteractable({
      id: `${deviceId}_switch`,
      type: 'switch',
      radius: 1.15,
      prompt: 'Paw Lamp Switch',
      getWorldPos: (out) => out.copy(rec.mesh.position),
      canInteract: () => powered && !rec.broken,
      onInteract: () => {
        switchOn = !switchOn;
        syncGlow();
        registry.events.emit('chaos:score', {
          points: 35,
          label: switchOn ? 'Flicked Desk Lamp On!' : 'Turned Off Desk Lamp!',
          category: opts.category || 'desk',
          worldPos: { x: rec.body.position.x, y: rec.body.position.y, z: rec.body.position.z },
          itemId: `${deviceId}_toggle`,
        });
      },
      onReset: () => {
        powered = true;
        switchOn = true;
        syncGlow();
      },
    });

    // 5. Return mesh (for World Editor gizmos) + getAnchor (for CableEngine cords)
    return {
      mesh: rec.mesh,
      getAnchor: (id) =>
        id === deviceId
          ? new THREE.Vector3(rec.mesh.position.x, rec.mesh.position.y - 0.16, rec.mesh.position.z)
          : null,
    };
  },
  {
    label: 'Desk Lamp (Interactive)',
    placeable: true, // Appears in World Editor's "Scripted Anchors" palette!
    defaultOptions: { category: 'desk' },
  }
);
```

Once registered with `placeable: true`:
- It shows up immediately under **Scripted Anchors (Interactive)** in the World Editor.
- You can click-to-place it on any surface, drag it with the gizmo, tweak its `options` JSON in the Inspector, and plug a cable into its `id` (`deviceId`) so yanking the cord cuts its power.

---

## 7. Rendering & Stability Rules (Checked by `npm test`)

Every level and custom asset must follow these rules (enforced automatically by [`scripts/smoke-test.mjs`](scripts/smoke-test.mjs)):
- **≤ 3 realtime lights per level** (hemisphere + shadowed directional + optional point). Use `emissive` materials on lamps, screens, and LEDs instead of adding `PointLight`s.
- **No `MeshPhysicalMaterial` or `transmission`** (causes white-screen issues on Edge/Xbox). Use `MeshStandardMaterial` with `transparent: true` / `opacity` for glass.
- **Unique prop IDs** across the level, and clean initial placement (`onSurface: true`) so props settle with 0 spurious points.
- **Resource hygiene**: module-level cached geometries/materials/textures should be marked `userData.shared = true`; everything else is disposed automatically when switching levels.
