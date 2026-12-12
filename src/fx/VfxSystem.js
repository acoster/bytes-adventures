import * as THREE from 'three';
import { getCharacterSpec } from '../characters/index.js';
import { disposeHierarchy } from '../core/gfxUtils.js';

const _lookTarget = new THREE.Vector3();

const KEYCAP_PALETTE = [
  0xf6efe4, // warm parchment cream
  0x2c313a, // dark charcoal modifier
  0xe87a24, // orange tabby marmalade ESC/enter
  0x6d8fa8, // russian blue steel
  0xf59e0b, // lava amber
  0x34d399, // mint emerald accent
  0xd62828, // tool-chest crimson
];

const SPARK_PALETTE = [0xffffff, 0xfff3b0, 0xffd147, 0xf59e0b, 0xe87a24];
const SCREW_PALETTE = [0xd8dee9, 0xbec8d6, 0xd8a23a, 0xc48f2b, 0xe5e9f0];
const SPAGHETTI_ACCENTS = [0xf59e0b, 0xe87a24, 0x34d399, 0x38bdf8, 0xf6efe4];

const MAX_PERSISTENT_DEBRIS = 160;

/**
 * Checks if an (x, z) world position lies above one of the elevated worktops
 * so scattering keycaps or filament strands can bounce on desks/benches before falling to the floor.
 */
function getSurfaceHeightAt(x, z, currentY) {
  // Main computer desk: center (-2.2, -4.55), width 3.2, depth 0.90, topY 0.76
  if (currentY >= 0.72 && x >= -3.82 && x <= -0.58 && z >= -5.02 && z <= -4.08) {
    return 0.768;
  }
  // Left return wing: center (-3.85, -3.25), width 0.86, depth 1.70, topY 0.76
  if (currentY >= 0.72 && x >= -4.30 && x <= -3.40 && z >= -4.12 && z <= -2.38) {
    return 0.768;
  }
  // West Maker Workbench: center (-6.2, 1.3), width 1.05, depth 4.0, topY 0.82
  if (currentY >= 0.78 && x >= -6.74 && x <= -5.66 && z >= -0.72 && z <= 3.32) {
    return 0.828;
  }
  return 0.012;
}

export class VfxSystem {
  constructor({ scene, events }) {
    this.scene = scene;
    this.events = events;

    this.root = new THREE.Group();
    this.root.name = 'VfxSystemRoot';
    this.scene.add(this.root);

    this.particles = [];
    this.puddles = [];
    this.persistentDebris = [];

    this._initSharedAssets();
    this._bindEvents();
  }

  _initSharedAssets() {
    this.geos = {
      spark: new THREE.BoxGeometry(0.018, 0.018, 0.055),
      shard: new THREE.TetrahedronGeometry(0.032, 0),
      glassShard: new THREE.OctahedronGeometry(0.028, 0),
      droplet: new THREE.SphereGeometry(0.022, 7, 6),
      puff: new THREE.SphereGeometry(0.055, 8, 7),
      slashStar: new THREE.OctahedronGeometry(0.03, 0),
      puddleDisc: new THREE.CylinderGeometry(1, 1, 0.006, 18),
      waxBlob: new THREE.SphereGeometry(1, 12, 10),
      spaghettiArc: new THREE.TorusGeometry(0.055, 0.0085, 6, 16, Math.PI * 1.45),
      spaghettiLoop: new THREE.TorusGeometry(0.038, 0.0075, 6, 14, Math.PI * 1.85),
      keycap: new THREE.BoxGeometry(0.028, 0.016, 0.028),
      keycapTop: new THREE.BoxGeometry(0.021, 0.006, 0.021),
      nut: new THREE.CylinderGeometry(0.015, 0.015, 0.009, 6),
      boltShaft: new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 6),
      boltHead: new THREE.CylinderGeometry(0.011, 0.011, 0.008, 6),
      noteHead: new THREE.SphereGeometry(0.026, 10, 8),
      noteStem: new THREE.CylinderGeometry(0.0045, 0.0045, 0.085, 6),
      noteFlag: new THREE.BoxGeometry(0.036, 0.014, 0.005),
      speechRing: new THREE.TorusGeometry(0.065, 0.007, 8, 22),
    };

    for (const geo of Object.values(this.geos)) {
      geo.userData.shared = true;
    }
  }

  _bindEvents() {
    if (!this.events) return;

    this._unsubBroken = this.events.on('prop:broken', (payload = {}) => {
      const { kind, worldPos, color } = payload;
      const pos = this._toVec3(worldPos, 0.5);

      switch (kind) {
        case 'sparks':
          this._spawnSparks(pos, color);
          break;
        case 'coffee_spill':
          this._spawnCoffeeSpill(pos, color);
          break;
        case 'lava_goo':
          this._spawnLavaGoo(pos, color);
          break;
        case 'spaghetti':
          this._spawnSpaghetti(pos, color);
          break;
        case 'keycaps':
          this._spawnKeycaps(pos);
          break;
        case 'screws':
          this._spawnScrews(pos, color);
          break;
        case 'lamp_shatter':
          this._spawnLampShatter(pos, color);
          break;
        default:
          this._spawnSwipePuff(pos);
          break;
      }
    });

    this._unsubCatAction = this.events.on('cat:action', (payload = {}) => {
      const { catId, action, worldPos } = payload;
      const pos = this._toVec3(worldPos, 0.25);

      if (action === 'swipe') {
        this._spawnSwipePuff(pos, catId);
      } else if (action === 'jump' || action === 'zoomies') {
        this._spawnDustPuff(pos, action === 'zoomies' ? 5 : 8);
      } else if (action === 'meow') {
        this._spawnMeowNote(pos, catId);
      }
    });
  }

  _toVec3(worldPos, fallbackY = 0.3) {
    if (!worldPos) return new THREE.Vector3(0, fallbackY, 0);
    return new THREE.Vector3(
      Number.isFinite(worldPos.x) ? worldPos.x : 0,
      Number.isFinite(worldPos.y) ? worldPos.y : fallbackY,
      Number.isFinite(worldPos.z) ? worldPos.z : 0
    );
  }

  _trackPersistent(mesh, materialsToDispose = []) {
    while (this.persistentDebris.length >= MAX_PERSISTENT_DEBRIS) {
      const oldest = this.persistentDebris.shift();
      if (oldest) {
        this.root.remove(oldest.mesh);
        disposeHierarchy(oldest.mesh);
      }
    }
    this.persistentDebris.push({ mesh, materials: materialsToDispose });
  }

  /**
   * 1. 'sparks': 22 bright yellow/white electric spark particles shooting up & bouncing off y = 0!
   */
  _spawnSparks(origin, tintColor) {
    const count = 22;
    for (let i = 0; i < count; i++) {
      const hex =
        i < 4 && tintColor
          ? tintColor
          : SPARK_PALETTE[i % SPARK_PALETTE.length];
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 1.0,
      });
      const mesh = new THREE.Mesh(this.geos.spark, mat);
      mesh.position.copy(origin);
      mesh.position.y = Math.max(0.04, origin.y);

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.1 + Math.random() * 2.9;
      const vx = Math.cos(angle) * speed;
      const vz = Math.sin(angle) * speed;
      const vy = 2.2 + Math.random() * 3.6;

      this.root.add(mesh);
      this.particles.push({
        mesh,
        materials: [mat],
        vel: new THREE.Vector3(vx, vy, vz),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18
        ),
        gravity: -13.5,
        bounceY: 0.012,
        restitution: 0.58,
        friction: 0.82,
        age: 0,
        life: 0.52 + Math.random() * 0.44,
        alignToVel: true,
        fadeOut: true,
        shrinkOut: true,
        baseScale: 0.8 + Math.random() * 0.65,
      });
    }
  }

  /**
   * 1b. 'lamp_shatter': frosted white diffuser shards scattering onto the floor + bright bulb-pop sparks!
   */
  _spawnLampShatter(origin, color) {
    const shadeHex = color || 0xfbfaf6;
    const count = 16;

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0xeef2f6 : shadeHex,
        emissive: 0xfff3d6,
        emissiveIntensity: i < 4 ? 0.35 : 0.08,
        roughness: 0.22,
        metalness: 0.12,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(
        i % 2 === 0 ? this.geos.glassShard : this.geos.shard,
        mat
      );
      mesh.position.copy(origin);
      mesh.position.y = Math.max(0.06, origin.y);

      const angle = Math.random() * Math.PI * 2;
      const spd = 0.85 + Math.random() * 2.5;
      const persist = i < 8;
      this.root.add(mesh);
      this.particles.push({
        mesh,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          1.1 + Math.random() * 2.3,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        gravity: -12.5,
        bounceY: 0.014,
        restitution: 0.44,
        friction: 0.78,
        age: 0,
        life: persist ? 2.6 + Math.random() * 0.9 : 1.1 + Math.random() * 0.5,
        settleAsPersistent: persist,
        fadeOut: !persist,
        shrinkOut: false,
        baseScale: 0.75 + Math.random() * 0.75,
      });
    }

    // Crisp warm-white electric bulb-pop spark burst
    this._spawnSparks(origin, 0xfff5e0);
  }

  /**
   * 2. 'coffee_spill': ceramic shard burst + persistent glossy dark espresso puddle mesh
   *    (y = 0.012, irregular organic multi-circle splat) expanding smoothly on the floor below worldPos!
   */
  _spawnCoffeeSpill(origin, color) {
    const espressoColor = color || 0x2c1608;

    // Ceramic shards + splash droplets
    for (let i = 0; i < 14; i++) {
      const isCeramic = i < 9;
      const mat = new THREE.MeshStandardMaterial({
        color: isCeramic ? (i % 2 === 0 ? 0xf6efe4 : 0xd9cfc1) : espressoColor,
        roughness: isCeramic ? 0.25 : 0.1,
        metalness: 0.05,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(
        isCeramic ? this.geos.shard : this.geos.droplet,
        mat
      );
      mesh.position.copy(origin);

      const angle = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.2;
      this.root.add(mesh);
      this.particles.push({
        mesh,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          1.2 + Math.random() * 2.1,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        gravity: -11.5,
        bounceY: 0.015,
        restitution: isCeramic ? 0.36 : 0.12,
        friction: 0.75,
        age: 0,
        life: isCeramic ? 2.4 + Math.random() * 0.8 : 0.85,
        fadeOut: true,
        shrinkOut: !isCeramic,
        baseScale: isCeramic ? 0.75 + Math.random() * 0.55 : 0.9,
      });
    }

    // Irregular organic multi-circle glossy espresso splat on the floor at y = 0.012
    const puddleGroup = new THREE.Group();
    puddleGroup.position.set(origin.x, 0.012, origin.z);

    const puddleMat = new THREE.MeshStandardMaterial({
      color: espressoColor,
      roughness: 0.07,
      metalness: 0.16,
    });

    const lobes = [
      { x: 0, z: 0, rx: 0.34, rz: 0.29, rot: 0.2 },
      { x: 0.21, z: 0.12, rx: 0.21, rz: 0.17, rot: 0.9 },
      { x: -0.22, z: 0.09, rx: 0.19, rz: 0.23, rot: -0.5 },
      { x: 0.08, z: -0.22, rx: 0.22, rz: 0.16, rot: 0.4 },
      { x: -0.15, z: -0.18, rx: 0.15, rz: 0.14, rot: 1.1 },
      { x: 0.34, z: -0.08, rx: 0.09, rz: 0.08, rot: 0.0 },
      { x: -0.33, z: 0.22, rx: 0.07, rz: 0.07, rot: 0.3 },
    ];

    for (const lobe of lobes) {
      const disc = new THREE.Mesh(this.geos.puddleDisc, puddleMat);
      disc.position.set(lobe.x, 0, lobe.z);
      disc.rotation.y = lobe.rot;
      disc.scale.set(lobe.rx, 1, lobe.rz);
      puddleGroup.add(disc);
    }

    puddleGroup.scale.set(0.06, 1, 0.06);
    this.root.add(puddleGroup);
    this.puddles.push({
      mesh: puddleGroup,
      materials: [puddleMat],
      age: 0,
      expandDuration: 0.72,
      pulseEmissive: false,
    });
  }

  /**
   * 3. 'lava_goo': persistent glowing emissive wax puddle + 4-5 small glowing wax blobs
   *    on the floor (y = 0.015) in `color` + glass sparkle burst!
   */
  _spawnLavaGoo(origin, color) {
    const waxHex = color || 0xff5522;

    // Glass sparkle burst + molten wax droplets
    for (let i = 0; i < 16; i++) {
      const isGlass = i < 10;
      const mat = isGlass
        ? new THREE.MeshStandardMaterial({
            color: 0xe8f4f8,
            emissive: waxHex,
            emissiveIntensity: 0.25,
            roughness: 0.08,
            metalness: 0.35,
            transparent: true,
            opacity: 0.88,
          })
        : new THREE.MeshStandardMaterial({
            color: waxHex,
            emissive: waxHex,
            emissiveIntensity: 0.9,
            roughness: 0.2,
            transparent: true,
            opacity: 1,
          });

      const mesh = new THREE.Mesh(
        isGlass ? this.geos.glassShard : this.geos.droplet,
        mat
      );
      mesh.position.copy(origin);

      const angle = Math.random() * Math.PI * 2;
      const spd = 0.9 + Math.random() * 2.4;
      this.root.add(mesh);
      this.particles.push({
        mesh,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          1.4 + Math.random() * 2.4,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16,
          (Math.random() - 0.5) * 16
        ),
        gravity: -12.0,
        bounceY: 0.016,
        restitution: isGlass ? 0.45 : 0.18,
        friction: 0.78,
        age: 0,
        life: 1.3 + Math.random() * 0.7,
        fadeOut: true,
        shrinkOut: !isGlass,
        baseScale: 0.75 + Math.random() * 0.6,
      });
    }

    // Persistent glowing emissive wax puddle + 5 small 3D wax blobs on floor at y = 0.015
    const gooGroup = new THREE.Group();
    gooGroup.position.set(origin.x, 0.015, origin.z);

    const waxMat = new THREE.MeshStandardMaterial({
      color: waxHex,
      emissive: waxHex,
      emissiveIntensity: 0.82,
      roughness: 0.16,
      metalness: 0.08,
    });

    const puddleLobes = [
      { x: 0, z: 0, rx: 0.32, rz: 0.28 },
      { x: 0.19, z: -0.1, rx: 0.2, rz: 0.18 },
      { x: -0.18, z: 0.14, rx: 0.19, rz: 0.16 },
      { x: 0.05, z: 0.21, rx: 0.16, rz: 0.15 },
    ];
    for (const lobe of puddleLobes) {
      const disc = new THREE.Mesh(this.geos.puddleDisc, waxMat);
      disc.position.set(lobe.x, 0, lobe.z);
      disc.scale.set(lobe.rx, 1.3, lobe.rz);
      gooGroup.add(disc);
    }

    // 5 plump glowing wax blobs around/on the puddle
    const blobCount = 5;
    const blobs = [];
    for (let i = 0; i < blobCount; i++) {
      const ang = (i / blobCount) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 0.12 + Math.random() * 0.28;
      const r = 0.042 + Math.random() * 0.036;
      const blob = new THREE.Mesh(this.geos.waxBlob, waxMat);
      blob.position.set(Math.cos(ang) * dist, r * 0.38, Math.sin(ang) * dist);
      blob.scale.set(r * 1.25, r * 0.58, r * 1.15);
      gooGroup.add(blob);
      blobs.push({ mesh: blob, baseR: r, phase: Math.random() * Math.PI * 2 });
    }

    gooGroup.scale.set(0.08, 1, 0.08);
    this.root.add(gooGroup);
    this.puddles.push({
      mesh: gooGroup,
      materials: [waxMat],
      age: 0,
      expandDuration: 0.62,
      pulseEmissive: true,
      waxMat,
      blobs,
    });
  }

  /**
   * 4. 'spaghetti': burst of 14 curly 3D filament strands/rings flying out!
   */
  _spawnSpaghetti(origin, color) {
    const baseHex = color || 0xe87a24;
    const count = 14;

    for (let i = 0; i < count; i++) {
      const hex =
        i % 3 === 0
          ? SPAGHETTI_ACCENTS[i % SPAGHETTI_ACCENTS.length]
          : baseHex;
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.36,
        metalness: 0.06,
      });

      const strandGroup = new THREE.Group();
      const segA = new THREE.Mesh(this.geos.spaghettiArc, mat);
      const segB = new THREE.Mesh(this.geos.spaghettiLoop, mat);
      segB.position.set(0.035, 0.01, 0.015);
      segB.rotation.set(1.1, 0.6, 0.4);
      strandGroup.add(segA, segB);

      strandGroup.position.copy(origin);
      strandGroup.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );

      const angle = Math.random() * Math.PI * 2;
      const spd = 0.85 + Math.random() * 2.2;
      this.root.add(strandGroup);

      this.particles.push({
        mesh: strandGroup,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          1.6 + Math.random() * 2.5,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        gravity: -9.8,
        useDynamicFloor: true,
        restitution: 0.42,
        friction: 0.76,
        age: 0,
        life: 3.2 + Math.random() * 1.2,
        settleAsPersistent: true,
        baseScale: 0.75 + Math.random() * 0.55,
      });
    }
  }

  /**
   * 5. 'keycaps': 18 tiny colorful mechanical keycap cubes scattering & bouncing on the desk/floor!
   */
  _spawnKeycaps(origin) {
    const count = 18;
    for (let i = 0; i < count; i++) {
      const hex = KEYCAP_PALETTE[i % KEYCAP_PALETTE.length];
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.34,
        metalness: 0.06,
      });

      const capGroup = new THREE.Group();
      const base = new THREE.Mesh(this.geos.keycap, mat);
      const top = new THREE.Mesh(this.geos.keycapTop, mat);
      top.position.y = 0.008;
      capGroup.add(base, top);

      capGroup.position.copy(origin);
      capGroup.position.x += (Math.random() - 0.5) * 0.16;
      capGroup.position.z += (Math.random() - 0.5) * 0.08;
      capGroup.position.y += 0.02 + Math.random() * 0.04;

      const angle = Math.random() * Math.PI * 2;
      const spd = 0.75 + Math.random() * 2.35;
      this.root.add(capGroup);

      this.particles.push({
        mesh: capGroup,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          1.45 + Math.random() * 2.3,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18
        ),
        gravity: -11.8,
        useDynamicFloor: true,
        restitution: 0.48,
        friction: 0.78,
        age: 0,
        life: 2.8 + Math.random() * 0.9,
        settleAsPersistent: true,
        baseScale: 1.0,
      });
    }
  }

  /**
   * 6. 'screws': 20 tiny metallic silver/brass nut & bolt glints scattering across the floor!
   */
  _spawnScrews(origin, tintColor) {
    const count = 20;
    for (let i = 0; i < count; i++) {
      const hex =
        tintColor && i % 4 === 0
          ? tintColor
          : SCREW_PALETTE[i % SCREW_PALETTE.length];
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.18,
        metalness: 0.88,
      });

      let hardwareMesh;
      if (i % 2 === 0) {
        hardwareMesh = new THREE.Mesh(this.geos.nut, mat);
      } else {
        hardwareMesh = new THREE.Group();
        const shaft = new THREE.Mesh(this.geos.boltShaft, mat);
        const head = new THREE.Mesh(this.geos.boltHead, mat);
        head.position.y = 0.013;
        hardwareMesh.add(shaft, head);
      }

      hardwareMesh.position.copy(origin);
      hardwareMesh.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );

      const angle = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 2.9;
      this.root.add(hardwareMesh);

      this.particles.push({
        mesh: hardwareMesh,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          1.3 + Math.random() * 2.4,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20
        ),
        gravity: -13.0,
        bounceY: 0.012,
        restitution: 0.52,
        friction: 0.84,
        age: 0,
        life: 2.9 + Math.random() * 0.9,
        settleAsPersistent: true,
        baseScale: 1.0,
      });
    }
  }

  /**
   * Cat 'swipe': crisp white/amber impact puff!
   */
  _spawnSwipePuff(origin, catId) {
    const accent = getCharacterSpec(catId)?.vfx?.swipeAccentColor ?? 0xf59e0b;
    const count = 9;
    for (let i = 0; i < count; i++) {
      const isSpark = i < 4;
      const mat = new THREE.MeshBasicMaterial({
        color: isSpark ? accent : 0xf6efe4,
        transparent: true,
        opacity: 0.92,
      });
      const mesh = new THREE.Mesh(
        isSpark ? this.geos.slashStar : this.geos.puff,
        mat
      );
      mesh.position.copy(origin);
      mesh.position.y += 0.08 + (Math.random() - 0.5) * 0.08;

      const angle = Math.random() * Math.PI * 2;
      const spd = isSpark ? 1.5 + Math.random() * 1.4 : 0.7 + Math.random() * 1.0;
      this.root.add(mesh);

      this.particles.push({
        mesh,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          0.35 + Math.random() * 1.1,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12
        ),
        gravity: -2.2,
        drag: 5.5,
        age: 0,
        life: 0.28 + Math.random() * 0.14,
        fadeOut: true,
        shrinkOut: true,
        baseScale: isSpark ? 0.95 : 0.75 + Math.random() * 0.45,
      });
    }
  }

  /**
   * Cat 'jump' / 'zoomies': soft dust puffs at paw level!
   */
  _spawnDustPuff(origin, count = 7) {
    const pawY = Math.max(0.03, origin.y - 0.14);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xe8dfd1 : 0xcfc4b4,
        roughness: 0.95,
        metalness: 0.0,
        transparent: true,
        opacity: 0.72,
      });
      const mesh = new THREE.Mesh(this.geos.puff, mat);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const radius = 0.06 + Math.random() * 0.08;
      mesh.position.set(
        origin.x + Math.cos(angle) * radius,
        pawY,
        origin.z + Math.sin(angle) * radius
      );

      const spd = 0.45 + Math.random() * 0.75;
      this.root.add(mesh);

      this.particles.push({
        mesh,
        materials: [mat],
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          0.32 + Math.random() * 0.55,
          Math.sin(angle) * spd
        ),
        rotVel: new THREE.Vector3(0, (Math.random() - 0.5) * 3, 0),
        gravity: 0.4,
        drag: 3.8,
        age: 0,
        life: 0.38 + Math.random() * 0.18,
        fadeOut: true,
        shrinkOut: true,
        growThenShrink: true,
        baseScale: 0.65 + Math.random() * 0.5,
      });
    }
  }

  /**
   * Cat 'meow': floating tiny 3D musical note / speech ring rising from the cat!
   */
  _spawnMeowNote(origin, catId) {
    const vfx = getCharacterSpec(catId)?.vfx;
    const noteHex = vfx?.meowNoteColor ?? 0x34d399;
    const ringHex = vfx?.meowRingColor ?? 0x6d8fa8;

    const noteMat = new THREE.MeshBasicMaterial({
      color: noteHex,
      transparent: true,
      opacity: 0.98,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: ringHex,
      transparent: true,
      opacity: 0.82,
    });

    // 3D Eighth Note Group
    const noteGroup = new THREE.Group();
    const head = new THREE.Mesh(this.geos.noteHead, noteMat);
    head.scale.set(1.2, 0.85, 0.9);
    head.rotation.z = -0.35;

    const stem = new THREE.Mesh(this.geos.noteStem, noteMat);
    stem.position.set(0.024, 0.042, 0);

    const flag = new THREE.Mesh(this.geos.noteFlag, noteMat);
    flag.position.set(0.04, 0.076, 0);
    flag.rotation.z = -0.38;

    noteGroup.add(head, stem, flag);
    noteGroup.position.set(origin.x, origin.y + 0.28, origin.z);
    this.root.add(noteGroup);

    this.particles.push({
      mesh: noteGroup,
      materials: [noteMat],
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.72, (Math.random() - 0.5) * 0.25),
      rotVel: new THREE.Vector3(0, 2.4, 0),
      swayPhase: Math.random() * Math.PI * 2,
      gravity: 0,
      age: 0,
      life: 0.95,
      fadeOut: true,
      shrinkOut: false,
      baseScale: 1.05,
    });

    // Expanding Speech Ring
    const ringMesh = new THREE.Mesh(this.geos.speechRing, ringMat);
    ringMesh.position.set(origin.x, origin.y + 0.22, origin.z);
    ringMesh.rotation.x = Math.PI * 0.5;
    this.root.add(ringMesh);

    this.particles.push({
      mesh: ringMesh,
      materials: [ringMat],
      vel: new THREE.Vector3(0, 0.42, 0),
      rotVel: new THREE.Vector3(0, 0, 0),
      gravity: 0,
      age: 0,
      life: 0.62,
      fadeOut: true,
      expandRing: true,
      baseScale: 0.55,
    });
  }

  update(dt, elapsed = 0) {
    const step = Math.min(Math.max(dt, 0.001), 0.05);

    // 1. Update active particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += step;

      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        if (p.settleAsPersistent) {
          p.mesh.scale.setScalar(p.baseScale);
          this._trackPersistent(p.mesh, p.materials);
        } else {
          this.root.remove(p.mesh);
          disposeHierarchy(p.mesh);
        }
        continue;
      }

      const t = p.age / p.life;

      if (p.gravity) {
        p.vel.y += p.gravity * step;
      }
      if (p.drag) {
        const damp = Math.max(0, 1 - p.drag * step);
        p.vel.multiplyScalar(damp);
      }

      p.mesh.position.x += p.vel.x * step;
      p.mesh.position.y += p.vel.y * step;
      p.mesh.position.z += p.vel.z * step;

      if (p.swayPhase !== undefined) {
        p.mesh.position.x += Math.sin(p.age * 7.5 + p.swayPhase) * 0.22 * step;
      }

      // Surface bounce check
      const floorY = p.useDynamicFloor
        ? getSurfaceHeightAt(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y - p.vel.y * step)
        : p.bounceY;

      if (floorY !== undefined && p.mesh.position.y <= floorY) {
        p.mesh.position.y = floorY;
        if (p.vel.y < 0) {
          p.vel.y = -p.vel.y * (p.restitution ?? 0.4);
          p.vel.x *= p.friction ?? 0.8;
          p.vel.z *= p.friction ?? 0.8;
          if (Math.abs(p.vel.y) < 0.28) {
            p.vel.y = 0;
            p.rotVel.multiplyScalar(0.5);
          }
        }
      }

      if (p.alignToVel && p.vel.lengthSq() > 0.04) {
        _lookTarget.copy(p.mesh.position).add(p.vel);
        p.mesh.lookAt(_lookTarget);
      } else if (p.rotVel) {
        p.mesh.rotation.x += p.rotVel.x * step;
        p.mesh.rotation.y += p.rotVel.y * step;
        p.mesh.rotation.z += p.rotVel.z * step;
      }

      // Scale animation
      if (p.expandRing) {
        p.mesh.scale.setScalar(p.baseScale + t * 1.9);
      } else if (p.growThenShrink) {
        const curve = Math.sin(t * Math.PI);
        p.mesh.scale.setScalar(Math.max(0.05, p.baseScale * (0.45 + curve * 0.95)));
      } else if (p.shrinkOut) {
        p.mesh.scale.setScalar(Math.max(0.04, p.baseScale * (1 - t * 0.88)));
      } else {
        p.mesh.scale.setScalar(p.baseScale);
      }

      // Opacity fade
      if (p.fadeOut) {
        const alpha = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
        for (const mat of p.materials) {
          mat.opacity = Math.max(0, alpha);
        }
      }
    }

    // 2. Update expanding puddles & pulsing lava wax
    for (let i = 0; i < this.puddles.length; i++) {
      const puddle = this.puddles[i];
      puddle.age += step;

      if (puddle.age <= puddle.expandDuration) {
        const u = Math.min(1, puddle.age / puddle.expandDuration);
        const eased = 1 - Math.pow(1 - u, 3);
        const s = 0.06 + eased * 0.94;
        puddle.mesh.scale.set(s, 1, s);
      } else {
        puddle.mesh.scale.set(1, 1, 1);
      }

      if (puddle.pulseEmissive && puddle.waxMat) {
        puddle.waxMat.emissiveIntensity =
          0.74 + Math.sin(elapsed * 2.8 + i) * 0.18;
        if (puddle.blobs) {
          for (const b of puddle.blobs) {
            const wobble = 1 + Math.sin(elapsed * 2.4 + b.phase) * 0.09;
            b.mesh.scale.set(
              b.baseR * 1.25 * wobble,
              b.baseR * (0.56 / wobble),
              b.baseR * 1.15 * wobble
            );
          }
        }
      }
    }
  }

  reset() {
    for (const p of this.particles) {
      this.root.remove(p.mesh);
      disposeHierarchy(p.mesh);
    }
    this.particles.length = 0;

    for (const puddle of this.puddles) {
      this.root.remove(puddle.mesh);
      disposeHierarchy(puddle.mesh);
    }
    this.puddles.length = 0;

    for (const deb of this.persistentDebris) {
      this.root.remove(deb.mesh);
      disposeHierarchy(deb.mesh);
    }
    this.persistentDebris.length = 0;
  }

  dispose() {
    this._unsubBroken?.();
    this._unsubCatAction?.();
    this.reset();
    if (this.root && this.scene) {
      this.scene.remove(this.root);
    }
    if (this.geos) {
      for (const geo of Object.values(this.geos)) {
        geo.dispose();
      }
      this.geos = null;
    }
  }
}
