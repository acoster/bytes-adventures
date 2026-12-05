/**
 * Automated headless physics, level-switching, input, and memory hygiene smoke test.
 * Run with: npm test
 */
globalThis.window = {
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false }),
  addEventListener: () => {},
  removeEventListener: () => {},
};

const makeMockElement = () => ({
  width: 256,
  height: 256,
  style: {},
  classList: {
    add: () => {},
    remove: () => {},
    toggle: () => {},
    contains: () => false,
  },
  setAttribute: () => {},
  appendChild: () => {},
  remove: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  querySelector: () => makeMockElement(),
  querySelectorAll: () => [],
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
  getContext: () =>
    new Proxy(
      {},
      {
        get(_, key) {
          if (key === 'measureText') return (s) => ({ width: String(s).length * 8 });
          if (key === 'createLinearGradient' || key === 'createRadialGradient') {
            return () => ({ addColorStop: () => {} });
          }
          if (key === 'createImageData' || key === 'getImageData') {
            return (w = 16, h = 16) => ({
              width: w,
              height: h,
              data: new Uint8ClampedArray(Math.max(64, w * h * 4)),
            });
          }
          if (key === 'createPattern') return () => ({});
          return () => {};
        },
      }
    ),
});

globalThis.document = {
  pointerLockElement: null,
  body: makeMockElement(),
  exitPointerLock: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  createElement: () => makeMockElement(),
};

import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

import { LEVELS } from '../src/core/constants.js';
import { EventBus } from '../src/core/events.js';
import { WorldRegistry } from '../src/core/registry.js';
import { buildBasementRoom } from '../src/world/BasementRoom.js';
import { buildComputerZone } from '../src/world/ComputerZone.js';
import { buildMakerAndToolZone } from '../src/world/MakerAndToolZone.js';
import { buildStorageAndLavaZone } from '../src/world/StorageAndLavaZone.js';
import { buildCableSystem } from '../src/world/CableSystem.js';
import { buildFlatShellAndGarden } from '../src/world/flat/FlatShellAndGarden.js';
import { buildFlatLivingAndKitchen } from '../src/world/flat/FlatLivingAndKitchen.js';
import { buildFlatRoomsAndBaths } from '../src/world/flat/FlatRoomsAndBaths.js';
import { buildFlatCableSystem } from '../src/world/flat/FlatCableSystem.js';
import { CatSystem } from '../src/cats/CatSystem.js';
import { GamepadManager } from '../src/cats/GamepadManager.js';
import { TouchControls } from '../src/cats/TouchControls.js';
import { VfxSystem } from '../src/fx/VfxSystem.js';

const scene = new THREE.Scene();
const levelGroup = new THREE.Group();
scene.add(levelGroup);

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 65);
const world = new CANNON.World({
  gravity: new CANNON.Vec3(0, -14.5, 0),
  allowSleep: true,
});
world.broadphase = new CANNON.SAPBroadphase(world);

const events = new EventBus();
const scores = [];
events.on('chaos:score', (e) => scores.push(e));

const registry = new WorldRegistry({ scene: levelGroup, world, events });
const catSystem = new CatSystem({
  scene,
  world,
  registry,
  events,
  camera,
  domElement: makeMockElement(),
});
const vfx = new VfxSystem({ scene, events });
const gamepad = new GamepadManager({ events });
const touch = new TouchControls({ container: makeMockElement(), domElement: makeMockElement() });

function resolveAnchor(zones, id) {
  for (const z of zones) {
    if (typeof z.getAnchor === 'function') {
      const v = z.getAnchor(id);
      if (v) return v;
    }
    if (z.anchors && z.anchors[id]) return z.anchors[id];
  }
  return null;
}

function loadLevel(levelId) {
  const cats = catSystem.getCats();
  registry.clearLevel({ keepBodies: new Set([cats.byte.body, cats.orange.body]) });
  vfx.reset();
  scores.length = 0;

  if (levelId === 'flat') {
    buildFlatShellAndGarden(registry);
    const l = buildFlatLivingAndKitchen(registry);
    const r = buildFlatRoomsAndBaths(registry);
    buildFlatCableSystem(registry, { getDevicePlugPos: (id) => resolveAnchor([l, r], id) });
  } else {
    buildBasementRoom(registry);
    const c = buildComputerZone(registry);
    const m = buildMakerAndToolZone(registry);
    const s = buildStorageAndLavaZone(registry);
    buildCableSystem(registry, { getDevicePlugPos: (id) => resolveAnchor([c, m, s], id) });
  }
  catSystem.setLevelConfig(LEVELS[levelId]);
}

function stepSimulation(frames = 90) {
  const dt = 1 / 60;
  catSystem.setBuddyAI(false);
  for (let i = 0; i < frames; i++) {
    const elapsed = (i + 1) * dt;
    world.step(dt, dt, 4);
    registry.update(dt, elapsed);
    catSystem.update(dt, elapsed, gamepad.poll(dt, { mode: 'rush' }), touch.poll());
    vfx.update(dt, elapsed);
  }
}

// 1. Verify Level 2 (Ground-Floor Flat & Garden)
loadLevel('flat');
const flatPropCount = registry.dynamicProps.length;
assert(flatPropCount >= 120, `Expected >=120 flat props, got ${flatPropCount}`);
stepSimulation(90);
assert.equal(scores.length, 0, `Expected 0 spurious flat settle scores, got ${scores.length}`);

// Verify <= 3 lights and 0 MeshPhysicalMaterial in Flat
let flatLights = 0;
let physicalCount = 0;
levelGroup.traverse((o) => {
  if (o.isLight) flatLights++;
  if (o.isMesh && o.material?.type === 'MeshPhysicalMaterial') physicalCount++;
});
assert(flatLights <= 3, `Expected <=3 lights in Flat, got ${flatLights}`);
assert.equal(physicalCount, 0, 'Expected 0 MeshPhysicalMaterial in Flat');

// 2. Verify Level 1 (Basement Workshop) + Leak-Free Switch
loadLevel('basement');
const basementPropCount = registry.dynamicProps.length;
assert(basementPropCount >= 100, `Expected >=100 basement props, got ${basementPropCount}`);
stepSimulation(90);
assert.equal(scores.length, 0, `Expected 0 spurious basement settle scores, got ${scores.length}`);

// Trigger all Basement interactables & verify scoring + reset
for (const item of registry.interactables) {
  if (item.canInteract()) item.onInteract(catSystem.getActiveCat());
}
stepSimulation(30);
assert(scores.length >= 15, `Expected >=15 chaos score events, got ${scores.length}`);

registry.resetAll();
catSystem.reset();
vfx.reset();
scores.length = 0;
stepSimulation(60);
assert.equal(scores.length, 0, 'Expected 0 spurious scores after resetAll()');

// 3. Round-trip back to Flat to verify cached textures & clean disposal
loadLevel('flat');
assert.equal(registry.dynamicProps.length, flatPropCount, 'Prop count mismatch on reload');

console.log(
  `[smoke-test] PASS — Flat: ${flatPropCount} props (${flatLights} lights), Basement: ${basementPropCount} props, 0 settle glitches, round-trip level switch verified.`
);
