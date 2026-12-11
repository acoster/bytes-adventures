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

/**
 * Runtime character registry populated at startup by `registerCharacter()` in
 * `src/characters/index.js` from `src/characters/descriptors/*.json`.
 * `CAT_ORDER` tracks registration order (used by the character picker, HUD roster, & Tab cycle).
 */
export const CAT_SPECS = {};
export const CAT_ORDER = [];
export const DEFAULT_CAT_ID = 'byte';

/**
 * Runtime level registry populated at startup by `registerJsonLevel()` in
 * `src/levels/index.js` from `src/levels/maps/*.json`.
 * `LEVEL_ORDER` tracks registration order (used by the level picker & Level ⇄ cycle).
 */
export const LEVELS = {};
export const LEVEL_ORDER = [];
export const DEFAULT_LEVEL_ID = 'flat';
