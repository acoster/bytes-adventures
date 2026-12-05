# Byte & Orange: Cat Catastrophe (`bytes-adventures`)

A 3D physics-driven JavaScript/HTML cat chaos game starring **Byte** (a sleek Russian Blue) and **Orange** (a chonky Orange Tabby) across **two playable levels**:

1. **Ground-Floor Flat & Grassy Garden (`Wohnung 1` Swiss Blueprint)**:
   - Open-plan **`L 0.01 Wohnen / Essen / Küche`** (`Terrazzofino` stone floor, freestanding Kitchen Island with sink & barstools, induction stove, pop-up toaster, espresso machine, dining table, bouclé sofa, and 65" Smart TV)
   - **`L 0.09 Entrée`**, **`L 0.02 Abstellraum`** (`WM/T` washer/dryer tower), **`L 0.08 Bad / WC`** (bathtub + rubber ducky + unrollable toilet paper!), and **`L 0.03 Dusche / WC`**
   - **Four Oak Parquet Rooms (`L 0.04–L 0.07 Zimmer 01–04`)**: Master bedroom, dual-monitor home office, hobby/music & lava-lamp room, and garden reading lounge
   - **`L 0.10 Sitzplatz` & Sunny Grassy Garden**: Open sliding glass wall leading straight outside onto the covered stone patio (`ROR 159mm` columns & `El-Sonnenstoren` awning) and a lush sunlit grassy lawn with flowerbeds, hedges, birch/maple trees, terracotta pots, and a garden gnome!
2. **Basement Workshop (Classic Level)**:
   - Dual-monitor computer battlestation, blinking 19" server rack, Cartesian & CoreXY 3D printers (with filament spaghetti sabotage!), glossy **Red Mechanic's Tool Chest** with sliding tool-spilling drawers, glowing **Lava Lamps**, unpluggable 3D cables, and multi-tier storage shelves.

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
- **Level Registry & Authoring Guide**: [`src/levels/README.md`](src/levels/README.md) — add a level config to `LEVELS` in `src/core/constants.js` and register its builder definition in `src/levels/index.js`; the game loop, HUD level picker, level switcher, game-over copy, and `npm test` all pick it up automatically.
- **Data-Driven Prop Library**: [`src/world/props/README.md`](src/world/props/README.md) — spawn recurring props (`mug`, `book`, `bookStack`, `bottle`, `jug`, `can`, `pottedPlant`, `cardboardBox`, `storageBin`, `keyboard`, `mouse`, `gameCase`, `toyBlock`, `fruit`, `plate`, `bowl`, etc.) from plain data arrays via `spawnProps(registry, defs)`, or register custom prop types via `registerPropType(name, factory)`.

