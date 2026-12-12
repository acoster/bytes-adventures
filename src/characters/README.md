# Characters

All playable cats are defined as JSON descriptors under [`src/characters/descriptors/`](./descriptors/) and registered in [`src/characters/index.js`](./index.js) via `registerCharacter()`.

Each game always has **two cats**: the `primary` cat (**Byte**) plus one player-chosen `partner` cat (**Orange** or **Pixy**).

| Character | ID | Role | Breed | Notes |
|---|---|---|---|---|
| [`descriptors/byte.json`](./descriptors/byte.json) | `byte` | `primary` | **Russian Blue** | Always playable; balanced agility & speed, green outdoor collar |
| [`descriptors/orange.json`](./descriptors/orange.json) | `orange` | `partner` | **Orange Tabby** | Chonky build, heavy knockback swipe |
| [`descriptors/pixy.json`](./descriptors/pixy.json) | `pixy` | `partner` | **Russian Blue** | Smaller frame, no collar, highest jump & fastest zoomies |

`CatSystem`, `CatModel`, `CatController`, `HudSystem`, `SoundEngine`, `VfxSystem`, `NetSync`, `WorldEditor`, and `npm test` all read dynamically from `CAT_SPECS` and `CAT_ORDER` populated by [`index.js`](./index.js).

## Adding a Character

1. **Create a descriptor** in `src/characters/descriptors/<id>.json` (copy [`descriptors/pixy.json`](./descriptors/pixy.json) as a template).
2. **Register it** in [`src/characters/index.js`](./index.js):
   ```js
   import lunaDescriptor from './descriptors/luna.json' with { type: 'json' };
   registerCharacter(lunaDescriptor);
   ```
3. **Verify** with `npm test` and `npm run build`.
