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
const DINING_TBL = { x: -4.35, z: -0.75, w: 0.96, d: 1.92, topY: 0.76 };
const MEDIA_CON = { x: -2.28, z: 2.28, w: 0.46, d: 1.48, topY: 0.56 };
const NORTH_OTTOMAN = { x: -5.56, z: 1.18, w: 1.28, d: 0.70, topY: 0.42 };
const SW_SIDE_TBL = { x: -6.78, z: 3.24, r: 0.17, topY: 0.48 };
const ENTREE_CON = { x: 3.58, z: -0.51, w: 0.92, d: 0.28, topY: 0.78 };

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
  const tall = heightScale > 1.8;
  const potCenterY = tall ? -0.14 : -0.14;
  const parts = [
    ...(tall
      ? [
          // Slim black plant-stand pedestal base so the planter rises to patio-sill height
          { g: ['cyl', 0.11, 0.13, 0.28, 12], m: PROP_MAT.anthracite, p: [0, -0.27, 0] },
          { g: ['cyl', 0.155, 0.125, 0.28, 16], m: potMat, p: [0, 0.01, 0] },
          { g: ['circle', 0.142, 14], m: PROP_MAT.soil, p: [0, 0.152, 0], r: [-Math.PI * 0.5, 0, 0] },
        ]
      : [
          { g: ['cyl', 0.145, 0.115, 0.26, 16], m: potMat, p: [0, potCenterY, 0] },
          { g: ['circle', 0.135, 14], m: PROP_MAT.soil, p: [0, -0.012, 0], r: [-Math.PI * 0.5, 0, 0] },
        ]),
  ];
  const stemBaseY = tall ? 0.14 : -0.02;
  for (let l = 0; l < leafCount; l++) {
    const ang = (l / leafCount) * Math.PI * 2 + 0.3;
    const h = (0.18 + (l % 3) * 0.09) * (tall ? heightScale * 0.72 : heightScale);
    parts.push(
      {
        g: ['cyl', 0.006, 0.008, h, 6],
        m: PROP_MAT.plantLeaf,
        p: [Math.cos(ang) * 0.04, stemBaseY + h * 0.5, Math.sin(ang) * 0.04],
        r: [Math.sin(ang) * 0.34, 0, -Math.cos(ang) * 0.34],
      },
      {
        g: ['circle', 0.088, 10],
        m: PROP_MAT.plantLeaf,
        p: [Math.cos(ang) * 0.13, stemBaseY + h + 0.01, Math.sin(ang) * 0.13],
        r: [-Math.PI * 0.35 + Math.sin(ang) * 0.25, ang, 0],
        s: [0.82, 1.32, 1],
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
  diningWineGlass(1, -4.58, -1.24),
  diningWineGlass(2, -4.12, -1.24),
  diningWineGlass(3, -4.58, -0.26),
  diningWineGlass(4, -4.12, -0.26),
  ...[-1.32, -0.18].map((pz, i) => ({
    type: 'plate', id: `dining_plate_${i + 1}`, pos: [DINING_TBL.x, DINING_TBL.topY + 0.012, pz],
    color: 0xf2efe9, radius: 0.13,
    cylinder: { radiusTop: 0.13, radiusBottom: 0.10, height: 0.022, segments: 14 },
    mass: 0.32, scoreValue: 80, label: 'Swept Ceramic Plate Off Dining Table!',
    breakBonus: 65, breakLabel: 'Smashed Porcelain Dining Plate!',
  })),
  diningMill('dining_salt_mill', PROP_MAT.ceramicCream, [-4.14, DINING_TBL.topY + 0.075, -0.82], 'Batted Salt Mill!'),
  diningMill('dining_pepper_mill', PROP_MAT.darkOak, [-4.14, DINING_TBL.topY + 0.075, -0.68], 'Batted Oak Pepper Mill!'),
  {
    type: 'flatShapes', id: 'dining_candle_holder', pos: [-4.56, DINING_TBL.topY + 0.105, -0.75],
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

const catScratcherBowl = (id, pos) => ({
  type: 'flatShapes', id, pos,
  parts: [
    { g: ['cyl', 0.175, 0.14, 0.078, 20], m: { color: 0x8b6946, roughness: 0.9 } },
    { g: ['cyl', 0.155, 0.125, 0.032, 18], m: { color: 0xa6825b, roughness: 0.94 }, p: [0, 0.026, 0] },
    { g: ['torus', 0.11, 0.008, 6, 18], m: { color: 0x6f5133, roughness: 0.92 }, p: [0, 0.04, 0], r: [Math.PI * 0.5, 0, 0] },
    { g: ['sphere', 0.016, 8, 8], m: { color: 0xf97316, roughness: 0.65 }, p: [0.18, -0.01, 0.04] },
  ],
  cylinder: { radiusTop: 0.175, radiusBottom: 0.14, height: 0.08, segments: 14 },
  mass: 0.42, material: 'wood', scoreValue: 65,
  label: 'Sent Cardboard Cat Scratcher Sliding!', soundMaterial: 'cardboard',
});

const LIVING_PROPS = [
  // ── Sofa Armrest, Ottoman & SW Side Table Props (IMG_6011) ──
  {
    type: 'flatShapes', id: 'living_tv_remote',
    pos: [-4.94, 0.62 + 0.012, 3.12], rot: [0, 0.18, 0],
    parts: [
      { g: ['box', 0.046, 0.016, 0.17], m: PROP_MAT.anthracite },
      { g: ['cyl', 0.006, 0.006, 0.006, 8], m: { color: 0xef4444, roughness: 0.4 }, p: [0, 0.01, -0.062] },
    ],
    boxSize: [0.05, 0.02, 0.17], mass: 0.14, material: 'plastic',
    scoreValue: 65, label: 'Batted Smart TV Remote Off Sofa Armrest!', soundMaterial: 'plastic',
  },
  {
    type: 'flatShapes', id: 'living_ornament_box',
    pos: [-5.84, NORTH_OTTOMAN.topY + 0.036, 1.18], rot: [0, 0.24, 0],
    parts: [
      { g: ['box', 0.26, 0.065, 0.22], m: { color: 0xb88b5a, roughness: 0.84 } },
      { g: ['sphere', 0.024, 10, 10], m: { color: 0xf472b6, roughness: 0.18, metalness: 0.72 }, p: [-0.06, 0.028, -0.04] },
      { g: ['sphere', 0.024, 10, 10], m: { color: 0x38bdf8, roughness: 0.18, metalness: 0.72 }, p: [0.01, 0.028, 0.03] },
      { g: ['sphere', 0.024, 10, 10], m: { color: 0xc084fc, roughness: 0.18, metalness: 0.72 }, p: [0.07, 0.028, -0.03] },
      { g: ['sphere', 0.022, 10, 10], m: { color: 0x34d399, roughness: 0.18, metalness: 0.72 }, p: [-0.02, 0.028, 0.06] },
    ],
    boxSize: [0.26, 0.068, 0.22], mass: 0.34, material: 'glass',
    scoreValue: 115, label: 'Knocked Bauble Box Off Ottoman!', soundMaterial: 'glass',
    fragile: true, breakBonus: 85, breakLabel: 'Shattered Shiny Glass Ornaments!',
    breakEffect: 'sparks', breakColor: 0xf472b6,
  },
  {
    type: 'bottle', id: 'living_water_bottle',
    pos: [SW_SIDE_TBL.x, SW_SIDE_TBL.topY + 0.112, SW_SIDE_TBL.z],
    radiusTop: 0.024, radiusBottom: 0.032, height: 0.22,
    color: 0xd8f3e5, opacity: 0.72, capColor: 0x16a34a,
    cylinder: { radiusTop: 0.028, radiusBottom: 0.032, height: 0.22, segments: 12 },
    mass: 0.28, material: 'plastic', scoreValue: 65,
    label: 'Batted Sparkling Water Bottle Off Side Table!', soundMaterial: 'plastic',
  },

  // ── Open Vintage Rug Floor Props (IMG_6011 foreground: white speaker, bowls, sippy cup) ──
  {
    type: 'flatShapes', id: 'living_white_speaker',
    pos: [-6.02, 0.082, 2.38], rot: [0, 1.22, 0],
    parts: [
      { g: ['box', 0.32, 0.155, 0.085], m: PROP_MAT.ceramicWhite },
      ...[-0.095, 0.095].flatMap((sx) =>
        [-0.036, 0.036].map((sy) => ({
          g: ['circle', 0.028, 14],
          m: { color: 0xcbd5e1, roughness: 0.5 },
          p: [sx, sy, 0.044],
        }))
      ),
    ],
    boxSize: [0.32, 0.155, 0.088], mass: 0.88, material: 'plastic',
    scoreValue: 95, label: 'Toppled Portable White Hi-Fi Speaker!', soundMaterial: 'electronics',
  },
  {
    type: 'bowl', id: 'living_cereal_bowl_1',
    pos: [-5.78, 0.034, 2.16], color: 0xf5f3ee, innerColor: 0xe7e2d8,
    radiusTop: 0.072, radiusBottom: 0.045, height: 0.056,
    cylinder: { radiusTop: 0.072, radiusBottom: 0.045, height: 0.056, segments: 12 },
    mass: 0.24, scoreValue: 80, label: 'Kicked Snack Bowl Across Rug!',
    breakBonus: 65, breakLabel: 'Shattered Ceramic Snack Bowl!',
  },
  {
    type: 'bowl', id: 'living_cereal_bowl_2',
    pos: [-5.50, 0.036, 2.08], color: 0xd6d3cd, innerColor: 0xfef08a,
    radiusTop: 0.088, radiusBottom: 0.055, height: 0.06,
    cylinder: { radiusTop: 0.088, radiusBottom: 0.055, height: 0.06, segments: 12 },
    mass: 0.28, scoreValue: 85, label: 'Spilled Kids Cereal Bowl on Rug!',
    breakBonus: 70, breakLabel: 'Smashed Porcelain Cereal Bowl!',
  },
  {
    type: 'flatShapes', id: 'living_sippy_cup',
    pos: [-5.88, 0.062, 1.98],
    parts: [
      { g: ['cyl', 0.03, 0.026, 0.095, 12], m: { color: 0xfde68a, roughness: 0.35, transparent: true, opacity: 0.78 }, p: [0, -0.01, 0] },
      { g: ['cyl', 0.033, 0.032, 0.024, 12], m: { color: 0x3b82f6, roughness: 0.4 }, p: [0, 0.045, 0] },
    ],
    cylinder: { radiusTop: 0.033, radiusBottom: 0.026, height: 0.115, segments: 10 },
    mass: 0.16, material: 'plastic', scoreValue: 60,
    label: 'Knocked Over Kids Sippy Cup!', soundMaterial: 'plastic',
  },
  {
    type: 'bowl', id: 'living_green_bowl',
    pos: [-5.18, 0.03, 1.56], color: 0x65c447, innerColor: 0x4da832,
    radiusTop: 0.064, radiusBottom: 0.044, height: 0.048,
    cylinder: { radiusTop: 0.064, radiusBottom: 0.044, height: 0.048, segments: 12 },
    mass: 0.14, fragile: false, material: 'plastic', soundMaterial: 'plastic',
    scoreValue: 55, label: 'Batted Green Plastic Bowl Across Floor!',
  },

  // ── 4 Wall Bookshelves Knockables on West Sichtbeton Wall (IMG_6011 upper-right) ──
  {
    type: 'flatShapes', id: 'living_piggy_bank',
    pos: [-7.09, 2.16 + 0.088, 2.36], rot: [0, 0.25, 0],
    parts: [
      { g: ['sphere', 0.078, 14, 12], m: PROP_MAT.ceramicWhite, s: [0.92, 0.88, 1.18] },
      { g: ['cyl', 0.024, 0.028, 0.028, 10], m: { color: 0xfda4af, roughness: 0.35 }, p: [0, -0.005, 0.092], r: [Math.PI * 0.5, 0, 0] },
      { g: ['cone', 0.018, 0.032, 6], m: { color: 0xef4444, roughness: 0.35 }, p: [0.032, 0.062, 0.045], r: [0.3, 0, -0.3] },
      { g: ['cone', 0.018, 0.032, 6], m: { color: 0x2563eb, roughness: 0.35 }, p: [-0.032, 0.062, 0.045], r: [0.3, 0, 0.3] },
      { g: ['sphere', 0.018, 8, 8], m: { color: 0xef4444, roughness: 0.35 }, p: [0.055, 0.015, -0.02] },
    ],
    cylinder: { radiusTop: 0.075, radiusBottom: 0.075, height: 0.165, segments: 12 },
    mass: 0.45, material: 'glass', scoreValue: 165,
    label: 'Knocked Spotted Piggy Bank Off Top Shelf!', soundMaterial: 'ceramic',
    fragile: true, breakBonus: 120, breakLabel: 'Shattered Ceramic Piggy Bank! Coins Everywhere!',
    breakEffect: 'screws', breakColor: 0xeab308,
  },
  {
    type: 'gameCase', id: 'living_shelf_game_box',
    size: [0.21, 0.058, 0.28], color: 0xdc2626, title: 'LABYRINTH',
    pos: [-7.09, 2.16 + 0.032, 1.68], rot: [0, 0.04, 0],
    boxSize: [0.21, 0.058, 0.28], mass: 0.32, material: 'wood',
    scoreValue: 80, label: 'Pushed Board Game Off High Bookshelf!', soundMaterial: 'cardboard',
  },
  {
    type: 'flatShapes', id: 'living_blue_birdhouse',
    pos: [-7.09, 1.08 + 0.085, 1.48],
    parts: [
      { g: ['box', 0.11, 0.12, 0.11], m: { color: 0x2563eb, roughness: 0.55 }, p: [0, -0.02, 0] },
      { g: ['cone', 0.092, 0.065, 4], m: { color: 0x1e40af, roughness: 0.6 }, p: [0, 0.07, 0], r: [0, Math.PI * 0.25, 0] },
      { g: ['circle', 0.018, 12], m: PROP_MAT.anthracite, p: [0.056, -0.01, 0], r: [0, Math.PI * 0.5, 0] },
    ],
    boxSize: [0.12, 0.165, 0.12], mass: 0.28, material: 'wood',
    scoreValue: 85, label: 'Knocked Blue Wooden Birdhouse Off Shelf!', soundMaterial: 'wood',
  },

  // ── Walnut Media Console Props (IMG_5821: white smart speaker, brick hero, gamepad, snack plate) ──
  {
    type: 'flatShapes', id: 'living_brick_hero',
    pos: [-2.38, MEDIA_CON.topY + 0.082, 1.60], rot: [0, -0.4, 0],
    parts: [
      { g: ['cyl', 0.028, 0.032, 0.075, 10], m: { color: 0xdc2626, roughness: 0.35 }, p: [0, -0.04, 0] },
      { g: ['cyl', 0.026, 0.026, 0.048, 12], m: { color: 0xfacc15, roughness: 0.32 }, p: [0, 0.025, 0] },
      { g: ['box', 0.052, 0.028, 0.052], m: PROP_MAT.anthracite, p: [0, 0.062, 0] },
    ],
    boxSize: [0.075, 0.16, 0.075], mass: 0.22, material: 'plastic',
    scoreValue: 80, label: 'Toppled Giant Brick Minifig!', soundMaterial: 'plastic',
  },
  {
    type: 'flatShapes', id: 'living_smart_speaker',
    pos: [-2.39, MEDIA_CON.topY + 0.072, 1.76],
    parts: [
      { g: ['cyl', 0.048, 0.052, 0.095, 16], m: PROP_MAT.ceramicWhite, p: [0, 0.018, 0] },
      { g: ['cyl', 0.052, 0.046, 0.042, 16], m: { color: 0x9ca3af, roughness: 0.78 }, p: [0, -0.048, 0] },
    ],
    cylinder: { radiusTop: 0.05, radiusBottom: 0.052, height: 0.14, segments: 12 },
    mass: 0.42, material: 'plastic', scoreValue: 90,
    label: 'Knocked Smart Speaker Off Walnut Console!', soundMaterial: 'electronics',
  },
  {
    type: 'flatShapes', id: 'living_game_controller',
    pos: [-2.40, MEDIA_CON.topY + 0.022, 1.96], rot: [0, 0.35, 0],
    parts: [
      { g: ['box', 0.095, 0.032, 0.15], m: PROP_MAT.anthracite },
      { g: ['cyl', 0.018, 0.014, 0.075, 8], m: PROP_MAT.anthracite, p: [0.02, -0.01, -0.06], r: [0, 0, 0.5] },
      { g: ['cyl', 0.018, 0.014, 0.075, 8], m: PROP_MAT.anthracite, p: [0.02, -0.01, 0.06], r: [0, 0, 0.5] },
    ],
    boxSize: [0.10, 0.04, 0.15], mass: 0.22, material: 'plastic',
    scoreValue: 75, label: 'Batted Split-Screen Gamepad Off Console!', soundMaterial: 'plastic',
  },
  {
    type: 'plate', id: 'living_snack_plate',
    pos: [-2.39, MEDIA_CON.topY + 0.013, 2.74], color: 0xf5f3ee, rimColor: 0xf59e0b, radius: 0.10,
    cylinder: { radiusTop: 0.10, radiusBottom: 0.08, height: 0.022, segments: 12 },
    mass: 0.24, scoreValue: 80, label: 'Swept Snack Plate Off TV Console!',
    breakBonus: 65, breakLabel: 'Shattered TV Snack Plate!',
  },

  // ── 3 Tall Potted ZZ / Tropical Houseplants Behind South Sofa Against Patio Glass (IMG_6011) ──
  {
    type: 'flatLivingHouseplant', id: 'living_plant_zz_1', pos: [-6.22, 0.42, 3.75],
    potMat: { color: 0x7c7f82, roughness: 0.65 }, leafCount: 11, heightScale: 2.45,
    cylinder: { radiusTop: 0.16, radiusBottom: 0.12, height: 0.82, segments: 12 },
    label: 'Toppled Tall Patio-Window ZZ Plant!', breakLabel: 'Smashed Grey ZZ Planter!',
  },
  {
    type: 'flatLivingHouseplant', id: 'living_plant_zz_2', pos: [-5.70, 0.42, 3.76],
    potMat: PROP_MAT.ceramicWhite, leafCount: 10, heightScale: 2.25,
    cylinder: { radiusTop: 0.16, radiusBottom: 0.12, height: 0.82, segments: 12 },
    label: 'Toppled White Ceramic ZZ Plant!', breakLabel: 'Shattered White Ceramic Planter!',
  },
  {
    type: 'flatLivingHouseplant', id: 'living_plant_fiddle_fig', pos: [-5.16, 0.42, 3.74],
    potMat: PROP_MAT.anthracite, leafCount: 10, heightScale: 2.15,
    cylinder: { radiusTop: 0.16, radiusBottom: 0.12, height: 0.82, segments: 12 },
    label: 'Toppled Matte-Black Tropical Planter!', breakLabel: 'Smashed Black Basket Planter!',
  },

  // ── Real Cat Scratchers, Track Toy & Cordless Vacuum (IMG_5821 & IMG_6011) ──
  catScratcherBowl('living_cat_scratcher_1', [-2.62, 0.045, 1.26]),
  catScratcherBowl('living_cat_scratcher_2', [-6.42, 0.045, 0.86]),
  {
    type: 'flatShapes', id: 'living_cat_track_toy',
    pos: [-2.70, 0.038, 3.66],
    parts: [
      { g: ['cyl', 0.19, 0.21, 0.028, 20], m: { color: 0x0ea5e9, roughness: 0.42 }, p: [0, -0.02, 0] },
      { g: ['torus', 0.165, 0.016, 8, 22], m: PROP_MAT.anthracite, p: [0, 0.018, 0], r: [Math.PI * 0.5, 0, 0] },
      { g: ['box', 0.31, 0.012, 0.022], m: PROP_MAT.anthracite, p: [0, 0.018, 0] },
      { g: ['box', 0.022, 0.012, 0.31], m: PROP_MAT.anthracite, p: [0, 0.018, 0] },
    ],
    cylinder: { radiusTop: 0.19, radiusBottom: 0.21, height: 0.072, segments: 14 },
    mass: 0.35, material: 'plastic', scoreValue: 70,
    label: 'Flipped Blue Cat Wobble Track!', soundMaterial: 'plastic',
  },
  {
    type: 'flatShapes', id: 'living_stick_vacuum',
    pos: [-2.28, 0.48, 0.42],
    parts: [
      { g: ['box', 0.22, 0.065, 0.26], m: PROP_MAT.anthracite, p: [0, -0.445, 0] },
      { g: ['cyl', 0.016, 0.018, 0.82, 10], m: PROP_MAT.anthracite, p: [0, -0.02, -0.04] },
      { g: ['cyl', 0.046, 0.046, 0.22, 12], m: { color: 0x374151, roughness: 0.36, metalness: 0.35 }, p: [0, 0.12, -0.02] },
      { g: ['box', 0.04, 0.14, 0.09], m: PROP_MAT.anthracite, p: [0, 0.39, -0.04] },
    ],
    boxSize: [0.22, 0.95, 0.26], mass: 1.35, material: 'plastic',
    scoreValue: 120, label: 'Toppled Cordless Stick Vacuum! Arch-Nemesis Defeated!', soundMaterial: 'plastic',
  },
];

const entreeMail = (idx, rotY, envColor, stampColor) => ({
  type: 'flatShapes', id: `entree_mail_stack_${idx}`,
  pos: [3.78, ENTREE_CON.topY + 0.015 + (idx - 1) * 0.028, -0.50], rot: [0, rotY, 0],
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
    type: 'flatShapes', id: 'entree_key_dish', pos: [3.36, ENTREE_CON.topY + 0.018, -0.50],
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
    type: 'flatShapes', id: 'entree_umbrella_stand', pos: [5.08, 0.28, -0.50],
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

  // Light oatmeal / warm cream woven sofa fabric (matching IMG_6011)
  ctx.fillStyle = '#ddd6ca';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      const shade = ((x * 17 + y * 31) % 20) - 10;
      const r = 222 + shade;
      const g = 215 + shade;
      const b = 203 + shade;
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

  // Pale cream / light silver-grey vintage washed rug (matching IMG_6011)
  ctx.fillStyle = '#dbd8d0';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle washed pile texture
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle =
      y % 6 === 0 ? 'rgba(196, 192, 184, 0.28)' : 'rgba(238, 236, 230, 0.22)';
    ctx.fillRect(0, y, 512, 1.5);
  }

  // Distressed charcoal/slate double border with faded vintage breaks
  ctx.strokeStyle = 'rgba(72, 76, 80, 0.55)';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.strokeStyle = 'rgba(92, 95, 98, 0.36)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(32, 32, 448, 448);

  // Distressed vintage medallion & scattered dark charcoal weave mottling
  ctx.strokeStyle = 'rgba(84, 88, 92, 0.24)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 118);
  ctx.lineTo(364, 256);
  ctx.lineTo(256, 394);
  ctx.lineTo(148, 256);
  ctx.closePath();
  ctx.stroke();

  for (let i = 0; i < 420; i++) {
    const x = 24 + ((i * 97 + (i % 7) * 31) % 464);
    const y = 24 + ((i * 151 + (i % 11) * 19) % 464);
    const w = 4 + (i % 14);
    const h = 2 + (i % 5);
    ctx.fillStyle =
      i % 5 === 0
        ? 'rgba(58, 62, 66, 0.34)'
        : 'rgba(156, 152, 144, 0.25)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

/** Kids' drawings, green paper-plate turtle craft, red heart drawing & notes on matte-black East wall (IMG_6020). */
function createKidsArtGalleryTexture() {
  const key = 'kids_art_gallery_v1';
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  // Matte-black pantry wall backdrop
  ctx.fillStyle = '#22252a';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical cabinet panel seams
  ctx.strokeStyle = 'rgba(8, 10, 14, 0.72)';
  ctx.lineWidth = 3;
  for (const sx of [128, 256, 384]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 512);
    ctx.stroke();
  }

  const drawPaper = (x, y, w, h, rot, fill = '#f4f1e8', drawFn) => {
    ctx.save();
    ctx.translate(x + w * 0.5, y + h * 0.5);
    ctx.rotate(rot);
    ctx.fillStyle = fill;
    ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
    if (drawFn) drawFn(w, h);
    // Tiny silver magnet dot near top center
    ctx.fillStyle = '#d1d5db';
    ctx.beginPath();
    ctx.arc(0, -h * 0.5 + 7, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Top-right penguin/character line sketch
  drawPaper(352, 34, 72, 92, -0.05, '#f6f4ee', () => {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, 16, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-5, -10, 10, 5);
  });

  // Top-center large colorful house & sun kids' drawing
  drawPaper(198, 72, 110, 88, 0.03, '#f7f5ef', () => {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.lineTo(0, -20);
    ctx.lineTo(26, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-20, 4, 40, 28);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(32, -22, 10, 0, Math.PI * 2);
    ctx.fill();
  });

  // Top-left pink/yellow craft & paper collage
  drawPaper(76, 98, 66, 78, -0.06, '#fef3c7', () => {
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(-8, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(6, -12, 16, 28);
  });

  // Mid-left bright cyan/blue & red painted art cards
  drawPaper(136, 188, 64, 78, 0.04, '#38bdf8', () => {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 4, 14, 0, Math.PI * 2);
    ctx.fill();
  });
  drawPaper(212, 186, 62, 82, -0.03, '#f8fafc', () => {
    // Rainbow & bunny ears sketch
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 10, 20, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(0, 10, 14, Math.PI, 0);
    ctx.stroke();
  });
  drawPaper(286, 182, 68, 86, 0.02, '#f5f3ec', () => {
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.bezierCurveTo(18, -22, -20, 20, 20, 12);
    ctx.stroke();
  });

  // Mid-right: iconic GREEN PAPER-PLATE TURTLE CRAFT (IMG_6020!)
  ctx.save();
  ctx.translate(414, 174);
  ctx.fillStyle = '#2e8b57';
  ctx.beginPath();
  ctx.arc(0, 6, 36, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(-26, 6, 11, 18);
  ctx.fillRect(14, 6, 11, 18);
  ctx.beginPath();
  ctx.arc(38, 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(42, -1, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lower-right: iconic RED HEART DRAWING on white paper (IMG_6020!)
  drawPaper(352, 268, 92, 92, -0.04, '#f8f6f0', () => {
    ctx.fillStyle = '#c81e1e';
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.bezierCurveTo(-34, 4, -30, -24, -10, -22);
    ctx.bezierCurveTo(-2, -20, 0, -10, 0, -10);
    ctx.bezierCurveTo(0, -10, 2, -20, 10, -22);
    ctx.bezierCurveTo(30, -24, 34, 4, 0, 26);
    ctx.fill();
  });

  // Lower-right yellow chart with 3 colorful stickers (IMG_6020 bottom-right!)
  drawPaper(348, 376, 86, 82, 0.02, '#facc15', () => {
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(-28, -8, 16, 22);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-8, -8, 16, 22);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(12, -8, 16, 22);
  });

  // Lower-left red card & yellow strip note
  drawPaper(182, 286, 60, 74, 0.05, '#e11d48', () => {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
  });
  drawPaper(256, 286, 46, 94, -0.02, '#eab308', () => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-14, -22, 28, 4);
    ctx.fillRect(-14, -10, 22, 4);
    ctx.fillRect(-14, 2, 26, 4);
  });

  // Scattered colorful round fridge magnets
  for (const [mx, my, col] of [
    [98, 280, '#ef4444'],
    [118, 296, '#3b82f6'],
    [320, 140, '#f97316'],
    [318, 340, '#22c55e'],
  ]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

/** Matte-black hallway wardrobe magnetic schedule board: Stundenplan, sunflower chart & markers (IMG_6019). */
function createHallwayMagnetBoardTexture() {
  const key = 'hallway_magnet_board_v1';
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#22252a';
  ctx.fillRect(0, 0, 512, 512);

  // Crisp vertical wardrobe door seams
  ctx.strokeStyle = 'rgba(6, 8, 12, 0.8)';
  ctx.lineWidth = 4;
  for (const sx of [170, 340]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 512);
    ctx.stroke();
  }

  // 3 vertical clip-on whiteboard markers + yellow rectangular magnetic eraser (IMG_6019 upper-left!)
  const markerCols = ['#16a34a', '#1e293b', '#0284c7'];
  for (let m = 0; m < 3; m++) {
    ctx.fillStyle = markerCols[m];
    ctx.fillRect(124 + m * 11, 132, 6, 38);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(124 + m * 11, 132, 6, 10);
  }
  ctx.fillStyle = '#facc15';
  ctx.fillRect(126, 180, 26, 16);
  ctx.fillStyle = '#111827';
  ctx.fillRect(126, 180, 12, 16);

  // Far-left tall food/lunch icon chart
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(42, 206, 68, 122);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(42, 206, 68, 14);
  const iconCols = ['#ef4444', '#f59e0b', '#22c55e', '#a855f7'];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = iconCols[(r + c) % iconCols.length];
      ctx.beginPath();
      ctx.arc(54 + c * 20, 232 + r * 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Center-left calendar table + SUNFLOWER CHART below it (IMG_6019!)
  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(118, 212, 92, 72);
  ctx.fillStyle = '#94a3b8';
  for (let row = 0; row < 4; row++) {
    ctx.fillRect(124, 224 + row * 14, 80, 2);
  }
  // Sunflower chart sheet
  ctx.fillStyle = '#faf8f2';
  ctx.fillRect(120, 290, 90, 74);
  ctx.fillStyle = '#86efac';
  ctx.fillRect(124, 296, 82, 14);
  for (const [fx, fy, fr] of [[148, 342, 13], [186, 336, 9]]) {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(fx, fy, fr * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center printed school notice sheets
  ctx.fillStyle = '#f4f4f0';
  ctx.fillRect(218, 144, 72, 64);
  ctx.fillRect(218, 216, 62, 88);
  ctx.fillStyle = '#64748b';
  for (let l = 0; l < 7; l++) {
    ctx.fillRect(224, 226 + l * 10, 48, 2);
  }

  // Right-side colorful STUNDENPLAN (School Timetable) with red/blue blocks!
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(290, 232, 68, 62);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(294, 236, 60, 10);
  const gridCols = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981'];
  for (let gr = 0; gr < 4; gr++) {
    for (let gc = 0; gc < 5; gc++) {
      ctx.fillStyle = gridCols[(gr + gc) % gridCols.length];
      ctx.fillRect(295 + gc * 11.5, 250 + gr * 10, 9, 7);
    }
  }

  // Upper-right red/white school info sheets
  ctx.fillStyle = '#f8f6f0';
  ctx.fillRect(364, 174, 56, 76);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(370, 186, 44, 12);
  ctx.fillRect(370, 204, 44, 12);

  // Silver magnets & round character magnets
  for (const [mx, my, col] of [
    [52, 120, '#cbd5e1'],
    [164, 114, '#e2e8f0'],
    [252, 146, '#ef4444'],
    [324, 234, '#3b82f6'],
    [248, 356, '#f97316'],
    [268, 368, '#facc15'],
    [252, 384, '#ec4899'],
  ]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

/** Wall-mounted black chalkboard above Trofast toy storage with pastel chalk drawings (IMG_6020). */
function createChalkboardArtTexture() {
  const key = 'dining_chalkboard_v1';
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(512, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#191c21';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle dusty chalk smudge patches
  ctx.fillStyle = 'rgba(226, 232, 240, 0.05)';
  ctx.fillRect(32, 28, 190, 150);
  ctx.fillRect(280, 44, 180, 140);

  // Hanging chalk bunting garland across upper-left (IMG_6020!)
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 22);
  ctx.quadraticCurveTo(150, 96, 268, 26);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const bx = 54 + i * 36;
    const by = 48 + Math.sin((i / 5) * Math.PI) * 26;
    ctx.beginPath();
    ctx.arc(bx, by + 10, 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cute chalk cat face & stars on right
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(372, 132, 28, 0, Math.PI * 2);
  ctx.stroke();
  // Cat ears
  ctx.beginPath();
  ctx.moveTo(350, 112);
  ctx.lineTo(352, 88);
  ctx.lineTo(368, 104);
  ctx.moveTo(394, 112);
  ctx.lineTo(392, 88);
  ctx.lineTo(376, 104);
  ctx.stroke();

  // Chalk stars & heart
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.78)';
  ctx.beginPath();
  ctx.moveTo(126, 178);
  ctx.bezierCurveTo(96, 152, 104, 128, 126, 144);
  ctx.bezierCurveTo(148, 128, 156, 152, 126, 178);
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
  for (const [sx, sy] of [[290, 74], [322, 62], [442, 86], [218, 148], [68, 134]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: null,
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

/** Patterned off-white/grey geometric cardboard texture for vertical cat scratcher tower (IMG_6020). */
function createScratcherPatternTexture() {
  const key = 'cat_scratcher_pattern_v1';
  if (_livingTexCache.has(key)) return _livingTexCache.get(key);

  const canvas = makeCanvas(128, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#dddad2';
  ctx.fillRect(0, 0, 128, 256);

  ctx.strokeStyle = '#7c828c';
  ctx.lineWidth = 1.6;
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      const ox = (y / 16) % 2 === 0 ? 0 : 8;
      ctx.beginPath();
      ctx.moveTo(x + ox, y + 8);
      ctx.lineTo(x + ox + 8, y);
      ctx.lineTo(x + ox + 16, y + 8);
      ctx.lineTo(x + ox + 8, y + 16);
      ctx.closePath();
      ctx.stroke();
    }
  }

  const tex = finalizeCanvasTexture(canvas, {
    srgb: true,
    repeat: [1, 2],
    shared: true,
  });
  _livingTexCache.set(key, tex);
  return tex;
}

/**
 * Draws the live 65" Smart TV 2-Player Split-Screen Blocky Craft game (matching IMG_5821!)
 * or NO SIGNAL / Cracked screen. Kept at 512x256 for crisp 16:9 visuals within VRAM budget.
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
    const drawHotbarAndHearts = (baseY, activeSlot) => {
      const hbX = 166;
      const hbY = baseY - 22;
      ctx.fillStyle = 'rgba(20, 24, 30, 0.78)';
      ctx.fillRect(hbX, hbY, 180, 18);
      for (let s = 0; s < 9; s++) {
        const sx = hbX + s * 20;
        ctx.strokeStyle = s === activeSlot ? '#f8fafc' : '#64748b';
        ctx.lineWidth = s === activeSlot ? 2 : 1;
        ctx.strokeRect(sx + 1, hbY + 1, 18, 16);
        if (s < 5) {
          const itemColors = ['#38bdf8', '#92400e', '#65a30d', '#a1a1aa', '#f59e0b'];
          ctx.fillStyle = itemColors[s];
          ctx.fillRect(sx + 5, hbY + 4, 10, 10);
        }
      }
      // Pixel hearts row above hotbar
      ctx.fillStyle = '#ef4444';
      for (let h = 0; h < 7; h++) {
        ctx.fillRect(hbX + h * 9, hbY - 7, 6, 5);
      }
    };

    // ── TOP VIEWPORT (Player 1: Sunny Overworld River, Voxel Trees & Wood House) ──
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, 126);
    ctx.clip();

    ctx.fillStyle = '#78b9ff';
    ctx.fillRect(0, 0, W, 62);
    // Blocky white clouds
    const cloudShift = (elapsed * 12) % 560;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(cloudShift - 40, 12, 64, 12);
    ctx.fillRect(((cloudShift + 240) % 560) - 40, 22, 82, 10);

    // Blocky emerald grass & river shoreline
    ctx.fillStyle = '#5ea83c';
    ctx.fillRect(0, 56, W, 70);
    ctx.fillStyle = '#2b7de9';
    ctx.fillRect(0, 62, 210, 40);
    ctx.fillStyle = '#dfd199'; // sand beach blocks
    ctx.fillRect(198, 60, 24, 44);

    // Voxel oak trees & wooden planks shelter
    for (const [tx, ty] of [[280, 38], [356, 42], [442, 36]]) {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(tx + 10, ty + 18, 10, 22);
      ctx.fillStyle = '#3f8527';
      ctx.fillRect(tx, ty, 30, 22);
      ctx.fillRect(tx + 5, ty - 8, 20, 10);
    }
    // Player 1 oak plank cabin wall in center foreground
    const sway1 = Math.sin(elapsed * 2.4) * 5;
    ctx.fillStyle = '#b98952';
    ctx.fillRect(198 + sway1, 78, 78, 38);
    ctx.fillStyle = '#8b5e34';
    ctx.strokeRect(198 + sway1, 78, 78, 38);

    // Crosshair + Hotbar
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(254, 60, 5, 1);
    ctx.fillRect(256, 58, 1, 5);
    drawHotbarAndHearts(126, 0);
    ctx.restore();

    // Crisp horizontal split-screen divider bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 126, W, 4);

    // ── BOTTOM VIEWPORT (Player 2: Cobblestone Castle Courtyard & Wandering Creeper!) ──
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 130, W, 126);
    ctx.clip();

    // Cobblestone & deepslate walls on left & right (matching IMG_5821 bottom half!)
    ctx.fillStyle = '#4e9934';
    ctx.fillRect(0, 178, W, 78);
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(0, 130, 195, 76);
    ctx.fillRect(320, 130, 192, 76);

    // Pixelated cobblestone block grid shading
    for (let bx = 0; bx < W; bx += 16) {
      if (bx >= 195 && bx < 320) continue;
      for (let by = 130; by < 206; by += 16) {
        ctx.fillStyle = (bx + by) % 32 === 0 ? '#525866' : '#7c8494';
        ctx.fillRect(bx + 1, by + 1, 14, 14);
      }
    }
    // Distant sunny doorway opening in the middle
    ctx.fillStyle = '#84c5ff';
    ctx.fillRect(195, 130, 125, 48);

    // Animated green voxel Creeper patrolling the grass courtyard!
    const creepX = 248 + Math.sin(elapsed * 1.7) * 34;
    const creepBob = Math.abs(Math.sin(elapsed * 6.0)) * 3;
    const cy = 166 - creepBob;
    ctx.fillStyle = '#4ade50';
    ctx.fillRect(creepX - 9, cy, 18, 16); // head
    ctx.fillRect(creepX - 7, cy + 16, 14, 22); // body
    ctx.fillStyle = '#14532d'; // iconic pixel face
    ctx.fillRect(creepX - 6, cy + 4, 4, 4);
    ctx.fillRect(creepX + 2, cy + 4, 4, 4);
    ctx.fillRect(creepX - 3, cy + 9, 6, 5);

    // First-person voxel diamond pickaxe in bottom-right corner
    const swing = Math.sin(elapsed * 4.5) * 6;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(436, 206 + swing, 8, 36);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(422, 198 + swing, 32, 9);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(254, 191, 5, 1);
    ctx.fillRect(256, 189, 1, 5);
    drawHotbarAndHearts(256, 2);
    ctx.restore();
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
  const matteBlackCabinetMat = new THREE.MeshStandardMaterial({
    color: 0x22252a,
    roughness: 0.56,
    metalness: 0.08,
  });
  const swissWhiteCabinetMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2d8,
    roughness: 0.48,
    metalness: 0.04,
  });
  const quartzMat = new THREE.MeshStandardMaterial({
    color: 0xe4e2dc,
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
      matteBlackCabinetMat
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
          matteBlackCabinetMat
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

    // Crisp light-grey stone countertop slab (4cm thick, top at local +0.45 -> world y = 0.90)
    const topSlab = new THREE.Mesh(
      new THREE.BoxGeometry(runW + 0.02, 0.04, runD + 0.02),
      quartzMat
    );
    topSlab.position.set(0, 0.43, 0.005);
    northCounterGroup.add(topSlab);

    // Stone backsplash panel rising along North wall (z = -5.78 .. -5.665 so wall outlets sit flush!)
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

    // Matte-black upper wall cabinet band along North wall above hood/shelf (y = 1.94 .. 2.66, IMG_6020!)
    const upperCabGroup = new THREE.Group();
    const upperBody = new THREE.Mesh(
      new THREE.BoxGeometry(runW, 0.72, 0.34),
      matteBlackCabinetMat
    );
    upperCabGroup.add(upperBody);
    for (let b = 0; b < 4; b++) {
      const bx = -runW * 0.5 + 0.025 + bayW * (b + 0.5);
      const uDoor = new THREE.Mesh(
        new THREE.BoxGeometry(bayW - 0.012, 0.69, 0.02),
        matteBlackCabinetMat
      );
      uDoor.position.set(bx, 0, 0.175);
      upperCabGroup.add(uDoor);
    }
    upperCabGroup.position.set(runX, 2.30, -5.61);
    enableSmartShadows(upperCabGroup);
    scene.add(upperCabGroup);

    // Short West Espresso Corner Counter Return (x = -6.04 .. -5.36, z = -5.12 .. -4.70, topY = 0.90)
    // Sits cleanly below win_kitchen_west sillY = 0.92!
    const retW = 0.68;
    const retD = 0.42;
    const retGroup = new THREE.Group();
    const retBody = new THREE.Mesh(
      new THREE.BoxGeometry(retW, 0.86, retD),
      matteBlackCabinetMat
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

    // Main matte-black Swiss cabinet housing (IMG_6020!)
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(colW, colH, colD),
      matteBlackCabinetMat
    );
    tallGroup.add(housing);

    // Left 80cm `KS` Refrigerator Upper & Freezer Lower Doors (local x = -0.30, width = 0.76)
    const ksUpperDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.32, 0.024),
      matteBlackCabinetMat
    );
    ksUpperDoor.position.set(-0.30, 0.38, colD * 0.5 + 0.008);
    const ksLowerDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.74, 0.024),
      matteBlackCabinetMat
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

    // Matte-black base cabinet block (recessed on South side for breakfast-bar knee overhang, IMG_6020!)
    const baseBody = new THREE.Mesh(
      new THREE.BoxGeometry(islW - 0.08, islH - 0.045, islD - 0.24),
      matteBlackCabinetMat
    );
    baseBody.position.set(0, -0.0225, -0.09);
    islandGroup.add(baseBody);

    // Matte-black back panel facing South toward Dining/Living
    const southPanel = new THREE.Mesh(
      new THREE.BoxGeometry(islW - 0.09, islH - 0.08, 0.025),
      matteBlackCabinetMat
    );
    southPanel.position.set(0, -0.02, 0.27);
    islandGroup.add(southPanel);

    // Crisp light-grey stone countertop slab (full 2.05 x 0.96 top) + matte-black end panels
    const topSlab = new THREE.Mesh(
      new THREE.BoxGeometry(islW, 0.045, islD),
      quartzMat
    );
    topSlab.position.set(0, islH * 0.5 - 0.0225, 0);
    islandGroup.add(topSlab);

    for (const sx of [-islW * 0.5 + 0.02, islW * 0.5 - 0.02]) {
      const sidePanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, islH - 0.045, islD),
        matteBlackCabinetMat
      );
      sidePanel.position.set(sx, -0.0225, 0);
      islandGroup.add(sidePanel);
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

  // 1F. East Matte-Black Pantry / Wardrobe Wall with Kids' Art Gallery, Up-Light Strip & Floor Basket (IMG_6020)
  // Spans x = -2.52 .. -2.02, z = -3.58 .. -0.82 (keeps z = -4.55..-3.58 100% clear for Abstellraum door!)
  {
    const joinW = 0.50;
    const joinH = 2.48;
    const pantryD = 2.12; // z = -3.58 .. -1.46 (Tablar x3 + Putz)
    const pantryGroup = new THREE.Group();

    const carcass = new THREE.Mesh(
      new THREE.BoxGeometry(joinW, joinH, pantryD),
      matteBlackCabinetMat
    );
    pantryGroup.add(carcass);

    // 4 full-height matte-black vertical door bays facing West (-X) with slim dark pulls
    const bayD = (pantryD - 0.06) / 4;
    for (let b = 0; b < 4; b++) {
      const bz = -pantryD * 0.5 + 0.03 + bayD * (b + 0.5);
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, joinH - 0.04, bayD - 0.012),
        matteBlackCabinetMat
      );
      door.position.set(-joinW * 0.5 - 0.006, 0, bz);
      pantryGroup.add(door);

      const pull = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.72, 0.014),
        anthraciteMat
      );
      pull.position.set(-joinW * 0.5 - 0.018, -0.48, bz + bayD * 0.42);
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

    // Southern `Garderobe` Matte-Black Wardrobe Continuation (x = -2.52 .. -2.02, z = -1.46 .. -0.82)
    // Keeps climbable lower bench collider (`garderobe_bench`) while matching the full-height black wall look
    const gardD = 0.64;
    const benchGroup = new THREE.Group();
    const benchBox = new THREE.Mesh(
      new THREE.BoxGeometry(joinW, 0.48, gardD),
      matteBlackCabinetMat
    );
    benchGroup.add(benchBox);

    const upperGard = new THREE.Mesh(
      new THREE.BoxGeometry(joinW, 2.00, gardD),
      matteBlackCabinetMat
    );
    upperGard.position.set(0, 1.24, 0);
    const gardPull = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.72, 0.014),
      anthraciteMat
    );
    gardPull.position.set(-joinW * 0.5 - 0.018, 0.52, 0.24);
    benchGroup.add(upperGard, gardPull);

    enableSmartShadows(benchGroup);
    registry.addStaticBox({
      size: [joinW, 0.48, gardD],
      pos: [-2.27, 0.24, -1.14],
      mesh: benchGroup,
      climbable: true,
      tag: 'garderobe_bench',
    });

    // Colorful Kids' Art Gallery CanvasTexture across the West face of the matte-black East wall (IMG_6020!)
    const kidsArtTex = createKidsArtGalleryTexture();
    const artPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(2.04, 1.88),
      new THREE.MeshStandardMaterial({
        map: kidsArtTex,
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    artPanel.rotation.y = -Math.PI * 0.5;
    artPanel.position.set(-2.544, 1.48, -1.86);
    artPanel.receiveShadow = true;
    scene.add(artPanel);

    // Soft warm-white cove up-light strip along the top edge of the East matte-black wall (emissive only, zero PointLight!)
    const uplightStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(2.74, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xfff6e5 })
    );
    uplightStrip.rotation.x = -Math.PI * 0.5;
    uplightStrip.rotation.z = Math.PI * 0.5;
    uplightStrip.position.set(-2.46, 2.495, -2.20);
    uplightStrip.userData.noShadow = true;
    scene.add(uplightStrip);

    // Subtle soft glow wash strip just above the cabinet top edge
    const uplightGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.74, 0.16),
      new THREE.MeshBasicMaterial({
        color: 0xfff3d6,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    uplightGlow.rotation.y = -Math.PI * 0.5;
    uplightGlow.position.set(-2.51, 2.57, -2.20);
    uplightGlow.userData.noShadow = true;
    scene.add(uplightGlow);

    // Small Grey Oval Floor Laundry / Toy Basket near East wall (IMG_6020 right midground)
    const basketGroup = new THREE.Group();
    const basketMat = new THREE.MeshStandardMaterial({ color: 0x7a7e84, roughness: 0.72 });
    const tub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.145, 0.22, 20),
      basketMat
    );
    tub.scale.set(0.82, 1.0, 1.38);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.012, 8, 22),
      basketMat
    );
    rim.rotation.x = Math.PI * 0.5;
    rim.scale.set(0.82, 1.38, 1.0);
    rim.position.y = 0.105;
    const laundry = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9d5cc, roughness: 0.92 })
    );
    laundry.scale.set(0.82, 0.42, 1.28);
    laundry.position.y = 0.07;
    basketGroup.add(tub, rim, laundry);
    enableSmartShadows(basketGroup);
    registry.addStaticBox({
      size: [0.30, 0.24, 0.50],
      pos: [-2.74, 0.12, -2.55],
      mesh: basketGroup,
      climbable: true,
      tag: 'kitchen_east_laundry_basket',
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
  // 2. DINING ZONE (`Essen`, x = -4.35, z = -0.75, matching IMG_6020 reference photo!)
  // ============================================================================
  {
    const { w: tblW, d: tblD, topY: tblTopY, x: tblX, z: tblZ } = DINING_TBL;

    // 2A. Warm Oak Rectangular Dining Table oriented North-South (w = 0.96, d = 1.92)
    const tableGroup = new THREE.Group();
    const topBoard = new THREE.Mesh(
      new THREE.BoxGeometry(tblW, 0.042, tblD),
      oakMat
    );
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(tblW - 0.16, 0.058, tblD - 0.18),
      oakMat
    );
    apron.position.y = -0.048;
    tableGroup.add(topBoard, apron);

    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const lx = sx * (tblW * 0.5 - 0.10);
      const lz = sz * (tblD * 0.5 - 0.12);
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.02, tblTopY - 0.03, 12),
        oakMat
      );
      leg.position.set(lx, -(tblTopY - 0.04) * 0.5 - 0.02, lz);
      leg.rotation.z = sx * 0.06;
      leg.rotation.x = -sz * 0.04;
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

    // 2B. 4 Matte Dark-Charcoal Molded Shell Chairs (2 West, 2 East) + 1 Mint-Green Kids' Chair at North End
    const charcoalShellMat = new THREE.MeshStandardMaterial({
      color: 0x2c2f36,
      roughness: 0.62,
      metalness: 0.06,
    });
    const mintKidsChairMat = new THREE.MeshStandardMaterial({
      color: 0x98d8b5,
      roughness: 0.54,
      metalness: 0.04,
    });
    const chairConfigs = [
      { x: -4.92, z: -1.18, rotY: Math.PI * 0.5, kids: false },
      { x: -4.92, z: -0.32, rotY: Math.PI * 0.5, kids: false },
      { x: -3.78, z: -1.18, rotY: -Math.PI * 0.5, kids: false },
      { x: -3.78, z: -0.32, rotY: -Math.PI * 0.5, kids: false },
      { x: -4.35, z: -1.86, rotY: 0, kids: true }, // Mint-green kids' chair at North end (IMG_6020!)
    ];
    for (let c = 0; c < chairConfigs.length; c++) {
      const cfg = chairConfigs[c];
      const shellMat = cfg.kids ? mintKidsChairMat : charcoalShellMat;
      const chairGroup = new THREE.Group();

      // Molded seat bucket
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.kids ? 0.36 : 0.43, 0.036, cfg.kids ? 0.35 : 0.42),
        shellMat
      );
      seat.position.y = 0.21;
      chairGroup.add(seat);

      if (cfg.kids) {
        // Slatted mint-green kids' wooden backrest
        for (const bx of [-0.15, 0.15]) {
          const stile = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.38, 0.028), shellMat);
          stile.position.set(bx, 0.40, -0.16);
          chairGroup.add(stile);
        }
        for (const by of [0.34, 0.46, 0.56]) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.048, 0.022), shellMat);
          slat.position.set(0, by, -0.16);
          chairGroup.add(slat);
        }
      } else {
        // Rounded dark-charcoal molded shell backrest (IMG_6020!)
        const backShell = new THREE.Mesh(
          new THREE.BoxGeometry(0.41, 0.36, 0.032),
          shellMat
        );
        backShell.position.set(0, 0.40, -0.195);
        backShell.rotation.x = -0.12;
        const backTopCap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.016, 0.38, 10),
          shellMat
        );
        backTopCap.rotation.z = Math.PI * 0.5;
        backTopCap.position.set(0, 0.58, -0.215);
        chairGroup.add(backShell, backTopCap);
      }

      // Splayed wooden legs
      const legSpread = cfg.kids ? 0.14 : 0.17;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.012, 0.45, 10),
          cfg.kids ? shellMat : oakMat
        );
        leg.position.set(sx * legSpread, -0.01, sz * legSpread);
        leg.rotation.z = sx * 0.11;
        leg.rotation.x = -sz * 0.11;
        chairGroup.add(leg);
      }

      enableSmartShadows(chairGroup);
      registry.addStaticBox({
        size: [0.44, 0.46, 0.44],
        pos: [cfg.x, 0.23, cfg.z],
        rot: [0, cfg.rotY, 0],
        mesh: chairGroup,
        climbable: true,
        tag: `dining_chair_${c + 1}`,
      });
    }

    // 2C. 6-Bulb Black Spider Chandelier suspended from Sichtbeton ceiling (y = 2.68, ZERO PointLight!)
    {
      const spiderGroup = new THREE.Group();
      const canopyX = tblX;
      const canopyY = 2.66;
      const canopyZ = tblZ - 0.12;

      const blackWireMat = new THREE.MeshStandardMaterial({
        color: 0x16181c,
        roughness: 0.65,
        metalness: 0.15,
      });
      const edisonBulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: 0xffb347,
        emissiveIntensity: 2.3,
        roughness: 0.2,
      });

      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.045, 16),
        blackWireMat
      );
      canopy.position.set(canopyX, canopyY, canopyZ);
      spiderGroup.add(canopy);

      // 6 draped spider arms radiating out to ceiling hooks and hanging over the dining table (IMG_6020!)
      const bulbDrops = [
        { hx: -5.35, hz: 0.22, dropY: 1.98 },
        { hx: -4.82, hz: -0.08, dropY: 1.92 },
        { hx: -4.70, hz: -0.56, dropY: 2.08 },
        { hx: -4.10, hz: -0.88, dropY: 1.96 },
        { hx: -3.86, hz: -1.48, dropY: 2.04 },
        { hx: -4.52, hz: -1.72, dropY: 1.94 },
      ];
      for (const bd of bulbDrops) {
        const midX = (canopyX + bd.hx) * 0.5;
        const midZ = (canopyZ + bd.hz) * 0.5;
        const dist = Math.hypot(bd.hx - canopyX, bd.hz - canopyZ);
        const sagY = 2.66 - Math.min(0.46, 0.18 + dist * 0.22);

        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(canopyX, canopyY - 0.015, canopyZ),
          new THREE.Vector3(midX, sagY, midZ),
          new THREE.Vector3(bd.hx, 2.66, bd.hz),
          new THREE.Vector3(bd.hx, bd.dropY + 0.06, bd.hz),
        ]);
        const cord = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 18, 0.0045, 6, false),
          blackWireMat
        );
        cord.userData.noShadow = true;

        const hook = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8),
          blackWireMat
        );
        hook.position.set(bd.hx, 2.67, bd.hz);

        const socket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.022, 0.072, 12),
          blackWireMat
        );
        socket.position.set(bd.hx, bd.dropY + 0.025, bd.hz);

        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 12, 10),
          edisonBulbMat
        );
        bulb.scale.set(0.92, 1.18, 0.92);
        bulb.position.set(bd.hx, bd.dropY - 0.032, bd.hz);
        bulb.userData.noShadow = true;

        spiderGroup.add(cord, hook, socket, bulb);
      }

      enableSmartShadows(spiderGroup, false, false);
      scene.add(spiderGroup);
    }

    // 2D. West Wall L-Shaped White IKEA Trofast Toy Storage + Dollhouse + Blue Brick Tower Bridge + Chalkboard (IMG_6020)
    {
      const trofastFrameMat = new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.45 });
      const trofastBinMat = new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.36 });
      const trofastBinShadowMat = new THREE.MeshStandardMaterial({ color: 0xd0cec6, roughness: 0.55 });
      const trofastH = 0.92;
      const trofastD = 0.42;

      // Helper to build a modular white Trofast cabinet filled with pull-out plastic bins
      const buildTrofastUnit = (w, d, cols, faceAxis) => {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, trofastH, d), trofastFrameMat);
        g.add(body);

        const span = faceAxis === 'x' ? d : w;
        const colSpan = (span - 0.06) / cols;
        const rowYs = [-0.28, 0.02, 0.30];
        const rowHs = [0.22, 0.22, 0.16];

        for (let c = 0; c < cols; c++) {
          const offset = -span * 0.5 + 0.03 + colSpan * (c + 0.5);
          for (let r = 0; r < rowYs.length; r++) {
            const bin = new THREE.Mesh(
              faceAxis === 'x'
                ? new THREE.BoxGeometry(0.03, rowHs[r], colSpan - 0.035)
                : new THREE.BoxGeometry(colSpan - 0.035, rowHs[r], 0.03),
              trofastBinMat
            );
            const lip = new THREE.Mesh(
              faceAxis === 'x'
                ? new THREE.BoxGeometry(0.015, 0.018, colSpan - 0.08)
                : new THREE.BoxGeometry(colSpan - 0.08, 0.018, 0.015),
              trofastBinShadowMat
            );
            if (faceAxis === 'x') {
              bin.position.set(w * 0.5 + 0.002, rowYs[r], offset);
              lip.position.set(w * 0.5 + 0.016, rowYs[r] + rowHs[r] * 0.36, offset);
            } else {
              bin.position.set(offset, rowYs[r], d * 0.5 + 0.002);
              lip.position.set(offset, rowYs[r] + rowHs[r] * 0.36, d * 0.5 + 0.016);
            }
            g.add(bin, lip);
          }
        }
        return g;
      };

      // North-South Trofast Wing flush against West wall x = -6.07 (z = -2.94 .. -0.98)
      const nsLen = 1.96;
      const trofastNS = buildTrofastUnit(trofastD, nsLen, 5, 'x');
      enableSmartShadows(trofastNS);
      registry.addStaticBox({
        size: [trofastD, trofastH, nsLen],
        pos: [-5.85, trofastH * 0.5, -1.96],
        mesh: trofastNS,
        climbable: true,
        tag: 'dining_trofast_ns',
      });

      // East-West Corner Return Trofast Wing flush against z = -1.00 step-out wall (x = -6.94 .. -5.64)
      const ewLen = 1.30;
      const trofastEW = buildTrofastUnit(ewLen, trofastD, 3, 'z');
      enableSmartShadows(trofastEW);
      registry.addStaticBox({
        size: [ewLen, trofastH, trofastD],
        pos: [-6.29, trofastH * 0.5, -0.78],
        mesh: trofastEW,
        climbable: true,
        tag: 'dining_trofast_ew',
      });

      // Decorative Kids' Displays on Top of Trofast (y = 0.92): Pink/Red Miniature Dollhouse + Blue Brick Tower Bridge!
      const trofastTopGroup = new THREE.Group();

      // (1) Pink/Red Miniature Dollhouse on West Trofast corner (x = -6.62, z = -0.78)
      const dhGroup = new THREE.Group();
      dhGroup.position.set(-6.62, trofastH, -0.78);
      const dhWallMat = new THREE.MeshStandardMaterial({ color: 0xf4b6c2, roughness: 0.58 });
      const dhRoofMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62 });
      const dhWinMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.4 });
      const dhBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.28), dhWallMat);
      dhBody.position.y = 0.18;
      const dhRoofL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.21), dhRoofMat);
      dhRoofL.position.set(0, 0.43, -0.07);
      dhRoofL.rotation.x = -0.62;
      const dhRoofR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.21), dhRoofMat);
      dhRoofR.position.set(0, 0.43, 0.07);
      dhRoofR.rotation.x = 0.62;
      const dhGable = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.16, 4), dhWallMat);
      dhGable.rotation.y = Math.PI * 0.25;
      dhGable.scale.set(1.5, 1.0, 0.95);
      dhGable.position.y = 0.41;
      for (const [wx, wy] of [[-0.12, 0.26], [0.12, 0.26], [-0.12, 0.11]]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.015), dhWinMat);
        win.position.set(wx, wy, 0.142);
        dhGroup.add(win);
      }
      const dhDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.015), dhRoofMat);
      dhDoor.position.set(0.10, 0.07, 0.142);
      dhGroup.add(dhBody, dhRoofL, dhRoofR, dhGable, dhDoor);
      trofastTopGroup.add(dhGroup);

      // (2) Blue Brick Tower Bridge on North-South Trofast Wing (x = -5.84, z = -2.35, IMG_6020!)
      const tbGroup = new THREE.Group();
      tbGroup.position.set(-5.84, trofastH, -2.35);
      const tbStoneMat = new THREE.MeshStandardMaterial({ color: 0xd6c7a9, roughness: 0.55 });
      const tbBlueMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.36 });
      const tbRoadMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.68 });
      // Road deck spanning North-South
      const tbDeck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.72), tbRoadMat);
      tbDeck.position.y = 0.08;
      tbGroup.add(tbDeck);
      // Twin Gothic Towers
      for (const tz of [-0.18, 0.18]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.12), tbStoneMat);
        tower.position.set(0, 0.19, tz);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.11, 4), tbBlueMat);
        spire.rotation.y = Math.PI * 0.25;
        spire.position.set(0, 0.43, tz);
        tbGroup.add(tower, spire);
      }
      // Twin upper blue walkways & suspension cables
      for (const tx of [-0.04, 0.04]) {
        const walkway = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.032, 0.34), tbBlueMat);
        walkway.position.set(tx, 0.33, 0);
        const cableN = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.22), tbBlueMat);
        cableN.position.set(tx, 0.20, -0.28);
        cableN.rotation.x = 0.72;
        const cableS = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.22), tbBlueMat);
        cableS.position.set(tx, 0.20, 0.28);
        cableS.rotation.x = -0.72;
        tbGroup.add(walkway, cableN, cableS);
      }
      trofastTopGroup.add(tbGroup);

      // (3) Colorful toy boxes & craft crates between Dollhouse and Tower Bridge
      const boxColors = [0x1e3a8a, 0xdc2626, 0xf59e0b, 0x16a34a];
      const crateSpecs = [
        [-6.16, 0.08, -0.78, 0.26, 0.16, 0.22, 0],
        [-5.86, 0.09, -1.32, 0.24, 0.18, 0.28, 1],
        [-5.86, 0.07, -1.68, 0.22, 0.14, 0.24, 2],
        [-5.86, 0.07, -2.80, 0.22, 0.14, 0.18, 3],
      ];
      for (const [cx, cy, cz, cw, ch, cd, ci] of crateSpecs) {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(cw, ch, cd),
          new THREE.MeshStandardMaterial({ color: boxColors[ci], roughness: 0.62 })
        );
        crate.position.set(cx, trofastH + cy, cz);
        trofastTopGroup.add(crate);
      }

      enableSmartShadows(trofastTopGroup);
      scene.add(trofastTopGroup);

      // (4) Large Wall-Mounted Black Chalkboard with Chalk Drawings above Trofast (x = -6.055, z = -1.96, IMG_6020!)
      const chalkTex = createChalkboardArtTexture();
      const cbGroup = new THREE.Group();
      cbGroup.position.set(-6.055, 1.56, -1.96);
      cbGroup.rotation.y = Math.PI * 0.5;
      const cbFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 0.88, 0.022),
        anthraciteMat
      );
      const cbFace = new THREE.Mesh(
        new THREE.PlaneGeometry(1.50, 0.82),
        new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.82 })
      );
      cbFace.position.z = 0.012;
      cbGroup.add(cbFrame, cbFace);
      enableSmartShadows(cbGroup, false, true);
      scene.add(cbGroup);
    }

    // 2E. West French Window Cat Furniture: 2 Suction-Cup Wooden Cat Window Perches + Vertical Patterned Scratcher Tower (IMG_6020)
    {
      const birchPlyMat = new THREE.MeshStandardMaterial({ color: 0xdcc39b, roughness: 0.58 });
      const suctionMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.45 });
      const perchConfigs = [
        { y: 0.70, z: -0.25, tag: 'dining_cat_window_perch_1' },
        { y: 1.38, z: 0.52, tag: 'dining_cat_window_perch_2' },
      ];
      for (const pc of perchConfigs) {
        const perchGroup = new THREE.Group();
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.46), birchPlyMat);
        perchGroup.add(plank);
        // 2 wooden support brackets + suction cups flush against West glass (x = -7.25)
        for (const bz of [-0.15, 0.15]) {
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.018), birchPlyMat);
          bracket.position.set(-0.06, -0.06, bz);
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.018, 12), suctionMat);
          cup.rotation.z = Math.PI * 0.5;
          cup.position.set(-0.165, -0.04, bz);
          perchGroup.add(bracket, cup);
        }
        enableSmartShadows(perchGroup);
        registry.addStaticBox({
          size: [0.32, 0.03, 0.46],
          pos: [-7.08, pc.y, pc.z],
          mesh: perchGroup,
          climbable: true,
          tag: pc.tag,
        });
      }

      // Tall Vertical Patterned Cardboard Cat Scratcher Tower beside West French Window (x = -6.95, z = 0.52)
      const scratchTex = createScratcherPatternTexture();
      const scratcherGroup = new THREE.Group();
      const scratchTower = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.72, 0.28),
        new THREE.MeshStandardMaterial({ map: scratchTex, roughness: 0.88 })
      );
      const scratchCore = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.02, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xa6825b, roughness: 0.94 })
      );
      scratchCore.position.y = 0.355;
      scratcherGroup.add(scratchTower, scratchCore);
      enableSmartShadows(scratcherGroup);
      registry.addStaticBox({
        size: [0.24, 0.72, 0.28],
        pos: [-6.95, 0.36, 0.52],
        mesh: scratcherGroup,
        climbable: true,
        tag: 'dining_cat_scratcher_tower',
      });
    }

    spawnProps(registry, DINING_PROPS, { defaults: { category: 'living' } });
  }

  // ============================================================================
  // 3. LIVING ROOM (`Wohnen`, matching IMG_6011 & IMG_5821 reference photos!)
  //    - Distressed pale vintage rug on matte charcoal floor (no central coffee table!)
  //    - 3-piece oatmeal linen sofa set (South loveseat + West 3-seater + North ottoman)
  //    - 4 brass-bracket wooden bookshelves on West Sichtbeton wall
  //    - Dark walnut mid-century sideboard + 65" Split-Screen Craft TV + white Billy bookcase
  //    - Wall clock, 2 wood-post white-diffuser floor lamps, utility cart & cat furniture
  // ============================================================================

  const darkWalnutTex = createSwissOakTexture('#865b3d', '#54351f', [1, 2]);
  const darkWalnutMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: darkWalnutTex,
    roughness: 0.46,
    metalness: 0.05,
  });
  const brassBracketMat = new THREE.MeshStandardMaterial({
    color: 0xd4a84f,
    roughness: 0.28,
    metalness: 0.84,
  });
  const bookPalette = [
    0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed,
    0x0891b2, 0xea580c, 0xf8fafc, 0x1e293b, 0xbe123c,
  ];
  const bookMats = bookPalette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.58 })
  );

  // Helper to populate dense decorative row-of-books clusters on static shelves
  function addShelfBookRow(parent, { axis = 'z', start, end, fixedX = 0, yBase = 0, depth = 0.20, seed = 1 }) {
    let cursor = start;
    let idx = seed;
    while (cursor < end - 0.03) {
      const thick = 0.022 + ((idx * 13) % 5) * 0.005;
      const bh = 0.19 + ((idx * 17) % 6) * 0.012;
      const bd = depth * (0.86 + ((idx * 7) % 3) * 0.05);
      const bm = bookMats[idx % bookMats.length];
      const book = new THREE.Mesh(
        axis === 'z'
          ? new THREE.BoxGeometry(bd, bh, thick - 0.002)
          : new THREE.BoxGeometry(thick - 0.002, bh, bd),
        bm
      );
      if (axis === 'z') {
        book.position.set(fixedX, yBase + bh * 0.5, cursor + thick * 0.5);
      } else {
        book.position.set(cursor + thick * 0.5, yBase + bh * 0.5, fixedX);
      }
      parent.add(book);
      cursor += thick;
      idx++;
    }
  }

  // Helper for the signature wood-post floor lamp with wide rounded white diffuser shade & plywood base
  // Registered as a dynamic, fragile, interactive physics prop that can be bumped, swiped, or pushed over to fall & shatter!
  function addWoodPostFloorLamp({
    id,
    x,
    z,
    rotY = 0,
    withGussetBase = true,
    label = 'Toppled Living Room Floor Lamp!',
    breakLabel = 'Shattered Living Room Floor Lamp!',
    prompt = 'Topple Floor Lamp!',
    tipDir = [-1, 0],
  }) {
    const comY = 0.56;
    const shadeLocalY = 1.48 - comY;
    const lampGroup = new THREE.Group();
    const shapes = [];

    if (withGussetBase) {
      // Flat birch-plywood rectangular base + upright side gussets with black bolts (IMG_5821)
      const plyMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.62 });
      const baseBoard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.022, 0.34), plyMat);
      baseBoard.position.set(0, 0.011 - comY, 0.03);
      lampGroup.add(baseBoard);
      for (const gx of [-0.11, 0.11]) {
        const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.16), plyMat);
        gusset.position.set(gx, 0.095 - comY, -0.02);
        lampGroup.add(gusset);
      }
      shapes.push(
        {
          shape: new CANNON.Box(new CANNON.Vec3(0.18, 0.011, 0.17)),
          offset: [0, 0.011 - comY, 0.03],
        },
        {
          shape: new CANNON.Box(new CANNON.Vec3(0.12, 0.08, 0.08)),
          offset: [0, 0.095 - comY, -0.02],
        }
      );
    } else {
      const roundBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.16, 0.022, 18),
        anthraciteMat
      );
      roundBase.position.y = 0.011 - comY;
      lampGroup.add(roundBase);
      shapes.push({
        shape: new CANNON.Cylinder(0.15, 0.16, 0.022, 12),
        offset: [0, 0.011 - comY, 0],
      });
    }

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.02, 1.44, 12),
      oakMat
    );
    post.position.y = 0.73 - comY;
    lampGroup.add(post);
    shapes.push({
      shape: new CANNON.Cylinder(0.022, 0.024, 1.42, 8),
      offset: [0, 0.73 - comY, 0],
    });

    // Wide rounded-pill white glowing diffuser shade oriented broadside (+Z local)
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xfbfaf6,
      emissive: 0xfff5e0,
      emissiveIntensity: 0.92,
      roughness: 0.32,
    });
    const shade = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.24, 10, 16), shadeMat);
    shade.rotation.z = Math.PI * 0.5;
    shade.scale.set(1.0, 1.0, 0.68);
    shade.position.y = shadeLocalY;
    shade.userData.noShadow = true;
    lampGroup.add(shade);

    // Broken state: exposed darkened bulb socket + jagged diffuser remnants (shown on shatter)
    const brokenShadeGroup = new THREE.Group();
    brokenShadeGroup.position.y = shadeLocalY;
    brokenShadeGroup.visible = false;

    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.028, 0.07, 10),
      anthraciteMat
    );
    socket.position.y = -0.055;
    brokenShadeGroup.add(socket);

    const deadBulbMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.34,
      metalness: 0.28,
    });
    const deadBulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), deadBulbMat);
    deadBulb.position.y = 0.0;
    brokenShadeGroup.add(deadBulb);

    const crackedRimMat = new THREE.MeshStandardMaterial({
      color: 0xe8e4dc,
      roughness: 0.42,
    });
    const shardSpecs = [
      { pos: [-0.075, -0.04, 0.03], rot: [0.35, 0.4, 0.55], scale: [1.3, 0.7, 0.8] },
      { pos: [0.068, -0.035, -0.025], rot: [-0.4, -0.6, -0.45], scale: [1.1, 0.65, 0.9] },
      { pos: [0.015, -0.06, 0.042], rot: [0.6, 0.2, -0.25], scale: [0.95, 0.55, 0.7] },
    ];
    for (const s of shardSpecs) {
      const chunk = new THREE.Mesh(new THREE.TetrahedronGeometry(0.055, 0), crackedRimMat);
      chunk.position.set(s.pos[0], s.pos[1], s.pos[2]);
      chunk.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      chunk.scale.set(s.scale[0], s.scale[1], s.scale[2]);
      brokenShadeGroup.add(chunk);
    }
    lampGroup.add(brokenShadeGroup);

    shapes.push({
      shape: new CANNON.Box(new CANNON.Vec3(0.24, 0.115, 0.085)),
      offset: [0, shadeLocalY, 0],
    });

    enableSmartShadows(lampGroup);

    const lampRec = registry.addDynamicProp({
      id,
      mesh: lampGroup,
      shapes,
      mass: 1.65,
      pos: [x, comY, z],
      rot: [0, rotY, 0],
      material: registry.materials.wood,
      linearDamping: 0.12,
      angularDamping: 0.16,
      scoreValue: 165,
      label,
      category: 'living',
      soundMaterial: 'glass',
      fragile: true,
      breakBonus: 95,
      breakLabel,
      breakEffect: null,
      breakColor: 0xfbfaf6,
      toppleAngleDeg: 38,
      fallDropThreshold: 0.28,
      onBreak: (rec) => {
        shade.visible = false;
        shadeMat.emissiveIntensity = 0.0;
        brokenShadeGroup.visible = true;

        _tmpVec.set(0, shadeLocalY, 0).applyQuaternion(rec.mesh.quaternion).add(rec.mesh.position);
        const shadePos = { x: _tmpVec.x, y: _tmpVec.y, z: _tmpVec.z };
        registry.events.emit('prop:broken', {
          propId: rec.id,
          kind: 'lamp_shatter',
          worldPos: shadePos,
          color: 0xfbfaf6,
        });
        registry.events.emit('impact:sound', {
          material: 'glass',
          intensity: 0.92,
          worldPos: shadePos,
        });
      },
      onUpdate: (_dt, elapsed, rec) => {
        if (rec.broken || elapsed <= 0.8) return;
        _tmpVec.set(0, 1, 0).applyQuaternion(rec.mesh.quaternion);
        const upDot = _tmpVec.dot(rec.initUp);
        if (upDot < 0.38) {
          _tmpVec.set(0, shadeLocalY, 0).applyQuaternion(rec.mesh.quaternion).add(rec.mesh.position);
          if (_tmpVec.y < 0.92) {
            registry.triggerPropChaos(rec.id);
          }
        }
      },
    });

    registry.registerInteractable({
      id: `topple_${id}`,
      type: 'lamp',
      getWorldPos: (target = new THREE.Vector3()) =>
        target.set(
          lampRec.body.position.x,
          Math.min(lampRec.body.position.y, 0.45),
          lampRec.body.position.z
        ),
      radius: 1.25,
      prompt,
      canInteract: () => {
        if (lampRec.broken || lampRec.scoredFall) return false;
        _tmpVec.set(0, 1, 0).applyQuaternion(lampRec.mesh.quaternion);
        return _tmpVec.dot(lampRec.initUp) > 0.78;
      },
      onInteract: (catInfo) => {
        const body = lampRec.body;
        body.wakeUp();

        const tipLen = Math.hypot(tipDir[0], tipDir[1]) || 1;
        const tx = tipDir[0] / tipLen;
        const tz = tipDir[1] / tipLen;
        let dx = tx;
        let dz = tz;

        if (catInfo?.pos) {
          const awayX = body.position.x - catInfo.pos.x;
          const awayZ = body.position.z - catInfo.pos.z;
          const awayLen = Math.hypot(awayX, awayZ);
          if (awayLen > 0.05) {
            const ax = awayX / awayLen;
            const az = awayZ / awayLen;
            const alongTip = ax * tx + az * tz;
            if (alongTip >= 0.35) {
              // Pushing away from cat already points into open room
              dx = ax * 0.65 + tx * 0.35;
              dz = az * 0.65 + tz * 0.35;
            } else {
              // Cat is on the room side — pull/topple outward along tipDir with slight lateral angle
              const latX = ax - alongTip * tx;
              const latZ = az - alongTip * tz;
              dx = tx + latX * 0.35;
              dz = tz + latZ * 0.35;
            }
          }
        }
        const len = Math.hypot(dx, dz) || 1;
        dx /= len;
        dz /= len;

        body.applyImpulse(
          new CANNON.Vec3(dx * 3.6, 0.75, dz * 3.6),
          new CANNON.Vec3(0, 0.65, 0)
        );
        body.angularVelocity.x += dz * 4.6;
        body.angularVelocity.z += -dx * 4.6;

        registry.events.emit('impact:sound', {
          material: 'wood',
          intensity: 0.65,
          worldPos: { x: body.position.x, y: body.position.y, z: body.position.z },
        });
      },
    });

    registry.registerReset(() => {
      shade.visible = true;
      shadeMat.emissiveIntensity = 0.92;
      brokenShadeGroup.visible = false;
    });

    return lampRec;
  }

  // 3A. Distressed Pale Vintage Living-Room Rug (open center, y = 0.006)
  {
    const rugMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.95, 2.22),
      new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    rugMesh.rotation.x = -Math.PI * 0.5;
    rugMesh.position.set(-5.16, 0.006, 2.18);
    rugMesh.receiveShadow = true;
    scene.add(rugMesh);
  }

  // 3B. 3-Piece Light Oatmeal Linen Sofa Set + SW Corner Side Table (IMG_6011)
  {
    const sofaLegGeo = new THREE.CylinderGeometry(0.018, 0.013, 0.12, 8);
    const addSofaLegs = (grp, hw, hd) => {
      for (const [sx, sz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
        const leg = new THREE.Mesh(sofaLegGeo, darkWalnutMat);
        leg.position.set(sx, -0.16, sz);
        grp.add(leg);
      }
    };

    // (1) West 3-Seater Sofa backed against the Sichtbeton wall (x = -6.70, z = 1.98)
    const westSeatGroup = new THREE.Group();
    const westDeck = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.20, 1.74), boucleMat);
    westDeck.position.y = -0.02;
    for (let k = 0; k < 2; k++) {
      const cush = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.80), boucleMat);
      cush.position.set(0.02, 0.15, -0.41 + k * 0.82);
      westSeatGroup.add(cush);
    }
    for (const az of [-0.82, 0.82]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.14), boucleMat);
      arm.position.set(0, 0.20, az);
      westSeatGroup.add(arm);
    }
    addSofaLegs(westSeatGroup, 0.36, 0.80);
    enableSmartShadows(westSeatGroup);
    registry.addStaticBox({
      size: [0.84, 0.44, 1.74],
      pos: [-6.70, 0.22, 1.98],
      mesh: westSeatGroup,
      climbable: true,
      tag: 'living_sofa_west',
    });

    const westBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 1.74), boucleMat);
    enableSmartShadows(westBack);
    registry.addStaticBox({
      size: [0.18, 0.36, 1.74],
      pos: [-7.03, 0.62, 1.98],
      mesh: westBack,
      climbable: true,
      tag: 'living_sofa_west_back',
    });

    // (2) South 2-Seater Loveseat in front of the fixed West patio glass (x = -5.74, z = 3.16)
    // Ends at x = -4.86 so the open patio slider [-4.55, -2.55] stays 100% unobstructed!
    const southSeatGroup = new THREE.Group();
    const southDeck = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.20, 0.82), boucleMat);
    southDeck.position.y = -0.02;
    for (let k = 0; k < 2; k++) {
      const cush = new THREE.Mesh(new THREE.BoxGeometry(0.69, 0.14, 0.76), boucleMat);
      cush.position.set(-0.355 + k * 0.71, 0.15, -0.02);
      southSeatGroup.add(cush);
    }
    // Patterned & striped throw cushions (IMG_6011)
    const pillowCream = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xf3eee3, roughness: 0.85 })
    );
    pillowCream.position.set(-0.46, 0.32, 0.16);
    pillowCream.rotation.x = 0.22;
    const pillowNavy = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.82 })
    );
    pillowNavy.position.set(0.48, 0.25, -0.08);
    southSeatGroup.add(southDeck, pillowCream, pillowNavy);
    addSofaLegs(southSeatGroup, 0.66, 0.35);
    enableSmartShadows(southSeatGroup);

    registry.addStaticBox({
      size: [1.44, 0.44, 0.82],
      pos: [-5.74, 0.22, 3.16],
      mesh: southSeatGroup,
      climbable: true,
      tag: 'living_sofa_south',
    });

    // South Loveseat Backrest (topY = 0.80) + East & West Armrests (topY = 0.62; East holds remote!)
    const southBack = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.36, 0.18), boucleMat);
    enableSmartShadows(southBack);
    registry.addStaticBox({
      size: [1.76, 0.36, 0.18],
      pos: [-5.74, 0.62, 3.48],
      mesh: southBack,
      climbable: true,
      tag: 'living_sofa_south_back',
    });

    for (const [ax, tag] of [[-6.54, 'living_sofa_south_arm_w'], [-4.94, 'living_sofa_south_arm_e']]) {
      const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.50, 0.82), boucleMat);
      armMesh.position.y = 0.06;
      enableSmartShadows(armMesh);
      registry.addStaticBox({
        size: [0.16, 0.62, 0.82],
        pos: [ax, 0.31, 3.16],
        mesh: armMesh,
        climbable: true,
        tag,
      });
    }

    // (3) North Cozy Chaise / Ottoman Bench with Folded Throw Blanket (IMG_6011 foreground)
    const ottGroup = new THREE.Group();
    const ottBody = new THREE.Mesh(
      new THREE.BoxGeometry(NORTH_OTTOMAN.w, 0.28, NORTH_OTTOMAN.d),
      boucleMat
    );
    ottBody.position.y = 0.07;
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.07, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xcbc2b8, roughness: 0.9 })
    );
    blanket.position.set(0.32, 0.23, 0.02);
    blanket.rotation.y = 0.18;
    ottGroup.add(ottBody, blanket);
    addSofaLegs(ottGroup, NORTH_OTTOMAN.w * 0.5 - 0.08, NORTH_OTTOMAN.d * 0.5 - 0.08);
    enableSmartShadows(ottGroup);

    registry.addStaticBox({
      size: [NORTH_OTTOMAN.w, NORTH_OTTOMAN.topY, NORTH_OTTOMAN.d],
      pos: [NORTH_OTTOMAN.x, NORTH_OTTOMAN.topY * 0.5, NORTH_OTTOMAN.z],
      mesh: ottGroup,
      climbable: true,
      tag: 'living_north_ottoman',
    });

    // (4) Small Round Dark-Glass Corner Side Table between the two sofas (IMG_6011)
    const stGroup = new THREE.Group();
    const stTop = new THREE.Mesh(
      new THREE.CylinderGeometry(SW_SIDE_TBL.r, SW_SIDE_TBL.r, 0.022, 18),
      new THREE.MeshStandardMaterial({ color: 0x263832, roughness: 0.24, metalness: 0.25 })
    );
    stTop.position.y = SW_SIDE_TBL.topY * 0.5 - 0.011;
    const stStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, SW_SIDE_TBL.topY - 0.04, 10),
      anthraciteMat
    );
    const stFoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.14, 0.016, 16),
      anthraciteMat
    );
    stFoot.position.y = -SW_SIDE_TBL.topY * 0.5 + 0.008;
    stGroup.add(stTop, stStem, stFoot);
    enableSmartShadows(stGroup);

    registry.addStaticBox({
      size: [SW_SIDE_TBL.r * 2, SW_SIDE_TBL.topY, SW_SIDE_TBL.r * 2],
      pos: [SW_SIDE_TBL.x, SW_SIDE_TBL.topY * 0.5, SW_SIDE_TBL.z],
      mesh: stGroup,
      climbable: true,
      tag: 'living_sw_side_table',
    });
  }

  // 3C. 4 Wide Wall-Mounted Wooden Bookshelves on Brass Brackets (West Sichtbeton Wall, IMG_6011)
  {
    const shelfHeights = [1.08, 1.44, 1.80, 2.16];
    const shelfLen = 1.86;
    const shelfD = 0.26;
    const shelfX = -7.11;
    const shelfZ = 2.06;

    const booksDecorGroup = new THREE.Group();
    for (let s = 0; s < shelfHeights.length; s++) {
      const topY = shelfHeights[s];
      const shGroup = new THREE.Group();
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(shelfD, 0.028, shelfLen),
        darkWalnutMat
      );
      shGroup.add(plank);

      for (const bz of [-0.68, 0, 0.68]) {
        const vArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.018), brassBracketMat);
        vArm.position.set(-shelfD * 0.5 + 0.012, -0.09, bz);
        const hArm = new THREE.Mesh(new THREE.BoxGeometry(shelfD - 0.03, 0.014, 0.018), brassBracketMat);
        hArm.position.set(-0.01, -0.02, bz);
        shGroup.add(vArm, hArm);
      }

      enableSmartShadows(shGroup);
      registry.addStaticBox({
        size: [shelfD, 0.028, shelfLen],
        pos: [shelfX, topY - 0.014, shelfZ],
        mesh: shGroup,
        climbable: true,
        tag: `living_wall_bookshelf_${s + 1}`,
      });

      // Populate rows of colorful books on shelves 1..3 (leaving z < 1.62 on shelf 1 free for blue birdhouse!)
      if (s < 3) {
        addShelfBookRow(booksDecorGroup, {
          axis: 'z',
          start: s === 0 ? 1.64 : 1.18,
          end: 2.94,
          fixedX: shelfX - 0.01,
          yBase: topY,
          depth: 0.19,
          seed: s * 19 + 3,
        });
      } else {
        // Short cluster of tall art binders at the South end of top shelf (leaving piggy bank & game box clear!)
        addShelfBookRow(booksDecorGroup, {
          axis: 'z',
          start: 2.58,
          end: 2.94,
          fixedX: shelfX - 0.01,
          yBase: topY,
          depth: 0.20,
          seed: 71,
        });
      }
    }
    enableSmartShadows(booksDecorGroup);
    scene.add(booksDecorGroup);
  }

  // 3D. East TV Wall (IMG_5821: Dark Walnut Mid-Century Sideboard + 65" Split-Screen Craft TV,
  //     Tall White Billy Bookcase, Wall Clock, 2 Wood-Post Floor Lamps, Utility Cart & Cat Condo)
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
      new THREE.BoxGeometry(mcW, 0.38, mcD),
      darkWalnutMat
    );
    cabinet.position.y = 0.09;
    mcGroup.add(cabinet);

    // Left & right vertical-grain walnut cabinet doors + 3 center drawer fronts (IMG_5821)
    for (const dz of [-0.49, 0.49]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.34, 0.46), darkWalnutMat);
      door.position.set(-mcW * 0.5 - 0.006, 0.09, dz);
      mcGroup.add(door);
    }
    for (let dr = 0; dr < 3; dr++) {
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.105, 0.46), darkWalnutMat);
      drawer.position.set(-mcW * 0.5 - 0.006, -0.025 + dr * 0.115, 0);
      mcGroup.add(drawer);
    }
    // Small brass door pull knobs
    for (const kz of [-0.66, 0.66]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), brassBracketMat);
      knob.position.set(-mcW * 0.5 - 0.018, 0.09, kz);
      mcGroup.add(knob);
    }

    for (const [lx, lz] of [
      [-0.18, -0.66],
      [0.18, -0.66],
      [-0.18, 0.66],
      [0.18, 0.66],
    ]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.011, 0.18, 10),
        anthraciteMat
      );
      leg.position.set(lx, -0.19, lz);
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

    // 65" Widescreen Split-Screen Craft Smart TV (`flat_tv`, dynamic heavy/tippable prop, scoreValue: 260)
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
      emissiveIntensity: 0.78,
      roughness: 0.22,
    });
    tvStandbyLedMat = new THREE.MeshStandardMaterial({
      color: 0x22ee66,
      emissive: 0x22ee66,
      emissiveIntensity: 1.5,
    });

    const tvGroup = new THREE.Group();
    const standBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.022, 0.50),
      anthraciteMat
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
        shape: new CANNON.Box(new CANNON.Vec3(0.13, 0.015, 0.25)),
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
      pos: [-2.22, mcTopY + 0.46, mcZ],
      material: registry.materials.plastic,
      linearDamping: 0.22,
      angularDamping: 0.28,
      scoreValue: 260,
      label: 'Toppled 65" Split-Screen Craft TV!',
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
        tvScreenMat.emissiveIntensity = tvPowered ? 0.78 : 0.14;
        tvStandbyLedMat.color.setHex(tvPowered ? 0x22ee66 : 0xef4444);
        tvStandbyLedMat.emissive.setHex(tvPowered ? 0x22ee66 : 0xef4444);
        tvStandbyLedMat.emissiveIntensity = tvPowered ? 1.5 : 0.5;
        if (tvCanvasCtx && tvScreenTex) {
          drawBirdDocFrame(tvCanvasCtx, lastTvDrawTime > 0 ? lastTvDrawTime : 0, tvPowered, tvBroken);
          tvScreenTex.needsUpdate = true;
        }
      },
    });

    // Tall White 5-Shelf Billy Bookcase to the right (South) of the TV (IMG_5821)
    {
      const bcW = 0.32;
      const bcH = 1.98;
      const bcD = 0.66;
      const bcX = -2.18;
      const bcZ = 3.38;
      const billyWhite = new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.44 });

      const bcGroup = new THREE.Group();
      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.02, bcH, bcD), billyWhite);
      backPanel.position.x = bcW * 0.5 - 0.01;
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(bcW, bcH, 0.024), billyWhite);
      sideL.position.z = -bcD * 0.5 + 0.012;
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(bcW, bcH, 0.024), billyWhite);
      sideR.position.z = bcD * 0.5 - 0.012;
      bcGroup.add(backPanel, sideL, sideR);

      const shelfYs = [-bcH * 0.5 + 0.06, -0.56, -0.18, 0.20, 0.58, bcH * 0.5 - 0.012];
      for (let s = 0; s < shelfYs.length; s++) {
        const sy = shelfYs[s];
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(bcW - 0.01, 0.022, bcD - 0.04), billyWhite);
        shelf.position.y = sy;
        bcGroup.add(shelf);
        if (s < shelfYs.length - 1) {
          addShelfBookRow(bcGroup, {
            axis: 'z',
            start: -bcD * 0.5 + 0.04,
            end: bcD * 0.5 - 0.04,
            fixedX: -0.02,
            yBase: sy + 0.011,
            depth: 0.22,
            seed: s * 11 + 5,
          });
        }
      }
      enableSmartShadows(bcGroup);
      registry.addStaticBox({
        size: [bcW, bcH, bcD],
        pos: [bcX, bcH * 0.5, bcZ],
        mesh: bcGroup,
        climbable: true,
        tag: 'living_white_bookcase',
      });
    }

    // Round Black-Rimmed Wall Clock high on East white wall (IMG_5821)
    {
      const clkGroup = new THREE.Group();
      clkGroup.position.set(-2.012, 2.12, 1.18);
      clkGroup.rotation.y = -Math.PI * 0.5;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.012, 10, 28), anthraciteMat);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.16, 26), ceramicWhiteMat);
      face.position.z = 0.002;
      const handH = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.085, 0.004), anthraciteMat);
      handH.position.set(-0.025, 0.018, 0.008);
      handH.rotation.z = 0.95;
      const handM = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.125, 0.004), anthraciteMat);
      handM.position.set(0.032, -0.022, 0.01);
      handM.rotation.z = -2.15;
      clkGroup.add(rim, face, handH, handM);
      scene.add(clkGroup);
    }

    // 2 Signature Wood-Post Floor Lamps with Wide White Diffuser Shades (IMG_5821 & IMG_6011)
    addWoodPostFloorLamp({
      id: 'living_floor_lamp_tv',
      x: -2.30,
      z: 1.14, // Clear of utility cart (z <= 0.92) and media console (z >= 1.54)
      rotY: -Math.PI * 0.5,
      withGussetBase: true,
      label: 'Toppled Living Room Floor Lamp!',
      breakLabel: 'Shattered Living Room Floor Lamp!',
      prompt: 'Topple Floor Lamp!',
      tipDir: [-1, 0],
    });
    addWoodPostFloorLamp({
      id: 'living_floor_lamp_corner',
      x: -6.90,
      z: 3.62, // SW corner by patio glass & bookshelves
      rotY: Math.PI,
      withGussetBase: false,
      label: 'Toppled Corner Floor Lamp!',
      breakLabel: 'Shattered Corner Floor Lamp!',
      prompt: 'Topple Corner Lamp!',
      tipDir: [0.98, 0.16],
    });

    // Small White 2-Tier Rolling Utility Cart at North end of TV wall (IMG_5821 & IMG_6019 bottom-right!)
    // Topped with a Nintendo Switch in its dock (Neon Red & Blue Joy-Cons!) + blue-LED wall intercom above it
    {
      const cartGroup = new THREE.Group();
      const whiteWireMat = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.42 });
      for (const ty of [0.10, 0.48]) {
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.045, 0.38), whiteWireMat);
        tray.position.y = ty - 0.28;
        cartGroup.add(tray);
      }
      for (const [px, pz] of [[-0.13, -0.17], [0.13, -0.17], [-0.13, 0.17], [0.13, 0.17]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.56, 8), whiteWireMat);
        cartGroup.add(post);
        post.position.set(px, 0, pz);
      }

      // Nintendo Switch in matte-black dock with vibrant Red & Blue Joy-Cons (local y = +0.28 -> world y = 0.56!)
      const switchGroup = new THREE.Group();
      switchGroup.position.set(0.0, 0.28, 0.0);
      switchGroup.rotation.y = Math.PI * 0.5;
      const dockMat = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.38, metalness: 0.15 });
      const dockBox = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.102, 0.052), dockMat);
      dockBox.position.y = 0.051;
      const tabletScreen = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.098, 0.016), glassApplianceMat);
      tabletScreen.position.y = 0.058;
      const joyRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.102, 0.022),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.36 })
      );
      joyRed.position.set(-0.102, 0.056, 0);
      const joyBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.102, 0.022),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.36 })
      );
      joyBlue.position.set(0.102, 0.056, 0);
      switchGroup.add(dockBox, tabletScreen, joyRed, joyBlue);
      cartGroup.add(switchGroup);

      enableSmartShadows(cartGroup);
      registry.addStaticBox({
        size: [0.32, 0.56, 0.40],
        pos: [-2.22, 0.28, 0.72],
        mesh: cartGroup,
        climbable: true,
        tag: 'living_utility_cart',
      });

      // White Wall Intercom with Glowing Blue Bottom LED strip right above utility cart (IMG_6019 right wall!)
      const intercomGroup = new THREE.Group();
      intercomGroup.position.set(-2.005, 1.36, 0.84);
      intercomGroup.rotation.y = -Math.PI * 0.5;
      const icBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.175, 0.022),
        new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.35 })
      );
      const icScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.064, 0.052),
        glassApplianceMat
      );
      icScreen.position.set(0, 0.035, 0.012);
      const icBlueLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.012, 0.008),
        new THREE.MeshStandardMaterial({
          color: 0x60a5fa,
          emissive: 0x3b82f6,
          emissiveIntensity: 2.2,
          roughness: 0.2,
        })
      );
      icBlueLed.position.set(0, -0.082, 0.008);
      icBlueLed.userData.noShadow = true;
      intercomGroup.add(icBody, icScreen, icBlueLed);
      scene.add(intercomGroup);
    }

    // Plush Beige 2-Story Cat Condo Cube in SE patio corner (IMG_5821 bottom-right, slider kept clear!)
    {
      const plushMat = new THREE.MeshStandardMaterial({ color: 0xd8cec0, roughness: 0.92 });
      const sisalMat = new THREE.MeshStandardMaterial({ color: 0xb99c6b, roughness: 0.95 });
      const condoGroup = new THREE.Group();
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.58, 0.34), plushMat);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.10, 16), anthraciteMat);
      hole.rotation.y = -Math.PI * 0.5;
      hole.position.set(-0.172, 0.08, 0);
      const sisalPost = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.28, 12), sisalMat);
      sisalPost.position.set(0, 0.43, 0);
      const topPerch = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), plushMat);
      topPerch.position.set(0, 0.58, 0);
      condoGroup.add(cube, hole, sisalPost, topPerch);
      enableSmartShadows(condoGroup);

      registry.addStaticBox({
        size: [0.34, 0.60, 0.34],
        pos: [-2.22, 0.30, 3.90],
        mesh: condoGroup,
        climbable: true,
        tag: 'living_cat_condo',
      });
    }

    // Spawn all 19 data-driven Living Room props!
    spawnProps(registry, LIVING_PROPS, { defaults: { category: 'living' } });
  }

  // ============================================================================
  // 4. CENTRAL CORRIDOR — `L 0.09 Entrée` (x: -2.0 .. 5.35, z: -0.74 .. 0.74, IMG_6019!)
  //    Central walking lane z = -0.32 .. +0.32 & all FLAT_DOORS kept 100% unobstructed!
  // ============================================================================
  {
    const hallWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.44 });
    const hallBinMat = new THREE.MeshStandardMaterial({ color: 0xeae8e1, roughness: 0.38 });

    // 4A. North-West Matte-Black Built-In Wardrobe Doors (x = -1.94 .. -0.24, z = -0.728, clear of badWc door!)
    //     Covered with magnetic kids' school schedules, sunflower chart, fridge magnets & clip-on markers (IMG_6019!)
    {
      const wardW = 1.70;
      const wardH = 2.64;
      const wardGroup = new THREE.Group();
      wardGroup.position.set(-1.09, wardH * 0.5, -0.728);

      const wardBacking = new THREE.Mesh(
        new THREE.BoxGeometry(wardW, wardH, 0.018),
        matteBlackCabinetMat
      );
      wardGroup.add(wardBacking);

      // Slim vertical dark matte handles along lower door sections (IMG_6019 left foreground)
      for (const hx of [-0.52, 0.05, 0.62]) {
        const handle = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, 0.74, 0.022),
          anthraciteMat
        );
        handle.position.set(hx, -0.56, 0.016);
        wardGroup.add(handle);
      }

      // Magnetic board CanvasTexture with Stundenplan, sunflower chart, food icons, markers & magnets
      const magBoardTex = createHallwayMagnetBoardTexture();
      const magPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.62, 1.76),
        new THREE.MeshStandardMaterial({
          map: magBoardTex,
          roughness: 0.58,
          metalness: 0.05,
        })
      );
      magPanel.position.set(0, 0.14, 0.011);
      wardGroup.add(magPanel);

      enableSmartShadows(wardGroup, false, true);
      scene.add(wardGroup);
    }

    // 4B. Black-Framed Tall Wall Mirror on North Wall (x = 1.45, z = -0.725, between badWc & zimmer01, IMG_6019!)
    {
      const mirrorGroup = new THREE.Group();
      mirrorGroup.position.set(1.45, 1.28, -0.725);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 1.68, 0.026),
        anthraciteMat
      );
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.49, 1.61),
        new THREE.MeshStandardMaterial({ color: 0xc9dbe8, roughness: 0.08, metalness: 0.82 })
      );
      glass.position.z = 0.014;
      mirrorGroup.add(frame, glass);
      enableSmartShadows(mirrorGroup, false, true);
      scene.add(mirrorGroup);
    }

    // 4C. Slim Entryway Console Table along North wall (x = 3.58, z = -0.51, topY = 0.78)
    //     Clear of zimmer01 door (maxX = 2.93) and organizer rack (minX = 4.22)!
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

    // 4D. Compact White Multi-Tier Entryway Organizer Rack with White Bins near Entrance Door (x = 4.55, z = -0.51, IMG_6019!)
    {
      const orgW = 0.66;
      const orgH = 1.06;
      const orgD = 0.28;
      const orgGroup = new THREE.Group();

      for (const [px, pz] of [[-0.31, -0.12], [0.31, -0.12], [-0.31, 0.12], [0.31, 0.12]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, orgH, 8), hallWhiteMat);
        post.position.set(px, 0, pz);
        orgGroup.add(post);
      }
      for (const sy of [-0.42, -0.10, 0.20, 0.48]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(orgW - 0.02, 0.02, orgD - 0.02), hallWhiteMat);
        shelf.position.y = sy;
        orgGroup.add(shelf);
      }
      // White pull-out storage bins on upper tiers + grey woven hamper on bottom tier
      for (const by of [0.02, 0.32]) {
        const bin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.19, 0.24), hallBinMat);
        bin.position.y = by;
        orgGroup.add(bin);
      }
      const lowerHamper = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.28, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x7a8086, roughness: 0.78 })
      );
      lowerHamper.position.y = -0.27;
      orgGroup.add(lowerHamper);

      enableSmartShadows(orgGroup);
      registry.addStaticBox({
        size: [orgW, orgH, orgD],
        pos: [4.55, orgH * 0.5, -0.51],
        mesh: orgGroup,
        climbable: true,
        tag: 'entree_organizer_rack',
      });
    }

    // 4E. South Side Tall White Hallway Shelving Unit packed with White Storage Boxes & Black Ring Binder on top (IMG_6019!)
    //     Sits cleanly on solid South wall stretch x = -1.74 .. -0.42 (clear of zimmer02 door x = -0.20..+0.70!),
    //     depth 0.28m at z = +0.59 so central walking lane z = -0.32 .. +0.32 stays 100% unobstructed!
    {
      const shW = 1.32;
      const shH = 1.98;
      const shD = 0.28;
      const shGroup = new THREE.Group();

      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(shW, shH, 0.018), hallWhiteMat);
      backPanel.position.z = shD * 0.5 - 0.009;
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.024, shH, shD), hallWhiteMat);
      sideL.position.x = -shW * 0.5 + 0.012;
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.024, shH, shD), hallWhiteMat);
      sideR.position.x = shW * 0.5 - 0.012;
      const midDiv = new THREE.Mesh(new THREE.BoxGeometry(0.02, shH - 0.04, shD - 0.02), hallWhiteMat);
      shGroup.add(backPanel, sideL, sideR, midDiv);

      const shelfYs = [-0.94, -0.56, -0.18, 0.20, 0.58, shH * 0.5 - 0.012];
      for (let s = 0; s < shelfYs.length; s++) {
        const sy = shelfYs[s];
        const plank = new THREE.Mesh(new THREE.BoxGeometry(shW - 0.04, 0.022, shD - 0.02), hallWhiteMat);
        plank.position.y = sy;
        shGroup.add(plank);

        // Populate shelves with crisp white storage boxes & colorful kids' items
        if (s < shelfYs.length - 1) {
          for (const bx of [-0.33, 0.33]) {
            if (s === 3 || s === 4 || s === 0) {
              const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.28, 0.22), hallBinMat);
              box.position.set(bx, sy + 0.15, -0.01);
              shGroup.add(box);
            } else {
              addShelfBookRow(shGroup, {
                axis: 'x',
                start: bx - 0.26,
                end: bx + 0.26,
                fixedX: -0.01,
                yBase: sy + 0.011,
                depth: 0.20,
                seed: s * 13 + (bx > 0 ? 7 : 2),
              });
            }
          }
        }
      }

      // Iconic Black Ring Binder & Cream Storage Box on top of the tall white shelving unit (IMG_6019 top-right!)
      const ringBinder = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.068, 0.25),
        anthraciteMat
      );
      ringBinder.position.set(-0.34, shH * 0.5 + 0.034, -0.005);
      const binderLabel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, 0.036),
        ceramicWhiteMat
      );
      binderLabel.rotation.y = Math.PI;
      binderLabel.position.set(-0.38, shH * 0.5 + 0.034, -0.132);
      const binderHole = new THREE.Mesh(
        new THREE.TorusGeometry(0.012, 0.003, 6, 12),
        chromeMat
      );
      binderHole.position.set(-0.24, shH * 0.5 + 0.034, -0.132);

      const topStorageBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.18, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: 0.58 })
      );
      topStorageBox.position.set(0.24, shH * 0.5 + 0.09, 0);
      shGroup.add(ringBinder, binderLabel, binderHole, topStorageBox);

      enableSmartShadows(shGroup);
      registry.addStaticBox({
        size: [shW, shH, shD],
        pos: [-1.08, shH * 0.5, 0.59],
        mesh: shGroup,
        climbable: true,
        tag: 'entree_south_shelving',
      });
    }

    // 4F. 3 Hanging Oversized Clear-Glass Edison Teardrop Pendant Bulbs down Hallway Ceiling (IMG_6019!)
    //     x = -0.6, 1.5, 3.6, z = 0.0, y = 2.68 -> 2.18, warm amber filaments, ZERO PointLight, ZERO MeshPhysicalMaterial!
    {
      const pendantGroup = new THREE.Group();
      const cordMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.65 });
      const brassSockMat = new THREE.MeshStandardMaterial({
        color: 0xc98a4b,
        roughness: 0.26,
        metalness: 0.84,
      });
      const clearBulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff0d4,
        roughness: 0.12,
        metalness: 0.10,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      const filamentMat = new THREE.MeshStandardMaterial({
        color: 0xffe8a3,
        emissive: 0xffa62b,
        emissiveIntensity: 2.6,
        roughness: 0.18,
      });

      for (const px of [-0.6, 1.5, 3.6]) {
        const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.03, 12), cordMat);
        rose.position.set(px, 2.665, 0);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.30, 8), cordMat);
        cord.position.set(px, 2.51, 0);
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.056, 12), brassSockMat);
        socket.position.set(px, 2.34, 0);

        const glassEnvelope = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), clearBulbMat);
        glassEnvelope.scale.set(0.78, 1.30, 0.78);
        glassEnvelope.position.set(px, 2.21, 0);
        glassEnvelope.userData.noShadow = true;

        const filament = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.11, 8), filamentMat);
        filament.position.set(px, 2.22, 0);
        filament.userData.noShadow = true;

        pendantGroup.add(rose, cord, socket, filament, glassEnvelope);
      }

      enableSmartShadows(pendantGroup, false, false);
      scene.add(pendantGroup);
    }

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
