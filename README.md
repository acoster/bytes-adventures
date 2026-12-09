# Byte & Orange: Cat Catastrophe (`bytes-adventures`)

A 3D physics-driven JavaScript/HTML cat chaos game starring **Byte** (a sleek Russian Blue) and **Orange** (a chonky Orange Tabby) across **four playable levels**:

1. **Family Flat & Garden** (`flat`)
2. **Basement Workshop** (`basement`)
3. **Sunny Loft & Studio** (`sunroom`)
4. **Tech Company Office** (`office`)

## Play Live
- **GitHub Pages**: http://alex.coster.ch/bytes-adventures/
- **Pull request previews**: every pull request is built and published to `http://alex.coster.ch/bytes-adventures/pr-preview/pr-<number>/`. A bot comment on the PR links to it, with a QR code for phones. The preview is removed when the PR is closed or merged.

## Install on a Phone or Tablet
The game is an installable web app: it opens full screen in landscape from its home-screen icon, and single-player works offline once it has been opened online. Open the game over `https://` (browsers only install and cache secure pages), then:

- **Android (Chrome)**: menu (three dots), **Add to Home screen** or **Install app**.
- **iPhone / iPad (Safari)**: **Share**, then **Add to Home Screen**.

While online, the installed game always loads the latest version; the cached copy is only used without a connection. Two-phone play needs the internet for its handshake, so it does not work offline. During a round, and for a whole two-phone session, the game asks the browser to keep the screen on (Screen Wake Lock), and asks again when you come back to it after the screen was off. Files: `public/manifest.webmanifest`, `public/icons/` (regenerate the PNGs from `icon.svg` with `node scripts/make-icons.mjs`), `src/pwa/` and `src/core/wakeLock.js`.

## Play on Two Phones (experimental)
Two players, one cat each, over home Wi-Fi. No server to run: the phones connect directly over WebRTC, and the free public PeerJS broker is used only for the few-second handshake.

1. On the first phone, open the game (add `?gfx=low` to the URL on slower phones), tap **Play on Two Phones**, then **Host on This Phone**. It shows a 4-letter code and a QR code.
2. On the second phone, scan the QR code with the camera, or open the game, tap **Play on Two Phones**, type the code and tap **Join**.
3. Back on the first phone, tap **Pick a Level and Start**, choose a cat and a level, and start. The second phone plays the other cat.

The host phone runs the physics; keep it awake and in front. If the second phone sleeps or drops, reload it and it rejoins the same game. Debug options: `?net=local` plays between two tabs of one browser, `?peer=host:port` uses a self-hosted PeerServer. Code lives in `src/net/`; [`MULTIPLAYER.md`](MULTIPLAYER.md) explains how matchmaking and syncing work.

## Run Locally on PC / Mac / Linux

### Option 1: Single File
The game builds to one self-contained `index.html` with all code (`Three.js` + `cannon-es`), procedural textures, and WebAudio sound effects bundled inline. Download the latest one from the [`gh-pages` branch](https://github.com/acoster/bytes-adventures/blob/gh-pages/index.html) (or run `npm run build` and use `docs/index.html`) and open it in any modern browser.

### Option 2: Local Vite Dev Server (Node.js 20.19+ or 22.12+)
```bash
npm install
npm run dev
```
Then open `http://127.0.0.1:5173` in your browser.

To run the automated smoke & disposal test suite or build the standalone single-file bundle (`docs/index.html`):
```bash
npm test
npm run build
```

`docs/` is build output and is not committed. The Deploy Pages workflow builds it on every push to `main` and publishes it to the `gh-pages` branch, and each pull request gets its own preview build.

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
- **Pause / Resume**: `Esc` or `P`, or the pause button next to the timer *(or `Start` / `Menu`)*. Single-player only; the game also pauses itself when you switch apps or lock the phone mid-round.

## Saved Settings and Best Scores
The game remembers on each device, in the browser's local storage: sound and music on or off, Buddy AI, the last cat and level you picked, and your best 3:00 Rush score for each level. The best score shows on the level picker and on the end-of-round screen ("New best!"). Clearing the site's data in the browser resets it. Code: `src/core/saveData.js`. A `?level=` URL parameter still wins over the saved level.

## Adding or Modifying Levels
- **Level Registry & Authoring Guide**: [`src/levels/README.md`](src/levels/README.md) and [`MAP_EDITING.md`](MAP_EDITING.md) — every level is a JSON map in `src/levels/maps/<id>.json` (build one in the in-game World Editor with `?editor=1`), registered with `registerJsonLevel()` in `src/levels/index.js`; the game loop, HUD level picker, level switcher, World Editor, and `npm test` all pick it up automatically.
- **Data-Driven Prop Library**: [`src/world/props/README.md`](src/world/props/README.md) — spawn recurring props (`mug`, `book`, `bookStack`, `bottle`, `jug`, `can`, `pottedPlant`, `cardboardBox`, `storageBin`, `keyboard`, `mouse`, `gameCase`, `toyBlock`, `fruit`, `plate`, `bowl`, etc.) from plain data arrays via `spawnProps(registry, defs)`, or register custom prop types via `registerPropType(name, factory)`.

## Audio Credits
Real cat meow recordings in [`src/audio/samples/`](src/audio/samples/ATTRIBUTION.md) are sourced from Wikimedia Commons under CC0 1.0 (Tsester; freemaster2 via Freesound.org) and CC BY 4.0 (PantheraLeo1359531). All other sound effects and music are synthesized procedurally via Web Audio.


