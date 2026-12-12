import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { ROOM, CAT_SPECS, COLLISION_GROUPS } from '../core/constants.js';
import {
  getPrimaryCharacterId,
  getPartnerCharacterIds,
} from '../characters/index.js';
import { CatController } from './CatController.js';

const _camFwd = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _moveVec = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _targetFocus = new THREE.Vector3();
const _camRayFrom = new CANNON.Vec3();
const _camRayTo = new CANNON.Vec3();

/**
 * Coordinates the active two-cat duo (Byte + chosen partner, e.g. Orange or Pixy),
 * responsive player input, Chaos Buddy AI, cat switching, and the room-clamped
 * third-person / overview orbit camera.
 */
export class CatSystem {
  constructor({ scene, world, registry, events, camera, domElement, partnerCatId = null }) {
    this.scene = scene;
    this.world = world;
    this.registry = registry;
    this.events = events;
    this.camera = camera;
    this.domElement = domElement || (typeof window !== 'undefined' ? window.document.body : null);

    this.inputEnabled = true;
    this.buddyAIEnabled = true;
    this.menuCameraMode = false;

    const partners = getPartnerCharacterIds();
    this.primaryCatId = getPrimaryCharacterId();
    this.partnerCatId =
      partnerCatId && partners.includes(partnerCatId) ? partnerCatId : partners[0];
    this.rosterIds = [this.primaryCatId, this.partnerCatId];
    this.activeCatId = this.primaryCatId;

    // Network play (src/net/). null = local only. 'host' simulates both cats and drives
    // remoteCatId from remoteInput. 'client' predicts its own cat and puppets the other.
    this.netRole = null;
    this.remoteCatId = null;
    this.remoteInput = null;
    this.actionInterceptor = null;

    this.levelBounds = {
      minX: -ROOM.halfW + 0.35,
      maxX: ROOM.halfW - 0.35,
      minZ: -ROOM.halfD + 0.35,
      maxZ: ROOM.halfD - 0.35,
      minY: 0.35,
      maxY: ROOM.height - 0.3,
    };
    this._catWalkBounds = {
      minX: this.levelBounds.minX - 0.15,
      maxX: this.levelBounds.maxX + 0.15,
      minZ: this.levelBounds.minZ - 0.15,
      maxZ: this.levelBounds.maxZ + 0.15,
    };
    this._lastLevelCfg = null;
    this.menuOrbitCenter = new THREE.Vector3(0, 0.52, -0.35);
    this.menuOrbitRadius = 4.9;
    this.menuOrbitHeight = 2.05;

    // Create controllers for the two active cats: primary (Byte) + chosen partner
    this.controllers = {};
    for (const id of this.rosterIds) {
      this.controllers[id] = new CatController({
        spec: CAT_SPECS[id],
        scene,
        world,
        registry,
        events,
      });
    }

    this._syncActiveFlags();

    // Input state
    this.keys = new Set();
    this._pointerDown = false;
    this._pointerButton = 0;
    this._pointerDragging = false;
    this._pointerStartX = 0;
    this._pointerStartY = 0;
    this._pointerLastX = 0;
    this._pointerLastY = 0;
    this._pointerDownTime = 0;

    // Third-person orbit camera state
    this.camYaw = 0.0;
    this.camPitch = 0.38;
    this.targetDistance = 3.1;
    this.currentDistance = 3.1;
    this.overviewYaw = 0.45;
    this._switchLerpBoost = 0;

    const active = this.controllers[this.activeCatId];
    this.cameraFocus = new THREE.Vector3(
      active.position.x,
      active.position.y + 0.22,
      active.position.z
    );
    this._smoothedCamPos = new THREE.Vector3(
      active.position.x,
      active.position.y + 1.35,
      active.position.z + this.currentDistance
    );

    this._bindEvents();
    this._updateCamera(0.016, 0, true);
  }

  getOtherCatId(catId = this.activeCatId) {
    return catId === this.primaryCatId ? this.partnerCatId : this.primaryCatId;
  }

  getRosterIds() {
    return [...this.rosterIds];
  }

  _resolveSpawnPos(catId, levelCfg) {
    if (!levelCfg) return CAT_SPECS[catId]?.startPos || [0, 0.35, 1.0];
    const explicit = levelCfg.catStarts?.[catId] || levelCfg[`${catId}Start`];
    if (Array.isArray(explicit) && explicit.length >= 3) return explicit;
    if (catId === this.primaryCatId && Array.isArray(levelCfg.byteStart)) {
      return levelCfg.byteStart;
    }
    if (Array.isArray(levelCfg.orangeStart)) {
      return levelCfg.orangeStart;
    }
    return CAT_SPECS[catId]?.startPos || [0.8, 0.35, 0.8];
  }

  /**
   * Swaps the second (partner) cat in the 2-cat roster (e.g. Orange <-> Pixy),
   * keeping Byte always playable.
   */
  setPartnerCat(partnerId) {
    const partners = getPartnerCharacterIds();
    const nextId = partners.includes(partnerId) ? partnerId : partners[0];
    if (!nextId || nextId === this.partnerCatId) return this.partnerCatId;

    const oldPartnerId = this.partnerCatId;
    const oldCtrl = this.controllers[oldPartnerId];
    if (oldCtrl) {
      oldCtrl.dispose();
      delete this.controllers[oldPartnerId];
    }

    this.partnerCatId = nextId;
    this.rosterIds = [this.primaryCatId, this.partnerCatId];

    const newCtrl = new CatController({
      spec: CAT_SPECS[this.partnerCatId],
      scene: this.scene,
      world: this.world,
      registry: this.registry,
      events: this.events,
    });
    const spawnPos = this._resolveSpawnPos(this.partnerCatId, this._lastLevelCfg);
    newCtrl.setLevelConfig(this._catWalkBounds, spawnPos);
    newCtrl.reset();
    this.controllers[this.partnerCatId] = newCtrl;

    if (this.activeCatId === oldPartnerId) {
      this.activeCatId = this.partnerCatId;
    }
    if (this.netLocalCatId === oldPartnerId) {
      this.netLocalCatId = this.partnerCatId;
    }
    if (this.remoteCatId === oldPartnerId) {
      this.remoteCatId = this.partnerCatId;
    }

    this._syncActiveFlags();
    return this.partnerCatId;
  }

  _syncActiveFlags() {
    for (const id of this.rosterIds) {
      const ctrl = this.controllers[id];
      if (!ctrl) continue;
      const active =
        !this.menuCameraMode &&
        (id === this.activeCatId || Boolean(this.netRole) || Boolean(this._coopActive));
      ctrl.isActive = active;
      ctrl.mesh.setActiveIndicator(active);
    }
  }

  // =========================================================================
  // Input Listeners (Keyboard + Seamless Drag Orbit + Pointer Lock + Wheel)
  // =========================================================================
  _bindEvents() {
    if (typeof window === 'undefined') return;

    this._onKeyDown = (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const code = e.code;
      this.keys.add(code);

      if (!this.inputEnabled) return;

      if (
        code === 'Space' ||
        code === 'Tab' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (e.repeat) return;

      switch (code) {
        case 'Space':
          this.triggerJump();
          break;
        case 'KeyF':
          this.triggerSwipe();
          break;
        case 'KeyE':
          this.triggerInteract();
          break;
        case 'KeyM':
          this.triggerMeow();
          break;
        case 'Tab':
        case 'KeyC':
          this.switchCat();
          break;
        case 'KeyQ':
          this.callBuddy();
          break;
        case 'KeyL':
          this._togglePointerLock();
          break;
        default:
          break;
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this._pointerDown = false;
      this._pointerDragging = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    if (!this.domElement) return;

    this._onContextMenu = (e) => {
      e.preventDefault();
    };

    this._onMouseDown = (e) => {
      if (this._touchModeActive) return;
      // Only handle primary/middle/secondary clicks directly on the canvas element
      if (e.target !== this.domElement) return;

      const isLocked =
        typeof document !== 'undefined' &&
        document.pointerLockElement === this.domElement;

      if (isLocked) {
        if (!this.inputEnabled) return;
        if (e.button === 0) {
          this.triggerSwipe();
        } else if (e.button === 2) {
          this.triggerInteract();
        }
        return;
      }

      this._pointerDown = true;
      this._pointerButton = e.button;
      this._pointerDragging = false;
      this._pointerStartX = e.clientX;
      this._pointerStartY = e.clientY;
      this._pointerLastX = e.clientX;
      this._pointerLastY = e.clientY;
      this._pointerDownTime = performance.now();
    };

    this._onMouseMove = (e) => {
      if (this.menuCameraMode) return;

      const isLocked =
        typeof document !== 'undefined' &&
        document.pointerLockElement === this.domElement;

      if (isLocked) {
        if (!this.inputEnabled) return;
        const sens = 0.0028;
        this.camYaw -= (e.movementX || 0) * sens;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + (e.movementY || 0) * sens,
          -0.08,
          1.20
        );
        return;
      }

      if (!this._pointerDown) return;

      const dxTotal = e.clientX - this._pointerStartX;
      const dyTotal = e.clientY - this._pointerStartY;
      if (!this._pointerDragging && Math.hypot(dxTotal, dyTotal) > 5) {
        this._pointerDragging = true;
      }

      if (this._pointerDragging) {
        const dx = e.clientX - this._pointerLastX;
        const dy = e.clientY - this._pointerLastY;
        const dragSens = 0.0052;
        this.camYaw -= dx * dragSens;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + dy * dragSens,
          -0.08,
          1.20
        );
      }

      this._pointerLastX = e.clientX;
      this._pointerLastY = e.clientY;
    };

    this._onMouseUp = (e) => {
      if (this._touchModeActive) {
        this._pointerDown = false;
        this._pointerDragging = false;
        return;
      }
      if (!this._pointerDown) return;
      const wasDragging = this._pointerDragging;
      const btn = this._pointerButton;
      const elapsedMs = performance.now() - this._pointerDownTime;

      this._pointerDown = false;
      this._pointerDragging = false;

      if (!this.inputEnabled || this.menuCameraMode) return;

      // Quick click without dragging triggers Paw Swipe (Left) or Bite & Yank (Right)!
      if (!wasDragging && elapsedMs < 360 && e.target === this.domElement) {
        if (btn === 0) {
          this.triggerSwipe();
        } else if (btn === 2) {
          this.triggerInteract();
        }
      }
    };

    this._onWheel = (e) => {
      if (this.menuCameraMode) return;
      if (e.target === this.domElement) {
        e.preventDefault();
      }
      const delta = Math.sign(e.deltaY) * 0.28;
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance + delta,
        1.8,
        5.2
      );
    };

    this.domElement.addEventListener('contextmenu', this._onContextMenu);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    this.domElement.addEventListener('wheel', this._onWheel, { passive: false });
  }

  _togglePointerLock() {
    if (typeof document === 'undefined' || !this.domElement) return;
    try {
      if (document.pointerLockElement === this.domElement) {
        document.exitPointerLock?.();
      } else if (this.inputEnabled && !this.menuCameraMode) {
        const req = this.domElement.requestPointerLock?.();
        if (req && typeof req.catch === 'function') {
          req.catch(() => {});
        }
      }
    } catch {
      // Ignore browser security restrictions on pointer lock
    }
  }

  // =========================================================================
  // Public API Required by Basement Catastrophe
  // =========================================================================
  reset() {
    this.keys.clear();
    for (const id of this.rosterIds) {
      this.controllers[id]?.reset();
    }
    this.activeCatId =
      this.netRole && this.netLocalCatId && this.controllers[this.netLocalCatId]
        ? this.netLocalCatId
        : this.primaryCatId;
    this._syncActiveFlags();

    this.camYaw = 0.0;
    this.camPitch = 0.38;
    this.targetDistance = 3.1;
    this.currentDistance = 3.1;
    this._switchLerpBoost = 0;

    const active = this.controllers[this.activeCatId];
    this.cameraFocus.set(
      active.position.x,
      active.position.y + 0.22,
      active.position.z
    );
    this._updateCamera(0.016, 0, true);
  }

  /** Assigns cats for network play; bypasses the swap lock that switchCat applies then. */
  setNetRole(role, localCatId = this.primaryCatId) {
    this.netRole = role || null;
    this.netLocalCatId = this.netRole ? localCatId : null;
    this.remoteInput = null;
    const otherId = this.getOtherCatId(localCatId);
    this.remoteCatId = this.netRole ? otherId : null;
    if (this.netRole) {
      this._netForceSwitch = true;
      this.switchCat(localCatId);
      this._netForceSwitch = false;
    }
    this._syncActiveFlags();
  }

  _doAction(ctrl, kind) {
    if (this.actionInterceptor && ctrl.id === this.activeCatId) {
      return this.actionInterceptor(ctrl, kind);
    }
    switch (kind) {
      case 'jump':
        return ctrl.requestJump();
      case 'swipe':
        return ctrl.swipe();
      case 'yank':
        return ctrl.interact();
      case 'meow':
        return ctrl.meow();
      default:
        return false;
    }
  }

  switchCat(targetId = null) {
    // In network play each device owns one cat for the whole session
    if (this.netRole && !this._netForceSwitch) return this.getActiveCat();
    const nextId =
      targetId && this.controllers[targetId]
        ? targetId
        : this.getOtherCatId(this.activeCatId);

    if (nextId !== this.activeCatId) {
      // Clear movement on the cat we're leaving so it transitions cleanly to AI
      const prev = this.controllers[this.activeCatId];
      prev.moveIntent.set(0, 0, 0);
      prev.isSprinting = false;
      prev.isCrouching = false;

      this.activeCatId = nextId;
      this._switchLerpBoost = 0.45;
      this._syncActiveFlags();
    }

    const active = this.controllers[this.activeCatId];
    this.events.emit('cat:switched', {
      activeCatId: this.activeCatId,
      worldPos: active.getWorldPosPlain(),
    });

    return this.getActiveCat();
  }

  setBuddyAI(enabled) {
    this.buddyAIEnabled = Boolean(enabled);
    if (!this.buddyAIEnabled) {
      const buddy = this.controllers[this.getOtherCatId(this.activeCatId)];
      if (buddy) {
        buddy.moveIntent.set(0, 0, 0);
        buddy.isSprinting = false;
        buddy.isCrouching = false;
      }
    }
  }

  setInputEnabled(enabled) {
    this.inputEnabled = Boolean(enabled);
    if (!this.inputEnabled) {
      this.keys.clear();
      const active = this.controllers[this.activeCatId];
      active.moveIntent.set(0, 0, 0);
      active.isSprinting = false;
      active.isCrouching = false;

      if (
        typeof document !== 'undefined' &&
        document.pointerLockElement === this.domElement
      ) {
        document.exitPointerLock?.();
      }
    }
  }

  setMenuCameraMode(enabled) {
    const next = Boolean(enabled);
    this.menuCameraMode = next;
    this._syncActiveFlags();

    if (
      next &&
      typeof document !== 'undefined' &&
      document.pointerLockElement === this.domElement
    ) {
      document.exitPointerLock?.();
    } else if (!next) {
      this._switchLerpBoost = 0.4;
    }
  }

  getActiveCat() {
    return this.controllers[this.activeCatId].getPublicInfo();
  }

  getCats() {
    const out = {};
    for (const id of this.rosterIds) {
      if (this.controllers[id]) {
        out[id] = this.controllers[id].getPublicInfo();
      }
    }
    return out;
  }

  getNearbyInteractable() {
    const active = this.controllers[this.activeCatId];
    const primary = this.registry.findNearestInteractable(active.position, 0.25);
    if (primary || !this._coopActive) return primary;
    const buddy = this.controllers[this.getOtherCatId(this.activeCatId)];
    return buddy ? this.registry.findNearestInteractable(buddy.position, 0.25) : null;
  }

  triggerJump() {
    if (!this.inputEnabled) return false;
    return this._doAction(this.controllers[this.activeCatId], 'jump');
  }

  triggerSwipe() {
    if (!this.inputEnabled) return false;
    return this._doAction(this.controllers[this.activeCatId], 'swipe');
  }

  triggerInteract() {
    if (!this.inputEnabled) return false;
    return this._doAction(this.controllers[this.activeCatId], 'yank');
  }

  triggerMeow() {
    if (!this.inputEnabled) return false;
    return this._doAction(this.controllers[this.activeCatId], 'meow');
  }

  callBuddy() {
    if (this.netRole) return false;
    const active = this.controllers[this.activeCatId];
    const buddy = this.controllers[this.getOtherCatId(this.activeCatId)];
    if (!buddy) return false;
    buddy.summonToPartner(active, 0);
    return true;
  }

  // =========================================================================
  // Main Per-Frame Update
  // =========================================================================
  update(dt, elapsed, gamepadFrame = null, touchFrame = null) {
    const clampedDt = Math.min(0.05, Math.max(0.0001, dt));
    const active = this.controllers[this.activeCatId];
    const buddyId = this.getOtherCatId(this.activeCatId);
    const buddy = this.controllers[buddyId];

    if (touchFrame && touchFrame.touchActive) {
      this._touchModeActive = true;
    }

    const p1 = gamepadFrame && gamepadFrame.p1 ? gamepadFrame.p1 : null;
    const p2 =
      gamepadFrame && gamepadFrame.coopActive && gamepadFrame.p2
        ? gamepadFrame.p2
        : null;

    const prevCoop = Boolean(this._coopActive);
    this._coopActive = Boolean(
      p2 && this.inputEnabled && !this.menuCameraMode && !this.netRole
    );
    if (prevCoop !== this._coopActive) {
      this._syncActiveFlags();
    }

    // Apply Right-Stick analog camera orbit & D-Pad zoom from Controller 1
    if (p1 && this.inputEnabled && !this.menuCameraMode) {
      if (Math.abs(p1.lookX) > 0.001 || Math.abs(p1.lookY) > 0.001) {
        const yawSpeed = 2.65;
        const pitchSpeed = 1.85;
        this.camYaw -= p1.lookX * yawSpeed * clampedDt;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + p1.lookY * pitchSpeed * clampedDt,
          -0.08,
          1.20
        );
      }
      if (p1.zoomDelta) {
        this.targetDistance = THREE.MathUtils.clamp(
          this.targetDistance + p1.zoomDelta,
          1.8,
          5.2
        );
      }

      if (p1.swapJust) this.switchCat();
      if (p1.callBuddyJust) this.callBuddy();
      if (p1.jumpJust) this._doAction(active, 'jump');
      if (p1.swipeJust) this._doAction(active, 'swipe');
      if (p1.interactJust) this._doAction(active, 'yank');
      if (p1.meowJust) this._doAction(active, 'meow');
    }

    // Apply Multi-Touch camera drag, pinch-zoom & touch action cluster
    if (touchFrame && this.inputEnabled && !this.menuCameraMode) {
      if (touchFrame.yawDelta || touchFrame.pitchDelta) {
        this.camYaw += touchFrame.yawDelta;
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch + touchFrame.pitchDelta,
          -0.08,
          1.20
        );
      }
      if (touchFrame.zoomDelta) {
        this.targetDistance = THREE.MathUtils.clamp(
          this.targetDistance + touchFrame.zoomDelta,
          1.8,
          5.2
        );
      }
      if (touchFrame.swapJust) this.switchCat();
      if (touchFrame.callBuddyJust) this.callBuddy();
      if (touchFrame.jumpJust) this._doAction(active, 'jump');
      if (touchFrame.swipeJust) this._doAction(active, 'swipe');
      if (touchFrame.interactJust) this._doAction(active, 'yank');
      if (touchFrame.meowJust) this._doAction(active, 'meow');
    }

    // 1. Player 1 Controls on Active Cat (Keyboard + Controller 1 + Mobile Touch Stick)
    if (this.inputEnabled && !this.menuCameraMode) {
      this._applyPlayerMovement(active, p1, touchFrame);
    } else {
      active.moveIntent.set(0, 0, 0);
      active.isSprinting = false;
      active.isCrouching = false;
    }

    // 2. Player 2 Couch Co-Op, Remote Net Player, OR Autonomous Chaos Buddy AI on Second Cat
    if (buddy) {
      if (this.netRole === 'client') {
        // The other cat is simulated on the host; snapshots move it here
      } else if (this.netRole === 'host' && this.remoteInput && buddyId === this.remoteCatId) {
        this._applyRemoteInput(buddy, this.remoteInput);
      } else if (this.netRole === 'host' && buddyId === this.remoteCatId) {
        buddy.moveIntent.set(0, 0, 0);
        buddy.isSprinting = false;
        buddy.isCrouching = false;
      } else if (this._coopActive && p2) {
        if (p2.jumpJust) buddy.requestJump();
        if (p2.swipeJust) buddy.swipe();
        if (p2.interactJust) buddy.interact();
        if (p2.meowJust) buddy.meow();
        this._applyGamepadMovementOnly(buddy, p2);
      } else if (this.buddyAIEnabled && !this.menuCameraMode) {
        buddy.updateBuddyAI(clampedDt, elapsed, active);
      } else {
        buddy.moveIntent.set(0, 0, 0);
        buddy.isSprinting = false;
        buddy.isCrouching = false;
      }
    }

    // 3. Step both cats' locomotion & visual animations
    if (this.netRole === 'client') {
      active.update(clampedDt, elapsed);
      buddy?.updatePuppet(clampedDt, elapsed);
    } else {
      for (const id of this.rosterIds) {
        this.controllers[id]?.update(clampedDt, elapsed);
      }
    }

    // 4. Update Third-Person / Co-Op / Menu Overview Camera
    this._updateCamera(clampedDt, elapsed, false);
  }

  _computeCameraAxes() {
    this.camera.getWorldDirection(_camFwd);
    _camFwd.y = 0;
    if (_camFwd.lengthSq() < 1e-5) {
      _camFwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    } else {
      _camFwd.normalize();
    }
    _camRight.crossVectors(_camFwd, _worldUp).normalize();
  }

  _applyPlayerMovement(activeCat, p1 = null, touchFrame = null) {
    this._computeCameraAxes();

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;

    _moveVec.set(0, 0, 0);
    if (moveF !== 0 || moveR !== 0) {
      _moveVec
        .addScaledVector(_camFwd, moveF)
        .addScaledVector(_camRight, moveR)
        .normalize();
    } else if (touchFrame && touchFrame.moveMag > 0.01) {
      _moveVec
        .addScaledVector(_camFwd, touchFrame.moveY)
        .addScaledVector(_camRight, touchFrame.moveX);
      if (_moveVec.lengthSq() > 1.0) _moveVec.normalize();
    } else if (p1 && p1.moveMag > 0.01) {
      // Analog stick preserves smooth 0..1 walk/stalk/trot magnitude!
      _moveVec
        .addScaledVector(_camFwd, p1.moveY)
        .addScaledVector(_camRight, p1.moveX);
      if (_moveVec.lengthSq() > 1.0) _moveVec.normalize();
    }

    activeCat.moveIntent.copy(_moveVec);
    const kbSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const padSprint = Boolean(p1 && p1.sprint);
    const touchSprint = Boolean(touchFrame && touchFrame.sprint);
    activeCat.isSprinting =
      (kbSprint || padSprint || touchSprint) && _moveVec.lengthSq() > 0.01;

    const kbCrouch =
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight') ||
      this.keys.has('KeyX');
    const padCrouch = Boolean(p1 && p1.crouch);
    activeCat.isCrouching =
      (kbCrouch || padCrouch) &&
      activeCat.isGrounded &&
      _moveVec.lengthSq() < 0.04;
  }

  _applyRemoteInput(catCtrl, input) {
    if (!this.inputEnabled || this.menuCameraMode) {
      catCtrl.moveIntent.set(0, 0, 0);
      catCtrl.isSprinting = false;
      catCtrl.isCrouching = false;
      return;
    }
    catCtrl.moveIntent.set(input.mx || 0, 0, input.mz || 0);
    if (catCtrl.moveIntent.lengthSq() > 1.0) catCtrl.moveIntent.normalize();
    const moving = catCtrl.moveIntent.lengthSq() > 0.01;
    catCtrl.isSprinting = Boolean(input.sprint) && moving;
    catCtrl.isCrouching = Boolean(input.crouch) && catCtrl.isGrounded && !moving;
  }

  _applyGamepadMovementOnly(catCtrl, padState) {
    this._computeCameraAxes();
    _moveVec.set(0, 0, 0);
    if (padState.moveMag > 0.01) {
      _moveVec
        .addScaledVector(_camFwd, padState.moveY)
        .addScaledVector(_camRight, padState.moveX);
      if (_moveVec.lengthSq() > 1.0) _moveVec.normalize();
    }
    catCtrl.moveIntent.copy(_moveVec);
    catCtrl.isSprinting = Boolean(padState.sprint) && _moveVec.lengthSq() > 0.01;
    catCtrl.isCrouching =
      Boolean(padState.crouch) &&
      catCtrl.isGrounded &&
      _moveVec.lengthSq() < 0.04;
  }

  setLevelConfig(levelCfg) {
    if (!levelCfg) return;
    this._lastLevelCfg = levelCfg;
    if (levelCfg.bounds) {
      this.levelBounds = { ...levelCfg.bounds };
    }
    if (Array.isArray(levelCfg.menuOrbitCenter)) {
      this.menuOrbitCenter.set(...levelCfg.menuOrbitCenter);
    }
    if (typeof levelCfg.menuOrbitRadius === 'number') {
      this.menuOrbitRadius = levelCfg.menuOrbitRadius;
    }
    if (typeof levelCfg.menuOrbitHeight === 'number') {
      this.menuOrbitHeight = levelCfg.menuOrbitHeight;
    }

    this._catWalkBounds = {
      minX: this.levelBounds.minX - 0.15,
      maxX: this.levelBounds.maxX + 0.15,
      minZ: this.levelBounds.minZ - 0.15,
      maxZ: this.levelBounds.maxZ + 0.15,
    };

    for (const id of this.rosterIds) {
      const ctrl = this.controllers[id];
      if (!ctrl) continue;
      ctrl.setLevelConfig(this._catWalkBounds, this._resolveSpawnPos(id, levelCfg));
    }
    this.reset();
  }

  _clampInsideRoom(vec) {
    vec.x = THREE.MathUtils.clamp(vec.x, this.levelBounds.minX, this.levelBounds.maxX);
    vec.y = THREE.MathUtils.clamp(vec.y, this.levelBounds.minY, this.levelBounds.maxY);
    vec.z = THREE.MathUtils.clamp(vec.z, this.levelBounds.minZ, this.levelBounds.maxZ);
    return vec;
  }

  /**
   * Pulls desired camera position smoothly in front of any solid interior/exterior
   * wall between cameraFocus and desiredPos so narrow corridors & bedrooms never block the view!
   */
  _resolveCameraWallObstruction(focus, desiredPos) {
    if (!this.world || typeof this.world.raycastAll !== 'function') return;

    _camRayFrom.set(focus.x, focus.y + 0.08, focus.z);
    _camRayTo.set(desiredPos.x, desiredPos.y, desiredPos.z);

    let closestFraction = 1.0;
    this.world.raycastAll(
      _camRayFrom,
      _camRayTo,
      { collisionFilterMask: COLLISION_GROUPS.WORLD, skipBackfaces: false },
      (res) => {
        const tag = String(res.body?.userData?.tag || '');
        if (
          tag.startsWith('wall') ||
          tag === 'garden_hedge' ||
          tag === 'door_closed'
        ) {
          if (res.distance > 0.15) {
            const totalLen = focus.distanceTo(desiredPos) || 1;
            const frac = res.distance / totalLen;
            if (frac < closestFraction) {
              closestFraction = frac;
            }
          }
        }
      }
    );

    if (closestFraction < 0.995) {
      const totalLen = focus.distanceTo(desiredPos);
      const safeDist = Math.max(0.68, closestFraction * totalLen - 0.24);
      const t = safeDist / Math.max(0.001, totalLen);
      desiredPos.lerpVectors(focus, desiredPos, t);
    }
  }

  _updateCamera(dt, elapsed, snap = false) {
    if (!this.camera) return;

    if (this.menuCameraMode) {
      // Gentle cozy overview orbiting the active level's focal area
      this.overviewYaw += dt * 0.22;
      _targetFocus.copy(this.menuOrbitCenter);

      const orbitRadius = this.menuOrbitRadius;
      _desiredCamPos.set(
        _targetFocus.x + Math.sin(this.overviewYaw) * orbitRadius,
        this.menuOrbitHeight + Math.sin(elapsed * 0.55) * 0.12,
        _targetFocus.z + Math.cos(this.overviewYaw) * orbitRadius
      );
      this._clampInsideRoom(_desiredCamPos);
      this._resolveCameraWallObstruction(_targetFocus, _desiredCamPos);

      const alpha = snap ? 1.0 : 1 - Math.exp(-5.0 * dt);
      this.cameraFocus.lerp(_targetFocus, alpha);
      this._smoothedCamPos.lerp(_desiredCamPos, alpha);

      this.camera.position.copy(this._smoothedCamPos);
      this.camera.lookAt(this.cameraFocus);
      return;
    }

    // Gameplay third-person orbit camera (frames both cats smoothly in 2P Co-Op!)
    const active = this.controllers[this.activeCatId];
    const buddy = this.controllers[this.getOtherCatId(this.activeCatId)] || active;

    let coopExtraDist = 0;
    if (this._coopActive) {
      _targetFocus.set(
        active.position.x * 0.62 + buddy.position.x * 0.38,
        Math.max(active.position.y, buddy.position.y) * 0.5 +
          Math.min(active.position.y, buddy.position.y) * 0.5 +
          0.24,
        active.position.z * 0.62 + buddy.position.z * 0.38
      );
      const sep = active.position.distanceTo(buddy.position);
      coopExtraDist = THREE.MathUtils.clamp((sep - 1.6) * 0.45, 0, 2.2);
    } else {
      _targetFocus.set(
        active.position.x,
        active.position.y + 0.22,
        active.position.z
      );
    }

    if (this._switchLerpBoost > 0) {
      this._switchLerpBoost = Math.max(0, this._switchLerpBoost - dt);
    }

    const focusSpeed = this._switchLerpBoost > 0 ? 10.5 : 18.0;
    const focusAlpha = snap ? 1.0 : 1 - Math.exp(-focusSpeed * dt);
    this.cameraFocus.lerp(_targetFocus, focusAlpha);

    const effectiveTargetDist = Math.min(5.6, this.targetDistance + coopExtraDist);
    const zoomAlpha = snap ? 1.0 : 1 - Math.exp(-12.0 * dt);
    this.currentDistance = THREE.MathUtils.lerp(
      this.currentDistance,
      effectiveTargetDist,
      zoomAlpha
    );

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    _desiredCamPos.set(
      this.cameraFocus.x + this.currentDistance * cosP * Math.sin(this.camYaw),
      this.cameraFocus.y + this.currentDistance * sinP,
      this.cameraFocus.z + this.currentDistance * cosP * Math.cos(this.camYaw)
    );

    // Clamp inside level bounds AND pull forward in front of interior walls!
    this._clampInsideRoom(_desiredCamPos);
    this._resolveCameraWallObstruction(this.cameraFocus, _desiredCamPos);

    const posAlpha = snap ? 1.0 : 1 - Math.exp(-20.0 * dt);
    this._smoothedCamPos.lerp(_desiredCamPos, posAlpha);
    this._clampInsideRoom(this._smoothedCamPos);

    this.camera.position.copy(this._smoothedCamPos);
    this.camera.lookAt(this.cameraFocus);
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
      window.removeEventListener('mousemove', this._onMouseMove);
      window.removeEventListener('mouseup', this._onMouseUp);
    }
    if (this.domElement) {
      this.domElement.removeEventListener('contextmenu', this._onContextMenu);
      this.domElement.removeEventListener('mousedown', this._onMouseDown);
      this.domElement.removeEventListener('wheel', this._onWheel);
    }
  }
}
