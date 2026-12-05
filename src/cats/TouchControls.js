/**
 * Multi-touch mobile & tablet controller for iOS Safari, Android Chrome, and iPadOS.
 *
 * Features:
 * - True multi-touch tracking via Touch.identifier (simultaneous left-thumb analog
 *   movement + right-thumb 3D camera orbit + action button taps!)
 * - Dynamic floating/anchored Virtual Analog Joystick with outer-rim auto-Zoomies
 * - Two-finger pinch-to-zoom on the 3D viewport
 * - Ergonomic right-thumb circular action cluster (Swipe, Jump, glowing contextual
 *   Yank/Open, hold-to-Zoomies, Swap Cat, Call Buddy, Meow)
 */
export class TouchControls {
  constructor({ container, domElement, callbacks = {} }) {
    this.container = container || document.body;
    this.domElement = domElement;
    this.callbacks = callbacks;

    this.touchActive = this._detectInitialTouchDevice();
    this.enabled = false; // Enabled during gameplay ('rush' | 'sandbox')
    this.hasNearbyInteractable = false;

    // Left virtual analog stick state
    this.joyTouchId = null;
    this.joyOriginX = 0;
    this.joyOriginY = 0;
    this.joyMaxRadius = 48;
    this.moveX = 0;
    this.moveY = 0;
    this.moveMag = 0;
    this.stickSprint = false;
    this.btnSprintHeld = false;

    // Right-side camera orbit & pinch-to-zoom state
    this.lookTouches = new Map(); // identifier -> { x, y, startX, startY, startTime, moved }
    this.prevPinchDist = null;
    this._pendingYawDelta = 0;
    this._pendingPitchDelta = 0;
    this._pendingZoomDelta = 0;
    this._pendingActions = {
      jump: false,
      swipe: false,
      interact: false,
      swap: false,
      callBuddy: false,
      meow: false,
    };

    this._buildDom();
    this._bindTouchEvents();
    this._syncVisibility();
  }

  _detectInitialTouchDevice() {
    if (typeof window === 'undefined') return false;
    try {
      if (window.matchMedia?.('(pointer: coarse)')?.matches) return true;
      if (
        'ontouchstart' in window &&
        navigator.maxTouchPoints > 0 &&
        window.innerWidth <= 1180
      ) {
        return true;
      }
    } catch {
      // Ignore matchMedia errors
    }
    return false;
  }

  _vibrate(ms = 12) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Ignore unsupported vibration
    }
  }

  _buildDom() {
    this.root = document.createElement('div');
    this.root.className = 'bc-touch-layer is-hidden';
    this.root.setAttribute('aria-label', 'Mobile Touch Controls');

    this.root.innerHTML = `
      <!-- Left Virtual Analog Thumbstick -->
      <div class="bc-joy-zone" id="bc-joy-zone">
        <div class="bc-joy-base" id="bc-joy-base">
          <div class="bc-joy-ring"></div>
          <div class="bc-joy-knob" id="bc-joy-knob">
            <span aria-hidden="true">🐾</span>
          </div>
        </div>
      </div>

      <!-- Right Ergonomic Thumb Action Cluster -->
      <div class="bc-touch-cluster" id="bc-touch-cluster">
        <div class="bc-touch-utility-row">
          <button type="button" class="bc-tbtn bc-tbtn-pill" id="tbtn-swap" aria-label="Swap Cat">
            ⇄ Cat
          </button>
          <button type="button" class="bc-tbtn bc-tbtn-pill" id="tbtn-buddy" aria-label="Summon Partner Cat">
            📣 Buddy
          </button>
          <button type="button" class="bc-tbtn bc-tbtn-pill" id="tbtn-meow" aria-label="Meow">
            😺 Meow
          </button>
        </div>

        <div class="bc-touch-main-pad">
          <button type="button" class="bc-tbtn bc-tbtn-sprint" id="tbtn-sprint" aria-label="Hold to Sprint">
            <span class="bc-tbtn-icon">💨</span>
            <span class="bc-tbtn-lbl">Run</span>
          </button>

          <button type="button" class="bc-tbtn bc-tbtn-yank" id="tbtn-yank" aria-label="Yank Cable or Interact">
            <span class="bc-tbtn-icon">⚡</span>
            <span class="bc-tbtn-lbl">Yank</span>
          </button>

          <button type="button" class="bc-tbtn bc-tbtn-jump" id="tbtn-jump" aria-label="Jump">
            <span class="bc-tbtn-icon">⬆</span>
            <span class="bc-tbtn-lbl">Jump</span>
          </button>

          <button type="button" class="bc-tbtn bc-tbtn-swipe" id="tbtn-swipe" aria-label="Paw Swipe">
            <span class="bc-tbtn-icon">🐾</span>
            <span class="bc-tbtn-lbl">Swipe</span>
          </button>
        </div>
      </div>
    `;

    this.container.appendChild(this.root);

    this.els = {
      joyZone: this.root.querySelector('#bc-joy-zone'),
      joyBase: this.root.querySelector('#bc-joy-base'),
      joyKnob: this.root.querySelector('#bc-joy-knob'),
      btnSwap: this.root.querySelector('#tbtn-swap'),
      btnBuddy: this.root.querySelector('#tbtn-buddy'),
      btnMeow: this.root.querySelector('#tbtn-meow'),
      btnSprint: this.root.querySelector('#tbtn-sprint'),
      btnYank: this.root.querySelector('#tbtn-yank'),
      btnJump: this.root.querySelector('#tbtn-jump'),
      btnSwipe: this.root.querySelector('#tbtn-swipe'),
    };

    const bindTap = (el, actionKey, vibrateMs = 14) => {
      if (!el) return;
      const fire = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._markTouchActive();
        this.callbacks.onUnlockAudio?.();
        this._pendingActions[actionKey] = true;
        el.classList.add('is-pressed');
        this._vibrate(vibrateMs);
      };
      const release = (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.remove('is-pressed');
      };
      el.addEventListener('touchstart', fire, { passive: false });
      el.addEventListener('touchend', release, { passive: false });
      el.addEventListener('touchcancel', release, { passive: false });
      // Also support pointer/click in responsive mobile emulators
      el.addEventListener('mousedown', fire);
      el.addEventListener('mouseup', release);
      el.addEventListener('mouseleave', release);
    };

    bindTap(this.els.btnSwipe, 'swipe', 16);
    bindTap(this.els.btnJump, 'jump', 12);
    bindTap(this.els.btnYank, 'interact', 20);
    bindTap(this.els.btnSwap, 'swap', 12);
    bindTap(this.els.btnBuddy, 'callBuddy', 12);
    bindTap(this.els.btnMeow, 'meow', 10);

    // Hold-to-sprint button
    if (this.els.btnSprint) {
      const startSprint = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._markTouchActive();
        this.callbacks.onUnlockAudio?.();
        this.btnSprintHeld = true;
        this.els.btnSprint.classList.add('is-pressed');
        this._vibrate(10);
      };
      const endSprint = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.btnSprintHeld = false;
        this.els.btnSprint.classList.remove('is-pressed');
      };
      this.els.btnSprint.addEventListener('touchstart', startSprint, { passive: false });
      this.els.btnSprint.addEventListener('touchend', endSprint, { passive: false });
      this.els.btnSprint.addEventListener('touchcancel', endSprint, { passive: false });
      this.els.btnSprint.addEventListener('mousedown', startSprint);
      this.els.btnSprint.addEventListener('mouseup', endSprint);
      this.els.btnSprint.addEventListener('mouseleave', endSprint);
    }
  }

  _markTouchActive() {
    if (!this.touchActive) {
      this.touchActive = true;
      this._syncVisibility();
      this.callbacks.onTouchModeChanged?.(true);
    }
  }

  _syncVisibility() {
    const show = this.touchActive && this.enabled;
    this.root.classList.toggle('is-hidden', !show);
  }

  setEnabled(enabled) {
    const next = Boolean(enabled);
    if (this.enabled === next) return;
    this.enabled = next;
    if (!next) {
      this._resetAllTouches();
    }
    this._syncVisibility();
  }

  setNearbyInteractable(interactable) {
    const has = Boolean(interactable);
    if (has === this.hasNearbyInteractable) return;
    this.hasNearbyInteractable = has;
    this.els.btnYank?.classList.toggle('is-ready', has);
  }

  _resetAllTouches() {
    this.joyTouchId = null;
    this.moveX = 0;
    this.moveY = 0;
    this.moveMag = 0;
    this.stickSprint = false;
    this.btnSprintHeld = false;
    this.lookTouches.clear();
    this.prevPinchDist = null;
    if (this.els.joyBase) {
      this.els.joyBase.style.transform = '';
      this.els.joyBase.classList.remove('is-active', 'is-sprinting');
    }
    if (this.els.joyKnob) {
      this.els.joyKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  _bindTouchEvents() {
    if (typeof window === 'undefined') return;

    // Detect first touch anywhere on screen so mobile UI activates seamlessly
    this._onFirstTouch = () => {
      this._markTouchActive();
    };
    window.addEventListener('touchstart', this._onFirstTouch, {
      passive: true,
      once: true,
    });

    const isInteractiveHudElement = (target) => {
      if (!target || typeof target.closest !== 'function') return false;
      if (target.closest('#bc-joy-zone')) return false;
      return Boolean(
        target.closest(
          'button, a, input, select, .bc-touch-cluster, .bc-interactive, .bc-modal-backdrop'
        )
      );
    };

    this._onTouchStart = (e) => {
      this._markTouchActive();
      if (!this.enabled) return;

      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (isInteractiveHudElement(t.target)) {
          continue;
        }

        const w = window.innerWidth || 800;
        const h = window.innerHeight || 600;
        const inLeftJoyRegion =
          t.target?.closest?.('#bc-joy-zone') ||
          (t.clientX < w * 0.45 && t.clientY > h * 0.3);

        if (inLeftJoyRegion && this.joyTouchId === null) {
          e.preventDefault();
          this.callbacks.onUnlockAudio?.();
          this.joyTouchId = t.identifier;

          const zoneRect = this.els.joyZone.getBoundingClientRect();
          const defaultCenterX = zoneRect.left + zoneRect.width * 0.5;
          const defaultCenterY = zoneRect.top + zoneRect.height * 0.5;

          // Float the joystick center near where the player's thumb landed (clamped safely)
          const clampedX = Math.max(72, Math.min(w * 0.38, t.clientX));
          const clampedY = Math.max(h * 0.46, Math.min(h - 72, t.clientY));
          this.joyOriginX = clampedX;
          this.joyOriginY = clampedY;

          const shiftX = clampedX - defaultCenterX;
          const shiftY = clampedY - defaultCenterY;
          this.els.joyBase.style.transform = `translate(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px)`;
          this.els.joyBase.classList.add('is-active');
          this._updateJoystickFromPoint(t.clientX, t.clientY);
        } else {
          // Right-side / canvas camera look or pinch touch
          e.preventDefault();
          this.callbacks.onUnlockAudio?.();
          this.lookTouches.set(t.identifier, {
            x: t.clientX,
            y: t.clientY,
            startX: t.clientX,
            startY: t.clientY,
            startTime: performance.now(),
            moved: false,
          });
          if (this.lookTouches.size === 2) {
            this.prevPinchDist = this._computeCurrentPinchDist();
          }
        }
      }
    };

    this._onTouchMove = (e) => {
      if (!this.enabled) return;

      let handled = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];

        if (t.identifier === this.joyTouchId) {
          handled = true;
          this._updateJoystickFromPoint(t.clientX, t.clientY);
        } else if (this.lookTouches.has(t.identifier)) {
          handled = true;
          const rec = this.lookTouches.get(t.identifier);
          const dx = t.clientX - rec.x;
          const dy = t.clientY - rec.y;
          rec.x = t.clientX;
          rec.y = t.clientY;

          if (
            !rec.moved &&
            Math.hypot(t.clientX - rec.startX, t.clientY - rec.startY) > 9
          ) {
            rec.moved = true;
          }

          if (this.lookTouches.size === 1) {
            // Single right-thumb drag -> smooth 3D camera orbit
            const sens = 0.0065;
            this._pendingYawDelta -= dx * sens;
            this._pendingPitchDelta += dy * sens;
          }
        }
      }

      if (this.lookTouches.size >= 2) {
        const dist = this._computeCurrentPinchDist();
        if (this.prevPinchDist !== null && dist > 0) {
          const deltaPx = this.prevPinchDist - dist;
          this._pendingZoomDelta += deltaPx * 0.012;
        }
        this.prevPinchDist = dist;
      }

      if (handled) {
        e.preventDefault();
      }
    };

    this._onTouchEndOrCancel = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];

        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.moveX = 0;
          this.moveY = 0;
          this.moveMag = 0;
          this.stickSprint = false;
          this.els.joyBase.style.transform = '';
          this.els.joyBase.classList.remove('is-active', 'is-sprinting');
          this.els.joyKnob.style.transform = 'translate(0px, 0px)';
        } else if (this.lookTouches.has(t.identifier)) {
          const rec = this.lookTouches.get(t.identifier);
          this.lookTouches.delete(t.identifier);

          // Quick tap on open 3D canvas triggers Paw Swipe!
          const dtMs = performance.now() - rec.startTime;
          if (this.enabled && !rec.moved && dtMs < 230 && this.prevPinchDist === null) {
            this._pendingActions.swipe = true;
          }

          if (this.lookTouches.size < 2) {
            this.prevPinchDist = null;
          }
        }
      }
    };

    window.addEventListener('touchstart', this._onTouchStart, { passive: false });
    window.addEventListener('touchmove', this._onTouchMove, { passive: false });
    window.addEventListener('touchend', this._onTouchEndOrCancel, { passive: true });
    window.addEventListener('touchcancel', this._onTouchEndOrCancel, { passive: true });
  }

  _computeCurrentPinchDist() {
    const pts = Array.from(this.lookTouches.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  _updateJoystickFromPoint(clientX, clientY) {
    const dx = clientX - this.joyOriginX;
    const dy = clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joyMaxRadius;

    const clampedDist = Math.min(maxR, dist);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;

    const knobX = nx * clampedDist;
    const knobY = ny * clampedDist;
    this.els.joyKnob.style.transform = `translate(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px)`;

    const norm = clampedDist / maxR;
    if (norm < 0.12) {
      this.moveX = 0;
      this.moveY = 0;
      this.moveMag = 0;
      this.stickSprint = false;
    } else {
      const rescaled = Math.min(1, (norm - 0.12) / 0.88);
      this.moveX = nx * rescaled;
      this.moveY = -ny * rescaled; // Screen up (-Y) -> forward (+1)
      this.moveMag = rescaled;
      this.stickSprint = norm > 0.9;
    }

    this.els.joyBase.classList.toggle('is-sprinting', this.stickSprint || this.btnSprintHeld);
  }

  /**
   * Drains accumulated multi-touch deltas & button presses for the current frame.
   */
  poll() {
    const frame = {
      touchActive: this.touchActive,
      moveX: this.moveX,
      moveY: this.moveY,
      moveMag: this.moveMag,
      sprint: (this.stickSprint || this.btnSprintHeld) && this.moveMag > 0.1,
      yawDelta: this._pendingYawDelta,
      pitchDelta: this._pendingPitchDelta,
      zoomDelta: this._pendingZoomDelta,
      jumpJust: this._pendingActions.jump,
      swipeJust: this._pendingActions.swipe,
      interactJust: this._pendingActions.interact,
      swapJust: this._pendingActions.swap,
      callBuddyJust: this._pendingActions.callBuddy,
      meowJust: this._pendingActions.meow,
    };

    this._pendingYawDelta = 0;
    this._pendingPitchDelta = 0;
    this._pendingZoomDelta = 0;
    this._pendingActions.jump = false;
    this._pendingActions.swipe = false;
    this._pendingActions.interact = false;
    this._pendingActions.swap = false;
    this._pendingActions.callBuddy = false;
    this._pendingActions.meow = false;

    return frame;
  }

  dispose() {
    this._resetAllTouches();
    if (typeof window !== 'undefined') {
      if (this._onFirstTouch) {
        window.removeEventListener('touchstart', this._onFirstTouch);
      }
      if (this._onTouchStart) {
        window.removeEventListener('touchstart', this._onTouchStart);
      }
      if (this._onTouchMove) {
        window.removeEventListener('touchmove', this._onTouchMove);
      }
      if (this._onTouchEndOrCancel) {
        window.removeEventListener('touchend', this._onTouchEndOrCancel);
        window.removeEventListener('touchcancel', this._onTouchEndOrCancel);
      }
    }
    if (this.root) {
      this.root.remove();
      this.root = null;
    }
  }
}
