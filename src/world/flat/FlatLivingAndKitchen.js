import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {
  makeCanvas,
  finalizeCanvasTexture,
  enableSmartShadows,
} from '../../core/gfxUtils.js';
import { registerPropType } from '../props/PropLibrary.js';
import { spawnProps } from '../props/spawnProps.js';
import { buildFlatShapes } from './FlatShellAndGarden.js';

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _livingTexCache = new Map();

// Shared surface coordinates referenced by both static furniture and prop tables
const DINING_TBL = { x: -5.65, z: -0.15, w: 2.0, d: 0.98, topY: 0.76 };
const COFFEE_TBL = { x: -5.38, z: 2.22, w: 0.64, d: 0.96, topY: 0.40 };
const MEDIA_CON = { x: -2.36, z: 2.32, w: 0.46, d: 1.52, topY: 0.52 };
const ENTREE_CON = { x: 3.95, z: -0.50, w: 1.04, d: 0.30, topY: 0.78 };

// Shared material parameter specs (cached & flagged userData.shared = true via flatMaterial)
const PROP_MAT = {
  oak: { color: 0xc89a64, roughness: 0.52, metalness: 0.04 },
  darkOak: { color: 0x705136, roughness: 0.58, metalness: 0.06 },
  brushedSteel: { color: 0xc8cdd2, roughness: 0.26, metalness: 0.82 },
  chrome: { color: 0xe4e8ec, roughness: 0.16, metalness: 0.9 },
  anthracite: { color: 0x23272e, roughness: 0.46, metalness: 0.22 },
  copper: { color: 0xc86d3b, roughness: 0.24, metalness: 0.86 },
  brass: { color: 0xd9a84e, roughness: 0.25, metalness: 0.85 },
  coinBrass: { color: 0xeab308, roughness: 0.2, metalness: 0.88 },
  ceramicWhite: { color: 0xf2efe9, roughness: 0.22, metalness: 0.05 },
  ceramicCream: { color: 0xe6dfd1, roughness: 0.3, metalness: 0.04 },
  terracotta: { color: 0xc26d48, roughness: 0.78 },
  clearGlass: { color: 0xdaf0fa, roughness: 0.14, metalness: 0.12, transparent: true, opacity: 0.46 },
  vaseWater: { color: 0x67c3f3, roughness: 0.18, transparent: true, opacity: 0.55 },
  redWine: { color: 0x7f1d1d, roughness: 0.22 },
  oliveOil: { color: 0x6f8f28, roughness: 0.18, metalness: 0.1 },
  crema: { color: 0x5c361b, roughness: 0.32 },
  steamWisp: { basic: true, color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false },
  candleFlame: { color: 0xffdd66, emissive: 0xff9911, emissiveIntensity: 2.2 },
  plantLeaf: { color: 0x3b7a3e, roughness: 0.48, side: THREE.DoubleSide },
  soil: { color: 0x3d2a1d, roughness: 0.92 },
};

// ─── Module-level prop types for Living / Dining / Kitchen ───────────────────

/** Steaming ceramic espresso / tea cup on saucer with animated steam wisps & spill-on-break. */
registerPropType('flatLivingHotCup', (opts) => {
  const { phaseOffset = 0 } = opts;
  const { group, tagged } = buildFlatShapes([
    { g: ['cyl', 0.062, 0.048, 0.012, 16], m: PROP_MAT.ceramicWhite, p: [0, -0.032, 0] },
    { g: ['cyl', 0.038, 0.03, 0.066, 16], m: PROP_MAT.ceramicWhite, p: [0, 0.005, 0] },
    { g: ['circle', 0.033, 14], m: PROP_MAT.crema, p: [0, 0.036, 0], r: [-Math.PI * 0.5, 0, 0], tag: 'crema' },
    { g: ['torus', 0.018, 0.005, 8, 12, Math.PI], m: PROP_MAT.ceramicWhite, p: [0.038, 0.006, 0], r: [0, 0, -Math.PI * 0.5] },
    { g: ['sphere', 0.012, 8, 8], m: PROP_MAT.steamWisp, p: [0, 0.06, 0], noShadow: true, tag: 'wisp' },
    { g: ['sphere', 0.012, 8, 8], m: PROP_MAT.steamWisp, p: [0, 0.09, 0], noShadow: true, tag: 'wisp' },
  ]);
  const crema = tagged.crema[0];
  const wisps = tagged.wisp;
  const setFilled = (on) => {
    crema.visible = on;
    for (const w of wisps) w.visible = on;
  };
  return {
    mesh: group,
    physics: { cylinder: { radiusTop: 0.055, radiusBottom: 0.05, height: 0.08, segments: 12 } },
    defaults: {
      mass: 0.25,
      material: 'glass',
      scoreValue: 110,
      soundMaterial: 'ceramic',
      fragile: true,
      breakBonus: 80,
      breakEffect: 'coffee_spill',
      breakColor: 0x3f2312,
      onBreak: () => setFilled(false),
      onUpdate: (_dt, elapsed, rec) => {
        if (rec.broken) return;
        for (let w = 0; w < wisps.length; w++) {
          const phase = (elapsed * 0.8 + w * 0.5 + phaseOffset) % 1.0;
          const wisp = wisps[w];
          wisp.position.y = 0.048 + phase * 0.095;
          wisp.position.x = Math.sin(elapsed * 2.5 + w * 1.9) * 0.01;
          wisp.scale.setScalar(0.65 + phase * 0.75);
        }
      },
    },
    parts: { crema, wisps },
    onReset: () => setFilled(true),
  };
});

/** Tall ceramic/terracotta floor planter with radiating stems and broad leaves. */
registerPropType('flatLivingHouseplant', (opts) => {
  const { potMat = PROP_MAT.ceramicCream, leafCount = 7, heightScale = 1.15 } = opts;
  const parts = [
    { g: ['cyl', 0.145, 0.115, 0.26, 16], m: potMat, p: [0, -0.14, 0] },
    { g: ['circle', 0.135, 14], m: PROP_MAT.soil, p: [0, -0.012, 0], r: [-Math.PI * 0.5, 0, 0] },
  ];
  for (let l = 0; l < leafCount; l++) {
    const ang = (l / leafCount) * Math.PI * 2 + 0.3;
    const h = (0.18 + (l % 3) * 0.09) * heightScale;
    parts.push(
      {
        g: ['cyl', 0.006, 0.008, h, 6],
        m: PROP_MAT.plantLeaf,
        p: [Math.cos(ang) * 0.04, h * 0.5 - 0.02, Math.sin(ang) * 0.04],
        r: [Math.sin(ang) * 0.34, 0, -Math.cos(ang) * 0.34],
      },
      {
        g: ['circle', 0.085, 10],
        m: PROP_MAT.plantLeaf,
        p: [Math.cos(ang) * 0.12, h - 0.01, Math.sin(ang) * 0.12],
        r: [-Math.PI * 0.35 + Math.sin(ang) * 0.25, ang, 0],
        s: [0.82, 1.28, 1],
      }
    );
  }
  const { group } = buildFlatShapes(parts);
  return {
    mesh: group,
    physics: { cylinder: { radiusTop: 0.15, radiusBottom: 0.115, height: 0.54, segments: 12 } },
    defaults: {
      mass: 1.15,
      material: 'glass',
      scoreValue: 115,
      soundMaterial: 'ceramic',
      fragile: true,
      breakBonus: 85,
      breakEffect: 'screws',
      breakColor: 0x5c3a21,
    },
  };
});

// ─── Declarative Prop Tables (48 recurring props across Kitchen / Dining / Living / Entrée) ─

const TOAST_SLICE_PARTS = [
  { g: ['box', 0.105, 0.10, 0.018], m: { color: 0xd99b43, roughness: 0.85 } },
  { g: ['cyl', 0.011, 0.011, 0.11, 10], m: { color: 0x8c4d19, roughness: 0.88 }, p: [0, 0.05, 0], r: [0, 0, Math.PI * 0.5] },
];
const toastSlice = (id, z) => ({
  type: 'flatShapes', id, pos: [-4.32, 1.135, z], parts: TOAST_SLICE_PARTS,
  boxSize: [0.11, 0.105, 0.022], mass: 0.12, material: 'wood',
  scoreValue: 50, label: 'Stolen Buttered Toast!', soundMaterial: 'cardboard',
});

const spiceJar = (idx, name, color, x, z) => ({
  type: 'jar', id: `kitchen_spice_jar_${idx}`, pos: [x, 0.952, z],
  contents: color, lidColor: 0xd4aa78, scale: [0.6, 0.8, 0.6],
  cylinder: { radiusTop: 0.026, radiusBottom: 0.026, height: 0.10, segments: 10 },
  mass: 0.18, material: 'glass', scoreValue: 75,
  label: `Batted ${name} Spice Jar!`, soundMaterial: 'glass',
  fragile: true, breakBonus: 65, breakLabel: `Smashed ${name} Jar!`,
  breakEffect: 'screws', breakColor: color,
});

const KITCHEN_PROPS = [
  // Steaming Ceramic Espresso Cups
  {
    type: 'flatLivingHotCup', id: 'kitchen_espresso_cup_1', pos: [-5.44, 0.942, -4.96],
    scoreValue: 110, label: 'Knocked Over Espresso Cup!', breakLabel: 'Double Espresso Spilled Everywhere!', phaseOffset: 0,
  },
  {
    type: 'flatLivingHotCup', id: 'kitchen_espresso_cup_2', pos: [-5.52, 0.942, -4.78],
    scoreValue: 110, label: 'Knocked Over Crema Cup!', breakLabel: 'Swiss Crema Cup Shattered!', phaseOffset: 0.3,
  },

  // Golden Toast Slices (launched skyward by `pop_toaster` interactable)
  toastSlice('kitchen_toast_slice_1', -5.392),
  toastSlice('kitchen_toast_slice_2', -5.328),

  // Cooktop Stockpot & Skillet
  {
    type: 'flatShapes', id: 'kitchen_copper_pot', pos: [-5.37, 0.986, -5.48],
    parts: [
      { g: ['cyl', 0.115, 0.11, 0.14, 20], m: PROP_MAT.copper },
      { g: ['cyl', 0.118, 0.118, 0.016, 20], m: PROP_MAT.brushedSteel, p: [0, 0.075, 0] },
      { g: ['torus', 0.022, 0.005, 8, 14, Math.PI], m: PROP_MAT.chrome, p: [0, 0.084, 0] },
      { g: ['torus', 0.022, 0.005, 8, 12, Math.PI], m: PROP_MAT.chrome, p: [-0.125, 0.03, 0], r: [0, 0, Math.PI * 0.5] },
      { g: ['torus', 0.022, 0.005, 8, 12, Math.PI], m: PROP_MAT.chrome, p: [0.125, 0.03, 0], r: [0, 0, -Math.PI * 0.5] },
    ],
    cylinder: { radiusTop: 0.12, radiusBottom: 0.11, height: 0.15, segments: 14 },
    mass: 0.95, material: 'metal', scoreValue: 95,
    label: 'Clattered Copper Stockpot!', soundMaterial: 'metal',
  },
  {
    type: 'flatShapes', id: 'kitchen_frying_pan', pos: [-5.00, 0.936, -5.28], rot: [0, -0.45, 0],
    parts: [
      { g: ['cyl', 0.13, 0.11, 0.042, 20], m: PROP_MAT.brushedSteel },
      { g: ['circle', 0.115, 18], m: PROP_MAT.anthracite, p: [0, 0.022, 0], r: [-Math.PI * 0.5, 0, 0] },
      { g: ['box', 0.18, 0.016, 0.024], m: PROP_MAT.anthracite, p: [0.20, 0.025, 0.02], r: [0, 0, 0.12] },
    ],
    cylinder: { radiusTop: 0.13, radiusBottom: 0.11, height: 0.05, segments: 14 },
    mass: 0.72, material: 'metal', scoreValue: 95,
    label: 'Sent Hot Skillet Flying!', soundMaterial: 'metal',
  },

  // Olive Oil Bottle & 4 Spice Jars
  {
    type: 'flatShapes', id: 'kitchen_olive_oil', pos: [-4.76, 1.028, -5.46],
    parts: [
      { g: ['cyl', 0.034, 0.036, 0.18, 14], m: PROP_MAT.oliveOil, p: [0, -0.02, 0] },
      { g: ['cyl', 0.013, 0.022, 0.07, 12], m: PROP_MAT.oliveOil, p: [0, 0.095, 0] },
      { g: ['cyl', 0.005, 0.009, 0.035, 8], m: PROP_MAT.chrome, p: [0, 0.14, 0] },
    ],
    cylinder: { radiusTop: 0.035, radiusBottom: 0.036, height: 0.25, segments: 12 },
    mass: 0.42, material: 'glass', scoreValue: 95,
    label: 'Knocked Over Olive Oil Bottle!', soundMaterial: 'glass',
    fragile: true, breakBonus: 85, breakLabel: 'Extra-Virgin Olive Oil Slick!',
    breakEffect: 'coffee_spill', breakColor: 0x8ba828,
  },
  spiceJar(1, 'Paprika', 0xc93b1e, -4.64, -5.36),
  spiceJar(2, 'Turmeric', 0xe39e14, -4.55, -5.34),
  spiceJar(3, 'Oregano', 0x4f773b, -4.62, -5.25),
  spiceJar(4, 'Chili', 0x9e1c1c, -4.52, -5.24),

  // Ceramic Fruit Bowl & 4 Rolling Fruits on Kitchen Island
  {
    type: 'bowl', id: 'kitchen_fruit_bowl', pos: [-4.68, 0.942, -3.55],
    color: 0xe6dfd1, innerColor: 0xd5ccb9, radiusTop: 0.16, radiusBottom: 0.09, height: 0.078,
    cylinder: { radiusTop: 0.16, radiusBottom: 0.09, height: 0.078, segments: 14 },
    mass: 0.65, scoreValue: 95, label: 'Sent Fruit Bowl Sliding!',
    breakBonus: 80, breakLabel: 'Shattered Ceramic Fruit Bowl!',
  },
  { type: 'fruit', id: 'fruit_orange_1', kind: 'orange', color: 0xf27d16, pos: [-4.72, 1.01, -3.58], label: 'Rolled Juicy Orange!' },
  { type: 'fruit', id: 'fruit_orange_2', kind: 'orange', color: 0xf58e1d, pos: [-4.63, 1.01, -3.52], label: 'Batted Valencia Orange!' },
  { type: 'fruit', id: 'fruit_apple_1', kind: 'apple', color: 0xc92a2a, pos: [-4.45, 0.942, -3.42], label: 'Sent Red Apple Rolling!' },
  { type: 'fruit', id: 'fruit_apple_2', kind: 'greenApple', color: 0x74b816, pos: [-4.40, 0.942, -3.66], label: 'Rolled Granny Smith Apple!' },

  // 4 Stacked Ceramic Dinner Plates + Paper Towel Stand + Dish Soap Pump
  ...[0, 1, 2, 3].map((p) => ({
    type: 'plate', id: `kitchen_plate_stack_${p + 1}`, pos: [-5.10, 0.914 + p * 0.024, -3.44],
    color: 0xf2efe9, rimColor: 0x9aa899, radius: 0.135,
    cylinder: { radiusTop: 0.135, radiusBottom: 0.105, height: 0.022, segments: 14 },
    mass: 0.34, scoreValue: 90, label: 'Knocked Ceramic Dinner Plate!',
    breakBonus: 75, breakLabel: 'Shattered Swiss Dinner Plate!',
  })),
  {
    type: 'flatShapes', id: 'kitchen_paper_towel', pos: [-3.54, 1.042, -3.72],
    parts: [
      { g: ['cyl', 0.08, 0.082, 0.018, 16], m: PROP_MAT.oak, p: [0, -0.13, 0] },
      { g: ['cyl', 0.064, 0.064, 0.24, 18], m: { color: 0xf7f5f0, roughness: 0.88 } },
      { g: ['sphere', 0.018, 10, 10], m: PROP_MAT.oak, p: [0, 0.135, 0] },
    ],
    cylinder: { radiusTop: 0.068, radiusBottom: 0.08, height: 0.28, segments: 12 },
    mass: 0.28, material: 'wood', scoreValue: 70,
    label: 'Toppled Paper Towel Stand!', soundMaterial: 'wood',
  },
  {
    type: 'flatShapes', id: 'kitchen_dish_soap', pos: [-3.78, 0.992, -3.86],
    parts: [
      { g: ['cyl', 0.034, 0.036, 0.14, 14], m: { color: 0x3b8f7b, roughness: 0.3 }, p: [0, -0.015, 0] },
      { g: ['cyl', 0.01, 0.012, 0.045, 8], m: PROP_MAT.chrome, p: [0, 0.075, 0] },
    ],
    cylinder: { radiusTop: 0.034, radiusBottom: 0.036, height: 0.18, segments: 10 },
    mass: 0.26, material: 'plastic', scoreValue: 55,
    label: 'Batted Dish Soap Pump!', soundMaterial: 'plastic',
  },
];

const DINING_WINE_GLASS_PARTS = [
  { g: ['cyl', 0.034, 0.036, 0.006, 14], m: PROP_MAT.clearGlass, p: [0, -0.072, 0] },
  { g: ['cyl', 0.004, 0.004, 0.075, 8], m: PROP_MAT.clearGlass, p: [0, -0.032, 0] },
  { g: ['cyl', 0.032, 0.018, 0.082, 14], m: PROP_MAT.clearGlass, p: [0, 0.042, 0] },
  { g: ['cyl', 0.027, 0.016, 0.036, 12], m: PROP_MAT.redWine, p: [0, 0.025, 0] },
];
const diningWineGlass = (idx, x, z) => ({
  type: 'flatShapes', id: `dining_wine_glass_${idx}`, pos: [x, DINING_TBL.topY + 0.08, z],
  parts: DINING_WINE_GLASS_PARTS,
  cylinder: { radiusTop: 0.034, radiusBottom: 0.036, height: 0.16, segments: 10 },
  mass: 0.18, material: 'glass', scoreValue: 85,
  label: 'Knocked Over Wine Glass!', soundMaterial: 'glass',
  fragile: true, breakBonus: 70, breakLabel: 'Shattered Stemmed Wine Glass!',
  breakEffect: 'coffee_spill', breakColor: 0x7f1d1d,
});

const diningMill = (id, mat, pos, label) => ({
  type: 'flatShapes', id, pos,
  parts: [
    { g: ['cyl', 0.022, 0.026, 0.12, 12], m: mat, p: [0, -0.012, 0] },
    { g: ['sphere', 0.024, 12, 10], m: mat, p: [0, 0.056, 0] },
  ],
  cylinder: { radiusTop: 0.025, radiusBottom: 0.026, height: 0.15, segments: 10 },
  mass: 0.22, material: 'wood', scoreValue: 60, label, soundMaterial: 'wood',
});

const DINING_PROPS = [
  // Glass Flower Vase with 4 Tulips
  {
    type: 'flatShapes', id: 'dining_tulip_vase', pos: [DINING_TBL.x, DINING_TBL.topY + 0.12, DINING_TBL.z],
    parts: [
      { g: ['cyl', 0.055, 0.068, 0.20, 16], m: PROP_MAT.clearGlass, p: [0, -0.02, 0] },
      { g: ['cyl', 0.05, 0.062, 0.11, 14], m: PROP_MAT.vaseWater, p: [0, -0.055, 0] },
      ...[0xe63946, 0xffbe0b, 0xf77f00, 0xff5d8f].flatMap((col, t) => {
        const ang = (t / 4) * Math.PI * 2 + 0.4;
        return [
          {
            g: ['cyl', 0.004, 0.004, 0.24, 6], m: PROP_MAT.plantLeaf,
            p: [Math.cos(ang) * 0.02, 0.06, Math.sin(ang) * 0.02],
            r: [Math.sin(ang) * 0.18, 0, Math.cos(ang) * 0.18],
          },
          {
            g: ['sphere', 0.024, 10, 10], m: { color: col, roughness: 0.4 },
            p: [Math.cos(ang) * 0.042, 0.18, Math.sin(ang) * 0.042],
            s: [0.85, 1.3, 0.85],
          },
        ];
      }),
    ],
    cylinder: { radiusTop: 0.058, radiusBottom: 0.068, height: 0.24, segments: 12 },
    mass: 0.55, material: 'glass', scoreValue: 150,
    label: 'Toppled Dining Tulip Vase!', soundMaterial: 'glass',
    fragile: true, breakBonus: 95, breakLabel: 'Smashed Dining Tulip Vase!',
    breakEffect: 'coffee_spill', breakColor: 0x67c3f3,
  },
  diningWineGlass(1, -6.10, -0.36),
  diningWineGlass(2, -5.20, -0.36),
  diningWineGlass(3, -6.10, 0.06),
  diningWineGlass(4, -5.20, 0.06),
  ...[-6.12, -5.18].map((px, i) => ({
    type: 'plate', id: `dining_plate_${i + 1}`, pos: [px, DINING_TBL.topY + 0.012, -0.15],
    color: 0xf2efe9, radius: 0.13,
    cylinder: { radiusTop: 0.13, radiusBottom: 0.10, height: 0.022, segments: 14 },
    mass: 0.32, scoreValue: 80, label: 'Swept Ceramic Plate Off Dining Table!',
    breakBonus: 65, breakLabel: 'Smashed Porcelain Dining Plate!',
  })),
  diningMill('dining_salt_mill', PROP_MAT.ceramicCream, [-5.42, DINING_TBL.topY + 0.075, -0.22], 'Batted Salt Mill!'),
  diningMill('dining_pepper_mill', PROP_MAT.darkOak, [-5.34, DINING_TBL.topY + 0.075, -0.10], 'Batted Oak Pepper Mill!'),
  {
    type: 'flatShapes', id: 'dining_candle_holder', pos: [-5.88, DINING_TBL.topY + 0.105, -0.14],
    parts: [
      { g: ['cyl', 0.018, 0.046, 0.04, 14], m: PROP_MAT.brass, p: [0, -0.085, 0] },
      { g: ['cyl', 0.011, 0.012, 0.14, 10], m: PROP_MAT.ceramicCream },
      { g: ['cone', 0.009, 0.028, 8], m: PROP_MAT.candleFlame, p: [0, 0.086, 0], noShadow: true },
    ],
    cylinder: { radiusTop: 0.022, radiusBottom: 0.046, height: 0.21, segments: 10 },
    mass: 0.24, material: 'metal', scoreValue: 75,
    label: 'Toppled Brass Candle Holder!', soundMaterial: 'metal',
  },
];

const LIVING_PROPS = [
  // Coffee Table Props (0..3)
  {
    type: 'flatShapes', id: 'living_tv_remote',
    pos: [COFFEE_TBL.x + 0.14, COFFEE_TBL.topY + 0.012, COFFEE_TBL.z - 0.22], rot: [0, 0.32, 0],
    parts: [
      { g: ['box', 0.046, 0.016, 0.17], m: PROP_MAT.anthracite },
      { g: ['cyl', 0.006, 0.006, 0.006, 8], m: { color: 0xef4444, roughness: 0.4 }, p: [0, 0.01, -0.062] },
    ],
    boxSize: [0.05, 0.02, 0.17], mass: 0.14, material: 'plastic',
    scoreValue: 65, label: 'Batted Smart TV Remote Under Sofa!', soundMaterial: 'plastic',
  },
  {
    type: 'book', id: 'living_art_book',
    size: [0.24, 0.036, 0.30], coverColor: 0x2d4a5e, pageColor: 0xf2efe9,
    pos: [COFFEE_TBL.x - 0.08, COFFEE_TBL.topY + 0.019, COFFEE_TBL.z + 0.18], rot: [0, -0.14, 0],
    label: 'Knocked Swiss Design Book Off Table!',
  },
  {
    type: 'flatLivingHotCup', id: 'living_teacup',
    pos: [COFFEE_TBL.x + 0.15, COFFEE_TBL.topY + 0.042, COFFEE_TBL.z + 0.12],
    scoreValue: 95, label: 'Spilled Living-Room Teacup!', breakLabel: 'Herbal Tea Spilled Across Woven Rug!', phaseOffset: 0.6,
  },
  {
    type: 'flatShapes', id: 'living_snack_bowl',
    pos: [COFFEE_TBL.x - 0.12, COFFEE_TBL.topY + 0.03, COFFEE_TBL.z - 0.24],
    parts: [
      { g: ['cyl', 0.085, 0.055, 0.052, 16], m: PROP_MAT.terracotta },
      { g: ['sphere', 0.068, 12, 8], m: { color: 0xdca14c, roughness: 0.72 }, p: [0, 0.014, 0], s: [1, 0.42, 1] },
    ],
    cylinder: { radiusTop: 0.085, radiusBottom: 0.055, height: 0.055, segments: 12 },
    mass: 0.28, material: 'glass', scoreValue: 85,
    label: 'Knocked Over Snack Bowl!', soundMaterial: 'ceramic',
    fragile: true, breakBonus: 70, breakLabel: 'Scattered Pretzel Bowl!',
    breakEffect: 'screws', breakColor: 0xdca14c,
  },

  // Media Console & Floor Planters (4..7)
  {
    type: 'flatShapes', id: 'living_soundbar',
    pos: [-2.51, MEDIA_CON.topY + 0.029, MEDIA_CON.z],
    parts: [{ g: ['box', 0.075, 0.055, 0.72], m: PROP_MAT.anthracite }],
    boxSize: [0.078, 0.056, 0.72], mass: 0.65, material: 'plastic',
    scoreValue: 85, label: 'Knocked Dolby Soundbar Off Console!', soundMaterial: 'electronics',
  },
  {
    type: 'flatShapes', id: 'living_game_controller',
    pos: [-2.46, MEDIA_CON.topY + 0.022, 1.72], rot: [0, 0.35, 0],
    parts: [
      { g: ['box', 0.095, 0.032, 0.15], m: PROP_MAT.ceramicWhite },
      { g: ['cyl', 0.018, 0.014, 0.075, 8], m: PROP_MAT.anthracite, p: [0.02, -0.01, -0.06], r: [0, 0, 0.5] },
      { g: ['cyl', 0.018, 0.014, 0.075, 8], m: PROP_MAT.anthracite, p: [0.02, -0.01, 0.06], r: [0, 0, 0.5] },
    ],
    boxSize: [0.10, 0.04, 0.15], mass: 0.22, material: 'plastic',
    scoreValue: 75, label: 'Batted Wireless Gamepad Off Console!', soundMaterial: 'plastic',
  },
  {
    type: 'flatLivingHouseplant', id: 'living_plant_monstera', pos: [-2.36, 0.27, 1.12],
    potMat: PROP_MAT.ceramicCream, leafCount: 7, heightScale: 1.15,
    label: 'Toppled Potted Monstera!', breakLabel: 'Smashed Monstera Ceramic Planter!',
  },
  {
    type: 'flatLivingHouseplant', id: 'living_plant_fiddle_fig', pos: [-6.68, 0.27, 3.66],
    potMat: PROP_MAT.terracotta, leafCount: 8, heightScale: 1.35,
    label: 'Toppled Fiddle-Leaf Fig!', breakLabel: 'Shattered Fiddle-Leaf Fig Pot!',
  },
];

const entreeMail = (idx, rotY, envColor, stampColor) => ({
  type: 'flatShapes', id: `entree_mail_stack_${idx}`,
  pos: [4.16, ENTREE_CON.topY + 0.015 + (idx - 1) * 0.028, -0.49], rot: [0, rotY, 0],
  parts: [
    { g: ['box', 0.21, 0.024, 0.13], m: { color: envColor, roughness: 0.82 } },
    { g: ['plane', 0.045, 0.028], m: { basic: true, color: stampColor }, p: [0.06, 0.013, -0.03], r: [-Math.PI * 0.5, 0, 0], noShadow: true },
  ],
  boxSize: [0.21, 0.026, 0.13], mass: 0.16, material: 'wood',
  scoreValue: 55, label: 'Scattered Unopened Swiss Post!', soundMaterial: 'cardboard',
});

const entreeShoe = (idx, x, z, rotY, col) => {
  const shoeMat = { color: col, roughness: 0.72 };
  return {
    type: 'flatShapes', id: `entree_shoe_${idx}`, pos: [x, 0.048, z], rot: [0, rotY, 0],
    parts: [
      { g: ['box', 0.095, 0.024, 0.25], m: PROP_MAT.ceramicWhite, p: [0, -0.032, 0] },
      { g: ['box', 0.088, 0.065, 0.16], m: shoeMat, p: [0, 0.008, -0.03] },
      { g: ['box', 0.086, 0.042, 0.09], m: shoeMat, p: [0, -0.004, 0.075] },
    ],
    boxSize: [0.10, 0.09, 0.25], mass: 0.22, material: 'rubber',
    scoreValue: 55, label: 'Batted Human Shoe!', soundMaterial: 'plastic',
  };
};

const ENTREE_PROPS = [
  {
    type: 'flatShapes', id: 'entree_key_dish', pos: [3.70, ENTREE_CON.topY + 0.018, -0.49],
    parts: [
      { g: ['cyl', 0.09, 0.065, 0.028, 18], m: PROP_MAT.ceramicCream },
      { g: ['torus', 0.018, 0.003, 6, 12], m: PROP_MAT.chrome, p: [-0.015, 0.016, 0], r: [Math.PI * 0.5, 0, 0] },
      { g: ['cyl', 0.014, 0.014, 0.004, 10], m: PROP_MAT.coinBrass, p: [0.022, 0.016, 0.012] },
    ],
    cylinder: { radiusTop: 0.09, radiusBottom: 0.065, height: 0.032, segments: 12 },
    mass: 0.25, material: 'glass', scoreValue: 110,
    label: 'Knocked Over Entryway Key Dish!', soundMaterial: 'ceramic',
    fragile: true, breakBonus: 80, breakLabel: 'Keys & Coins Scattered!',
    breakEffect: 'screws', breakColor: 0xeab308,
  },
  entreeMail(1, 0.12, 0xf4f1ea, 0xd62828),
  entreeMail(2, -0.18, 0xdcc59e, 0x2563eb),
  {
    type: 'flatShapes', id: 'entree_umbrella_stand', pos: [4.66, 0.28, -0.50],
    parts: [
      { g: ['cyl', 0.11, 0.10, 0.44, 16], m: PROP_MAT.anthracite, p: [0, -0.06, 0] },
      { g: ['cyl', 0.022, 0.012, 0.62, 10], m: { color: 0xc92a2a, roughness: 0.55 }, p: [-0.025, 0.08, 0.01], r: [0, 0, 0.12] },
      { g: ['cyl', 0.022, 0.012, 0.58, 10], m: { color: 0x1d4ed8, roughness: 0.55 }, p: [0.03, 0.06, -0.015], r: [0, 0, -0.14] },
    ],
    cylinder: { radiusTop: 0.11, radiusBottom: 0.10, height: 0.56, segments: 12 },
    mass: 0.85, material: 'metal', scoreValue: 85,
    label: 'Toppled Entryway Umbrella Stand!', soundMaterial: 'metal',
  },
  entreeShoe(1, 4.02, 0.46, 0.15, 0x2b4c7e),
  entreeShoe(2, 4.16, 0.47, 0.08, 0x2b4c7e),
  entreeShoe(3, 5.02, 0.43, -0.22, 0xc86d44),
  entreeShoe(4, 5.15, 0.44, -0.14, 0xc86d44),
];

function createSwissOakTexture(baseHex = '#b88a58', grainHex = '#92673b', repeat = [2, 1]) {
  const key = `oak_${baseHex}_${grainHex}_${repeat[0]}x${repeat[1]}`;
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 110; i++) {
    const y = (i / 110) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 236, 208, 0.11)' : 'rgba(72, 44, 20, 0.12)';
    ctx.fillRect(0, y, 256, 1.5 + (i % 3));
  }

  ctx.strokeStyle = grainHex;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 20; k++) {
    const by = (k * 13 + 5) % 256;
    ctx.beginPath();
    ctx.moveTo(0, by);
    ctx.bezierCurveTo(
      85,
      by + ((k % 5) - 2) * 5,
      170,
      by - ((k % 4) - 1.5) * 5,
      256,
      by + 1
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat,
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

function createQuartzStoneTexture(repeat = [2, 1]) {
  const key = `quartz_${repeat[0]}x${repeat[1]}`;
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ddd8ce';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm mineral flecks
  for (let i = 0; i < 320; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180, 173, 162, 0.24)' : 'rgba(246, 243, 236, 0.26)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Delicate Calacatta quartz veins
  ctx.strokeStyle = 'rgba(150, 144, 134, 0.28)';
  ctx.lineWidth = 1.4;
  for (let v = 0; v < 7; v++) {
    const sy = 20 + v * 34;
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.bezierCurveTo(80, sy + 14, 165, sy - 12, 256, sy + 8);
    ctx.stroke();
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat,
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

function createBoucleFabricTexture() {
  const key = 'boucle_6x6';
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#cfc6b8';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const shade = ((x * 17 + y * 31) % 24) - 12;
      const r = 205 + shade;
      const g = 196 + shade;
      const b = 182 + shade;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: [6, 6],
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

function createLivingRugTexture() {
  const key = 'living_rug';
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Warm oatmeal woven wool base
  ctx.fillStyle = '#cfc5b4';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal weave lines
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(170, 158, 140, 0.22)' : 'rgba(235, 228, 214, 0.18)';
    ctx.fillRect(0, y, 512, 1.5);
  }

  // Swiss modern geometric border & warm terracotta/sage blocks
  ctx.strokeStyle = '#6f7d6e';
  ctx.lineWidth = 14;
  ctx.strokeRect(26, 26, 460, 460);

  ctx.strokeStyle = '#b96b43';
  ctx.lineWidth = 6;
  ctx.strokeRect(46, 46, 420, 420);

  // Central abstract Bauhaus/Swiss geometric motif
  ctx.fillStyle = 'rgba(143, 160, 140, 0.42)';
  ctx.fillRect(88, 96, 150, 140);
  ctx.fillRect(274, 276, 150, 140);

  ctx.fillStyle = 'rgba(188, 108, 68, 0.38)';
  ctx.beginPath();
  ctx.arc(348, 166, 64, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(212, 165, 86, 0.36)';
  ctx.beginPath();
  ctx.arc(164, 346, 64, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(58, 54, 48, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(88, 256);
  ctx.lineTo(424, 256);
  ctx.moveTo(256, 88);
  ctx.lineTo(256, 424);
  ctx.stroke();

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

/**
 * Draws the live 65" Smart TV Bird Documentary (or NO SIGNAL / Cracked screen).
 * Kept at 512x256 for crisp widescreen 16:9 visuals within strict VRAM budget.
 */
function drawBirdDocFrame(ctx, elapsed, powered, broken) {
  const W = 512;
  const H = 256;

  if (!powered) {
    ctx.fillStyle = '#0b0e13';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#263142';
    ctx.lineWidth = 2;
    ctx.strokeRect(156, 88, 200, 80);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(184, 116, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('NO SIGNAL', 202, 123);

    ctx.fillStyle = '#64748b';
    ctx.font = '12px monospace';
    ctx.fillText('HDMI 1 · CHECK POWER CORD', 172, 150);
  } else {
    // Sunny Alpine Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#4da6e8');
    sky.addColorStop(0.58, '#9fd8f8');
    sky.addColorStop(1, '#bfe6ba');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Distant Swiss Alps silhouettes
    ctx.fillStyle = '#7fa5c9';
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.lineTo(75, 108);
    ctx.lineTo(155, 152);
    ctx.lineTo(250, 86);
    ctx.lineTo(345, 148);
    ctx.lineTo(430, 96);
    ctx.lineTo(512, 162);
    ctx.lineTo(512, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    // Snow caps
    ctx.fillStyle = '#f4f8fc';
    ctx.beginPath();
    ctx.moveTo(250, 86);
    ctx.lineTo(226, 112);
    ctx.lineTo(244, 108);
    ctx.lineTo(256, 116);
    ctx.lineTo(274, 111);
    ctx.closePath();
    ctx.fill();

    // Soft meadow foreground bokeh
    ctx.fillStyle = '#5da459';
    ctx.fillRect(0, 194, W, 62);

    // Pine & birch branch stretching across foreground
    ctx.strokeStyle = '#5c3d24';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 198);
    ctx.quadraticCurveTo(190, 168, 465, 182);
    ctx.stroke();

    // Green leaves along the branch
    const leafSpots = [55, 115, 185, 275, 355, 425];
    for (let i = 0; i < leafSpots.length; i++) {
      const lx = leafSpots[i];
      const ly = 180 + Math.sin(i * 1.9 + elapsed * 1.6) * 4;
      ctx.fillStyle = i % 2 === 0 ? '#3d8b40' : '#57ad4c';
      ctx.beginPath();
      ctx.ellipse(lx, ly - 10, 16, 8, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(lx + 12, ly + 8, 14, 7, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animated songbird hopping & fluttering across the branch (cat magnet!)
    const hopT = elapsed * 2.1;
    const birdX = 245 + Math.sin(elapsed * 0.95) * 125;
    const hopArc = Math.abs(Math.sin(hopT * 1.7)) * 18;
    const birdY = 162 - hopArc;
    const facing = Math.cos(elapsed * 0.95) >= 0 ? 1 : -1;
    const wingFlap = Math.sin(elapsed * 14.0) * (hopArc > 5 ? 12 : 3);

    ctx.save();
    ctx.translate(birdX, birdY);
    ctx.scale(facing, 1);

    // Tail feathers
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.lineTo(-38, -8);
    ctx.lineTo(-35, 6);
    ctx.closePath();
    ctx.fill();

    // Plump yellow/amber breast + blue-jay back
    ctx.fillStyle = '#f5c23b';
    ctx.beginPath();
    ctx.ellipse(0, 2, 20, 15, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.ellipse(-3, -5, 18, 10, -0.15, Math.PI, Math.PI * 2);
    ctx.fill();

    // Flapping wing
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.ellipse(-2, -2 - wingFlap * 0.4, 13, 8 + Math.abs(wingFlap) * 0.35, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Head, white cheek patch, bright eye, &chirping beak
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(16, -9, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(16, -7, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(19, -11, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(26, -11);
    ctx.lineTo(36, -8);
    ctx.lineTo(26, -5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Second smaller fluttering butterfly / finch in upper sky for extra cat intrigue
    const b2x = ((elapsed * 58) % 560) - 24;
    const b2y = 58 + Math.sin(elapsed * 5.2) * 14;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(b2x, b2y, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Documentary broadcast badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    ctx.fillRect(16, 14, 188, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('SRF NATUR 4K · ALPINE BIRDS', 24, 30);
  }

  if (broken) {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.lineWidth = 1.8;
    const rays = [
      [280, 120, 90, 20],
      [280, 120, 460, 35],
      [280, 120, 495, 195],
      [280, 120, 310, 250],
      [280, 120, 120, 238],
      [280, 120, 25, 130],
    ];
    for (const [x0, y0, x1, y1] of rays) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo((x0 + x1) * 0.5 + 12, (y0 + y1) * 0.5 - 9);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
}

export function buildFlatLivingAndKitchen(registry) {
  const scene = registry.scene;

  // Shared materials (strictly MeshStandardMaterial / MeshBasicMaterial, zero MeshPhysicalMaterial)
  const oakTex = createSwissOakTexture('#bf905c', '#8c6034', [2, 1]);
  const oakVertTex = createSwissOakTexture('#bf905c', '#8c6034', [1, 2]);
  const quartzTex = createQuartzStoneTexture([2.5, 1]);
  const boucleTex = createBoucleFabricTexture();
  const rugTex = createLivingRugTexture();

  const oakMat = new THREE.MeshStandardMaterial({
    color: 0xd4aa78,
    map: oakTex,
    roughness: 0.52,
    metalness: 0.04,
  });
  const oakVertMat = new THREE.MeshStandardMaterial({
    color: 0xd4aa78,
    map: oakVertTex,
    roughness: 0.52,
    metalness: 0.04,
  });
  const sageCabinetMat = new THREE.MeshStandardMaterial({
    color: 0x93a392,
    roughness: 0.56,
    metalness: 0.05,
  });
  const swissWhiteCabinetMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2d8,
    roughness: 0.48,
    metalness: 0.04,
  });
  const quartzMat = new THREE.MeshStandardMaterial({
    color: 0xe8e4dc,
    map: quartzTex,
    roughness: 0.28,
    metalness: 0.06,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xc8cdd2,
    roughness: 0.26,
    metalness: 0.82,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe4e8ec,
    roughness: 0.16,
    metalness: 0.9,
  });
  const anthraciteMat = new THREE.MeshStandardMaterial({
    color: 0x23272e,
    roughness: 0.46,
    metalness: 0.22,
  });
  const glassApplianceMat = new THREE.MeshStandardMaterial({
    color: 0x11151b,
    roughness: 0.14,
    metalness: 0.35,
  });
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf2efe9,
    roughness: 0.22,
    metalness: 0.05,
  });
  const boucleMat = new THREE.MeshStandardMaterial({
    color: 0xd8cfc0,
    map: boucleTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const terracottaPillowMat = new THREE.MeshStandardMaterial({
    color: 0xc26d48,
    roughness: 0.78,
  });
  const sagePillowMat = new THREE.MeshStandardMaterial({
    color: 0x7b9079,
    roughness: 0.78,
  });
  const mustardPillowMat = new THREE.MeshStandardMaterial({
    color: 0xd49b38,
    roughness: 0.78,
  });

  // Live world-space cable anchors for FlatCableSystem
  const anchors = {
    flat_tv: new THREE.Vector3(-2.30, 0.72, 2.18),
    flat_espresso: new THREE.Vector3(-5.74, 0.96, -5.16),
    flat_toaster: new THREE.Vector3(-4.34, 0.95, -5.44),
  };
  const getAnchor = (deviceId) => (anchors[deviceId] ? anchors[deviceId].clone() : null);

  const trackedAnchors = [];
  const registerPropAnchor = (deviceId, propRec, localOffset) => {
    trackedAnchors.push({
      deviceId,
      propRec,
      localOffset: new THREE.Vector3(localOffset[0], localOffset[1], localOffset[2]),
    });
  };

  const syncAllAnchors = () => {
    for (let i = 0; i < trackedAnchors.length; i++) {
      const item = trackedAnchors[i];
      _tmpQuat.copy(item.propRec.mesh.quaternion);
      _tmpVec.copy(item.localOffset).applyQuaternion(_tmpQuat);
      anchors[item.deviceId].copy(item.propRec.mesh.position).add(_tmpVec);
    }
  };

  // ============================================================================
  // 1. KITCHEN (`L 0.01 Küche`, x: -6.07 .. -2.00, z: -5.80 .. -1.00)
  // ============================================================================

  // 1A. North Lower Cabinets & Quartz Countertop (x = -6.04 .. -3.46, z = -5.45, topY = 0.90)
  {
    const runW = 2.58; // -6.04 .. -3.46 (flush to West wall -6.07)
    const runD = 0.66; // -5.78 .. -5.12 (flush to North wall -5.80!)
    const runX = -4.75;
    const runZ = -5.45;

    const northCounterGroup = new THREE.Group();

    // Recessed dark plinth toe-kick (h = 0.10)
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(runW - 0.04, 0.10, runD - 0.08),
      anthraciteMat
    );
    plinth.position.set(0, -0.40, 0.02);
    northCounterGroup.add(plinth);

    // Lower cabinet carcass (h = 0.76, y from 0.10 to 0.86 -> local -0.35..+0.41)
    const carcass = new THREE.Mesh(
      new THREE.BoxGeometry(runW, 0.76, runD - 0.03),
      sageCabinetMat
    );
    carcass.position.set(0, 0.03, -0.01);
    northCounterGroup.add(carcass);

    // 4 Swiss handleless drawer/door fronts with shadow-gap reveal rails
    const bayW = (runW - 0.05) / 4;
    for (let b = 0; b < 4; b++) {
      const bx = -runW * 0.5 + 0.025 + bayW * (b + 0.5);
      for (let tier = 0; tier < 2; tier++) {
        const front = new THREE.Mesh(
          new THREE.BoxGeometry(bayW - 0.012, 0.355, 0.02),
          sageCabinetMat
        );
        front.position.set(bx, -0.15 + tier * 0.37, runD * 0.5 - 0.008);
        northCounterGroup.add(front);
      }
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(bayW - 0.01, 0.018, 0.024),
        anthraciteMat
      );
      rail.position.set(bx, 0.035, runD * 0.5 - 0.012);
      northCounterGroup.add(rail);
    }

    // Quartz countertop slab (4cm thick, top at local +0.45 -> world y = 0.90)
    const topSlab = new THREE.Mesh(
      new THREE.BoxGeometry(runW + 0.02, 0.04, runD + 0.02),
      quartzMat
    );
    topSlab.position.set(0, 0.43, 0.005);
    northCounterGroup.add(topSlab);

    // Quartz backsplash panel rising along North wall (z = -5.78 .. -5.665 so wall outlets sit flush!)
    const backLip = new THREE.Mesh(
      new THREE.BoxGeometry(runW + 0.02, 0.24, 0.115),
      quartzMat
    );
    backLip.position.set(0, 0.57, -runD * 0.5 + 0.055);
    northCounterGroup.add(backLip);

    enableSmartShadows(northCounterGroup);
    registry.addStaticBox({
      size: [runW, 0.90, runD],
      pos: [runX, 0.45, runZ],
      mesh: northCounterGroup,
      climbable: true,
      tag: 'kitchen_north_counter',
    });

    // Short West Espresso Corner Counter Return (x = -6.04 .. -5.36, z = -5.12 .. -4.70, topY = 0.90)
    // Sits cleanly below win_kitchen_west sillY = 0.92!
    const retW = 0.68;
    const retD = 0.42;
    const retGroup = new THREE.Group();
    const retBody = new THREE.Mesh(
      new THREE.BoxGeometry(retW, 0.86, retD),
      sageCabinetMat
    );
    retBody.position.y = -0.02;
    const retTop = new THREE.Mesh(
      new THREE.BoxGeometry(retW + 0.015, 0.04, retD + 0.015),
      quartzMat
    );
    retTop.position.y = 0.43;
    retGroup.add(retBody, retTop);
    enableSmartShadows(retGroup);

    registry.addStaticBox({
      size: [retW, 0.90, retD],
      pos: [-5.70, 0.45, -4.91],
      mesh: retGroup,
      climbable: true,
      tag: 'kitchen_espresso_return',
    });
  }

  // 1B. 4-Zone Glass Induction Cooktop (x = -5.25, y = 0.905, z = -5.44) + Glowing Red Burner Ring
  let burnerRingMat = null;
  {
    const cooktopGroup = new THREE.Group();
    cooktopGroup.position.set(-5.25, 0.904, -5.42);

    const glassPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.012, 0.48),
      glassApplianceMat
    );
    cooktopGroup.add(glassPlate);

    const passiveRingMat = new THREE.MeshBasicMaterial({
      color: 0x525b68,
    });
    burnerRingMat = new THREE.MeshStandardMaterial({
      color: 0xff3b14,
      emissive: 0xff2200,
      emissiveIntensity: 2.1,
      roughness: 0.25,
    });

    const zones = [
      { x: -0.19, z: -0.10, r: 0.095, active: false },
      { x: 0.19, z: -0.10, r: 0.082, active: false },
      { x: -0.19, z: 0.10, r: 0.082, active: false },
      { x: 0.18, z: 0.10, r: 0.102, active: true }, // Front-right glowing red induction ring!
    ];
    for (const zn of zones) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(zn.r - 0.012, zn.r, 28),
        zn.active ? burnerRingMat : passiveRingMat
      );
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(zn.x, 0.007, zn.z);
      ring.userData.noShadow = true;
      cooktopGroup.add(ring);

      if (zn.active) {
        const innerRing = new THREE.Mesh(
          new THREE.RingGeometry(zn.r * 0.45, zn.r * 0.58, 24),
          burnerRingMat
        );
        innerRing.rotation.x = -Math.PI * 0.5;
        innerRing.position.set(zn.x, 0.0072, zn.z);
        innerRing.userData.noShadow = true;
        cooktopGroup.add(innerRing);
      }
    }

    // Touch slider LED bar ("9")
    const ledDigit = new THREE.Mesh(
      new THREE.PlaneGeometry(0.09, 0.022),
      burnerRingMat
    );
    ledDigit.rotation.x = -Math.PI * 0.5;
    ledDigit.position.set(0.0, 0.0072, 0.20);
    ledDigit.userData.noShadow = true;
    cooktopGroup.add(ledDigit);

    enableSmartShadows(cooktopGroup, false, true);
    scene.add(cooktopGroup);

    // Architectural Brushed-Steel Extractor Hood above Cooktop (climbable perch at y = 1.84)
    const hoodGroup = new THREE.Group();
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.07, 0.50),
      brushedSteelMat
    );
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.80, 0.26),
      brushedSteelMat
    );
    chimney.position.set(0, 0.435, -0.08);
    const warmStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xffe6b3 })
    );
    warmStrip.rotation.x = Math.PI * 0.5;
    warmStrip.position.set(0, -0.036, 0.12);
    warmStrip.userData.noShadow = true;
    hoodGroup.add(canopy, chimney, warmStrip);
    enableSmartShadows(hoodGroup);

    registry.addStaticBox({
      size: [0.82, 0.07, 0.50],
      pos: [-5.25, 1.805, -5.52],
      mesh: hoodGroup,
      climbable: true,
      tag: 'kitchen_range_hood',
    });

    // Floating Swiss Oak Upper Shelf (x = -4.16, y = 1.54, z = -5.60) — bridges Counter (0.90) -> Tall Fridge/Oven (2.15)
    const shelfMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.045, 0.32),
      oakMat
    );
    enableSmartShadows(shelfMesh);
    registry.addStaticBox({
      size: [0.92, 0.045, 0.32],
      pos: [-4.16, 1.52, -5.60],
      mesh: shelfMesh,
      climbable: true,
      tag: 'kitchen_bridge_shelf',
    });
  }

  // 1C. Tall `KS` Refrigerator (80cm) & `BO / Steam` Dual Oven/Steamer Column (x = -3.46 .. -2.06, z = -5.45, h = 2.15m)
  {
    const colW = 1.40; // KS 0.80m + BO/Steam 0.60m -> spans -3.46 .. -2.06
    const colH = 2.15;
    const colD = 0.66;
    const colX = -2.76;
    const colZ = -5.45;

    const tallGroup = new THREE.Group();

    // Main matte warm-white Swiss cabinet housing
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(colW, colH, colD),
      swissWhiteCabinetMat
    );
    tallGroup.add(housing);

    // Left 80cm `KS` Refrigerator Upper & Freezer Lower Doors (local x = -0.30, width = 0.76)
    const ksUpperDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.32, 0.024),
      swissWhiteCabinetMat
    );
    ksUpperDoor.position.set(-0.30, 0.38, colD * 0.5 + 0.008);
    const ksLowerDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.74, 0.024),
      swissWhiteCabinetMat
    );
    ksLowerDoor.position.set(-0.30, -0.68, colD * 0.5 + 0.008);

    // Vertical brushed steel fridge handle bar
    const ksHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 1.05, 0.035),
      brushedSteelMat
    );
    ksHandle.position.set(0.03, 0.34, colD * 0.5 + 0.032);
    tallGroup.add(ksUpperDoor, ksLowerDoor, ksHandle);

    // Cute colorful Swiss fridge magnets & note
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    note.position.set(-0.32, 0.52, colD * 0.5 + 0.022);
    const redMagnet = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.032, 0.012),
      new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.35 })
    );
    redMagnet.position.set(-0.32, 0.58, colD * 0.5 + 0.026);
    tallGroup.add(note, redMagnet);

    // Right 60cm `BO / Steam` Stacked Combi-Steamer & Oven Column (local x = +0.39, width = 0.58)
    const ovenGlassPositions = [
      { y: 0.42, h: 0.38, isSteamer: true }, // Upper Combi-Steam
      { y: -0.04, h: 0.46, isSteamer: false }, // Main Pyrolytic Oven
    ];
    const oledMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
    });
    const warmCavityMat = new THREE.MeshStandardMaterial({
      color: 0xffaa44,
      emissive: 0xff8811,
      emissiveIntensity: 0.85,
    });

    for (const ov of ovenGlassPositions) {
      const doorGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, ov.h, 0.026),
        glassApplianceMat
      );
      doorGlass.position.set(0.39, ov.y, colD * 0.5 + 0.01);
      tallGroup.add(doorGlass);

      // Warm glowing baking window rectangle
      const windowGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, ov.h * 0.46),
        warmCavityMat
      );
      windowGlow.position.set(0.39, ov.y - 0.02, colD * 0.5 + 0.025);
      windowGlow.userData.noShadow = true;
      tallGroup.add(windowGlow);

      // Brushed stainless oven handle bar
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.02, 0.036),
        chromeMat
      );
      bar.position.set(0.39, ov.y + ov.h * 0.34, colD * 0.5 + 0.034);
      tallGroup.add(bar);

      // Crisp cyan/white digital clock display strip
      const oled = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11, 0.024),
        oledMat
      );
      oled.position.set(0.39, ov.y + ov.h * 0.42, colD * 0.5 + 0.025);
      oled.userData.noShadow = true;
      tallGroup.add(oled);
    }

    enableSmartShadows(tallGroup);
    registry.addStaticBox({
      size: [colW, colH, colD],
      pos: [colX, colH * 0.5, colZ],
      mesh: tallGroup,
      climbable: true,
      tag: 'kitchen_ks_bo_column',
    });
  }

  // 1D. Stepping Trash Pedal Bin (x = -3.60, z = -4.82, topY = 0.48, climbable: true)
  {
    const binGroup = new THREE.Group();
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.15, 0.44, 18),
      brushedSteelMat
    );
    cyl.position.y = -0.01;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.04, 18),
      anthraciteMat
    );
    lid.position.y = 0.22;
    const pedal = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.02, 0.06),
      anthraciteMat
    );
    pedal.position.set(0, -0.21, 0.16);
    binGroup.add(cyl, lid, pedal);
    enableSmartShadows(binGroup);

    registry.addStaticBox({
      size: [0.33, 0.48, 0.33],
      pos: [-3.60, 0.24, -4.82],
      mesh: binGroup,
      climbable: true,
      tag: 'kitchen_pedal_bin',
    });
  }

  // 1E. Freestanding Kitchen Island (center x = -4.35, z = -3.55, width: 2.05, depth: 0.96, topY: 0.90)
  {
    const islW = 2.05;
    const islD = 0.96;
    const islH = 0.90;
    const islX = -4.35;
    const islZ = -3.55;

    const islandGroup = new THREE.Group();

    // Base cabinet block (recessed on South side for breakfast-bar knee overhang!)
    const baseBody = new THREE.Mesh(
      new THREE.BoxGeometry(islW - 0.08, islH - 0.045, islD - 0.24),
      sageCabinetMat
    );
    baseBody.position.set(0, -0.0225, -0.09);
    islandGroup.add(baseBody);

    // Warm fluted Swiss oak back panel facing South toward Dining/Living
    const oakPanel = new THREE.Mesh(
      new THREE.BoxGeometry(islW - 0.09, islH - 0.08, 0.025),
      oakMat
    );
    oakPanel.position.set(0, -0.02, 0.27);
    islandGroup.add(oakPanel);

    // Quartz waterfall side slabs (left & right) + full 2.05 x 0.96 top slab
    const topSlab = new THREE.Mesh(
      new THREE.BoxGeometry(islW, 0.045, islD),
      quartzMat
    );
    topSlab.position.set(0, islH * 0.5 - 0.0225, 0);
    islandGroup.add(topSlab);

    for (const sx of [-islW * 0.5 + 0.02, islW * 0.5 - 0.02]) {
      const waterfall = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, islH - 0.045, islD),
        quartzMat
      );
      waterfall.position.set(sx, -0.0225, 0);
      islandGroup.add(waterfall);
    }

    // Inset Brushed Stainless Sink `[o]` (centered around local x = +0.28, z = -0.05) + Gooseneck Faucet
    const sinkRim = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.012, 0.42),
      brushedSteelMat
    );
    sinkRim.position.set(0.28, islH * 0.5 + 0.002, -0.05);
    const sinkWell = new THREE.Mesh(
      new THREE.BoxGeometry(0.50, 0.01, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x4f565e, roughness: 0.32, metalness: 0.78 })
    );
    sinkWell.position.set(0.28, islH * 0.5 + 0.005, -0.05);
    const drain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.008, 14),
      anthraciteMat
    );
    drain.position.set(0.28, islH * 0.5 + 0.008, -0.05);
    islandGroup.add(sinkRim, sinkWell, drain);

    // High-arc chrome gooseneck faucet
    const tapStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.018, 0.22, 12),
      chromeMat
    );
    tapStem.position.set(0.28, islH * 0.5 + 0.11, -0.29);
    const tapArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.012, 10, 20, Math.PI),
      chromeMat
    );
    tapArc.rotation.y = Math.PI * 0.5;
    tapArc.position.set(0.28, islH * 0.5 + 0.22, -0.205);
    const tapLever = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.075, 8),
      chromeMat
    );
    tapLever.rotation.z = Math.PI * 0.35;
    tapLever.position.set(0.32, islH * 0.5 + 0.07, -0.29);
    islandGroup.add(tapStem, tapArc, tapLever);

    enableSmartShadows(islandGroup);
    registry.addStaticBox({
      size: [islW, islH, islD],
      pos: [islX, islH * 0.5, islZ],
      mesh: islandGroup,
      climbable: true,
      tag: 'kitchen_island',
    });

    // 2 Climbable Oak Barstools along South overhang (topY = 0.62 -> Floor -> Barstool -> Island!)
    const stoolXs = [-4.82, -3.88];
    for (let i = 0; i < stoolXs.length; i++) {
      const stoolGroup = new THREE.Group();
      const seat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.17, 0.05, 20),
        oakMat
      );
      seat.position.y = 0.285;
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.165, 0.17, 0.025, 20),
        boucleMat
      );
      cushion.position.y = 0.315;

      for (const [lx, lz] of [
        [-0.12, -0.12],
        [0.12, -0.12],
        [-0.12, 0.12],
        [0.12, 0.12],
      ]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.013, 0.58, 10),
          oakMat
        );
        leg.position.set(lx, -0.01, lz);
        stoolGroup.add(leg);
      }
      const footRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.135, 0.009, 8, 20),
        anthraciteMat
      );
      footRing.rotation.x = Math.PI * 0.5;
      footRing.position.y = -0.12;
      stoolGroup.add(seat, cushion, footRing);
      enableSmartShadows(stoolGroup);

      registry.addStaticBox({
        size: [0.36, 0.62, 0.36],
        pos: [stoolXs[i], 0.31, -2.84],
        mesh: stoolGroup,
        climbable: true,
        tag: `kitchen_barstool_${i + 1}`,
      });
    }
  }

  // 1F. East Pantry / `Tablar` / `Putz` / `Garderobe` Built-In Joinery
  // Spans x = -2.52 .. -2.02, z = -3.58 .. -0.82 (keeps z = -4.55..-3.58 100% clear for Abstellraum door!)
  {
    const joinW = 0.50;
    const joinH = 2.48;
    const pantryD = 2.12; // z = -3.58 .. -1.46 (Tablar x3 + Putz)
    const pantryGroup = new THREE.Group();

    const carcass = new THREE.Mesh(
      new THREE.BoxGeometry(joinW, joinH, pantryD),
      swissWhiteCabinetMat
    );
    pantryGroup.add(carcass);

    // 4 full-height vertical door bays facing West (-X) into Kitchen with warm oak recessed pulls
    const bayD = (pantryD - 0.06) / 4;
    for (let b = 0; b < 4; b++) {
      const bz = -pantryD * 0.5 + 0.03 + bayD * (b + 0.5);
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, joinH - 0.08, bayD - 0.014),
        b < 3 ? swissWhiteCabinetMat : oakVertMat
      );
      door.position.set(-joinW * 0.5 - 0.006, 0.01, bz);
      pantryGroup.add(door);

      const pull = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.28, 0.016),
        anthraciteMat
      );
      pull.position.set(-joinW * 0.5 - 0.02, -0.05, bz + bayD * 0.34);
      pantryGroup.add(pull);
    }

    enableSmartShadows(pantryGroup);
    registry.addStaticBox({
      size: [joinW, joinH, pantryD],
      pos: [-2.27, joinH * 0.5, -2.52],
      mesh: pantryGroup,
      climbable: false,
      tag: 'east_tablar_putz_joinery',
    });

    // Southern `Garderobe` Recessed Oak Coat Bench Niche (x = -2.52 .. -2.02, z = -1.46 .. -0.82)
    // Lower bench is climbable (topY = 0.48), upper cabinet at y = 1.92..2.48
    const gardD = 0.64;
    const benchGroup = new THREE.Group();
    const benchBox = new THREE.Mesh(
      new THREE.BoxGeometry(joinW, 0.48, gardD),
      oakMat
    );
    benchGroup.add(benchBox);

    // Back oak slat panel + coat hooks + hanging coat (visual attached to benchGroup)
    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.44, gardD),
      oakVertMat
    );
    backPanel.position.set(joinW * 0.5 - 0.03, 0.96, 0);
    const upperCap = new THREE.Mesh(
      new THREE.BoxGeometry(joinW, 0.56, gardD),
      swissWhiteCabinetMat
    );
    upperCap.position.set(0, 1.72, 0);
    benchGroup.add(backPanel, upperCap);

    for (let h = 0; h < 3; h++) {
      const hz = -0.18 + h * 0.18;
      const hook = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8),
        anthraciteMat
      );
      hook.rotation.z = Math.PI * 0.5;
      hook.position.set(joinW * 0.5 - 0.08, 1.34, hz);
      benchGroup.add(hook);
    }

    // Hanging olive rain jacket on middle hook
    const coat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.09, 0.62, 10),
      sagePillowMat
    );
    coat.position.set(joinW * 0.5 - 0.12, 1.02, 0);
    benchGroup.add(coat);

    enableSmartShadows(benchGroup);
    registry.addStaticBox({
      size: [joinW, 0.48, gardD],
      pos: [-2.27, 0.24, -1.14],
      mesh: benchGroup,
      climbable: true,
      tag: 'garderobe_bench',
    });
  }

  // ============================================================================
  // 1G. RICH KITCHEN CHAOS PROPS (`category: 'kitchen'`, 24 dynamic props + toaster interactable)
  // ============================================================================
  let espressoPowered = true;
  let toasterPowered = true;

  // (1) Chrome Espresso Machine (`flat_espresso`)
  const espressoLedMat = new THREE.MeshStandardMaterial({
    color: 0x22ee66,
    emissive: 0x16d956,
    emissiveIntensity: 1.8,
  });
  {
    const espGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.30, 0.28),
      chromeMat
    );
    const dripTray = new THREE.Mesh(
      new THREE.BoxGeometry(0.23, 0.035, 0.11),
      anthraciteMat
    );
    dripTray.position.set(0, -0.132, 0.16);
    const groupHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.036, 0.06, 14),
      chromeMat
    );
    groupHead.position.set(0, 0.03, 0.16);
    const portafilterHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.014, 0.13, 10),
      anthraciteMat
    );
    portafilterHandle.rotation.x = Math.PI * 0.5;
    portafilterHandle.rotation.z = -0.25;
    portafilterHandle.position.set(0.03, 0.01, 0.23);
    const gauge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.012, 14),
      ceramicWhiteMat
    );
    gauge.rotation.x = Math.PI * 0.5;
    gauge.position.set(-0.05, 0.08, 0.142);
    const pwrLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.008, 8, 8),
      espressoLedMat
    );
    pwrLed.position.set(0.06, 0.08, 0.144);
    pwrLed.userData.noShadow = true;

    espGroup.add(body, dripTray, groupHead, portafilterHandle, gauge, pwrLed);
    enableSmartShadows(espGroup);

    const espRec = registry.addDynamicProp({
      id: 'flat_espresso',
      mesh: espGroup,
      boxSize: [0.25, 0.30, 0.32],
      mass: 2.4,
      pos: [-5.64, 1.05, -5.12],
      rot: [0, Math.PI * 0.28, 0],
      material: registry.materials.metal,
      scoreValue: 165,
      label: 'Wrecked Barista Espresso Machine!',
      category: 'kitchen',
      soundMaterial: 'metal',
    });
    registerPropAnchor('flat_espresso', espRec, [-0.10, -0.09, -0.11]);

    registry.registerDevice('flat_espresso', {
      setPowered: (on) => {
        espressoPowered = Boolean(on);
        espressoLedMat.color.setHex(espressoPowered ? 0x22ee66 : 0x22282a);
        espressoLedMat.emissiveIntensity = espressoPowered ? 1.8 : 0.0;
      },
    });
  }

  // (2–3) 2 Steaming Ceramic Espresso Cups (`KITCHEN_PROPS[0..1]`)
  spawnProps(registry, KITCHEN_PROPS.slice(0, 2), { defaults: { category: 'kitchen' } });

  // (4–6) Retro Pop-Up Toaster (`flat_toaster`) + 2 Dynamic Golden Toast Slices + `pop_toaster` Interactable!
  const toasterLedMat = new THREE.MeshStandardMaterial({
    color: 0xff8811,
    emissive: 0xff6600,
    emissiveIntensity: 1.7,
  });
  let toasterPopped = false;
  let toasterLeverMesh = null;
  {
    const toasterGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.18, 0.17),
      new THREE.MeshStandardMaterial({
        color: 0xeae1cf,
        roughness: 0.28,
        metalness: 0.18,
      })
    );
    const chromeTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.258, 0.024, 0.178),
      chromeMat
    );
    chromeTrim.position.y = -0.078;

    for (const sz of [-0.032, 0.032]) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.012, 0.028),
        anthraciteMat
      );
      slot.position.set(0, 0.088, sz);
      toasterGroup.add(slot);
    }

    toasterLeverMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.014, 0.036),
      anthraciteMat
    );
    toasterLeverMesh.position.set(0.136, -0.02, 0);
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.014, 12),
      chromeMat
    );
    dial.rotation.z = Math.PI * 0.5;
    dial.position.set(0.132, -0.045, 0.045);
    const toastLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 8, 8),
      toasterLedMat
    );
    toastLed.position.set(0.13, 0.04, 0.045);
    toastLed.userData.noShadow = true;

    toasterGroup.add(body, chromeTrim, toasterLeverMesh, dial, toastLed);
    enableSmartShadows(toasterGroup);

    const toasterRec = registry.addDynamicProp({
      id: 'flat_toaster',
      mesh: toasterGroup,
      boxSize: [0.26, 0.18, 0.18],
      mass: 1.45,
      pos: [-4.32, 0.99, -5.36],
      material: registry.materials.metal,
      scoreValue: 135,
      label: 'Batted Retro Toaster Off Counter!',
      category: 'kitchen',
      soundMaterial: 'metal',
    });
    registerPropAnchor('flat_toaster', toasterRec, [-0.05, -0.05, -0.09]);

    registry.registerDevice('flat_toaster', {
      setPowered: (on) => {
        toasterPowered = Boolean(on);
        toasterLedMat.color.setHex(toasterPowered ? 0xff8811 : 0x262626);
        toasterLedMat.emissiveIntensity = toasterPowered ? 1.7 : 0.0;
      },
    });

    // (5–24) Toast slices, cookware, olive oil, spice jars, fruit bowl + fruits, plates, paper towel & dish soap
    const kitchenRecs = spawnProps(registry, KITCHEN_PROPS.slice(2), {
      defaults: { category: 'kitchen' },
    });
    const toastSliceRecords = [
      kitchenRecs.byId.kitchen_toast_slice_1,
      kitchenRecs.byId.kitchen_toast_slice_2,
    ];

    registry.registerInteractable({
      id: 'pop_toaster',
      type: 'swipeable',
      getWorldPos: (target = new THREE.Vector3()) =>
        target.set(
          toasterRec.body.position.x,
          toasterRec.body.position.y + 0.05,
          toasterRec.body.position.z
        ),
      radius: 1.25,
      prompt: 'Slam Toaster Lever!',
      canInteract: () => !toasterPopped && toasterPowered,
      onInteract: () => {
        toasterPopped = true;
        if (toasterLeverMesh) toasterLeverMesh.position.y = 0.045;

        const worldPos = {
          x: toasterRec.body.position.x,
          y: toasterRec.body.position.y + 0.15,
          z: toasterRec.body.position.z,
        };

        for (let s = 0; s < toastSliceRecords.length; s++) {
          const tr = toastSliceRecords[s];
          tr.body.wakeUp();
          tr.body.position.set(
            worldPos.x + (s === 0 ? -0.04 : 0.04),
            worldPos.y + 0.12,
            worldPos.z + (s === 0 ? -0.04 : 0.04)
          );
          tr.body.velocity.set(
            (s === 0 ? -0.85 : 0.95),
            5.6 + s * 0.55,
            1.65 + s * 0.35
          );
          tr.body.angularVelocity.set(6.5, 3.2 * (s === 0 ? 1 : -1), 5.0);
        }

        registry.events.emit('impact:sound', {
          material: 'metal',
          intensity: 0.85,
          worldPos,
        });
        registry.events.emit('chaos:score', {
          points: 130,
          label: 'AIRBORNE TOAST EJECTION!',
          category: 'kitchen',
          worldPos,
          itemId: 'pop_toaster_launch',
        });
      },
      onReset: () => {
        toasterPopped = false;
        if (toasterLeverMesh) toasterLeverMesh.position.y = -0.02;
      },
    });
  }

  // ============================================================================
  // 2. DINING ZONE (`Essen`, x = -5.65, z = -0.15, `category: 'living'`)
  // ============================================================================
  {
    const { w: tblW, d: tblD, topY: tblTopY, x: tblX, z: tblZ } = DINING_TBL;

    const tableGroup = new THREE.Group();
    const topBoard = new THREE.Mesh(
      new THREE.BoxGeometry(tblW, 0.045, tblD),
      oakMat
    );
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(tblW - 0.18, 0.065, tblD - 0.18),
      oakMat
    );
    apron.position.y = -0.05;
    tableGroup.add(topBoard, apron);

    for (const [lx, lz] of [
      [-tblW * 0.5 + 0.11, -tblD * 0.5 + 0.11],
      [tblW * 0.5 - 0.11, -tblD * 0.5 + 0.11],
      [-tblW * 0.5 + 0.11, tblD * 0.5 - 0.11],
      [tblW * 0.5 - 0.11, tblD * 0.5 - 0.11],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.022, tblTopY - 0.04, 12),
        oakMat
      );
      leg.position.set(lx, -(tblTopY - 0.04) * 0.5 - 0.02, lz);
      tableGroup.add(leg);
    }

    enableSmartShadows(tableGroup);
    registry.addStaticBox({
      size: [tblW, 0.06, tblD],
      pos: [tblX, tblTopY - 0.03, tblZ],
      mesh: tableGroup,
      climbable: true,
      tag: 'dining_table',
    });

    // 4 Climbable Solid Oak Dining Chairs (topY = 0.46)
    const chairConfigs = [
      { x: -6.12, z: -0.76, rotY: 0 },
      { x: -5.18, z: -0.76, rotY: 0 },
      { x: -6.12, z: 0.46, rotY: Math.PI },
      { x: -5.18, z: 0.46, rotY: Math.PI },
    ];
    for (let c = 0; c < chairConfigs.length; c++) {
      const cfg = chairConfigs[c];
      const chairGroup = new THREE.Group();
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.038, 0.44),
        oakMat
      );
      seat.position.y = 0.21;
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.40, 0.022, 0.39),
        boucleMat
      );
      pad.position.y = 0.235;
      const backRest = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.16, 0.03),
        oakMat
      );
      backRest.position.set(0, 0.52, -0.205);

      for (const [lx, lz, h, cy] of [
        [-0.19, -0.19, 0.80, 0.17],
        [0.19, -0.19, 0.80, 0.17],
        [-0.19, 0.19, 0.44, -0.01],
        [0.19, 0.19, 0.44, -0.01],
      ]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.015, h, 10),
          oakMat
        );
        post.position.set(lx, cy, lz);
        chairGroup.add(post);
      }
      chairGroup.add(seat, pad, backRest);
      enableSmartShadows(chairGroup);

      registry.addStaticBox({
        size: [0.45, 0.46, 0.45],
        pos: [cfg.x, 0.23, cfg.z],
        rot: [0, cfg.rotY, 0],
        mesh: chairGroup,
        climbable: true,
        tag: `dining_chair_${c + 1}`,
      });
    }

    spawnProps(registry, DINING_PROPS, { defaults: { category: 'living' } });
  }

  // ============================================================================
  // 3. LIVING ROOM (`Wohnen`, x: -7.15 .. -2.15, z: 1.05 .. 3.75, `category: 'living'`)
  //    Keeps Byte [-4.8, 1.5], Orange [-3.7, 1.8], and Patio Slider x = -4.55..-2.55 CLEAR!
  // ============================================================================

  // 3A. Woven Living-Room Rug (y = 0.006)
  {
    const rugMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.55, 2.32),
      new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.9,
        metalness: 0.0,
      })
    );
    rugMesh.rotation.x = -Math.PI * 0.5;
    rugMesh.position.set(-4.82, 0.006, 2.32);
    rugMesh.receiveShadow = true;
    scene.add(rugMesh);
  }

  // 3B. Cozy L-Shaped Bouclé / Linen Sofa (seatY = 0.44, backY = 0.80, climbable: true)
  {
    // West main lounge section (x = -6.48, z = 2.38, width: 0.90, depth: 2.22)
    const mainSeatGroup = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.90, 0.24, 2.22),
      boucleMat
    );
    deck.position.y = -0.06;
    for (let k = 0; k < 3; k++) {
      const cushion = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.15, 0.70),
        boucleMat
      );
      cushion.position.set(0.02, 0.135, -0.72 + k * 0.72);
      mainSeatGroup.add(cushion);
    }
    // North armrest
    const northArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.90, 0.24, 0.16),
      boucleMat
    );
    northArm.position.set(0, 0.22, -1.03);
    mainSeatGroup.add(deck, northArm);

    // Throw pillows nestled along cushions
    const p1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.34, 0.36),
      terracottaPillowMat
    );
    p1.position.set(-0.18, 0.34, -0.74);
    p1.rotation.z = -0.24;
    const p2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.32, 0.34),
      sagePillowMat
    );
    p2.position.set(-0.16, 0.33, 0.02);
    p2.rotation.z = -0.2;
    mainSeatGroup.add(p1, p2);

    enableSmartShadows(mainSeatGroup);
    registry.addStaticBox({
      size: [0.90, 0.44, 2.22],
      pos: [-6.48, 0.22, 2.38],
      mesh: mainSeatGroup,
      climbable: true,
      tag: 'living_sofa_main',
    });

    // West Backrest (topY = 0.80, climbable cat-loaf perch!)
    const westBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.36, 2.22),
      boucleMat
    );
    enableSmartShadows(westBack);
    registry.addStaticBox({
      size: [0.20, 0.36, 2.22],
      pos: [-6.83, 0.62, 2.38],
      mesh: westBack,
      climbable: true,
      tag: 'living_sofa_west_back',
    });

    // South Chaise / L-Wing Return (x = -5.48, z = 3.10, width: 1.10, depth: 0.78 -> maxX = -4.93, clear of slider!)
    const chaiseGroup = new THREE.Group();
    const chaiseDeck = new THREE.Mesh(
      new THREE.BoxGeometry(1.10, 0.24, 0.78),
      boucleMat
    );
    chaiseDeck.position.y = -0.06;
    const chaiseCushion = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.15, 0.72),
      boucleMat
    );
    chaiseCushion.position.set(0, 0.135, -0.02);
    const p3 = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.32, 0.14),
      mustardPillowMat
    );
    p3.position.set(-0.22, 0.33, 0.16);
    p3.rotation.x = 0.22;
    chaiseGroup.add(chaiseDeck, chaiseCushion, p3);
    enableSmartShadows(chaiseGroup);

    registry.addStaticBox({
      size: [1.10, 0.44, 0.78],
      pos: [-5.48, 0.22, 3.10],
      mesh: chaiseGroup,
      climbable: true,
      tag: 'living_sofa_chaise',
    });

    // South Chaise Backrest (topY = 0.80)
    const southBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.10, 0.36, 0.18),
      boucleMat
    );
    enableSmartShadows(southBack);
    registry.addStaticBox({
      size: [1.10, 0.36, 0.18],
      pos: [-5.48, 0.62, 3.40],
      mesh: southBack,
      climbable: true,
      tag: 'living_sofa_south_back',
    });
  }

  // 3C. Low Solid Oak Coffee Table (x = -5.38, z = 2.22, topY = 0.40, climbable: true) + 4 Props
  {
    const { w: ctW, d: ctD, topY: ctTopY, x: ctX, z: ctZ } = COFFEE_TBL;

    const ctGroup = new THREE.Group();
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(ctW, 0.038, ctD),
      oakMat
    );
    slab.position.y = 0.181;
    const lowerShelf = new THREE.Mesh(
      new THREE.BoxGeometry(ctW - 0.10, 0.022, ctD - 0.12),
      oakMat
    );
    lowerShelf.position.y = -0.04;
    ctGroup.add(slab, lowerShelf);

    for (const [lx, lz] of [
      [-ctW * 0.5 + 0.06, -ctD * 0.5 + 0.07],
      [ctW * 0.5 - 0.06, -ctD * 0.5 + 0.07],
      [-ctW * 0.5 + 0.06, ctD * 0.5 - 0.07],
      [ctW * 0.5 - 0.06, ctD * 0.5 - 0.07],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.018, 0.36, 10),
        oakMat
      );
      leg.position.set(lx, -0.02, lz);
      ctGroup.add(leg);
    }

    enableSmartShadows(ctGroup);
    registry.addStaticBox({
      size: [ctW, ctTopY, ctD],
      pos: [ctX, ctTopY * 0.5, ctZ],
      mesh: ctGroup,
      climbable: true,
      tag: 'living_coffee_table',
    });

    spawnProps(registry, LIVING_PROPS.slice(0, 4), { defaults: { category: 'living' } });
  }

  // 3D. East Wall Sleek Low Media Console (`x = -2.36, z = 2.32, topY = 0.52`) + 65" Bird-Doc Smart TV (`flat_tv`)
  // Leaves `[-2.35, 0.04, 1.45]` right at the North end completely clear & visible for the power strip!
  let tvPowered = true;
  let tvBroken = false;
  let tvCanvasCtx = null;
  let tvScreenTex = null;
  let tvScreenMat = null;
  let tvStandbyLedMat = null;
  let lastTvDrawTime = -1;
  {
    const { w: mcW, d: mcD, topY: mcTopY, x: mcX, z: mcZ } = MEDIA_CON;

    const mcGroup = new THREE.Group();
    const cabinet = new THREE.Mesh(
      new THREE.BoxGeometry(mcW, 0.36, mcD),
      oakMat
    );
    cabinet.position.y = 0.08;

    // 3 slatted matte-white / oak sliding fronts facing West (-X)
    for (let d = 0; d < 3; d++) {
      const dz = -0.49 + d * 0.49;
      const front = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.31, 0.46),
        d === 1 ? anthraciteMat : swissWhiteCabinetMat
      );
      front.position.set(-mcW * 0.5 - 0.005, 0.08, dz);
      mcGroup.add(front);
    }

    for (const [lx, lz] of [
      [-0.18, -0.68],
      [0.18, -0.68],
      [-0.18, 0.68],
      [0.18, 0.68],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.014, 0.16, 10),
        anthraciteMat
      );
      leg.position.set(lx, -0.18, lz);
      mcGroup.add(leg);
    }

    enableSmartShadows(mcGroup);
    registry.addStaticBox({
      size: [mcW, mcTopY, mcD],
      pos: [mcX, mcTopY * 0.5, mcZ],
      mesh: mcGroup,
      climbable: true,
      tag: 'living_media_console',
    });

    // 65" Widescreen Smart TV (`flat_tv`, dynamic heavy/tippable prop, scoreValue: 260)
    const tvCanvas = makeCanvas(512, 256);
    if (tvCanvas) {
      tvCanvasCtx = tvCanvas.getContext('2d');
      drawBirdDocFrame(tvCanvasCtx, 0, true, false);
      tvScreenTex = finalizeCanvasTexture(tvCanvas, {
        srgb: true,
        repeat: null,
        shared: false,
      });
    }

    tvScreenMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tvScreenTex,
      emissive: 0xffffff,
      emissiveMap: tvScreenTex,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    tvStandbyLedMat = new THREE.MeshStandardMaterial({
      color: 0x22ee66,
      emissive: 0x22ee66,
      emissiveIntensity: 1.5,
    });

    const tvGroup = new THREE.Group();
    // Panel width along local Z (1.42m ~ 65" diagonal), height 0.82m, facing -X!
    // Center of compound body at y = 0 (stand bottom at local y = -0.46)
    const standBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.024, 0.52),
      brushedSteelMat
    );
    standBase.position.set(0, -0.448, 0);

    const standNeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.14, 0.16),
      anthraciteMat
    );
    standNeck.position.set(0.02, -0.37, 0);

    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.82, 1.42),
      anthraciteMat
    );
    bezel.position.set(0, 0.05, 0);

    const screenPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.37, 0.77),
      tvScreenMat
    );
    screenPlane.rotation.y = -Math.PI * 0.5;
    screenPlane.position.set(-0.022, 0.05, 0);
    screenPlane.userData.noShadow = true;

    const pwrDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 8, 8),
      tvStandbyLedMat
    );
    pwrDot.position.set(-0.023, -0.35, 0);
    pwrDot.userData.noShadow = true;

    tvGroup.add(standBase, standNeck, bezel, screenPlane, pwrDot);
    enableSmartShadows(tvGroup);

    const tvShapes = [
      {
        shape: new CANNON.Box(new CANNON.Vec3(0.14, 0.015, 0.26)),
        offset: [0, -0.445, 0],
      },
      {
        shape: new CANNON.Box(new CANNON.Vec3(0.03, 0.41, 0.71)),
        offset: [0, 0.05, 0],
      },
    ];

    const tvRec = registry.addDynamicProp({
      id: 'flat_tv',
      mesh: tvGroup,
      shapes: tvShapes,
      mass: 3.8,
      pos: [-2.32, mcTopY + 0.46, mcZ],
      material: registry.materials.plastic,
      linearDamping: 0.22,
      angularDamping: 0.28,
      scoreValue: 260,
      label: 'Toppled 65" Bird-Doc Smart TV!',
      category: 'living',
      soundMaterial: 'electronics',
      fragile: true,
      breakBonus: 140,
      breakLabel: '65" 4K Smart TV Cracked & Wrecked!',
      breakEffect: 'sparks',
      breakColor: 0x38bdf8,
      toppleAngleDeg: 42,
      onBreak: () => {
        tvBroken = true;
        if (tvCanvasCtx && tvScreenTex) {
          drawBirdDocFrame(tvCanvasCtx, 0, tvPowered, true);
          tvScreenTex.needsUpdate = true;
        }
      },
    });
    registerPropAnchor('flat_tv', tvRec, [0.03, -0.26, -0.36]);

    registry.registerDevice('flat_tv', {
      setPowered: (on) => {
        tvPowered = Boolean(on);
        tvScreenMat.emissiveIntensity = tvPowered ? 0.72 : 0.14;
        tvStandbyLedMat.color.setHex(tvPowered ? 0x22ee66 : 0xef4444);
        tvStandbyLedMat.emissive.setHex(tvPowered ? 0x22ee66 : 0xef4444);
        tvStandbyLedMat.emissiveIntensity = tvPowered ? 1.5 : 0.5;
        if (tvCanvasCtx && tvScreenTex) {
          drawBirdDocFrame(tvCanvasCtx, lastTvDrawTime > 0 ? lastTvDrawTime : 0, tvPowered, tvBroken);
          tvScreenTex.needsUpdate = true;
        }
      },
    });

    // Soundbar, Gamepad & 2 Potted Houseplants (`living_soundbar`, `living_game_controller`, `living_plant_*`)
    spawnProps(registry, LIVING_PROPS.slice(4), { defaults: { category: 'living' } });
  }

  // ============================================================================
  // 4. CENTRAL CORRIDOR — `L 0.09 Entrée` (x: -1.8 .. 5.2, z: -0.74 .. 0.74, `category: 'living'`)
  //    Central walking lane z = -0.35 .. +0.35 & all FLAT_DOORS kept 100% unobstructed!
  // ============================================================================
  {
    // Slim Oak Entryway Console Table along North wall (x = 3.95, z = -0.50, topY = 0.78)
    // Clear of zimmer01 door (maxX = 2.93) and mainEntrance (x = 5.35)!
    const { w: ecW, d: ecD, topY: ecTopY, x: ecX, z: ecZ } = ENTREE_CON;

    const ecGroup = new THREE.Group();
    const topBox = new THREE.Mesh(
      new THREE.BoxGeometry(ecW, 0.11, ecD),
      oakMat
    );
    topBox.position.y = ecTopY * 0.5 - 0.055;
    const drawerFront = new THREE.Mesh(
      new THREE.BoxGeometry(ecW - 0.08, 0.08, 0.016),
      swissWhiteCabinetMat
    );
    drawerFront.position.set(0, ecTopY * 0.5 - 0.055, ecD * 0.5 + 0.004);
    ecGroup.add(topBox, drawerFront);

    for (const [lx, lz] of [
      [-ecW * 0.5 + 0.05, -ecD * 0.5 + 0.04],
      [ecW * 0.5 - 0.05, -ecD * 0.5 + 0.04],
      [-ecW * 0.5 + 0.05, ecD * 0.5 - 0.04],
      [ecW * 0.5 - 0.05, ecD * 0.5 - 0.04],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.012, ecTopY - 0.10, 10),
        anthraciteMat
      );
      leg.position.set(lx, -0.05, lz);
      ecGroup.add(leg);
    }

    enableSmartShadows(ecGroup);
    registry.addStaticBox({
      size: [ecW, ecTopY, ecD],
      pos: [ecX, ecTopY * 0.5, ecZ],
      mesh: ecGroup,
      climbable: true,
      tag: 'entree_console_table',
    });

    // Round Brass-Rimmed Entryway Mirror above Console on North Corridor Wall
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(ecX, 1.48, -0.65);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.30, 0.016, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xc99b49, roughness: 0.26, metalness: 0.85 })
    );
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.295, 28),
      new THREE.MeshStandardMaterial({ color: 0xc9dbe8, roughness: 0.08, metalness: 0.78 })
    );
    glass.position.z = 0.004;
    mirrorGroup.add(rim, glass);
    enableSmartShadows(mirrorGroup, false, true);
    scene.add(mirrorGroup);

    spawnProps(registry, ENTREE_PROPS, { defaults: { category: 'living' } });
  }

  // ============================================================================
  // 5. LIVE ANIMATION & RESET HOOKS
  // ============================================================================
  syncAllAnchors();

  registry.registerUpdatable((dt, elapsed) => {
    syncAllAnchors();

    // Gently pulse active red induction burner ring
    if (burnerRingMat) {
      burnerRingMat.emissiveIntensity = 1.85 + Math.sin(elapsed * 3.2) * 0.35;
    }

    // Animate 65" Bird Documentary TV canvas (~12 fps to keep GPU upload tiny!)
    if (tvPowered && !tvBroken && tvCanvasCtx && tvScreenTex) {
      if (elapsed - lastTvDrawTime > 0.082 || lastTvDrawTime < 0) {
        lastTvDrawTime = elapsed;
        drawBirdDocFrame(tvCanvasCtx, elapsed, true, false);
        tvScreenTex.needsUpdate = true;
      }
    }
  });

  registry.registerReset(() => {
    tvPowered = true;
    tvBroken = false;
    espressoPowered = true;
    toasterPowered = true;
    lastTvDrawTime = -1;

    if (tvCanvasCtx && tvScreenTex) {
      drawBirdDocFrame(tvCanvasCtx, 0, true, false);
      tvScreenTex.needsUpdate = true;
    }
    syncAllAnchors();
  });

  return {
    anchors,
    getAnchor,
  };
}
