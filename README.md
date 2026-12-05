# Byte & Orange: Basement Catastrophe (`bytes-adventures`)

A 3D physics-driven JavaScript/HTML cat chaos game starring **Byte** (a sleek Russian Blue) and **Orange** (a chonky Orange Tabby) exploring a basement workshop packed with computer gear, 3D printers, a glossy red mechanic's tool chest, glowing lava lamps, unpluggable cables, and multi-tier storage shelves.

## Play on Xbox (Microsoft Edge Browser)
1. Open **Microsoft Edge** on your Xbox One or Xbox Series X|S and navigate to:
   **https://acoster.github.io/bytes-adventures/**
2. Hold the **Menu (`≡`)** button on your Xbox controller and select **"Use game controls"** (switches Edge from virtual cursor mode to native Gamepad mode).
3. Press **`A`** for **3:00 Catastrophe Rush** or **`Y`** for **Endless Sandbox Mode**—connect a **second controller** anytime for instant **2-Player Couch Co-Op** (Player 1 = Active Cat, Player 2 = Partner Cat)!

## Play Locally on PC / Mac / Linux

### Option 1: Zero-Install Single File
Open `dist/index.html` (or `docs/index.html`) directly in any modern browser—all code (`Three.js` + `cannon-es`), procedural textures, and WebAudio sound effects are bundled inline.

### Option 2: Local Vite Dev Server (Node.js 18+)
```bash
npm install
npm run dev
```
Then open `http://127.0.0.1:5173` in your browser.

To rebuild the standalone single-file bundle:
```bash
npm run build
```

## Controls

### Xbox / Gamepad Controls (1P Solo or 2P Couch Co-Op)
- **Left Stick**: Move (analog sneak / trot)
- **Right Stick**: Orbit 3D Camera (Controller 1)
- **`A`**: Jump / Ledge Vault (and Start Game on menus)
- **`X` or `RT`**: Paw Swipe (with dual-rumble haptics!)
- **`B` or `Y`**: Yank Cable / Open Red Tool Drawer / Sabotage 3D Print
- **`LT` or `L3`**: Sprint / Zoomies
- **`LB` / `RB`**: Swap Active Cat (`Byte <-> Orange` in 1P mode) or Meow (in 2P Co-Op)
- **`D-Pad Up` / `D-Pad Down`**: Call Partner Cat / Meow
- **`D-Pad Left` / `Right`**: Camera Zoom Out / In
- **`View` (`⧉`)**: Reset Room

### Keyboard & Mouse Controls
- **Move**: `WASD` or `Arrow Keys`
- **Camera**: Drag mouse to orbit (or press `L` to toggle pointer lock), scroll wheel to zoom
- **Jump / Ledge Vault**: `Space`
- **Sprint / Zoomies**: `Shift`
- **Paw Swipe**: `F` or `Left-Click`
- **Yank Cable / Open Tool Drawer / Sabotage 3D Print**: `E` or `Right-Click`
- **Switch Active Cat (Byte <-> Orange)**: `Tab` or `C`
- **Summon Partner Cat**: `Q`
- **Meow**: `M`
