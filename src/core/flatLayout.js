/**
 * Coordinate map for the Family Flat level.
 *
 * Coordinate convention (compass names are in-game directions only):
 *   -X = "West"     +X = "East"
 *   -Z = "North"    +Z = "South" (garden & Sitzplatz side)
 *    Y = 0.00m floor, ceiling at Y = 2.68m
 */
export const FLAT_WALL_H = 2.68;
export const FLAT_EXT_T = 0.24;
export const FLAT_INT_T = 0.15;

export const FLAT_ROOMS = {
  // Wohnen / Essen / Küche (open-plan living, dining & kitchen)
  kitchen: {
    id: 'kitchen',
    label: 'Küche',
    minX: -6.07,
    maxX: -2.0,
    minZ: -5.8,
    maxZ: -1.0,
    floor: 'terrazzo',
  },
  livingDining: {
    id: 'living',
    label: 'Wohnen / Essen',
    minX: -7.25,
    maxX: -2.0,
    minZ: -1.0,
    maxZ: 3.97,
    floor: 'terrazzo',
  },
  // Sitzplatz (covered outdoor patio)
  sitzplatz: {
    id: 'sitzplatz',
    label: 'Sitzplatz',
    minX: -7.4,
    maxX: -1.84,
    minZ: 3.97,
    maxZ: 7.73,
    floor: 'pavers',
  },
  // Entrée (central corridor)
  entree: {
    id: 'entree',
    label: 'Entrée',
    minX: -2.0,
    maxX: 5.35,
    minZ: -0.74,
    maxZ: 0.74,
    floor: 'terrazzo',
  },
  // Abstellraum (storage & laundry)
  abstellraum: {
    id: 'abstellraum',
    label: 'Abstellraum',
    minX: -1.92,
    maxX: -0.31,
    minZ: -5.8,
    maxZ: -3.29,
    floor: 'tile',
  },
  // Dusche / WC (shower room off Zimmer 01)
  duscheWc: {
    id: 'dusche_wc',
    label: 'Dusche / WC',
    minX: -0.16,
    maxX: 1.79,
    minZ: -5.8,
    maxZ: -3.29,
    floor: 'tile',
  },
  // Bad / WC (bathtub + WC + vanity)
  badWc: {
    id: 'bad_wc',
    label: 'Bad / WC',
    minX: -1.92,
    maxX: 1.07,
    minZ: -3.14,
    maxZ: -1.42,
    floor: 'tile',
  },
  // Zimmer 01 (bedroom)
  zimmer01: {
    id: 'zimmer_01',
    label: 'Zimmer 01',
    minX: 1.94,
    maxX: 5.35,
    minZ: -5.8,
    maxZ: -0.74,
    floor: 'parquet',
  },
  // Zimmer 02 (bedroom)
  zimmer02: {
    id: 'zimmer_02',
    label: 'Zimmer 02',
    minX: -1.82,
    maxX: 0.885,
    minZ: 0.89,
    maxZ: 6.12,
    floor: 'parquet',
  },
  // Zimmer 03 (bedroom)
  zimmer03: {
    id: 'zimmer_03',
    label: 'Zimmer 03',
    minX: 1.035,
    maxX: 3.84,
    minZ: 0.89,
    maxZ: 6.12,
    floor: 'parquet',
  },
  // Zimmer 04 (L-shaped lounge)
  // Entry neck (z: 0.89..2.74) runs x: 3.99..5.35; main room (z: 2.74..6.12) widens to x: 3.99..6.935
  zimmer04Neck: {
    id: 'zimmer_04_neck',
    minX: 3.99,
    maxX: 5.35,
    minZ: 0.89,
    maxZ: 2.74,
    floor: 'parquet',
  },
  zimmer04Main: {
    id: 'zimmer_04_main',
    label: 'Zimmer 04',
    minX: 3.99,
    maxX: 6.935,
    minZ: 2.74,
    maxZ: 6.12,
    floor: 'parquet',
  },
  // Playable Enclosed Sunny Grassy Garden surrounding the flat
  gardenPlayable: {
    minX: -9.8,
    maxX: 8.2,
    minZ: -7.2,
    maxZ: 10.4,
  },
};

/**
 * Shared doorway centers so neither shell walls nor room furniture block any passage!
 * Every interior door opening is 0.90m wide x 2.18m tall (or full height 2.50m).
 */
export const FLAT_DOORS = {
  // Sliding glass opening between Wohnen (z = 3.97) and Sitzplatz: open gap x in [-4.55, -2.55]
  patioSliderOpen: { x: -3.55, z: 3.97, width: 2.0 },
  // Abstellraum door on West wall (x = -1.92) into Kitchen at z = -4.05
  abstellraum: { x: -1.92, z: -4.05, width: 0.86, axis: 'z' },
  // Bad / WC door on South wall (z = -1.42 / corridor z = -0.74) at x = 0.25
  badWc: { x: 0.25, z: -1.08, width: 0.88, axis: 'x' },
  // En-suite Dusche / WC door on East wall (x = 1.865) into Zimmer 01 at z = -4.35
  duscheWc: { x: 1.865, z: -4.35, width: 0.84, axis: 'z' },
  // Zimmer 01 door from Entrée (z = -0.74) at x = 2.48
  zimmer01: { x: 2.48, z: -0.74, width: 0.9, axis: 'x' },
  // Zimmer 02 door from Entrée (z = 0.815) at x = 0.25
  zimmer02: { x: 0.25, z: 0.815, width: 0.9, axis: 'x' },
  // Zimmer 03 door from Entrée (z = 0.815) at x = 2.15
  zimmer03: { x: 2.15, z: 0.815, width: 0.9, axis: 'x' },
  // Zimmer 04 door from Entrée (z = 0.815) at x = 4.65
  zimmer04: { x: 4.65, z: 0.815, width: 0.9, axis: 'x' },
  // Front door (East end of Entrée, x = 5.35, z = 0.0, closed!)
  mainEntrance: { x: 5.35, z: 0.0, width: 1.02, axis: 'z', closed: true },
};

/**
 * Exterior glass windows looking out onto the grassy garden (transparent glass panes + mullions).
 */
export const FLAT_WINDOWS = [
  // Kitchen West Window (2.01m wide)
  { id: 'win_kitchen_west', x: -6.07, z: -4.35, width: 2.01, sillY: 0.92, topY: 2.28, axis: 'z' },
  // Dining West Double French Window (1.90m wide, floor-to-ceiling glass, closed glass panes)
  { id: 'win_dining_west', x: -7.25, z: 0.15, width: 1.9, sillY: 0.08, topY: 2.32, axis: 'z' },
  // Dusche / WC North Window (0.95m wide)
  { id: 'win_dusche_north', x: 0.65, z: -5.8, width: 0.95, sillY: 1.15, topY: 2.32, axis: 'x' },
  // Zimmer 01 North Double French Window (2.00m wide)
  { id: 'win_z01_north', x: 3.35, z: -5.8, width: 2.0, sillY: 0.12, topY: 2.32, axis: 'x' },
  // Zimmer 02 South Double French Garden Window (2.00m wide)
  { id: 'win_z02_south', x: -0.42, z: 6.12, width: 2.0, sillY: 0.08, topY: 2.32, axis: 'x' },
  // Zimmer 03 South Double French Garden Window (2.00m wide)
  { id: 'win_z03_south', x: 2.44, z: 6.12, width: 2.0, sillY: 0.08, topY: 2.32, axis: 'x' },
  // Zimmer 04 South Double French Garden Window (2.00m wide)
  { id: 'win_z04_south', x: 5.38, z: 6.12, width: 2.0, sillY: 0.08, topY: 2.32, axis: 'x' },
];
