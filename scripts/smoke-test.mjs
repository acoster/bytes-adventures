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

import { LEVELS, LEVEL_ORDER, CAT_SPECS, CAT_ORDER } from '../src/core/constants.js';
import { getCatAvatarSvg } from '../src/characters/index.js';
import { EventBus } from '../src/core/events.js';
import { WorldRegistry } from '../src/core/registry.js';
import { buildLevel } from '../src/levels/index.js';
import { CatSystem } from '../src/cats/CatSystem.js';
import { GamepadManager } from '../src/cats/GamepadManager.js';
import { TouchControls } from '../src/cats/TouchControls.js';
import { VfxSystem } from '../src/fx/VfxSystem.js';
import {
  encodeSnapshot,
  decodeSnapshot,
  isSnapshot,
  applyPropState,
  MAX_PROPS_PER_SNAPSHOT,
} from '../src/net/snapshot.js';
import { MeshBatcher } from '../src/core/MeshBatcher.js';
import { finalizeCanvasTexture } from '../src/core/gfxUtils.js';
import { isPowerVrDSeriesRenderer, shouldDisableShadows } from '../src/core/gfxQuality.js';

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
  registry.clearLevel({
    keepBodies: new Set(Object.values(cats).map((c) => c.body)),
  });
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

  // Verify paw-swipe from the living-room side of the TV floor lamp knocks it over and breaks it
  const byteCtrl = catSystem.controllers.byte;
  byteCtrl.body.position.set(tvLamp.initPos[0] - 0.55, 0.25, tvLamp.initPos[2]);
  byteCtrl.body.velocity.set(0, 0, 0);
  byteCtrl.yaw = Math.PI * 0.5; // face +X toward the lamp (the TV wall is just behind it)
  stepSimulation(20);
  byteCtrl.swipeCooldown = 0;
  byteCtrl.swipe();
  stepSimulation(150);
  assert(lampTiltDeg(tvLamp) > 60, `living_floor_lamp_tv should be lying down after paw-swipe, tilt ${lampTiltDeg(tvLamp).toFixed(1)}deg`);
  assert.equal(tvLamp.scoredFall, true, 'living_floor_lamp_tv should fall when paw-swiped');
  assert.equal(tvLamp.broken, true, 'living_floor_lamp_tv should break when paw-swiped');

  unsubLampBroken();
}

// 1c. Knocked-over floor lamps fall away from the cat and never pin it
{
  const CAT_GROUP = 1 << 2;
  const byteCtrl = catSystem.controllers.byte;
  const orangeCtrl = catSystem.controllers.orange;
  const shadePos = new THREE.Vector3();
  const lampTouchesCat = (lamp, catBody) =>
    world.contacts.some(
      (c) => (c.bi === lamp.body && c.bj === catBody) || (c.bj === lamp.body && c.bi === catBody)
    );
  // [lampId, cat offset from lamp (x, z), min horizontal distance from cat to where the shade lands]
  const cases = [
    ['living_floor_lamp_tv', -0.8, 0.0, 0.8], // in the room, straight in front
    ['living_floor_lamp_tv', -0.6, 0.5, 0.8], // beside the cat scratcher
    ['living_floor_lamp_tv', -0.5, -0.4, 0.8], // by the utility cart
    // The corner lamp is boxed in by two walls, the sofa and a side table, so its only clear
    // lanes point towards where a cat can stand. It must still never push or pin the cat.
    ['living_floor_lamp_corner', 0.3, -1.0, 0],
    ['living_floor_lamp_corner', 0.6, -0.6, 0],
    ['living_floor_lamp_corner', 0.4, -0.3, 0],
  ];
  for (const [lampId, ox, oz, minShadeDist] of cases) {
    registry.resetAll();
    catSystem.reset();
    scores.length = 0;
    simElapsed = 0;
    stepSimulation(30);
    const lamp = registry.propById.get(lampId);
    const where = `${lampId} with cat at (${ox}, ${oz})`;
    orangeCtrl.body.position.set(0, 0.4, -4);
    byteCtrl.body.position.set(lamp.initPos[0] + ox, 1.2, lamp.initPos[2] + oz);
    byteCtrl.body.velocity.set(0, 0, 0);
    stepSimulation(45);
    const catStart = byteCtrl.body.position.clone();
    assert(lampTiltDeg(lamp) < 1, `${where}: lamp should be upright before the knock`);

    registry.interactables.find((it) => it.id === `topple_${lampId}`).onInteract(catSystem.getActiveCat());
    stepSimulation(200);

    assert(lamp.scoredFall, `${where}: lamp should topple and score`);
    assert(lampTiltDeg(lamp) > 45, `${where}: lamp should be down, tilt ${lampTiltDeg(lamp).toFixed(1)}deg`);
    const catMoved = Math.hypot(byteCtrl.body.position.x - catStart.x, byteCtrl.body.position.z - catStart.z);
    assert(catMoved < 0.1, `${where}: the falling lamp shoved the cat ${catMoved.toFixed(2)} m`);
    assert(!lampTouchesCat(lamp, byteCtrl.body), `${where}: the lamp is resting on the cat`);
    shadePos.set(0, 0.92, 0).applyQuaternion(lamp.mesh.quaternion).add(lamp.mesh.position);
    const shadeDist = Math.hypot(shadePos.x - catStart.x, shadePos.z - catStart.z);
    assert(shadeDist >= minShadeDist, `${where}: shade landed ${shadeDist.toFixed(2)} m from the cat`);

    // Once the cat walks off, the fallen lamp is solid to cats again
    byteCtrl.body.position.set(lamp.initPos[0] + ox * 3, 0.4, lamp.initPos[2] + oz * 3);
    byteCtrl.body.velocity.set(0, 0, 0);
    stepSimulation(20);
    assert(lamp.body.collisionFilterMask & CAT_GROUP, `${where}: lamp should collide with cats again once clear`);
  }
  registry.resetAll();
  catSystem.reset();
  scores.length = 0;
  simElapsed = 0;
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

// 4. Network play: host and guest address props and interactables by build order, so two
// builds of a level must line up, and snapshots must round-trip body state.
{
  const signature = () => ({
    props: registry.dynamicProps.map((r) => r.initPos.map((v) => v.toFixed(3)).join(',')),
    interactables: registry.interactables.map((i) => `${i.type}:${i.id}`),
  });
  const first = signature();
  loadLevel('flat');
  const second = signature();
  assert.deepEqual(second.props, first.props, 'Flat props must build in the same order every time');
  assert.deepEqual(second.interactables, first.interactables, 'Flat interactables must build in the same order');

  const props = registry.dynamicProps;
  props[3].body.wakeUp();
  props[3].body.velocity.set(0.5, 2, -1);
  stepSimulation(5);
  const saved = props.map((r) => [r.body.position.x, r.body.position.y, r.body.position.z, r.body.quaternion.w]);
  const buf = encodeSnapshot({
    seq: 1,
    timeRemaining: 99,
    mode: 'rush',
    cats: catSystem.controllers,
    props: props.slice(0, MAX_PROPS_PER_SNAPSHOT),
  });
  assert(isSnapshot(buf), 'Snapshot magic missing');
  assert(buf.byteLength <= 16 * 1024, `Snapshot of ${props.length} props is ${buf.byteLength} B, over 16 KB`);
  for (const r of props) r.body.position.y += 1;
  let header = null;
  decodeSnapshot(buf, {
    onHeader: (h) => (header = h),
    onProp: (i, view, o) => applyPropState(props[i], view, o),
  });
  assert.equal(header.mode, 'rush');
  assert.equal(header.timeRemaining, 99);
  props.forEach((r, i) => {
    assert(Math.abs(r.body.position.y - saved[i][1]) < 1e-4, `Prop ${i} not restored from snapshot`);
  });

  // A mirroring guest never scores or breaks props by itself
  registry.resetAll();
  stepSimulation(30);
  scores.length = 0;
  registry.netMirror = true;
  for (const r of props.slice(0, 30)) {
    r.body.wakeUp();
    r.body.velocity.set(0, 6, 3);
  }
  stepSimulation(120);
  registry.netMirror = false;
  assert.equal(scores.length, 0, `Guest mirror scored ${scores.length} events by itself`);
  registry.resetAll();
  catSystem.reset();
}

// 5. Mesh batching: merging cuts the meshes drawn, and anything game code moves, hides, or
// swaps after the merge is cut back out, so batches always match the unbatched scene.
const batchCounts = {};
{
  const batcher = new MeshBatcher();
  const _inv = new THREE.Matrix4();
  const relMatrix = (rec) => {
    const root = rec.batch.mesh.parent;
    return _inv.copy(root.matrixWorld).invert().multiply(rec.mesh.matrixWorld).clone();
  };
  const drawnMeshes = () => {
    let n = 0;
    levelGroup.traverseVisible((o) => {
      if (o.isMesh && o.layers.mask !== 0) n++;
    });
    return n;
  };
  const shownInLevel = (o) => {
    for (let p = o; p && p !== levelGroup; p = p.parent) if (!p.visible) return false;
    return true;
  };
  const tick = (frames) => {
    stepSimulation(frames);
    scene.updateMatrixWorld();
    batcher.sync();
  };
  const assertBatchesMatch = (levelId, phase, baked) => {
    for (const rec of batcher.records) {
      if (rec.evicted) {
        assert.notEqual(rec.mesh.layers.mask, 0, `${levelId}/${phase}: evicted mesh is not drawn`);
        continue;
      }
      assert.equal(rec.mesh.layers.mask, 0, `${levelId}/${phase}: batched mesh also drawn on its own`);
      assert(shownInLevel(rec.mesh), `${levelId}/${phase}: hidden mesh still drawn by its batch`);
      assert(rec.mesh.material === rec.batch.mesh.material, `${levelId}/${phase}: material swapped`);
      const cur = relMatrix(rec).elements;
      const want = baked.get(rec).elements;
      assert(
        cur.every((v, i) => Math.abs(v - want[i]) < 1e-4),
        `${levelId}/${phase}: moved mesh ${rec.mesh.name || rec.mesh.uuid} still drawn at its old pose`
      );
    }
  };

  for (const levelId of LEVEL_ORDER) {
    loadLevel(levelId);
    scene.updateMatrixWorld(true);
    const before = drawnMeshes();
    batcher.build(registry);
    const after = drawnMeshes();
    batchCounts[levelId] = `${before}→${after}`;
    assert(after < before * 0.7, `${levelId}: batching only cut drawn meshes from ${before} to ${after}`);
    const baked = new Map(batcher.records.map((r) => [r, relMatrix(r)]));
    assertBatchesMatch(levelId, 'build', baked);

    tick(240);
    assertBatchesMatch(levelId, 'idle', baked);
    for (const it of registry.interactables) {
      if (it.canInteract()) it.onInteract({ catId: 'byte' });
      tick(20);
    }
    assertBatchesMatch(levelId, 'interact', baked);
    for (const [id] of registry.devices) registry.setDevicePower(id, false);
    tick(60);
    assertBatchesMatch(levelId, 'power-off', baked);
    for (const p of registry.dynamicProps.slice(0, 40)) {
      p.body.wakeUp();
      p.body.velocity.set(1.5, 3, -1);
      p.body.angularVelocity.set(4, 2, 1);
    }
    for (const p of registry.dynamicProps) registry.triggerPropChaos(p.id);
    tick(180);
    assertBatchesMatch(levelId, 'chaos', baked);
    const evictedBeforeReset = batcher.stats.evicted;
    registry.resetAll();
    batcher.requestReadmit();
    tick(1);
    assertBatchesMatch(levelId, 'reset', baked);
    assert(
      batcher.stats.evicted <= evictedBeforeReset,
      `${levelId}: reset should put meshes back into batches`
    );
    scores.length = 0;
  }
  batcher.clear();
  loadLevel('flat');
}

// 6. Texture memory: one canvas is uploaded once however many textures use it, and greyscale
// linear canvases (bump maps) become one-channel textures with the same pixels.
{
  const fakeCanvas = (w, h, fill) => ({
    width: w,
    height: h,
    getContext: () => ({
      getImageData: () => {
        const data = new Uint8ClampedArray(w * h * 4);
        for (let i = 0; i < w * h; i++) data.set(fill(i), i * 4);
        return { width: w, height: h, data };
      },
    }),
  });
  const colour = fakeCanvas(4, 4, (i) => [i * 10, 20, 30, 255]);
  const a = finalizeCanvasTexture(colour, { repeat: [2, 2] });
  const b = finalizeCanvasTexture(colour, { repeat: [5, 1] });
  assert.equal(a.source, b.source, 'Textures from one canvas must share a source');
  assert.notEqual(a.repeat.x, b.repeat.x, 'Shared-source textures keep their own repeat');

  const grey = fakeCanvas(4, 2, (i) => [i * 20, i * 20, i * 20, 255]);
  const bump = finalizeCanvasTexture(grey, { srgb: false, repeat: [3, 3] });
  assert.equal(bump.format, THREE.RedFormat, 'Greyscale bump canvas should upload as one channel');
  assert.equal(finalizeCanvasTexture(grey, { srgb: false }).source, bump.source);
  // Rows are flipped to match a CanvasTexture's flipY: the canvas's top row is the last row
  assert.deepEqual([...bump.image.data.slice(4, 8)], [0, 20, 40, 60]);
  assert.deepEqual([...bump.image.data.slice(0, 4)], [80, 100, 120, 140]);

  const tinted = fakeCanvas(2, 2, () => [90, 40, 40, 255]);
  assert.notEqual(
    finalizeCanvasTexture(tinted, { srgb: false }).format,
    THREE.RedFormat,
    'A coloured linear canvas must keep all channels'
  );
}

// 7. Data-driven character descriptors, 2-cat Byte + Partner roster, & Pixy verification
{
  assert(CAT_ORDER.length >= 3, `Expected >=3 registered characters, got ${CAT_ORDER.length}`);
  assert(CAT_ORDER.includes('byte') && CAT_ORDER.includes('orange') && CAT_ORDER.includes('pixy'));

  // Default roster has exactly 2 cats: Byte + Orange
  assert.deepEqual(catSystem.getRosterIds(), ['byte', 'orange'], 'Default roster should be Byte + Orange');
  assert.equal(Object.keys(catSystem.getCats()).length, 2, 'Only 2 cats should be active in the room');

  for (const id of CAT_ORDER) {
    const spec = CAT_SPECS[id];
    assert(spec && spec.id === id, `Missing CAT_SPECS.${id}`);
    assert(spec.name && spec.breed, `Character ${id} missing name/breed`);
    assert(spec.mass > 0 && spec.moveSpeed > 0 && spec.sprintSpeed > spec.moveSpeed && spec.jumpImpulse > 0);
    const svg = getCatAvatarSvg(spec);
    assert(svg.includes('<svg') && svg.includes('</svg>'), `Character ${id}: invalid avatar SVG`);
  }

  // Swap partner to Pixy: still exactly 2 cats (Byte + Pixy), Orange removed cleanly
  const oldOrangeBody = catSystem.controllers.orange.body;
  catSystem.setPartnerCat('pixy');
  assert.deepEqual(catSystem.getRosterIds(), ['byte', 'pixy'], 'Roster should be Byte + Pixy after partner switch');
  assert.equal(Object.keys(catSystem.getCats()).length, 2, 'Only 2 cats should be active after partner switch');
  assert(!catSystem.controllers.orange, 'Orange controller should be removed when Pixy is selected');
  assert(!world.bodies.includes(oldOrangeBody), 'Orange physics body should be removed from world');
  assert(world.bodies.includes(catSystem.controllers.pixy.body), 'Pixy physics body should be in world');

  for (const id of catSystem.getRosterIds()) {
    catSystem.controllers[id].mesh.traverse((o) => {
      assert(
        !(o.isMesh && o.material?.type === 'MeshPhysicalMaterial'),
        `Character ${id}: MeshPhysicalMaterial on ${o.name || o.uuid}`
      );
    });
  }

  // Pixy: Russian Blue, smaller than Byte, no collar, jumps higher & runs faster
  const byteSpec = CAT_SPECS.byte;
  const pixySpec = CAT_SPECS.pixy;
  assert.equal(pixySpec.breed, 'Russian Blue');
  assert.equal(pixySpec.appearance.coatStyle, 'russian_blue');
  assert.equal(pixySpec.appearance.collar, null, 'Pixy must not have a collar');
  assert(
    !catSystem.controllers.pixy.mesh.getObjectByName('cat_collar'),
    'Pixy 3D model must not include a collar mesh'
  );
  assert(
    catSystem.controllers.byte.mesh.getObjectByName('cat_collar'),
    'Byte 3D model should include a collar mesh'
  );
  for (let i = 0; i < 3; i++) {
    assert(
      pixySpec.scale[i] < byteSpec.scale[i],
      `Pixy scale[${i}] (${pixySpec.scale[i]}) should be smaller than Byte (${byteSpec.scale[i]})`
    );
  }
  assert(pixySpec.moveSpeed > byteSpec.moveSpeed, 'Pixy should run faster than Byte');
  assert(pixySpec.sprintSpeed > byteSpec.sprintSpeed, 'Pixy should sprint faster than Byte');
  assert(pixySpec.jumpImpulse > byteSpec.jumpImpulse, 'Pixy should jump higher than Byte');

  // Verify Tab/switchCat toggles cleanly between Byte and Pixy
  catSystem.switchCat('byte');
  assert.equal(catSystem.activeCatId, 'byte');
  catSystem.switchCat();
  assert.equal(catSystem.activeCatId, 'pixy', 'switchCat() should swap from Byte to Pixy');
  catSystem.switchCat();
  assert.equal(catSystem.activeCatId, 'byte', 'switchCat() should swap back from Pixy to Byte');

  // Physics check: Pixy reaches a higher jump peak than Byte from the same open floor spot
  loadLevel('basement');
  const measurePeakY = (catId) => {
    catSystem.reset();
    const ctrl = catSystem.controllers[catId];
    ctrl.body.position.set(0, 0.25, 0.8);
    ctrl.body.velocity.set(0, 0, 0);
    stepSimulation(20);
    ctrl.jumpCooldown = 0;
    ctrl.requestJump();
    let peakY = ctrl.body.position.y;
    for (let f = 0; f < 45; f++) {
      stepSimulation(1);
      if (ctrl.body.position.y > peakY) peakY = ctrl.body.position.y;
    }
    return peakY;
  };
  const bytePeak = measurePeakY('byte');
  const pixyPeak = measurePeakY('pixy');
  assert(
    pixyPeak > bytePeak + 0.15,
    `Pixy jump peak (${pixyPeak.toFixed(2)}m) should be higher than Byte (${bytePeak.toFixed(2)}m)`
  );

  // Swap partner back to Orange and verify clean round-trip
  catSystem.setPartnerCat('orange');
  assert.deepEqual(catSystem.getRosterIds(), ['byte', 'orange']);
  assert.equal(Object.keys(catSystem.getCats()).length, 2);
}

// 8. GPU driver workaround: Pixel 10 (PowerVR D-Series) disables shadow maps, others keep them
{
  const mockGl = (rendererStr) => ({
    RENDERER: 0x1f01,
    getExtension: (name) =>
      name === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 0x9246 } : null,
    getParameter: (p) => (p === 0x9246 || p === 0x1f01 ? rendererStr : ''),
  });
  assert.equal(
    shouldDisableShadows(mockGl('ANGLE (Imagination Technologies, PowerVR D-Series DXT-48-1536, OpenGL ES 3.2)')),
    true,
    'PowerVR D-Series OpenGL ES should disable shadow maps'
  );
  assert.equal(
    shouldDisableShadows(mockGl('ANGLE (Imagination Technologies, Vulkan 1.4 (PowerVR D-Series DXT-48-1536))')),
    true,
    'PowerVR D-Series Vulkan should disable shadow maps'
  );
  assert.equal(
    isPowerVrDSeriesRenderer('', 'Mozilla/5.0 (Linux; Android 17; Pixel 10 Pro)'),
    true,
    'Pixel 10 UA fallback should disable shadow maps'
  );
  assert.equal(
    shouldDisableShadows(mockGl('ANGLE (ARM, Mali-G715, OpenGL ES 3.2)')),
    false,
    'Non-PowerVR mobile GPUs should keep shadow maps'
  );
  assert.equal(
    shouldDisableShadows(mockGl('Apple GPU')),
    false,
    'Apple GPUs should keep shadow maps'
  );
}

console.log(
  `[smoke-test] PASS — levels: ${LEVEL_ORDER.join(', ')} — characters: ${CAT_ORDER.join(', ')} (2-cat Byte + partner roster verified) — Flat: ${flatPropCount} props, Basement: ${basementPropCount} props, 0 settle glitches, round-trip level switch verified, net snapshots round-trip, drawn meshes after batching: ${Object.entries(batchCounts).map(([k, v]) => `${k} ${v}`).join(', ')}.`
);
