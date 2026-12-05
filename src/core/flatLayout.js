/**
 * Centimeter-accurate coordinate map derived from the Swiss architectural
 * ground-floor blueprint ("Wohnung 1", FB ±0.00, Decke: Sichtbeton).
 *
 * Coordinate convention:
 *   -X = West (Left of blueprint)    +X = East (Right of blueprint)
 *   -Z = North (Top of blueprint)    +Z = South (Bottom / Garden & Sitzplatz)
 *    Y = 0.00m finished floor (FB ±0.00), ceiling soffit at Y = 2.68m
 */
export const FLAT_WALL_H = 2.68;
export const FLAT_EXT_T = 0.24;
export const FLAT_INT_T = 0.15;

export const FLAT_ROOMS = {
  // L 0.01 Wohnen / Essen / Küche (47.6 m², Terrazzofino)
  kitchen: {
    id: 'L0.01_kitchen',
    label: 'Küche (L 0.01)',
    minX: -6.07,
    maxX: -2.0,
    minZ: -5.8,
    maxZ: -1.0,
    floor: 'terrazzo',
  },
  livingDining: {
    id: 'L0.01_living',
    label: 'Wohnen / Essen (L 0.01)',
    minX: -7.25,
    maxX: -2.0,
    minZ: -1.0,
    maxZ: 3.97,
    floor: 'terrazzo',
  },
  // L 0.10 Sitzplatz (33.6 m², Covered Outdoor Patio)
  sitzplatz: {
    id: 'L0.10_sitzplatz',
    label: 'Sitzplatz (L 0.10)',
    minX: -7.4,
    maxX: -1.84,
    minZ: 3.97,
    maxZ: 7.73,
    floor: 'pavers',
  },
  // L 0.09 Entrée (12.5 m², Terrazzofino central corridor)
  entree: {
    id: 'L0.09_entree',
    label: 'Entrée (L 0.09)',
    minX: -2.0,
    maxX: 5.35,
    minZ: -0.74,
    maxZ: 0.74,
    floor: 'terrazzo',
  },
  // L 0.02 Abstellraum (4.1 m², Platten)
  abstellraum: {
    id: 'L0.02_abstellraum',
    label: 'Abstellraum (L 0.02)',
    minX: -1.92,
    maxX: -0.31,
    minZ: -5.8,
    maxZ: -3.29,
    floor: 'tile',
  },
  // L 0.03 Dusche / WC (4.9 m², Platten, en-suite to Zimmer 01)
  duscheWc: {
    id: 'L0.03_dusche_wc',
    label: 'Dusche / WC (L 0.03)',
    minX: -0.16,
    maxX: 1.79,
    minZ: -5.8,
    maxZ: -3.29,
    floor: 'tile',
  },
  // L 0.08 Bad / WC (5.7 m², Platten, bathtub + WC + vanity)
  badWc: {
    id: 'L0.08_bad_wc',
    label: 'Bad / WC (L 0.08)',
    minX: -1.92,
    maxX: 1.07,
    minZ: -3.14,
    maxZ: -1.42,
    floor: 'tile',
  },
  // L 0.04 Zimmer 01 (19.6 m², Parkett Master Bedroom, North-East)
  zimmer01: {
    id: 'L0.04_zimmer_01',
    label: 'Zimmer 01 (L 0.04)',
    minX: 1.94,
    maxX: 5.35,
    minZ: -5.8,
    maxZ: -0.74,
    floor: 'parquet',
  },
  // L 0.05 Zimmer 02 (14.6 m², Parkett Home Office, South-West of right wing)
  zimmer02: {
    id: 'L0.05_zimmer_02',
    label: 'Zimmer 02 (L 0.05)',
    minX: -1.82,
    maxX: 0.885,
    minZ: 0.89,
    maxZ: 6.12,
    floor: 'parquet',
  },
  // L 0.06 Zimmer 03 (15.1 m², Parkett Hobby & Play Room, South-Center)
  zimmer03: {
    id: 'L0.06_zimmer_03',
    label: 'Zimmer 03 (L 0.06)',
    minX: 1.035,
    maxX: 3.84,
    minZ: 0.89,
    maxZ: 6.12,
    floor: 'parquet',
  },
  // L 0.07 Zimmer 04 (14.0 m², Parkett L-shaped Lounge Room, South-East)
  // Entry neck (z: 0.89..2.74) runs x: 3.99..5.35; main room (z: 2.74..6.12) widens to x: 3.99..6.935
  zimmer04Neck: {
    id: 'L0.07_zimmer_04_neck',
    minX: 3.99,
    maxX: 5.35,
    minZ: 0.89,
    maxZ: 2.74,
    floor: 'parquet',
  },
  zimmer04Main: {
    id: 'L0.07_zimmer_04_main',
    label: 'Zimmer 04 (L 0.07)',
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
 * Every interior door opening is 0.90m wide x 2.18m tall (or full raumhoch 2.50m).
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
  // Apartment Main Entrance Door EI30 (East end of Entrée, x = 5.35, z = 0.0, closed!)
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
  // Living Room West Side Window
  { id: 'win_living_west', x: -7.25, z: 2.45, width: 1.8, sillY: 0.45, topY: 2.32, axis: 'z' },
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
