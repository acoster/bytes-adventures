import { buildLevelCables, resolveAnchorFromSources } from './shared/CableEngine.js';

const BRAID_DARK = ['#1b1f27', '#2f3746'];
const BRAID_CRIMSON = ['#1e1b22', '#991b1b'];
const BRAID_CYAN = ['#16232b', '#0e7490'];
const BRAID_AMBER = ['#241e18', '#b45309'];
const BRAID_INDUSTRIAL = ['#1f2328', '#ca8a04'];

const BASEMENT_STRIPS = [
  { pos: [-1.35, 0.04, -4.35], rotY: 0, feedTarget: [-0.95, 0.24, -5.33] },
  { pos: [1.35, 0.04, -4.65], rotY: 0, feedTarget: [1.75, 0.24, -5.33] },
  { pos: [-5.55, 0.04, 1.15], rotY: Math.PI * 0.5, feedTarget: [-6.82, 0.24, 1.55] },
];

const BASEMENT_OUTLETS = [
  // South wall active duplex outlets (facing -Z into room)
  { pos: [-1.25, 0.32, 5.33], rotY: Math.PI },
  { pos: [3.55, 0.32, 5.33], rotY: Math.PI },
  // North wall baseboard feeder duplex outlets (facing +Z into room)
  { pos: [-0.95, 0.24, -5.33], rotY: 0 },
  { pos: [1.75, 0.24, -5.33], rotY: 0 },
];

const BASEMENT_CABLES = [
  {
    deviceId: 'lava_lamp_1',
    friendlyName: 'Desk Lava Lamp',
    chaosLabel: 'Unplugged Desk Lava Lamp! Groovy Vibe Ruined!',
    socketPos: [-1.46, 0.046, -4.35],
    unpluggedPos: [-1.76, 0.025, -3.86],
    floorMidOffset: [-0.18, 0, 0.22],
    fallbackAnchor: [-3.75, 0.79, -4.34],
    socketType: 'strip',
    collarColor: 0xff5522,
    braidColors: BRAID_AMBER,
    interactRadius: 1.15,
    isDynamic: true,
  },
  {
    deviceId: 'monitor_cluster',
    friendlyName: 'Dual Monitors',
    chaosLabel: 'Unplugged Widescreen Monitors! Instant Blackout!',
    socketPos: [-1.35, 0.046, -4.35],
    unpluggedPos: [-1.42, 0.025, -3.76],
    floorMidOffset: [0.0, 0, 0.16],
    fallbackAnchor: [-2.35, 0.84, -4.82],
    socketType: 'strip',
    collarColor: 0x38bdf8,
    braidColors: BRAID_DARK,
    interactRadius: 1.15,
    isDynamic: false,
  },
  {
    deviceId: 'pc_rig',
    friendlyName: 'Gaming PC',
    chaosLabel: 'Yanked Gaming Rig Power Cord! Unsaved Work Gone!',
    socketPos: [-1.24, 0.046, -4.35],
    unpluggedPos: [-0.98, 0.025, -3.82],
    floorMidOffset: [0.16, 0, 0.18],
    fallbackAnchor: [-0.88, 0.88, -4.78],
    socketType: 'strip',
    collarColor: 0xef4444,
    braidColors: BRAID_CRIMSON,
    interactRadius: 1.15,
    isDynamic: true,
  },
  {
    deviceId: 'wifi_router',
    friendlyName: 'Wi-Fi Router',
    chaosLabel: 'Killed Basement Wi-Fi! Whole House Offline!',
    socketPos: [1.29, 0.046, -4.65],
    unpluggedPos: [1.02, 0.025, -4.12],
    floorMidOffset: [-0.15, 0, 0.18],
    fallbackAnchor: [1.85, 1.87, -4.82],
    socketType: 'strip',
    collarColor: 0x06b6d4,
    braidColors: BRAID_CYAN,
    interactRadius: 1.15,
    isDynamic: true,
  },
  {
    deviceId: 'server_rack',
    friendlyName: 'Homelab Server Rack',
    chaosLabel: 'Pulled Homelab Server Cord! Uptime Reset to 0!',
    socketPos: [1.41, 0.046, -4.65],
    unpluggedPos: [1.48, 0.025, -4.06],
    floorMidOffset: [0.14, 0, 0.15],
    fallbackAnchor: [2.0, 0.35, -4.95],
    socketType: 'strip',
    collarColor: 0xeab308,
    braidColors: BRAID_INDUSTRIAL,
    interactRadius: 1.15,
    isDynamic: false,
  },
  {
    deviceId: 'printer_cartesian',
    friendlyName: 'Cartesian 3D Printer',
    chaosLabel: 'Unplugged 3D Printer Mid-Layer! Print Doomed!',
    socketPos: [-5.55, 0.046, 1.07],
    unpluggedPos: [-5.02, 0.025, 0.84],
    floorMidOffset: [0.18, 0, -0.14],
    fallbackAnchor: [-6.18, 0.88, 0.05],
    socketType: 'strip',
    collarColor: 0xf97316,
    braidColors: BRAID_AMBER,
    interactRadius: 1.15,
    isDynamic: false,
  },
  {
    deviceId: 'printer_corexy',
    friendlyName: 'CoreXY 3D Printer',
    chaosLabel: 'Cut CoreXY Printer Power! Chamber Blackout!',
    socketPos: [-5.55, 0.046, 1.23],
    unpluggedPos: [-5.0, 0.025, 1.48],
    floorMidOffset: [0.18, 0, 0.14],
    fallbackAnchor: [-6.18, 0.88, 2.35],
    socketType: 'strip',
    collarColor: 0x10b981,
    braidColors: BRAID_DARK,
    interactRadius: 1.15,
    isDynamic: false,
  },
  {
    deviceId: 'lava_lamp_2',
    friendlyName: 'Shop Cart Lava Lamp',
    chaosLabel: 'Yanked Cyan Lava Lamp From Wall Outlet!',
    socketPos: [-1.25, 0.352, 5.315],
    unpluggedPos: [-1.26, 0.025, 4.82],
    floorMidOffset: [0.08, 0, -0.12],
    fallbackAnchor: [-1.65, 0.93, 4.84],
    socketType: 'south_wall',
    collarColor: 0x10e8b5,
    braidColors: BRAID_CYAN,
    interactRadius: 1.15,
    isDynamic: true,
  },
  {
    deviceId: 'lava_lamp_3',
    friendlyName: 'Mini-Fridge Lava Lamp',
    chaosLabel: 'Unplugged Fridge Lava Lamp! Solar Glow Extinguished!',
    socketPos: [3.55, 0.352, 5.315],
    unpluggedPos: [3.54, 0.025, 4.82],
    floorMidOffset: [-0.08, 0, -0.12],
    fallbackAnchor: [4.15, 0.97, 4.74],
    socketType: 'south_wall',
    collarColor: 0xffaa00,
    braidColors: BRAID_AMBER,
    interactRadius: 1.15,
    isDynamic: true,
  },
];

export function buildCableSystem(registry, anchorSources = {}) {
  const getDevicePlugPos = (deviceId) =>
    resolveAnchorFromSources(anchorSources, deviceId);

  return buildLevelCables(registry, {
    standard: 'nema',
    strips: BASEMENT_STRIPS,
    outlets: BASEMENT_OUTLETS,
    cables: BASEMENT_CABLES,
    getDevicePlugPos,
  });
}
