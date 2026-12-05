// Level 2: Swiss blueprint ground-floor flat & grassy garden (Wohnung 1)
import { buildFlatShellAndGarden } from '../world/flat/FlatShellAndGarden.js';
import { buildFlatLivingAndKitchen } from '../world/flat/FlatLivingAndKitchen.js';
import { buildFlatRoomsAndBaths } from '../world/flat/FlatRoomsAndBaths.js';
import { buildFlatCableSystem } from '../world/flat/FlatCableSystem.js';

export default {
  id: 'flat',
  shell: buildFlatShellAndGarden,
  zones: [buildFlatLivingAndKitchen, buildFlatRoomsAndBaths],
  cables: buildFlatCableSystem,
};
