# Byte & Orange: Basement Catastrophe (`bytes-adventures`)

A 3D physics-driven JavaScript/HTML cat chaos game starring **Byte** (a sleek Russian Blue) and **Orange** (a chonky Orange Tabby) exploring a basement workshop packed with computer gear, 3D printers, a glossy red mechanic's tool chest, glowing lava lamps, unpluggable cables, and multi-tier storage shelves.

## Quick Start

### Option 1: Zero-Install Single File
Open `dist/index.html` directly in any modern browser—all code (`Three.js` + `cannon-es`), procedural textures, and WebAudio sound effects are bundled inline.

### Option 2: Local Vite Dev Server (Node.js 18+)
```bash
npm install
npm run dev
```
Then open `http://127.0.0.1:5173` in your browser.

To rebuild the standalone single-file bundle (`dist/index.html`):
```bash
npm run build
```

## Controls
- **Move**: `WASD` or `Arrow Keys`
- **Camera**: Drag mouse to orbit (or press `L` to toggle pointer lock), scroll wheel to zoom
- **Jump / Ledge Vault**: `Space`
- **Sprint / Zoomies**: `Shift`
- **Paw Swipe**: `F` or `Left-Click`
- **Yank Cable / Open Tool Drawer / Sabotage 3D Print**: `E` or `Right-Click`
- **Switch Active Cat (Byte <-> Orange)**: `Tab` or `C`
- **Summon Partner Cat**: `Q`
- **Meow**: `M`
