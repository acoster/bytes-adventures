import { buildLevelCables, resolveAnchorFromSources } from '../shared/CableEngine.js';

const BRAID_CHARCOAL = ['#1b1f27', '#323b4c'];
const BRAID_CRIMSON = ['#211a20', '#991b1b'];
const BRAID_CYAN = ['#16232b', '#0e7490'];
const BRAID_COPPER = ['#241d17', '#b45309'];
const BRAID_LINEN = ['#575046', '#9c9283'];

const FLAT_STRIPS = [
  // Living Room Media Strip & Zimmer 02 Gaming/Study Desk North/South Strips
  { pos: [-2.35, 0.04, 1.45], rotY: Math.PI * 0.5, feedTarget: [-2.005, 0.22, 1.24] },
  { pos: [-1.55, 0.04, 4.98], rotY: Math.PI * 0.5, feedTarget: [-1.815, 0.22, 4.78] },
  { pos: [-1.55, 0.04, 5.42], rotY: Math.PI * 0.5, feedTarget: [-1.815, 0.22, 5.68] },
];

const FLAT_OUTLETS = [
  // Baseboard feeder outlets flush on Living East (-2.00) & Zimmer 02 West (-1.82) walls
  { pos: [-2.002, 0.22, 1.24], rotY: -Math.PI * 0.5 },
  { pos: [-1.818, 0.22, 4.78], rotY: Math.PI * 0.5 },
  { pos: [-1.818, 0.22, 5.68], rotY: Math.PI * 0.5 },
  // Kitchen Countertop Power Pillar (`Steckdosensäule`, facing +X)
  { pos: [-5.86, 1.02, -4.95], rotY: Math.PI * 0.5, isCounterPillar: true },
  // Kitchen North Backsplash Outlet (flush on quartz backsplash, facing +Z)
  { pos: [-4.45, 1.02, -5.66], rotY: 0 },
  // Zimmer 01 Master Bedroom North Floor-Pedestal Outlet (facing +Z)
  { pos: [3.95, 0.28, -5.66], rotY: 0, isFloorPedestal: true },
];

const FLAT_CABLES = [
  {
    deviceId: 'flat_tv',
    friendlyName: '65" Split-Screen TV',
    chaosLabel: 'Unplugged 65" Split-Screen Craft TV! Instant Ragequit!',
    socketPos: [-2.35, 0.046, 1.45],
    unpluggedPos: [-2.82, 0.025, 1.52],
    floorMidOffset: [-0.14, 0, 0.14],
    fallbackAnchor: [-2.25, 0.76, 1.90],
    restSurfaceY: 0.018,
    socketType: 'strip',
    collarColor: 0x38bdf8,
    braidColors: BRAID_CHARCOAL,
    interactRadius: 1.2,
    maxTensionDist: 1.15,
    maxDropDist: 0.55,
    isDynamic: true,
  },
  {
    deviceId: 'flat_espresso',
    friendlyName: 'Espresso Machine',
    chaosLabel: 'Unplugged Swiss Espresso Machine! Morning Ruined!',
    socketPos: [-5.85, 1.02, -4.95],
    unpluggedPos: [-5.5, 0.922, -4.84],
    floorMidOffset: [0.08, 0, 0.08],
    fallbackAnchor: [-5.74, 0.96, -5.16],
    restSurfaceY: 0.916,
    socketType: 'west_pillar',
    collarColor: 0xef4444,
    braidColors: BRAID_CRIMSON,
    interactRadius: 1.2,
    maxTensionDist: 1.15,
    maxDropDist: 0.55,
    isDynamic: true,
  },
  {
    deviceId: 'flat_toaster',
    friendlyName: 'Retro Toaster',
    chaosLabel: 'Yanked Kitchen Toaster Cord! Cold Bread Forever!',
    socketPos: [-4.45, 1.02, -5.65],
    unpluggedPos: [-4.48, 0.922, -5.18],
    floorMidOffset: [-0.08, 0, 0.06],
    fallbackAnchor: [-4.34, 0.95, -5.44],
    restSurfaceY: 0.916,
    socketType: 'north_wall',
    collarColor: 0xf97316,
    braidColors: BRAID_COPPER,
    interactRadius: 1.2,
    maxTensionDist: 1.15,
    maxDropDist: 0.55,
    isDynamic: true,
  },
  {
    deviceId: 'flat_bed_lamp',
    friendlyName: 'Master Bedside Lamp',
    chaosLabel: 'Unplugged Master Bedroom Lamp! Lights Out!',
    socketPos: [3.95, 0.28, -5.65],
    unpluggedPos: [3.98, 0.025, -5.16],
    floorMidOffset: [0.12, 0, 0.14],
    fallbackAnchor: [4.76, 0.58, -4.86],
    restSurfaceY: 0.018,
    socketType: 'north_wall',
    collarColor: 0xfacc15,
    braidColors: BRAID_LINEN,
    interactRadius: 1.2,
    maxTensionDist: 1.15,
    maxDropDist: 0.55,
    isDynamic: true,
  },
  {
    deviceId: 'flat_office_pc',
    friendlyName: 'Zimmer 02 Gaming PC',
    chaosLabel: 'Yanked Zimmer 02 Gaming PC Cord! Unsaved Game Lost!',
    socketPos: [-1.55, 0.046, 5.12],
    unpluggedPos: [-1.02, 0.025, 5.10],
    floorMidOffset: [0.16, 0, 0.04],
    fallbackAnchor: [-1.28, 0.09, 4.98],
    restSurfaceY: 0.018,
    socketType: 'strip',
    collarColor: 0xef4444,
    braidColors: BRAID_CRIMSON,
    interactRadius: 1.2,
    maxTensionDist: 1.15,
    maxDropDist: 0.55,
    isDynamic: true,
  },
  {
    deviceId: 'flat_office_monitors',
    friendlyName: 'Dual Gaming Monitors',
    chaosLabel: 'Unplugged Zimmer 02 Dual Monitors! Instant Blackout!',
    socketPos: [-1.55, 0.046, 5.42],
    unpluggedPos: [-1.04, 0.025, 5.48],
    floorMidOffset: [0.15, 0, 0.08],
    fallbackAnchor: [-1.60, 0.84, 5.04],
    restSurfaceY: 0.018,
    socketType: 'strip',
    collarColor: 0x38bdf8,
    braidColors: BRAID_CHARCOAL,
    interactRadius: 1.2,
    maxTensionDist: 1.15,
    maxDropDist: 0.55,
    isDynamic: true,
  },
  {
    deviceId: 'flat_router',
    friendlyName: 'Fiber Wi-Fi Router',
    chaosLabel: 'Killed Flat Fiber Wi-Fi Router! Smart Home Offline!',
    socketPos: [-1.55, 0.046, 4.86],
    unpluggedPos: [-1.04, 0.025, 4.80],
    floorMidOffset: [0.15, 0, -0.08],
    fallbackAnchor: [-1.23, 0.79, 4.86],
    restSurfaceY: 0.018,
    socketType: 'strip',
    collarColor: 0x06b6d4,
    braidColors: BRAID_CYAN,
    interactRadius: 1.2,
    maxTensionDist: 1.15,
    maxDropDist: 0.55,
    isDynamic: true,
  },
];

export function buildFlatCableSystem(registry, anchorSources = {}) {
  const getDevicePlugPos = (deviceId) =>
    resolveAnchorFromSources(anchorSources, deviceId);

  return buildLevelCables(registry, {
    standard: 'type_j',
    strips: FLAT_STRIPS,
    outlets: FLAT_OUTLETS,
    cables: FLAT_CABLES,
    getDevicePlugPos,
  });
}
