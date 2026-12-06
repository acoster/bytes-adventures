# Levels

All built-in levels are defined as JSON maps under [`src/levels/maps/`](./maps/) and registered in [`src/levels/index.js`](./index.js) via `registerJsonLevel()`.

| Built-in Map | ID | Notes |
|---|---|---|
| [`maps/flat.json`](./maps/flat.json) | `flat` | **Family Flat & Garden** — JSON props & cables + scripted room/garden anchors |
| [`maps/basement.json`](./maps/basement.json) | `basement` | **Basement Workshop** — JSON props & cables + scripted maker/desk/storage anchors |
| [`maps/sunroom.json`](./maps/sunroom.json) | `sunroom` | **Sunny Studio Loft** — 100% pure JSON map (rooms, walls, doors, windows, props, lights, cables) |
| [`maps/office.json`](./maps/office.json) | `office` | **Tech Company Office** — JSON props & cables + scripted open-plan office shell |
| [`maps/myhouse.json`](./maps/myhouse.json) | `myhouse` | **MyHouse (MAP01)** — Clean, bare-bones 100% JSON suburban house & fenced yard inspired by `myhouse.wad` |

`main.js`, the HUD level picker, the in-game **Level ⇄** button, the World Editor (`?editor=1`), and `npm test` all read dynamically from `LEVELS` and `LEVEL_ORDER` populated by [`index.js`](./index.js).

## Adding or Editing a Level

See the full guide in [`MAP_EDITING.md`](../../MAP_EDITING.md) for the JSON schema, World Editor shortcuts, and scripted anchors. Quick checklist:

1. **Create or export a map**: build a room in the in-game World Editor (`?editor=1`) and save/export it to `src/levels/maps/<id>.json` (or copy [`maps/sunroom.json`](./maps/sunroom.json) as a template).
2. **Register it** in [`src/levels/index.js`](./index.js):
   ```js
   import atticMap from './maps/attic.json' with { type: 'json' };
   registerJsonLevel(atticMap);
   ```
3. **Verify** with `npm test` (automatically validates required metadata, `<= 3` lights, zero `MeshPhysicalMaterial`, unique prop IDs, and zero spurious settle scores) and rebuild `docs/index.html` with `npm run build`.

## Reusable Props & Rendering Rules

- **Prop Library**: see [`src/world/props/README.md`](../world/props/README.md) for all built-in prop types (`mug`, `book`, `bookStack`, `bottle`, `jug`, `can`, `pottedPlant`, `cardboardBox`, `storageBin`, `keyboard`, `mouse`, `gameCase`, `toyBlock`, `fruit`, `plate`, `bowl`, `guitar`, etc.) and `registerPropType()`.
- **Max 3 realtime lights** per level (use `emissive` materials for glowing props/lamps).
- **Never** use `MeshPhysicalMaterial` or `transmission`.
- Cache procedural textures at module level with `userData.shared = true` (`finalizeCanvasTexture` does this by default) so they survive level switches.
