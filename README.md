# Byte & Orange: Cat Catastrophe (`bytes-adventures`)

A 3D physics-driven JavaScript/HTML cat chaos game starring **Byte** (a sleek Russian Blue) and **Orange** (a chonky Orange Tabby) across **three playable levels**:

1. **Family Flat & Garden** (`flat`)
2. **Basement Workshop** (`basement`)
3. **Sunny Loft & Studio** (`sunroom`)

## Play Live
- **GitHub Pages**: http://alex.coster.ch/bytes-adventures/

## Run Locally on PC / Mac / Linux

### Option 1: Zero-Install Single File
Open `docs/index.html` directly in any modern browser—all code (`Three.js` + `cannon-es`), procedural textures, and WebAudio sound effects are bundled inline.

### Option 2: Local Vite Dev Server (Node.js 18+)
```bash
npm install
npm run dev
```
Then open `http://127.0.0.1:5173` in your browser.

To run the automated smoke & disposal test suite or rebuild the standalone single-file bundle (`docs/index.html`):
```bash
npm test
npm run build
```

## Controls
- **Mobile & Tablet Touch**: Virtual left thumbstick to move, drag anywhere else to orbit camera, pinch to zoom, and tap dedicated action buttons (`JUMP`, `PAW`, `YANK`, `ZOOM`, `SWAP`, `MEOW`)
- **Move**: `WASD` or `Arrow Keys` *(or Gamepad Left Stick)*
- **Camera**: Drag mouse to orbit, `L` to toggle pointer lock, scroll wheel to zoom *(or Gamepad Right Stick)*
- **Jump / Ledge Vault**: `Space` *(or `A`)*
- **Sprint / Zoomies**: `Shift` *(or `LT`)*
- **Paw Swipe**: `F` or `Left-Click` *(or `X` / `RT`)*
- **Yank Cable / Open Drawer / Sabotage**: `E` or `Right-Click` *(or `B` / `Y`)*
- **Switch Active Cat (Byte <-> Orange)**: `Tab` or `C` *(or `LB` / `RB`)*
- **Summon Partner Cat**: `Q`
- **Meow**: `M`

## Adding or Modifying Levels
- **Level Registry & Authoring Guide**: [`src/levels/README.md`](src/levels/README.md) and [`MAP_EDITING.md`](MAP_EDITING.md) — every level is a JSON map in `src/levels/maps/<id>.json` (build one in the in-game World Editor with `?editor=1`), registered with `registerJsonLevel()` in `src/levels/index.js`; the game loop, HUD level picker, level switcher, World Editor, and `npm test` all pick it up automatically.
- **Data-Driven Prop Library**: [`src/world/props/README.md`](src/world/props/README.md) — spawn recurring props (`mug`, `book`, `bookStack`, `bottle`, `jug`, `can`, `pottedPlant`, `cardboardBox`, `storageBin`, `keyboard`, `mouse`, `gameCase`, `toyBlock`, `fruit`, `plate`, `bowl`, etc.) from plain data arrays via `spawnProps(registry, defs)`, or register custom prop types via `registerPropType(name, factory)`.

