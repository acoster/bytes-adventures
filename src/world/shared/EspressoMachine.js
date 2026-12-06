import * as THREE from 'three';
import { enableSmartShadows } from '../../core/gfxUtils.js';
import {
  sharedGeometry as G,
  sharedStandardMaterial,
} from '../props/PropLibrary.js';

export const ESPRESSO_HALF_H = 0.15;

/**
 * Reusable knockable Chrome Espresso Machine prefab with power-LED state
 * (responds to `registry.setDevicePower(id, bool)` / CableEngine unplugging).
 */
export function createEspressoMachine(
  registry,
  {
    id = 'espresso_machine',
    pos = [0, ESPRESSO_HALF_H, 0],
    rot = [0, 0, 0],
    onSurface = false,
    category = 'kitchen',
    scoreValue = 165,
    label = 'Wrecked Barista Espresso Machine!',
  } = {}
) {
  const chromeMat = sharedStandardMaterial({
    color: 0xd0d6de,
    roughness: 0.24,
    metalness: 0.78,
  });
  const anthraciteMat = sharedStandardMaterial({
    color: 0x2b3038,
    roughness: 0.55,
    metalness: 0.25,
  });
  const dialWhiteMat = sharedStandardMaterial({
    color: 0xf4f2ec,
    roughness: 0.35,
    metalness: 0.05,
  });
  const ledOnMat = sharedStandardMaterial({
    color: 0x22ee66,
    emissive: 0x16d956,
    emissiveIntensity: 1.8,
    roughness: 0.3,
  });
  const ledOffMat = sharedStandardMaterial({
    color: 0x22282a,
    roughness: 0.5,
  });

  const espGroup = new THREE.Group();
  const body = new THREE.Mesh(G.box(0.24, 0.3, 0.28), chromeMat);
  const dripTray = new THREE.Mesh(G.box(0.23, 0.035, 0.11), anthraciteMat);
  dripTray.position.set(0, -0.132, 0.16);
  const groupHead = new THREE.Mesh(G.cyl(0.04, 0.036, 0.06, 14), chromeMat);
  groupHead.position.set(0, 0.03, 0.16);
  const portafilterHandle = new THREE.Mesh(G.cyl(0.011, 0.014, 0.13, 10), anthraciteMat);
  portafilterHandle.rotation.x = Math.PI * 0.5;
  portafilterHandle.rotation.z = -0.25;
  portafilterHandle.position.set(0.03, 0.01, 0.23);
  const gauge = new THREE.Mesh(G.cyl(0.024, 0.024, 0.012, 14), dialWhiteMat);
  gauge.rotation.x = Math.PI * 0.5;
  gauge.position.set(-0.05, 0.08, 0.142);

  // Toggle visibility between shared on/off LED meshes (never mutate shared materials!)
  const pwrLedOn = new THREE.Mesh(G.sphere(0.008, 8, 8), ledOnMat);
  pwrLedOn.position.set(0.06, 0.08, 0.144);
  pwrLedOn.userData.noShadow = true;

  const pwrLedOff = new THREE.Mesh(G.sphere(0.008, 8, 8), ledOffMat);
  pwrLedOff.position.set(0.06, 0.08, 0.144);
  pwrLedOff.userData.noShadow = true;
  pwrLedOff.visible = false;

  espGroup.add(body, dripTray, groupHead, portafilterHandle, gauge, pwrLedOn, pwrLedOff);
  enableSmartShadows(espGroup, true, true);

  const centerY = onSurface ? pos[1] + ESPRESSO_HALF_H + 0.002 : pos[1];
  const record = registry.addDynamicProp({
    id,
    mesh: espGroup,
    boxSize: [0.25, 0.3, 0.32],
    mass: 2.4,
    pos: [pos[0], centerY, pos[2]],
    rot,
    material: registry.materials.metal,
    scoreValue,
    label,
    category,
    soundMaterial: 'metal',
  });

  const setPowered = (on) => {
    const powered = Boolean(on);
    pwrLedOn.visible = powered;
    pwrLedOff.visible = !powered;
  };

  registry.registerDevice(id, { setPowered });
  registry.registerReset(() => setPowered(true));

  const _plugLocal = new THREE.Vector3(-0.1, -0.09, -0.11);
  const getPlugWorldPos = () => {
    const out = _plugLocal.clone();
    out.applyQuaternion(record.mesh.quaternion).add(record.mesh.position);
    return out;
  };

  return { record, mesh: record.mesh, getPlugWorldPos };
}
