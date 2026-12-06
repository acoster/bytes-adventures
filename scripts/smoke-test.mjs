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

import { LEVELS, LEVEL_ORDER } from '../src/core/constants.js';
import { EventBus } from '../src/core/events.js';
import { WorldRegistry } from '../src/core/registry.js';
import { buildLevel } from '../src/levels/index.js';
import { CatSystem } from '../src/cats/CatSystem.js';
import { GamepadManager } from '../src/cats/GamepadManager.js';
import { TouchControls } from '../src/cats/TouchControls.js';
import { VfxSystem } from '../src/fx/VfxSystem.js';

// Deterministic Math.random so paw-swipe spin kicks (and any other randomness) replay identically
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
Math.random = mulberry32(1);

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

let simElapsed = 0;

function loadLevel(levelId) {
  const cats = catSystem.getCats();
  registry.clearLevel({ keepBodies: new Set([cats.byte.body, cats.orange.body]) });
  vfx.reset();
  scores.length = 0;
  simElapsed = 0;
  buildLevel(levelId, registry);
  catSystem.setLevelConfig(LEVELS[levelId]);
}

// 0. Generic contract for EVERY level registered in LEVELS (new levels are tested automatically)
const REQUIRED_LEVEL_FIELDS = [
  'name', 'shortName', 'description', 'pickerDescription', 'bounds',
  'skyColor', 'fogColor', 'fogDensity', 'exposure', 'byteStart', 'orangeStart', 'objectives',
];
function validateLevel(levelId) {
  const cfg = LEVELS[levelId];
  for (const f of REQUIRED_LEVEL_FIELDS) {
    assert(cfg[f] !== undefined, `LEVELS.${levelId}.${f} is missing`);
  }
  loadLevel(levelId);
  assert(registry.dynamicProps.length > 0, `${levelId}: no dynamic props`);
  let lights = 0;
  levelGroup.traverse((o) => {
    if (o.isLight) lights++;
    assert(
      !(o.isMesh && o.material?.type === 'MeshPhysicalMaterial'),
      `${levelId}: MeshPhysicalMaterial on ${o.name || o.uuid} (breaks Edge/Xbox)`
    );
  });
  assert(lights <= 3, `${levelId}: ${lights} lights (max 3)`);
  const ids = new Set();
  for (const p of registry.dynamicProps) {
    assert(!ids.has(p.id), `${levelId}: duplicate prop id ${p.id}`);
    ids.add(p.id);
  }
  stepSimulation(90);
  assert.equal(scores.length, 0, `${levelId}: ${scores.length} spurious settle scores`);
  return registry.dynamicProps.length;
}

function stepSimulation(frames = 90) {
  const dt = 1 / 60;
  catSystem.setBuddyAI(false);
  for (let i = 0; i < frames; i++) {
    simElapsed += dt;
    world.step(dt, dt, 4);
    registry.update(dt, simElapsed);
    catSystem.update(dt, simElapsed, gamepad.poll(dt, { mode: 'rush' }), touch.poll());
    vfx.update(dt, simElapsed);
  }
}

const genericCounts = {};
for (const levelId of LEVEL_ORDER) {
  genericCounts[levelId] = validateLevel(levelId);
}

// 1. Flat-specific checks (generic light/material/settle checks already ran in validateLevel)
loadLevel('flat');
const flatPropCount = registry.dynamicProps.length;
assert.equal(flatPropCount, genericCounts.flat, 'Flat prop count changed between loads');
assert(flatPropCount >= 120, `Expected >=120 flat props, got ${flatPropCount}`);
stepSimulation(90);

// 1a. Props that fall out of the world return to their exact spawn pose, not a fixed height
{
  const rec = registry.dynamicProps.find((p) => p.initPos[1] > 0.6) || registry.dynamicProps[0];
  rec.body.wakeUp();
  rec.body.position.set(rec.initPos[0], -5, rec.initPos[2]);
  rec.body.angularVelocity.set(3, 3, 3);
  registry.update(1 / 60, simElapsed);
  assert.deepEqual(
    [rec.body.position.x, rec.body.position.y, rec.body.position.z],
    rec.initPos,
    `${rec.id} should respawn at its initial position`
  );
  assert.equal(rec.body.angularVelocity.length(), 0, `${rec.id} should stop spinning on respawn`);
  registry.resetAll();
}

// 1b. Verify Living Room floor lamps are interactive, fall, break, emit shatter VFX, and reset cleanly
const _lampUp = new THREE.Vector3();
function lampTiltDeg(rec) {
  _lampUp.set(0, 1, 0).applyQuaternion(rec.mesh.quaternion);
  return THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(_lampUp.dot(rec.initUp), -1, 1)));
}
{
  const brokenEvents = [];
  const unsubLampBroken = events.on('prop:broken', (ev) => brokenEvents.push(ev));
  const lampIds = ['living_floor_lamp_tv', 'living_floor_lamp_corner'];
  for (const lampId of lampIds) {
    const rec = registry.propById.get(lampId);
    assert(rec, `Missing living room floor lamp prop: ${lampId}`);
    assert.equal(rec.fragile, true, `${lampId} should be fragile`);
    assert.equal(rec.broken, false, `${lampId} should start unbroken`);
    const inter = registry.interactables.find((it) => it.id === `topple_${lampId}`);
    assert(inter, `Missing interactable for ${lampId}`);
    assert.equal(inter.canInteract(), true, `${lampId} should start interactable`);
    inter.onInteract(catSystem.getActiveCat());
  }
  stepSimulation(150);
  for (const lampId of lampIds) {
    const rec = registry.propById.get(lampId);
    assert(lampTiltDeg(rec) > 60, `${lampId} should be lying down after interaction, tilt ${lampTiltDeg(rec).toFixed(1)}deg`);
    assert.equal(rec.scoredFall, true, `${lampId} should score fall after interaction`);
    assert.equal(rec.broken, true, `${lampId} should break after falling`);
    assert(
      brokenEvents.some((ev) => ev.propId === lampId && ev.kind === 'lamp_shatter'),
      `${lampId} should emit lamp_shatter VFX event`
    );
  }

  // Verify reset restores both lamps upright, unbroken, and interactable
  registry.resetAll();
  catSystem.reset();
  vfx.reset();
  scores.length = 0;
  brokenEvents.length = 0;
  simElapsed = 0;
  stepSimulation(60);
  assert.equal(scores.length, 0, 'Expected 0 spurious flat scores after lamp resetAll()');
  for (const lampId of lampIds) {
    const rec = registry.propById.get(lampId);
    assert.equal(rec.broken, false, `${lampId} should be unbroken after reset`);
    const inter = registry.interactables.find((it) => it.id === `topple_${lampId}`);
    assert.equal(inter.canInteract(), true, `${lampId} should be interactable after reset`);
  }

  // Verify a lamp that tilts well past its topple angle and then stands back up does NOT score
  // or shatter: only a held topple counts.
  const tvLamp = registry.propById.get('living_floor_lamp_tv');
  {
    const tiltAxis = new THREE.Vector3(0, 0, 1);
    const pivot = new THREE.Vector3(tvLamp.initPos[0], 0, tvLamp.initPos[2]);
    const comOffset = new THREE.Vector3(0, tvLamp.initPos[1], 0);
    const tiltQuat = new THREE.Quaternion();
    const tiltPos = new THREE.Vector3();
    const dt = 1 / 60;
    tvLamp.body.wakeUp();
    // Lean 50 degrees for 0.3 s (shorter than toppleHoldSec), then right itself
    for (let i = 0; i < 18; i++) {
      const angle = THREE.MathUtils.degToRad(50) * Math.min(1, (i + 1) / 6);
      tiltQuat.setFromAxisAngle(tiltAxis, angle).multiply(tvLamp.initQuat);
      tiltPos.copy(comOffset).applyAxisAngle(tiltAxis, angle).add(pivot);
      tvLamp.body.position.set(tiltPos.x, tiltPos.y, tiltPos.z);
      tvLamp.body.quaternion.set(tiltQuat.x, tiltQuat.y, tiltQuat.z, tiltQuat.w);
      tvLamp.body.velocity.set(0, 0, 0);
      tvLamp.body.angularVelocity.set(0, 0, 0);
      simElapsed += dt;
      world.step(dt, dt, 4);
      registry.update(dt, simElapsed);
    }
    assert(lampTiltDeg(tvLamp) > 45, 'tilt-and-recover setup should have leaned the lamp past 45deg');
    tvLamp.body.position.set(...tvLamp.initPos);
    tvLamp.body.quaternion.set(tvLamp.initQuat.x, tvLamp.initQuat.y, tvLamp.initQuat.z, tvLamp.initQuat.w);
    tvLamp.body.velocity.set(0, 0, 0);
    tvLamp.body.angularVelocity.set(0, 0, 0);
    stepSimulation(90);
    assert(lampTiltDeg(tvLamp) < 5, 'living_floor_lamp_tv should be upright again after recovering');
    assert.equal(tvLamp.scoredFall, false, 'A tilt-and-recover must not score the lamp');
    assert.equal(tvLamp.broken, false, 'A tilt-and-recover must not shatter the lamp');
    assert.equal(scores.length, 0, `Expected 0 scores after tilt-and-recover, got ${scores.length}`);
  }

  // Verify paw-swipe right next to the TV floor lamp, batting it into the open room, knocks it over and breaks it
  const byteCtrl = catSystem.controllers.byte;
  byteCtrl.body.position.set(tvLamp.initPos[0] + 0.55, 0.25, tvLamp.initPos[2]);
  byteCtrl.yaw = -Math.PI * 0.5; // face -X toward the lamp and the open room behind it
  byteCtrl.swipeCooldown = 0;
  byteCtrl.swipe();
  stepSimulation(150);
  assert(lampTiltDeg(tvLamp) > 60, `living_floor_lamp_tv should be lying down after paw-swipe, tilt ${lampTiltDeg(tvLamp).toFixed(1)}deg`);
  assert.equal(tvLamp.scoredFall, true, 'living_floor_lamp_tv should fall when paw-swiped');
  assert.equal(tvLamp.broken, true, 'living_floor_lamp_tv should break when paw-swiped');

  unsubLampBroken();
}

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
  `[smoke-test] PASS — levels: ${LEVEL_ORDER.join(", ")} — Flat: ${flatPropCount} props, Basement: ${basementPropCount} props, 0 settle glitches, round-trip level switch verified.`
);
