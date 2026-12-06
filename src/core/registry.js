import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { COLLISION_GROUPS } from './constants.js';
import { disposeHierarchy } from './gfxUtils.js';

const _tmpVec3 = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _bodyUp = new THREE.Vector3();

export class WorldRegistry {
  constructor({ scene, world, events }) {
    this.scene = scene;
    this.world = world;
    this.events = events;

    this.materials = this._initMaterials();
    this.dynamicProps = [];
    this.propById = new Map();
    this.staticBodies = [];
    this.climbables = [];
    this.interactables = [];
    this.updatables = [];
    this.resetCallbacks = [];
    this.devices = new Map();
    this._soundCooldowns = new Map();
    this._elapsed = 0;

    // Network play: a client mirrors the host's props, so it neither scores falls nor
    // breaks props on impact. Breaks arrive from the host instead (see src/net/).
    this.netMirror = false;
    this.onPropBroken = null;
  }

  _initMaterials() {
    const floor = new CANNON.Material('floor');
    const cat = new CANNON.Material('cat');
    const wood = new CANNON.Material('wood');
    const plastic = new CANNON.Material('plastic');
    const metal = new CANNON.Material('metal');
    const rubber = new CANNON.Material('rubber');
    const glass = new CANNON.Material('glass');

    const pairs = [
      [cat, floor, 0.02, 0.0],
      [cat, wood, 0.02, 0.0],
      [cat, metal, 0.02, 0.0],
      [cat, plastic, 0.05, 0.05],
      [plastic, floor, 0.35, 0.38],
      [plastic, wood, 0.32, 0.3],
      [metal, floor, 0.3, 0.25],
      [metal, metal, 0.25, 0.22],
      [glass, floor, 0.28, 0.2],
      [rubber, floor, 0.65, 0.45],
      [wood, floor, 0.45, 0.18],
    ];

    for (const [m1, m2, friction, restitution] of pairs) {
      this.world.addContactMaterial(
        new CANNON.ContactMaterial(m1, m2, { friction, restitution })
      );
    }

    return { floor, cat, wood, plastic, metal, rubber, glass };
  }

  /**
   * Adds a static box collider and optionally attaches a THREE mesh to the scene.
   * `size` is FULL extents [width, height, depth]. `pos` is center [x, y, z].
   */
  addStaticBox({
    size,
    pos,
    rot = [0, 0, 0],
    mesh = null,
    material = null,
    climbable = false,
    tag = 'static',
  }) {
    const [w, h, d] = size;
    const shape = new CANNON.Box(new CANNON.Vec3(w * 0.5, h * 0.5, d * 0.5));
    const body = new CANNON.Body({
      mass: 0,
      material: material || this.materials.wood,
      collisionFilterGroup: COLLISION_GROUPS.WORLD,
      collisionFilterMask:
        COLLISION_GROUPS.CAT | COLLISION_GROUPS.PROP | COLLISION_GROUPS.DEBRIS,
    });
    body.addShape(shape);
    body.position.set(pos[0], pos[1], pos[2]);
    if (rot[0] || rot[1] || rot[2]) {
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(rot[0], rot[1], rot[2])
      );
      body.quaternion.set(q.x, q.y, q.z, q.w);
    }
    body.userData = { tag };
    this.world.addBody(body);
    this.staticBodies.push(body);

    if (mesh) {
      mesh.position.set(pos[0], pos[1], pos[2]);
      if (rot[0] || rot[1] || rot[2]) {
        mesh.rotation.set(rot[0], rot[1], rot[2]);
      }
      this.scene.add(mesh);
    }

    if (climbable) {
      this.climbables.push({
        pos: new THREE.Vector3(pos[0], pos[1] + h * 0.5, pos[2]),
        size: [w, h, d],
        topY: pos[1] + h * 0.5,
        tag,
      });
    }

    return body;
  }

  /**
   * Registers a dynamic physics prop synced with a THREE.Object3D.
   * `shapes`: array of { shape: CANNON.Shape, offset?: [x,y,z], orientation?: CANNON.Quaternion }
   *           OR omit `shapes` and pass `boxSize: [w, h, d]` or `cylinder: { radiusTop, radiusBottom, height, segments }`.
   */
  addDynamicProp({
    id,
    mesh,
    boxSize = null,
    cylinder = null,
    sphereRadius = null,
    shapes = null,
    mass = 0.6,
    pos = [0, 1, 0],
    rot = [0, 0, 0],
    material = null,
    linearDamping = 0.18,
    angularDamping = 0.24,
    scoreValue = 50,
    label = 'Item Knocked Over',
    category = 'shelf_fall',
    soundMaterial = 'plastic',
    fragile = false,
    breakBonus = 80,
    breakLabel = null,
    breakEffect = null,
    breakColor = 0xffaa33,
    toppleAngleDeg = 58,
    fallDropThreshold = 0.32,
    // A tilt past toppleAngleDeg only counts once it has been held this long, so a prop
    // that wobbles or leans briefly and then rights itself does not score.
    toppleHoldSec = 0.45,
    // Optional predicate: fragile props only break on impact while this returns true.
    canBreak = null,
    onBreak = null,
    onUpdate = null,
    sleepInitially = true,
  }) {
    const propId = id || `prop_${this.dynamicProps.length}_${Math.random().toString(36).slice(2, 6)}`;
    const body = new CANNON.Body({
      mass,
      material: material || this.materials.plastic,
      linearDamping,
      angularDamping,
      allowSleep: true,
      sleepSpeedLimit: 0.14,
      sleepTimeLimit: 0.8,
      collisionFilterGroup: COLLISION_GROUPS.PROP,
      collisionFilterMask:
        COLLISION_GROUPS.WORLD |
        COLLISION_GROUPS.CAT |
        COLLISION_GROUPS.PROP |
        COLLISION_GROUPS.DEBRIS,
    });

    if (shapes && shapes.length > 0) {
      for (const s of shapes) {
        const offset = s.offset
          ? new CANNON.Vec3(s.offset[0], s.offset[1], s.offset[2])
          : new CANNON.Vec3(0, 0, 0);
        body.addShape(s.shape, offset, s.orientation);
      }
    } else if (boxSize) {
      body.addShape(
        new CANNON.Box(
          new CANNON.Vec3(boxSize[0] * 0.5, boxSize[1] * 0.5, boxSize[2] * 0.5)
        )
      );
    } else if (cylinder) {
      body.addShape(
        new CANNON.Cylinder(
          cylinder.radiusTop,
          cylinder.radiusBottom,
          cylinder.height,
          cylinder.segments || 12
        )
      );
    } else if (sphereRadius) {
      body.addShape(new CANNON.Sphere(sphereRadius));
    }

    const initQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rot[0], rot[1], rot[2])
    );
    body.position.set(pos[0], pos[1], pos[2]);
    body.quaternion.set(initQuat.x, initQuat.y, initQuat.z, initQuat.w);

    if (sleepInitially) {
      body.sleep();
    }

    this.world.addBody(body);

    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.quaternion.copy(initQuat);
    this.scene.add(mesh);

    const record = {
      id: propId,
      index: this.dynamicProps.length,
      mesh,
      body,
      initPos: [...pos],
      initQuat: initQuat.clone(),
      initUp: new THREE.Vector3(0, 1, 0).applyQuaternion(initQuat).normalize(),
      scoreValue,
      label,
      category,
      soundMaterial,
      fragile,
      breakBonus,
      breakLabel: breakLabel || `${label} Smashed!`,
      breakEffect,
      breakColor,
      toppleCos: Math.cos(THREE.MathUtils.degToRad(toppleAngleDeg)),
      fallDropThreshold,
      toppleHoldSec,
      toppleTimer: 0,
      canBreak,
      scoredFall: false,
      broken: false,
      onBreak,
      onUpdate,
      sleepInitially,
    };

    body.userData = { propId, record };

    body.addEventListener('collide', (ev) => {
      const impact = Math.abs(ev.contact.getImpactVelocityAlongNormal());
      if (impact > 1.1) {
        const last = this._soundCooldowns.get(propId) || 0;
        if (this._elapsed - last > 0.14) {
          this._soundCooldowns.set(propId, this._elapsed);
          this.events.emit('impact:sound', {
            material: soundMaterial,
            intensity: Math.min(1.0, impact / 8.0),
            worldPos: {
              x: body.position.x,
              y: body.position.y,
              z: body.position.z,
            },
          });
        }
      }

      if (
        fragile &&
        !this.netMirror &&
        !record.broken &&
        impact > 3.1 &&
        this._elapsed > 0.8 &&
        (!record.canBreak || record.canBreak(record))
      ) {
        this._triggerBreak(record);
      }
    });

    this.dynamicProps.push(record);
    this.propById.set(propId, record);
    return record;
  }

  _triggerBreak(record) {
    if (record.broken) return;
    record.broken = true;
    if (this.onPropBroken) this.onPropBroken(record);
    const worldPos = {
      x: record.body.position.x,
      y: record.body.position.y,
      z: record.body.position.z,
    };
    if (!record.scoredFall && record.scoreValue > 0) {
      record.scoredFall = true;
      this.events.emit('chaos:score', {
        points: record.scoreValue + record.breakBonus,
        label: record.breakLabel,
        category: record.category,
        worldPos,
        itemId: record.id,
      });
    } else if (record.breakBonus > 0) {
      this.events.emit('chaos:score', {
        points: record.breakBonus,
        label: record.breakLabel,
        category: record.category,
        worldPos,
        itemId: `${record.id}_break`,
      });
    }

    if (record.breakEffect) {
      this.events.emit('prop:broken', {
        propId: record.id,
        kind: record.breakEffect,
        worldPos,
        color: record.breakColor,
      });
    }
    if (record.onBreak) {
      record.onBreak(record, worldPos);
    }
  }

  triggerPropChaos(propId, customReason = null) {
    const record = this.propById.get(propId);
    if (!record) return;
    if (!record.scoredFall && record.scoreValue > 0) {
      record.scoredFall = true;
      this.events.emit('chaos:score', {
        points: record.scoreValue,
        label: customReason || record.label,
        category: record.category,
        worldPos: {
          x: record.body.position.x,
          y: record.body.position.y,
          z: record.body.position.z,
        },
        itemId: record.id,
      });
    }
    if (record.fragile && !record.broken) {
      this._triggerBreak(record);
    }
  }

  registerInteractable({
    id,
    type = 'generic',
    getWorldPos,
    radius = 1.25,
    prompt = 'Interact',
    canInteract = () => true,
    onInteract,
    onReset = null,
  }) {
    const item = { id, type, getWorldPos, radius, prompt, canInteract, onInteract, onReset };
    this.interactables.push(item);
    return item;
  }

  findNearestInteractable(worldPos, maxExtraRadius = 0.0) {
    let best = null;
    let bestDistSq = Infinity;
    for (const item of this.interactables) {
      if (!item.canInteract()) continue;
      const p = item.getWorldPos(_tmpVec3);
      const r = item.radius + maxExtraRadius;
      const dx = p.x - worldPos.x;
      const dy = (p.y - worldPos.y) * 0.85;
      const dz = p.z - worldPos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 <= r * r && d2 < bestDistSq) {
        bestDistSq = d2;
        best = item;
      }
    }
    return best;
  }

  registerDevice(deviceId, controller) {
    this.devices.set(deviceId, controller);
  }

  setDevicePower(deviceId, powered) {
    const dev = this.devices.get(deviceId);
    if (dev && typeof dev.setPowered === 'function') {
      dev.setPowered(powered);
    }
    this.events.emit('device:power', { deviceId, powered });
  }

  registerUpdatable(fn) {
    this.updatables.push(fn);
  }

  registerReset(fn) {
    this.resetCallbacks.push(fn);
  }

  update(dt, elapsed) {
    this._elapsed = elapsed;

    for (const rec of this.dynamicProps) {
      const { body, mesh } = rec;
      mesh.position.set(body.position.x, body.position.y, body.position.z);
      mesh.quaternion.set(
        body.quaternion.x,
        body.quaternion.y,
        body.quaternion.z,
        body.quaternion.w
      );

      // Keep wayward props inside room bounds if high-speed physics glitches
      if (body.position.y < -2.0) {
        body.position.set(rec.initPos[0], rec.initPos[1], rec.initPos[2]);
        body.quaternion.set(rec.initQuat.x, rec.initQuat.y, rec.initQuat.z, rec.initQuat.w);
        body.velocity.set(0, 0, 0);
        body.angularVelocity.set(0, 0, 0);
        body.wakeUp();
      }

      if (!this.netMirror && !rec.scoredFall && elapsed > 0.8 && rec.scoreValue > 0) {
        const dropY = rec.initPos[1] - body.position.y;
        const dx = body.position.x - rec.initPos[0];
        const dz = body.position.z - rec.initPos[2];
        const horizMoved = dx * dx + dz * dz;
        _bodyUp.copy(_upVec).applyQuaternion(mesh.quaternion);
        const upDot = _bodyUp.dot(rec.initUp);

        if (upDot < rec.toppleCos && (horizMoved > 0.04 || dropY > 0.05)) {
          rec.toppleTimer += dt;
        } else {
          rec.toppleTimer = 0;
        }

        if (
          dropY > rec.fallDropThreshold ||
          rec.toppleTimer >= rec.toppleHoldSec ||
          horizMoved > 0.85
        ) {
          rec.scoredFall = true;
          this.events.emit('chaos:score', {
            points: rec.scoreValue,
            label: rec.label,
            category: rec.category,
            worldPos: {
              x: body.position.x,
              y: body.position.y,
              z: body.position.z,
            },
            itemId: rec.id,
          });
          if (rec.fragile && !rec.broken && dropY > 0.45) {
            this._triggerBreak(rec);
          }
        }
      }

      if (rec.onUpdate) {
        rec.onUpdate(dt, elapsed, rec);
      }
    }

    for (const fn of this.updatables) {
      fn(dt, elapsed);
    }
  }

  resetAll() {
    this._elapsed = 0;
    this._soundCooldowns.clear();

    for (const rec of this.dynamicProps) {
      rec.scoredFall = false;
      rec.broken = false;
      rec.toppleTimer = 0;
      rec.body.velocity.set(0, 0, 0);
      rec.body.angularVelocity.set(0, 0, 0);
      rec.body.force.set(0, 0, 0);
      rec.body.torque.set(0, 0, 0);
      rec.body.position.set(rec.initPos[0], rec.initPos[1], rec.initPos[2]);
      rec.body.quaternion.set(
        rec.initQuat.x,
        rec.initQuat.y,
        rec.initQuat.z,
        rec.initQuat.w
      );
      rec.mesh.position.set(rec.initPos[0], rec.initPos[1], rec.initPos[2]);
      rec.mesh.quaternion.copy(rec.initQuat);
      // Sleeping bodies skip integration, so refresh the world-space inertia now; otherwise the
      // first impulse after a reset is applied with the inertia of the pose before the reset.
      rec.body.updateInertiaWorld(true);
      rec.mesh.visible = true;
      if (rec.sleepInitially) {
        rec.body.sleep();
      } else {
        rec.body.wakeUp();
      }
    }

    for (const item of this.interactables) {
      if (item.onReset) item.onReset();
    }

    for (const [, dev] of this.devices) {
      if (dev && typeof dev.setPowered === 'function') {
        dev.setPowered(true);
      }
    }

    for (const fn of this.resetCallbacks) {
      fn();
    }
  }

  clearLevel({ keepBodies = new Set() } = {}) {
    this._elapsed = 0;
    this._soundCooldowns.clear();

    // Remove all physics bodies belonging to the level (keep cat bodies)
    const bodiesCopy = [...this.world.bodies];
    for (const b of bodiesCopy) {
      if (!keepBodies.has(b) && !(b.userData && b.userData.isCat)) {
        this.world.removeBody(b);
      }
    }

    // Clear all level 3D objects, geometries, non-shared materials & lights
    while (this.scene.children.length > 0) {
      const child = this.scene.children[this.scene.children.length - 1];
      this.scene.remove(child);
      disposeHierarchy(child);
    }

    this.dynamicProps.length = 0;
    this.propById.clear();
    this.staticBodies.length = 0;
    this.climbables.length = 0;
    this.interactables.length = 0;
    this.updatables.length = 0;
    this.resetCallbacks.length = 0;
    this.devices.clear();
  }
}
