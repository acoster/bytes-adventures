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

export const ZONES = {
  desk: { x: -2.2, z: -4.55, topY: 0.76 },
  deskWing: { x: -3.9, z: -3.2, topY: 0.76 },
  serverRack: { x: 2.0, z: -4.75 },
  stairs: { x: 5.5, z: -2.2 },
  makerBench: { x: -6.2, z: 1.3, topY: 0.82 },
  toolChest: { x: -2.8, z: 4.75 },
  miniFridge: { x: 4.1, z: 4.75, topY: 0.92 },
  storageSouth: { x: 1.5, z: 4.85 },
  storageEast: { x: 6.35, z: 2.3 },
};

export const BASEMENT_OBJECTIVES = [
  {
    id: 'shelf_cascade',
    title: 'Shelf Avalanche',
    description: 'Knock 8 items off storage shelves or benches',
    target: 8,
    category: 'shelf_fall',
  },
  {
    id: 'cable_menace',
    title: 'Unplug Everything',
    description: 'Yank out 4 power or network cables',
    target: 4,
    category: 'cable',
  },
  {
    id: 'lava_topple',
    title: 'Groovy Meltdown',
    description: 'Topple 2 glowing lava lamps',
    target: 2,
    category: 'lava_lamp',
  },
  {
    id: 'printer_sabotage',
    title: 'Spaghetti Monster',
    description: 'Sabotage a live 3D print or knock 3 filament spools',
    target: 3,
    category: 'printer',
  },
  {
    id: 'tool_heist',
    title: 'Red Tool Chest Raid',
    description: 'Pull open drawers & spill tools from the red chest',
    target: 3,
    category: 'tool_chest',
  },
  {
    id: 'desk_havoc',
    title: 'Work-From-Home Ruined',
    description: 'Spill coffee, scatter keycaps, or wreck desk gear',
    target: 5,
    category: 'desk',
  },
];

export const FLAT_OBJECTIVES = [
  {
    id: 'kitchen_disaster',
    title: "Chef's Kiss of Chaos",
    description: 'Knock 6 mugs, plates, spices, or pans off the Kitchen Island & counters',
    target: 6,
    category: 'kitchen',
  },
  {
    id: 'living_havoc',
    title: 'Terrazzo Tornado',
    description: 'Wreck 6 Living, Dining, or Entrée items',
    target: 6,
    category: 'living',
  },
  {
    id: 'bathroom_raid',
    title: 'Tub & Toilet Paper Raid',
    description: 'Spill 4 toiletries or TP rolls in Bad/WC, Dusche/WC & Abstellraum',
    target: 4,
    category: 'bathroom',
  },
  {
    id: 'bedroom_sweep',
    title: 'Parquet Room Rampage',
    description: 'Knock 6 items off desks, beds & shelves in Zimmer 01–04',
    target: 6,
    category: 'bedroom',
  },
  {
    id: 'flat_cables',
    title: 'Smart Flat Unplugged',
    description: 'Yank out 4 TV, espresso, lamp, or office cables',
    target: 4,
    category: 'cable',
  },
  {
    id: 'garden_patio',
    title: 'Sitzplatz & Garden Menace',
    description: 'Wreck 5 flowerpots, patio glasses, or garden items outside',
    target: 5,
    category: 'garden',
  },
];

/**
 * Per-level configuration. Object key order = order in the level picker and
 * the in-game "Level ⇄" cycle. Each id needs a matching definition in
 * src/levels/index.js (world builders).
 */
export const LEVELS = {
  flat: {
    id: 'flat',
    name: 'Ground-Floor Flat & Garden',
    shortName: 'Flat & Garden',
    badge: 'NEW · BLUEPRINT',
    badgeHighlight: true,
    pickerDescription: 'Kitchen Island, 4 Oak Parquet Rooms, 2 Baths, Sitzplatz & Grassy Lawn',
    description:
      'Explore the sunny ground-floor Swiss flat (Wohnung 1): open-plan Terrazzo Kitchen Island & Living Room, 4 Oak Parquet rooms, 2 Bathrooms, Utility room, and step outside onto the Sitzplatz & Grassy Garden!',
    gameOverTitle: "TIME'S UP! FLAT WRECKED",
    gameOverSubtitle: 'Keys are jingling at the front door. Here is the official damage report:',
    bounds: {
      minX: -9.8,
      maxX: 8.2,
      minZ: -6.2,
      maxZ: 10.4,
      minY: 0.32,
      maxY: 2.48,
    },
    skyColor: 0x9ad0f5,
    fogColor: 0xcfe9fb,
    fogDensity: 0.0055,
    exposure: 0.94,
    byteStart: [-4.75, 0.35, 1.95],
    orangeStart: [-3.85, 0.35, 2.15],
    menuOrbitCenter: [-4.55, 0.66, 2.22],
    menuOrbitRadius: 3.15,
    menuOrbitHeight: 1.66,
    objectives: FLAT_OBJECTIVES,
  },
  basement: {
    id: 'basement',
    name: 'Basement Workshop',
    shortName: 'Basement',
    badge: 'CLASSIC',
    badgeHighlight: false,
    pickerDescription: '3D Printers, Blinking Servers, Red Tool Chest, Storage Racks & Lava Lamps',
    description:
      'Sneak into the underground nerd-cave packed with live 3D printers, blinking server racks, groovy lava lamps, tall storage shelves, cables, and a glossy red mechanic’s tool chest.',
    gameOverTitle: "TIME'S UP! BASEMENT WRECKED",
    gameOverSubtitle: 'The footsteps are coming down the wooden stairs. Here is the official damage report:',
    bounds: {
      minX: -6.65,
      maxX: 6.65,
      minZ: -5.15,
      maxZ: 5.15,
      minY: 0.35,
      maxY: 3.3,
    },
    skyColor: 0x161920,
    fogColor: 0x161920,
    fogDensity: 0.018,
    exposure: 0.92,
    byteStart: [-0.8, 0.35, 0.8],
    orangeStart: [0.8, 0.35, 0.8],
    menuOrbitCenter: [0.0, 0.52, -0.35],
    menuOrbitRadius: 4.9,
    menuOrbitHeight: 2.05,
    objectives: BASEMENT_OBJECTIVES,
  },
};

export const LEVEL_ORDER = Object.keys(LEVELS);
export const DEFAULT_LEVEL_ID = LEVEL_ORDER[0];
