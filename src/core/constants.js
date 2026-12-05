export const ROOM = {
  width: 14.0,
  depth: 11.0,
  height: 3.6,
  halfW: 7.0,
  halfD: 5.5,
  wallThickness: 0.3,
};

export const COLLISION_GROUPS = {
  WORLD: 1 << 0,
  PROP: 1 << 1,
  CAT: 1 << 2,
  DEBRIS: 1 << 3,
};

export const CAT_SPECS = {
  byte: {
    id: 'byte',
    name: 'Byte',
    breed: 'Russian Blue',
    tagline: 'Agile Shelf-Stalker & Cable Menace',
    coatPrimary: 0x969a9f,
    coatSecondary: 0x83878d,
    coatBelly: 0xacafb5,
    eyeColor: 0x9ed670,
    noseColor: 0x3b3e44,
    innerEarColor: 0xab9a9e,
    collarColor: 0x568a5a,
    collarClaspColor: 0xc2e83a,
    mass: 4.2,
    moveSpeed: 5.8,
    sprintSpeed: 8.6,
    jumpImpulse: 6.7,
    swipeForce: 6.8,
    scale: [0.95, 1.0, 1.02],
    meowBaseHz: 620,
    startPos: [-0.8, 0.35, 0.8],
  },
  orange: {
    id: 'orange',
    name: 'Orange',
    breed: 'Orange Tabby',
    tagline: 'One Shared Braincell, Maximum Knockback',
    coatPrimary: 0xe67e22,
    coatSecondary: 0xb84b0b,
    coatBelly: 0xf7dfc2,
    eyeColor: 0xf5b935,
    noseColor: 0xe07a7a,
    innerEarColor: 0xf2a7a0,
    mass: 6.0,
    moveSpeed: 5.1,
    sprintSpeed: 7.8,
    jumpImpulse: 6.0,
    swipeForce: 9.4,
    scale: [1.14, 1.04, 1.08],
    meowBaseHz: 430,
    startPos: [0.8, 0.35, 0.8],
  },
};

/**
 * Runtime level registry populated at startup by `registerJsonLevel()` in
 * `src/levels/index.js` from `src/levels/maps/*.json`.
 * `LEVEL_ORDER` tracks registration order (used by the level picker & Level ⇄ cycle).
 */
export const LEVELS = {};
export const LEVEL_ORDER = [];
export const DEFAULT_LEVEL_ID = 'flat';
