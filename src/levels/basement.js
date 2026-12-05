// Level 1: classic basement workshop
import { buildBasementRoom } from '../world/BasementRoom.js';
import { buildComputerZone } from '../world/ComputerZone.js';
import { buildMakerAndToolZone } from '../world/MakerAndToolZone.js';
import { buildStorageAndLavaZone } from '../world/StorageAndLavaZone.js';
import { buildCableSystem } from '../world/CableSystem.js';

export default {
  id: 'basement',
  shell: buildBasementRoom,
  zones: [buildComputerZone, buildMakerAndToolZone, buildStorageAndLavaZone],
  cables: buildCableSystem,
};
