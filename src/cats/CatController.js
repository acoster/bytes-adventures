import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { ROOM, COLLISION_GROUPS } from '../core/constants.js';
import { disposeHierarchy } from '../core/gfxUtils.js';
import { createCatModel, CAT_FOOT_OFFSET_Y, CAT_COLLIDER_RADIUS } from './CatModel.js';

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _rayFrom = new CANNON.Vec3();
const _rayTo = new CANNON.Vec3();
const _rayResult = new CANNON.RaycastResult();

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(current, target, alpha) {
  const diff = normalizeAngle(target - current);
  return normalizeAngle(current + diff * alpha);
}

/**
 * Controls an individual cat's Cannon-es physics body, grounded/ledge-vault
 * locomotion, paw-swipe/yank actions, autonomous "Chaos Buddy" AI, and
 * CatModel animation state.
 */
export class CatController {
  constructor({ spec, scene, world, registry, events }) {
    this.id = spec.id;
    this.spec = spec;
    this.scene = scene;
    this.world = world;
    this.registry = registry;
    this.events = events;

    // Visual 3D rig
    this.mesh = createCatModel(spec);
    this.scene.add(this.mesh);

    // Physics collider: vertical smooth stacked spheres so paws rest at y = -0.20
    // and glide cleanly up stairs and step edges without snagging.
    this.body = new CANNON.Body({
      mass: spec.mass,
      material: registry.materials.cat,
      fixedRotation: true,
      allowSleep: false,
      linearDamping: 0.04,
      collisionFilterGroup: COLLISION_GROUPS.CAT,
      collisionFilterMask:
        COLLISION_GROUPS.WORLD | COLLISION_GROUPS.PROP | COLLISION_GROUPS.CAT,
    });

    // Bottom sphere radius 0.19 at y = -0.01 -> lowest point = -0.20 (matches paws!)
    this.body.addShape(
      new CANNON.Sphere(CAT_COLLIDER_RADIUS),
      new CANNON.Vec3(0, -0.01, 0)
    );
    // Upper torso/head sphere radius 0.175 at y = +0.08 -> top = +0.255
    this.body.addShape(
      new CANNON.Sphere(0.175),
      new CANNON.Vec3(0, 0.08, 0)
    );
    this.body.updateMassProperties();
    this.body.userData = { catId: this.id, isCat: true };

    this.position = new THREE.Vector3();
    this.forward = new THREE.Vector3(0, 0, 1);
    this.yaw = 0;
    this.turnRate = 0;

    // Grounding & action timers
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpCooldown = 0;
    this.prevVy = 0;
    this.landingSquash = 0;

    this.isSprinting = false;
    this.isCrouching = false;
    this.isActive = false;
    this.zoomiesEmitTimer = 0.6;

    this.swipeDuration = 0.25;
    this.swipeTimer = 0;
    this.swipeCooldown = 0;
    this.swipeSide = 1;

    this.yankDuration = 0.34;
    this.yankTimer = 0;
    this.yankCooldown = 0;

    this.meowDuration = 0.48;
    this.meowTimer = 0;
    this.meowCooldown = 0;

    // Desired movement vector in world XZ set by player or AI each frame
    this.moveIntent = new THREE.Vector3();

    // Autonomous "Chaos Buddy" AI state
    this.ai = {
      mode: 'idle', // 'idle' | 'prowl' | 'climb' | 'stalk_prop' | 'summoned' | 'pounce_prep'
      modeTimer: 0.8 + Math.random() * 1.2,
      targetPos: new THREE.Vector3(),
      targetProp: null,
      wantSprint: false,
      pounceTimer: 0,
      nextBatTimer: 4.5 + Math.random() * 3.0,
      stuckSampleTimer: 0,
      stuckAccum: 0,
      lastSamplePos: new THREE.Vector3(),
    };

    this.bounds = {
      minX: -ROOM.halfW,
      maxX: ROOM.halfW,
      minZ: -ROOM.halfD,
      maxZ: ROOM.halfD,
    };
    this.startPos = [...spec.startPos];

    this.world.addBody(this.body);
    this.reset();
  }

  setLevelConfig(bounds, startPos) {
    if (bounds) {
      this.bounds = {
        minX: bounds.minX,
        maxX: bounds.maxX,
        minZ: bounds.minZ,
        maxZ: bounds.maxZ,
      };
    }
    if (Array.isArray(startPos) && startPos.length >= 3) {
      this.startPos = [...startPos];
    }
  }

  reset() {
    const [sx, sy, sz] = this.startPos;
    this.body.position.set(sx, sy, sz);
    this.body.velocity.set(0, 0, 0);
    this.body.angularVelocity.set(0, 0, 0);
    this.body.force.set(0, 0, 0);
    this.body.torque.set(0, 0, 0);
    this.body.quaternion.set(0, 0, 0, 1);
    this.body.wakeUp();

    // Face slightly inward toward the action (-Z)
    this.yaw = Math.PI + (this.spec.startYawOffset || 0);
    this.turnRate = 0;
    this.position.set(sx, sy, sz);
    this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));

    this.mesh.position.copy(this.position);
    this.mesh.rotation.set(0, this.yaw, 0);

    this.isGrounded = true;
    this.coyoteTimer = 0.14;
    this.jumpBufferTimer = 0;
    this.jumpCooldown = 0;
    this.prevVy = 0;
    this.landingSquash = 0;

    this.isSprinting = false;
    this.isCrouching = false;
    this.moveIntent.set(0, 0, 0);

    this.swipeTimer = 0;
    this.swipeCooldown = 0;
    this.yankTimer = 0;
    this.yankCooldown = 0;
    this.meowTimer = 0;
    this.meowCooldown = 0;

    this.ai.mode = 'idle';
    this.ai.modeTimer = 0.7 + Math.random() * 0.9;
    this.ai.targetProp = null;
    this.ai.wantSprint = false;
    this.ai.pounceTimer = 0;
    this.ai.nextBatTimer = 4.8 + Math.random() * 2.8;
    this.ai.stuckSampleTimer = 0;
    this.ai.stuckAccum = 0;
    this.ai.lastSamplePos.copy(this.position);
  }

  getWorldPosPlain() {
    return {
      x: this.body.position.x,
      y: this.body.position.y,
      z: this.body.position.z,
    };
  }

  getPublicInfo() {
    return {
      id: this.id,
      name: this.spec.name,
      spec: this.spec,
      body: this.body,
      mesh: this.mesh,
      position: this.position,
      forward: this.forward,
      yaw: this.yaw,
      controller: this,
    };
  }

  // =========================================================================
  // Grounded Detection + Coyote Time + Ledge Vault Assist
  // =========================================================================
  _checkGrounded() {
    if (this.jumpCooldown > 0.08 && this.body.velocity.y > 1.4) {
      return false;
    }

    // 1. Check active physics contacts touching the lower hemisphere of the cat
    const contacts = this.world.contacts;
    for (let i = 0; i < contacts.length; i++) {
      const c = contacts[i];
      if (c.bi === this.body || c.bj === this.body) {
        const rOnCat = c.bi === this.body ? c.ri : c.rj;
        if (rOnCat.y < -0.075 && Math.abs(c.ni.y) > 0.45) {
          return true;
        }
      }
    }

    // 2. Multi-ray paw probe downward (catches thin shelf edges & prop tops)
    const bx = this.body.position.x;
    const by = this.body.position.y;
    const bz = this.body.position.z;
    const offsets = [
      [0, 0],
      [0.11, 0.11],
      [-0.11, 0.11],
      [0.11, -0.11],
      [-0.11, -0.11],
    ];
    const mask = COLLISION_GROUPS.WORLD | COLLISION_GROUPS.PROP;

    for (let i = 0; i < offsets.length; i++) {
      const [ox, oz] = offsets[i];
      _rayFrom.set(bx + ox, by + 0.03, bz + oz);
      _rayTo.set(bx + ox, by + CAT_FOOT_OFFSET_Y - 0.065, bz + oz);
      _rayResult.reset();
      const hit = this.world.raycastClosest(
        _rayFrom,
        _rayTo,
        { collisionFilterMask: mask, skipBackfaces: true },
        _rayResult
      );
      if (hit && _rayResult.body !== this.body && _rayResult.hitNormalWorld.y > 0.45) {
        return true;
      }
    }

    return false;
  }

  /**
   * Finds a nearby climbable ledge ahead of the cat (within ~+0.55m above the
   * cat's body / ~+0.82m above paws) so jumping onto chairs, desks, drawers,
   * and storage shelves feels effortless and cat-like.
   */
  _detectLedgeVaultAssist(jumpDir) {
    const bx = this.body.position.x;
    const by = this.body.position.y;
    const bz = this.body.position.z;
    const footY = by + CAT_FOOT_OFFSET_Y;

    let bestLedge = null;
    let bestScore = Infinity;

    // 1. Registered climbables in registry
    for (const climb of this.registry.climbables) {
      const topY = climb.topY;
      const heightAboveCat = topY - by;
      const heightAboveFeet = topY - footY;

      // Support ledges from low steps (+0.16m above feet) up to ~+0.62m above cat body (higher for high jumpers!)
      const jumpScale = Math.max(1.0, (this.spec.jumpImpulse / 6.7) ** 1.35);
      const maxHeightAboveCat = 0.62 * jumpScale;
      if (heightAboveFeet < 0.16 || heightAboveCat > maxHeightAboveCat) continue;

      const halfW = climb.size[0] * 0.5;
      const halfD = climb.size[2] * 0.5;
      const cx = THREE.MathUtils.clamp(bx, climb.pos.x - halfW, climb.pos.x + halfW);
      const cz = THREE.MathUtils.clamp(bz, climb.pos.z - halfD, climb.pos.z + halfD);

      const dx = cx - bx;
      const dz = cz - bz;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.05) continue;

      let align = 1.0;
      if (dist > 0.12) {
        align = (dx / dist) * jumpDir.x + (dz / dist) * jumpDir.z;
        if (align < 0.30) continue;
      }

      // Aim slightly inward onto the surface top so the cat lands securely
      const landX = THREE.MathUtils.lerp(cx, climb.pos.x, 0.22);
      const landZ = THREE.MathUtils.lerp(cz, climb.pos.z, 0.22);
      const score = dist - align * 0.25 + Math.abs(heightAboveCat - 0.35) * 0.2;
      if (score < bestScore) {
        bestScore = score;
        bestLedge = { topY, landX, landZ, dist };
      }
    }

    // 2. Fallback physics raycast ledge probe (catches unlisted boxes/stairs/drawers <= +0.55m above cat)
    if (!bestLedge) {
      const mask = COLLISION_GROUPS.WORLD;
      _rayFrom.set(bx, by + 0.04, bz);
      _rayTo.set(bx + jumpDir.x * 0.82, by + 0.04, bz + jumpDir.z * 0.82);
      _rayResult.reset();
      const lowHit = this.world.raycastClosest(
        _rayFrom,
        _rayTo,
        { collisionFilterMask: mask, skipBackfaces: true },
        _rayResult
      );

      if (lowHit && _rayResult.distance < 0.82) {
        const hitDist = _rayResult.distance;
        // Check clearance at +0.56m above cat
        _rayFrom.set(bx, by + 0.56, bz);
        _rayTo.set(bx + jumpDir.x * 0.92, by + 0.56, bz + jumpDir.z * 0.92);
        _rayResult.reset();
        const highBlocked = this.world.raycastClosest(
          _rayFrom,
          _rayTo,
          { collisionFilterMask: mask, skipBackfaces: true },
          _rayResult
        );

        if (!highBlocked) {
          const probeX = bx + jumpDir.x * (hitDist + 0.20);
          const probeZ = bz + jumpDir.z * (hitDist + 0.20);
          _rayFrom.set(probeX, by + 0.58, probeZ);
          _rayTo.set(probeX, footY + 0.12, probeZ);
          _rayResult.reset();
          const topHit = this.world.raycastClosest(
            _rayFrom,
            _rayTo,
            { collisionFilterMask: mask, skipBackfaces: true },
            _rayResult
          );
          if (topHit && _rayResult.hitNormalWorld.y > 0.7) {
            bestLedge = {
              topY: _rayResult.hitPointWorld.y,
              landX: probeX,
              landZ: probeZ,
              dist: hitDist,
            };
          }
        }
      }
    }

    return bestLedge;
  }

  requestJump() {
    this.jumpBufferTimer = 0.13;
    return this._tryExecuteBufferedJump();
  }

  _tryExecuteBufferedJump() {
    if (this.jumpBufferTimer <= 0) return false;
    if (this.jumpCooldown > 0) return false;
    if (!this.isGrounded && this.coyoteTimer <= 0) return false;

    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0;
    this.isGrounded = false;
    this.jumpCooldown = 0.20;
    this.isCrouching = false;

    const jumpDir = _tmpVecA.copy(this.moveIntent);
    const hasMoveInput = jumpDir.lengthSq() > 0.04;
    if (hasMoveInput) {
      jumpDir.normalize();
    } else {
      jumpDir.copy(this.forward);
    }

    let launchVy = this.spec.jumpImpulse;
    let boostVx = 0;
    let boostVz = 0;

    // Smart Cat Ledge Vault assist when jumping forward near a climbable ledge
    const ledge = this._detectLedgeVaultAssist(jumpDir);
    if (ledge) {
      const grav = Math.abs(this.world.gravity.y || 9.82);
      const desiredPeak = Math.max(0.28, ledge.topY + 0.34 - this.body.position.y);
      const neededVy = Math.sqrt(2 * grav * desiredPeak);
      launchVy = Math.min(
        this.spec.jumpImpulse + 2.3,
        Math.max(launchVy + 0.55, neededVy)
      );

      const toLandX = ledge.landX - this.body.position.x;
      const toLandZ = ledge.landZ - this.body.position.z;
      const toLandLen = Math.hypot(toLandX, toLandZ) || 1;
      const forwardAssist = hasMoveInput ? 1.75 : 2.15;
      boostVx = (toLandX / toLandLen) * forwardAssist;
      boostVz = (toLandZ / toLandLen) * forwardAssist;
    }

    // Zero downward velocity before applying mass-scaled jump impulse
    if (this.body.velocity.y < 0) {
      this.body.velocity.y = 0;
    } else {
      launchVy = Math.max(0, launchVy - this.body.velocity.y);
    }

    this.body.wakeUp();
    this.body.applyImpulse(
      new CANNON.Vec3(
        boostVx * this.body.mass,
        launchVy * this.body.mass,
        boostVz * this.body.mass
      )
    );

    this.events.emit('cat:action', {
      catId: this.id,
      action: 'jump',
      worldPos: this.getWorldPosPlain(),
    });
    return true;
  }

  // =========================================================================
  // Cat Chaos Actions: Swipe, Bite & Yank, Meow, Summon
  // =========================================================================
  swipe() {
    if (this.swipeCooldown > 0) return false;
    this.swipeCooldown = 0.27;
    this.swipeSide *= -1;
    this.swipeTimer = this.swipeDuration;

    const worldPos = this.getWorldPosPlain();
    this.events.emit('cat:action', {
      catId: this.id,
      action: 'swipe',
      worldPos,
    });

    const catX = this.body.position.x;
    const catY = this.body.position.y;
    const catZ = this.body.position.z;
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    // Lateral direction of the paw swing across the front arc
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const swingSign = this.swipeSide;

    // 1. Bat all dynamic props within 1.15m in a wide front cone
    const maxRange = 1.15;
    for (const rec of this.registry.dynamicProps) {
      const pb = rec.body;
      const dx = pb.position.x - catX;
      const dy = pb.position.y - catY;
      const dz = pb.position.z - catZ;

      if (Math.abs(dy) > 0.78) continue;
      const dist3d = Math.hypot(dx, dy, dz);
      if (dist3d > maxRange) continue;

      const horizDist = Math.hypot(dx, dz);
      let dot = 1.0;
      if (horizDist > 0.001) {
        dot = (dx / horizDist) * fwdX + (dz / horizDist) * fwdZ;
      }
      // Wide 160-degree front cone (plus immediate 0.34m paw reach)
      if (horizDist > 0.34 && dot < 0.12) continue;

      pb.wakeUp();

      const falloff = 0.72 + 0.28 * (1 - dist3d / maxRange);
      const propMassScale = THREE.MathUtils.clamp(pb.mass, 0.28, 2.8);
      const strength = this.spec.swipeForce * falloff * propMassScale;

      const outX = horizDist > 0.02 ? dx / horizDist : fwdX;
      const outZ = horizDist > 0.02 ? dz / horizDist : fwdZ;

      const dirX = fwdX * 0.58 + outX * 0.34 + rightX * swingSign * 0.22;
      const dirZ = fwdZ * 0.58 + outZ * 0.34 + rightZ * swingSign * 0.22;
      const dirLen = Math.hypot(dirX, dirZ) || 1;

      const impX = (dirX / dirLen) * strength * 0.88;
      const impY = strength * (0.34 + Math.random() * 0.12);
      const impZ = (dirZ / dirLen) * strength * 0.88;

      pb.applyImpulse(
        new CANNON.Vec3(impX, impY, impZ),
        new CANNON.Vec3(0, 0.06, 0)
      );

      // Crisp random spin torque / tumble kick
      pb.angularVelocity.x += (Math.random() - 0.5) * 14.0;
      pb.angularVelocity.y += (swingSign * 6.0 + (Math.random() - 0.5) * 10.0);
      pb.angularVelocity.z += (Math.random() - 0.5) * 14.0;
    }

    // 2. Trigger nearby swipe-compatible interactables ('swipeable', 'drawer', 'print_bed', 'lamp') within 1.2m
    const activeInfo = this.getPublicInfo();
    for (const item of this.registry.interactables) {
      if (
        item.type !== 'swipeable' &&
        item.type !== 'drawer' &&
        item.type !== 'print_bed' &&
        item.type !== 'lamp'
      ) {
        continue;
      }
      if (!item.canInteract()) continue;
      const ipos = item.getWorldPos(_tmpVecB);
      const dx = ipos.x - catX;
      const dy = (ipos.y - catY) * 0.85;
      const dz = ipos.z - catZ;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 1.2) continue;

      const horizDist = Math.hypot(dx, dz);
      if (horizDist > 0.45) {
        const dot = (dx / horizDist) * fwdX + (dz / horizDist) * fwdZ;
        if (dot < -0.1) continue;
      }

      item.onInteract(activeInfo);
    }

    return true;
  }

  interact() {
    if (this.yankCooldown > 0) return false;
    this.yankCooldown = 0.32;
    this.yankTimer = this.yankDuration;

    const item = this.registry.findNearestInteractable(this.position, 0.25);
    if (item) {
      const ipos = item.getWorldPos(_tmpVecB);
      const dx = ipos.x - this.position.x;
      const dz = ipos.z - this.position.z;
      if (dx * dx + dz * dz > 0.002) {
        this.yaw = Math.atan2(dx, dz);
        this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      }

      item.onInteract(this.getPublicInfo());

      // Subtle playful backward yank recoil on grounded cat
      if (this.isGrounded) {
        this.body.velocity.x -= this.forward.x * 1.35;
        this.body.velocity.z -= this.forward.z * 1.35;
      }
    }

    this.events.emit('cat:action', {
      catId: this.id,
      action: 'yank',
      worldPos: this.getWorldPosPlain(),
    });

    return Boolean(item);
  }

  meow() {
    if (this.meowCooldown > 0) return false;
    this.meowCooldown = 0.42;
    this.meowTimer = this.meowDuration;

    this.events.emit('cat:action', {
      catId: this.id,
      action: 'meow',
      meowBaseHz: this.spec.meowBaseHz,
      worldPos: this.getWorldPosPlain(),
    });
    return true;
  }

  summonToPartner(partnerCat, buddySlot = 0) {
    this.meow();
    this.ai.mode = 'summoned';
    this.ai.modeTimer = 6.5;
    this.ai.wantSprint = true;
    this.ai.pounceTimer = 0;
    this.ai.stuckAccum = 0;
    this.ai.summonSlot = buddySlot;
    if (partnerCat) {
      this.ai.targetPos.copy(partnerCat.position);
    }
  }

  // =========================================================================
  // Autonomous Partner AI ("Chaos Buddy")
  // =========================================================================
  updateBuddyAI(dt, elapsed, partnerCat) {
    const ai = this.ai;
    ai.modeTimer -= dt;
    ai.nextBatTimer -= dt;

    // Anti-stuck watchdog (> 2s of trying to move without horizontal displacement)
    ai.stuckSampleTimer += dt;
    if (ai.stuckSampleTimer >= 0.45) {
      const moved = Math.hypot(
        this.position.x - ai.lastSamplePos.x,
        this.position.z - ai.lastSamplePos.z
      );
      const tryingToMove =
        ai.mode === 'prowl' ||
        ai.mode === 'climb' ||
        ai.mode === 'stalk_prop' ||
        ai.mode === 'summoned';

      if (tryingToMove && ai.pounceTimer <= 0 && moved < 0.11) {
        ai.stuckAccum += ai.stuckSampleTimer;
      } else {
        ai.stuckAccum = Math.max(0, ai.stuckAccum - ai.stuckSampleTimer * 1.5);
      }
      ai.lastSamplePos.copy(this.position);
      ai.stuckSampleTimer = 0;

      if (ai.stuckAccum > 1.9) {
        ai.stuckAccum = 0;
        if (this.isGrounded && Math.random() < 0.55) {
          this.requestJump();
        }
        this._pickNewBuddyGoal(partnerCat, true);
      }
    }

    // Handle pre-jump / pre-pounce butt-wiggle pause
    if (ai.pounceTimer > 0) {
      ai.pounceTimer -= dt;
      this.isCrouching = true;
      this.isSprinting = false;
      this.moveIntent.set(0, 0, 0);

      const dx = ai.targetPos.x - this.position.x;
      const dz = ai.targetPos.z - this.position.z;
      if (dx * dx + dz * dz > 0.004) {
        this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), 1 - Math.exp(-12 * dt));
        this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      }

      if (ai.pounceTimer <= 0) {
        this.isCrouching = false;
        if (ai.mode === 'stalk_prop' && ai.targetProp) {
          this.swipe();
          ai.nextBatTimer = 5.2 + Math.random() * 2.8;
          ai.mode = 'idle';
          ai.modeTimer = 1.0 + Math.random() * 1.2;
        } else {
          if (dx * dx + dz * dz > 0.004) {
            this.moveIntent.set(dx, 0, dz).normalize();
          }
          this.requestJump();
          ai.modeTimer = Math.max(ai.modeTimer, 1.4);
        }
      }
      return;
    }

    this.isCrouching = false;

    // Periodic opportunistic prop bat every ~5-8 seconds if near an un-broken dynamic prop!
    if (ai.nextBatTimer <= 0 && this.swipeCooldown <= 0 && ai.mode !== 'summoned') {
      const nearbyProp = this._findBuddyProp(1.08);
      if (nearbyProp) {
        const px = nearbyProp.body.position.x - this.position.x;
        const pz = nearbyProp.body.position.z - this.position.z;
        if (px * px + pz * pz > 0.001) {
          this.yaw = Math.atan2(px, pz);
          this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        }
        this.swipe();
        ai.nextBatTimer = 5.0 + Math.random() * 3.0;
        ai.mode = 'idle';
        ai.modeTimer = 0.9 + Math.random() * 1.1;
        this.moveIntent.set(0, 0, 0);
        this.isSprinting = false;
        return;
      }
    }

    // Choose a new autonomous goal when timer expires
    if (ai.modeTimer <= 0) {
      this._pickNewBuddyGoal(partnerCat, false);
    }

    if (ai.mode === 'idle') {
      this.moveIntent.set(0, 0, 0);
      this.isSprinting = false;
      return;
    }

    // Update dynamic targets
    if (ai.mode === 'summoned' && partnerCat) {
      // Aim slightly beside the player cat so multiple buddies don't collide nose-to-nose
      const sideSign = (ai.summonSlot || 0) % 2 === 0 ? 1 : -1;
      const sideX = Math.cos(partnerCat.yaw) * 0.65 * sideSign;
      const sideZ = -Math.sin(partnerCat.yaw) * 0.65 * sideSign;
      ai.targetPos.set(
        THREE.MathUtils.clamp(partnerCat.position.x + sideX, this.bounds.minX + 0.6, this.bounds.maxX - 0.6),
        partnerCat.position.y,
        THREE.MathUtils.clamp(partnerCat.position.z + sideZ, this.bounds.minZ + 0.6, this.bounds.maxZ - 0.6)
      );
    } else if (ai.mode === 'stalk_prop' && ai.targetProp) {
      if (ai.targetProp.broken) {
        this._pickNewBuddyGoal(partnerCat, false);
        return;
      }
      ai.targetPos.set(
        ai.targetProp.body.position.x,
        ai.targetProp.body.position.y,
        ai.targetProp.body.position.z
      );
    }

    const dx = ai.targetPos.x - this.position.x;
    const dy = ai.targetPos.y - this.position.y;
    const dz = ai.targetPos.z - this.position.z;
    const horizDist = Math.hypot(dx, dz);

    // Arrival handling
    const arriveRadius = ai.mode === 'stalk_prop' ? 0.88 : ai.mode === 'summoned' ? 0.95 : 0.55;
    if (horizDist <= arriveRadius && Math.abs(dy) < 0.55) {
      this.moveIntent.set(0, 0, 0);
      this.isSprinting = false;

      if (ai.mode === 'stalk_prop' && ai.targetProp) {
        ai.pounceTimer = 0.18; // quick cute butt-wiggle then bat!
        return;
      }

      if (ai.mode === 'summoned') {
        // Arrived beside player — look for a prop right here to help wreck!
        const localProp = this._findBuddyProp(2.6);
        if (localProp) {
          ai.mode = 'stalk_prop';
          ai.targetProp = localProp;
          ai.wantSprint = false;
          ai.modeTimer = 3.5;
          return;
        }
      }

      ai.mode = 'idle';
      ai.modeTimer = 1.1 + Math.random() * 1.5;
      return;
    }

    // Move toward target
    if (horizDist > 0.05) {
      this.moveIntent.set(dx / horizDist, 0, dz / horizDist);
    } else {
      this.moveIntent.set(0, 0, 0);
    }
    this.isSprinting = ai.wantSprint && horizDist > 1.3;

    // Hop up if target is elevated (bench, chair, shelf, or summoned onto desk!)
    if (this.isGrounded && this.jumpCooldown <= 0 && dy > 0.24 && dy < 1.05 && horizDist < 1.15) {
      ai.pounceTimer = 0.16; // brief crouch butt-wiggle before hopping up!
    }
  }

  _findBuddyProp(maxDist = 6.5) {
    let best = null;
    let bestScore = Infinity;
    for (const rec of this.registry.dynamicProps) {
      if (rec.broken) continue;
      const px = rec.body.position.x;
      const py = rec.body.position.y;
      const pz = rec.body.position.z;
      const dy = py - this.position.y;
      if (dy > 0.95 || dy < -1.2) continue;

      const d = Math.hypot(px - this.position.x, pz - this.position.z);
      if (d > maxDist || d < 0.15) continue;

      // Prefer un-scored props on surfaces or floor nearby
      const penalty = rec.scoredFall ? 2.8 : 0.0;
      const score = d + Math.abs(dy) * 0.9 + penalty + Math.random() * 0.8;
      if (score < bestScore) {
        bestScore = score;
        best = rec;
      }
    }
    return best;
  }

  _pickNewBuddyGoal(partnerCat, forceUnstuck = false) {
    const ai = this.ai;
    ai.targetProp = null;

    if (!forceUnstuck && ai.nextBatTimer <= 1.2) {
      const prop = this._findBuddyProp(6.8);
      if (prop) {
        ai.mode = 'stalk_prop';
        ai.targetProp = prop;
        ai.wantSprint = Math.random() < 0.35;
        ai.modeTimer = 4.5;
        return;
      }
    }

    const roll = Math.random();
    if (!forceUnstuck && roll < 0.42 && this.registry.dynamicProps.length > 0) {
      const prop = this._findBuddyProp(7.2);
      if (prop) {
        ai.mode = 'stalk_prop';
        ai.targetProp = prop;
        ai.wantSprint = Math.random() < 0.3;
        ai.modeTimer = 4.8;
        return;
      }
    }

    if (!forceUnstuck && roll < 0.74 && this.registry.climbables.length > 0) {
      const reachable = this.registry.climbables.filter(
        (c) => c.topY <= this.position.y + 0.85 && c.topY >= 0.3
      );
      if (reachable.length > 0) {
        const pick = reachable[Math.floor(Math.random() * reachable.length)];
        ai.mode = 'climb';
        ai.targetPos.set(pick.pos.x, pick.topY + 0.2, pick.pos.z);
        ai.wantSprint = Math.random() < 0.25;
        ai.modeTimer = 4.6;
        return;
      }
    }

    if (!forceUnstuck && roll < 0.86) {
      ai.mode = 'idle';
      ai.modeTimer = 1.0 + Math.random() * 1.4;
      ai.wantSprint = false;
      return;
    }

    // Prowl near partner or an open spot within current level bounds
    if (!forceUnstuck && partnerCat && Math.random() < 0.65) {
      const angle = Math.random() * Math.PI * 2;
      const rad = 1.6 + Math.random() * 2.4;
      ai.targetPos.set(
        THREE.MathUtils.clamp(partnerCat.position.x + Math.cos(angle) * rad, this.bounds.minX + 0.8, this.bounds.maxX - 0.8),
        partnerCat.position.y,
        THREE.MathUtils.clamp(partnerCat.position.z + Math.sin(angle) * rad, this.bounds.minZ + 0.8, this.bounds.maxZ - 0.8)
      );
    } else {
      ai.targetPos.set(
        THREE.MathUtils.lerp(this.bounds.minX + 1.2, this.bounds.maxX - 1.2, Math.random()),
        0.2,
        THREE.MathUtils.lerp(this.bounds.minZ + 1.2, this.bounds.maxZ - 1.2, Math.random())
      );
    }

    ai.mode = 'prowl';
    ai.wantSprint = Math.random() < 0.28; // occasional spontaneous zoomies!
    ai.modeTimer = 3.2 + Math.random() * 2.4;
  }

  // =========================================================================
  // Frame Physics Integration & Visual Sync
  // =========================================================================
  update(dt, elapsed) {
    const clampedDt = Math.min(0.05, Math.max(0.0001, dt));

    // Cooldowns & active timers
    this.jumpCooldown = Math.max(0, this.jumpCooldown - clampedDt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - clampedDt);
    this.swipeCooldown = Math.max(0, this.swipeCooldown - clampedDt);
    this.yankCooldown = Math.max(0, this.yankCooldown - clampedDt);
    this.meowCooldown = Math.max(0, this.meowCooldown - clampedDt);

    this.swipeTimer = Math.max(0, this.swipeTimer - clampedDt);
    this.yankTimer = Math.max(0, this.yankTimer - clampedDt);
    this.meowTimer = Math.max(0, this.meowTimer - clampedDt);
    this.landingSquash = Math.max(0, this.landingSquash - clampedDt * 4.5);

    // Grounded check + coyote time + landing squash
    const wasGrounded = this.isGrounded;
    this.isGrounded = this._checkGrounded();
    if (this.isGrounded) {
      this.coyoteTimer = 0.14;
      if (!wasGrounded && this.prevVy < -1.3) {
        this.landingSquash = THREE.MathUtils.clamp(Math.abs(this.prevVy) / 7.5, 0.18, 1.0);
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - clampedDt);
    }

    // Execute buffered jump immediately on touch-down or within coyote window
    this._tryExecuteBufferedJump();

    // Horizontal locomotion
    const intentLen = this.moveIntent.length();
    const targetSpeed =
      intentLen > 0.02
        ? (this.isSprinting ? this.spec.sprintSpeed : this.spec.moveSpeed) *
          Math.min(1, intentLen)
        : 0;

    const desiredVx = intentLen > 0.02 ? (this.moveIntent.x / intentLen) * targetSpeed : 0;
    const desiredVz = intentLen > 0.02 ? (this.moveIntent.z / intentLen) * targetSpeed : 0;

    const accelRate = this.isGrounded
      ? intentLen > 0.02
        ? 36.0
        : 28.0
      : intentLen > 0.02
        ? 14.0
        : 2.5;
    const blend = 1 - Math.exp(-accelRate * clampedDt);

    this.body.velocity.x = THREE.MathUtils.lerp(this.body.velocity.x, desiredVx, blend);
    this.body.velocity.z = THREE.MathUtils.lerp(this.body.velocity.z, desiredVz, blend);

    // Subtle stair/lip mantle assist when rising or stepping onto stairs/ledges
    if (intentLen > 0.2 && this.body.velocity.y > -1.0 && this.body.velocity.y < 3.2) {
      this._applyStepGlide(this.moveIntent.x / intentLen, this.moveIntent.z / intentLen, clampedDt);
    }

    // Smooth yaw toward movement direction
    const prevYaw = this.yaw;
    if (intentLen > 0.04) {
      const desiredYaw = Math.atan2(this.moveIntent.x, this.moveIntent.z);
      const yawAlpha = 1 - Math.exp(-14.5 * clampedDt);
      this.yaw = lerpAngle(this.yaw, desiredYaw, yawAlpha);
      this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    }
    this.turnRate = normalizeAngle(this.yaw - prevYaw) / clampedDt;

    // Emit occasional 'zoomies' action event while sprinting fast
    const actualHorizSpeed = Math.hypot(this.body.velocity.x, this.body.velocity.z);
    if (this.isSprinting && this.isGrounded && actualHorizSpeed > this.spec.moveSpeed * 1.1) {
      this.zoomiesEmitTimer -= clampedDt;
      if (this.zoomiesEmitTimer <= 0) {
        this.zoomiesEmitTimer = 2.4 + Math.random() * 0.8;
        this.events.emit('cat:action', {
          catId: this.id,
          action: 'zoomies',
          worldPos: this.getWorldPosPlain(),
        });
      }
    } else {
      this.zoomiesEmitTimer = Math.min(this.zoomiesEmitTimer, 0.45);
    }

    // Keep cats safely inside level bounds if pushed hard by dynamic chaos
    const margin = 0.28;
    if (this.body.position.x < this.bounds.minX + margin) {
      this.body.position.x = this.bounds.minX + margin;
      if (this.body.velocity.x < 0) this.body.velocity.x = 0;
    } else if (this.body.position.x > this.bounds.maxX - margin) {
      this.body.position.x = this.bounds.maxX - margin;
      if (this.body.velocity.x > 0) this.body.velocity.x = 0;
    }
    if (this.body.position.z < this.bounds.minZ + margin) {
      this.body.position.z = this.bounds.minZ + margin;
      if (this.body.velocity.z < 0) this.body.velocity.z = 0;
    } else if (this.body.position.z > this.bounds.maxZ - margin) {
      this.body.position.z = this.bounds.maxZ - margin;
      if (this.body.velocity.z > 0) this.body.velocity.z = 0;
    }
    if (this.body.position.y < -1.0) {
      const [sx, sy, sz] = this.startPos;
      this.body.position.set(sx, sy, sz);
      this.body.velocity.set(0, 0, 0);
    }

    this.prevVy = this.body.velocity.y;

    this._syncMeshAndAnimate(clampedDt, elapsed, actualHorizSpeed);
  }

  _syncMeshAndAnimate(clampedDt, elapsed, actualHorizSpeed) {
    // Sync Three.js position & rotation
    this.position.set(
      this.body.position.x,
      this.body.position.y,
      this.body.position.z
    );
    this.mesh.position.copy(this.position);
    this.mesh.rotation.set(0, this.yaw, 0);

    // Animate 3D cat rig
    const swipeProgress =
      this.swipeTimer > 0 ? 1 - this.swipeTimer / this.swipeDuration : 0;
    const yankProgress =
      this.yankTimer > 0 ? 1 - this.yankTimer / this.yankDuration : 0;
    const meowProgress =
      this.meowTimer > 0 ? 1 - this.meowTimer / this.meowDuration : 0;

    this.mesh.animate(
      {
        speed: actualHorizSpeed,
        verticalVelocity: this.body.velocity.y,
        isGrounded: this.isGrounded,
        isSprinting: this.isSprinting,
        isCrouching: this.isCrouching,
        isActive: this.isActive,
        turnRate: this.turnRate,
        swipeProgress,
        swipeSide: this.swipeSide,
        yankProgress,
        meowProgress,
        landingSquash: this.landingSquash,
      },
      clampedDt,
      elapsed
    );
  }

  // =========================================================================
  // Network play: the cat another device simulates is a puppet here. Its body
  // state comes from snapshots; only timers and the animation run locally.
  // =========================================================================
  getNetState() {
    return {
      yaw: this.yaw,
      grounded: this.isGrounded,
      sprint: this.isSprinting,
      crouch: this.isCrouching,
      swipeTimer: this.swipeTimer,
      yankTimer: this.yankTimer,
      meowTimer: this.meowTimer,
      swipeSide: this.swipeSide,
    };
  }

  applyNetState(s, { animation = true } = {}) {
    if (!animation) return;
    this._netYaw = s.yaw;
    this.isGrounded = s.grounded;
    this.isSprinting = s.sprint;
    this.isCrouching = s.crouch;
    this.swipeTimer = s.swipeTimer;
    this.yankTimer = s.yankTimer;
    this.meowTimer = s.meowTimer;
    this.swipeSide = s.swipeSide;
  }

  /** Plays an action's animation (and its sound event) without its effect on the world. */
  playActionLocally(kind) {
    if (kind === 'swipe') {
      if (this.swipeCooldown > 0) return false;
      this.swipeCooldown = 0.27;
      this.swipeSide *= -1;
      this.swipeTimer = this.swipeDuration;
    } else if (kind === 'yank') {
      if (this.yankCooldown > 0) return false;
      this.yankCooldown = 0.32;
      this.yankTimer = this.yankDuration;
    } else if (kind === 'meow') {
      if (this.meowCooldown > 0) return false;
      this.meowCooldown = 0.42;
      this.meowTimer = this.meowDuration;
    } else {
      return false;
    }
    this.events.emit('cat:action', {
      catId: this.id,
      action: kind,
      meowBaseHz: kind === 'meow' ? this.spec.meowBaseHz : undefined,
      worldPos: this.getWorldPosPlain(),
    });
    return true;
  }

  updatePuppet(dt, elapsed) {
    const clampedDt = Math.min(0.05, Math.max(0.0001, dt));
    this.swipeTimer = Math.max(0, this.swipeTimer - clampedDt);
    this.yankTimer = Math.max(0, this.yankTimer - clampedDt);
    this.meowTimer = Math.max(0, this.meowTimer - clampedDt);
    this.swipeCooldown = Math.max(0, this.swipeCooldown - clampedDt);
    this.yankCooldown = Math.max(0, this.yankCooldown - clampedDt);
    this.meowCooldown = Math.max(0, this.meowCooldown - clampedDt);
    const prevYaw = this.yaw;
    if (typeof this._netYaw === 'number') {
      this.yaw = lerpAngle(this.yaw, this._netYaw, 1 - Math.exp(-18 * clampedDt));
      this.forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    }
    this.turnRate = normalizeAngle(this.yaw - prevYaw) / clampedDt;
    const speed = Math.hypot(this.body.velocity.x, this.body.velocity.z);
    this._syncMeshAndAnimate(clampedDt, elapsed, speed);
  }

  _applyStepGlide(dirX, dirZ, dt) {
    const bx = this.body.position.x;
    const by = this.body.position.y;
    const bz = this.body.position.z;
    const footY = by + CAT_FOOT_OFFSET_Y;

    // Probe low shin (footY + 0.05) vs knee height (footY + 0.25) for smooth stair climbing
    _rayFrom.set(bx, footY + 0.05, bz);
    _rayTo.set(bx + dirX * 0.30, footY + 0.05, bz + dirZ * 0.30);
    _rayResult.reset();
    const hitLow = this.world.raycastClosest(
      _rayFrom,
      _rayTo,
      { collisionFilterMask: COLLISION_GROUPS.WORLD, skipBackfaces: true },
      _rayResult
    );
    if (!hitLow || _rayResult.hitNormalWorld.y > 0.55) return;

    _rayFrom.set(bx, footY + 0.26, bz);
    _rayTo.set(bx + dirX * 0.34, footY + 0.26, bz + dirZ * 0.34);
    _rayResult.reset();
    const hitKnee = this.world.raycastClosest(
      _rayFrom,
      _rayTo,
      { collisionFilterMask: COLLISION_GROUPS.WORLD, skipBackfaces: true },
      _rayResult
    );
    if (!hitKnee) {
      // Smooth upward glide over low stair riser / shelf lip
      this.body.position.y += Math.min(0.06, 2.4 * dt);
      if (this.body.velocity.y < 0.8) {
        this.body.velocity.y = 0.8;
      }
    }
  }

  dispose() {
    if (this.mesh) {
      this.scene?.remove(this.mesh);
      disposeHierarchy(this.mesh);
      this.mesh = null;
    }
    if (this.body) {
      this.world?.removeBody(this.body);
      this.body = null;
    }
  }
}
