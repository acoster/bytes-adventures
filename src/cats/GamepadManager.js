const STICK_DEADZONE = 0.16;
const TRIGGER_THRESHOLD = 0.35;

/**
 * Applies a smooth radial deadzone to a 2D analog stick pair [x, y],
 * returning [rx, ry, magnitude] with magnitude in [0, 1].
 */
function applyRadialDeadzone(rawX = 0, rawY = 0, deadzone = STICK_DEADZONE) {
  const mag = Math.hypot(rawX, rawY);
  if (mag <= deadzone) {
    return [0, 0, 0];
  }
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  const inv = scaled / mag;
  return [rawX * inv, rawY * inv, scaled];
}

function isBtnPressed(pad, idx, threshold = 0.5) {
  if (!pad || !pad.buttons || !pad.buttons[idx]) return false;
  const b = pad.buttons[idx];
  return Boolean(b.pressed || (typeof b.value === 'number' && b.value > threshold));
}

/**
 * Native W3C Gamepad API manager tuned for Xbox Series X|S / Xbox One Edge
 * browser ("Use game controls") as well as PC/Mac Xbox & DualSense controllers.
 *
 * Supports:
 * - Full Start Screen & Game Over Modal controller navigation (zero mouse needed)
 * - 1-Controller Solo Tag-Team play (LB/RB swaps Byte <-> Orange)
 * - Automatic 2-Controller Couch Co-Op (Controller 1 = Active Cat, Controller 2 = Partner Cat!)
 * - Dual-motor haptic rumble feedback on swipes, cable yanks, and big crashes
 */
export class GamepadManager {
  constructor({ events }) {
    this.events = events;
    this.connectedCount = 0;
    this.coopActive = false;
    this.gamepadActive = false;

    // Edge-trigger button state per pad slot [0, 1]
    this._prevButtons = [new Array(18).fill(false), new Array(18).fill(false)];
    this._prevMenuStickDir = 0;
    this._p2IdleTimer = 0;

    this._bindHaptics();
    this._bindConnectionEvents();
  }

  _bindConnectionEvents() {
    if (typeof window === 'undefined') return;
    window.addEventListener('gamepadconnected', () => {
      this._refreshConnectedPads();
    });
    window.addEventListener('gamepaddisconnected', () => {
      this._refreshConnectedPads();
    });
  }

  _bindHaptics() {
    if (!this.events) return;

    this.events.on('cat:action', ({ action } = {}) => {
      if (action === 'swipe') {
        this.rumbleAll(75, 0.15, 0.42);
      } else if (action === 'yank') {
        this.rumbleAll(120, 0.38, 0.65);
      }
    });

    this.events.on('cable:unplugged', () => {
      this.rumbleAll(210, 0.65, 0.9);
    });

    this.events.on('chaos:score', ({ points = 50 } = {}) => {
      if (points >= 150) {
        const strong = Math.min(1.0, points / 320);
        this.rumbleAll(165, strong * 0.7, strong * 0.95);
      }
    });
  }

  rumblePad(pad, durationMs = 100, strongMagnitude = 0.4, weakMagnitude = 0.5) {
    if (!pad) return;
    const actuator = pad.vibrationActuator;
    if (actuator && typeof actuator.playEffect === 'function') {
      try {
        const p = actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
        });
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        // Ignore unsupported vibration implementations
      }
    }
  }

  rumbleAll(durationMs = 100, strongMagnitude = 0.4, weakMagnitude = 0.5) {
    if (!this.gamepadActive) return;
    const pads = this._getValidPads();
    for (let i = 0; i < Math.min(2, pads.length); i++) {
      this.rumblePad(pads[i], durationMs, strongMagnitude, weakMagnitude);
    }
  }

  _getValidPads() {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.getGamepads !== 'function'
    ) {
      return [];
    }
    let raw;
    try {
      raw = navigator.getGamepads();
    } catch {
      return [];
    }
    if (!raw) return [];
    const list = [];
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i];
      if (p && p.connected) {
        list.push(p);
      }
    }
    return list;
  }

  _refreshConnectedPads() {
    const pads = this._getValidPads();
    this.connectedCount = pads.length;
    if (pads.length > 0) {
      this.gamepadActive = true;
    } else {
      this.gamepadActive = false;
      this.coopActive = false;
    }
    return pads;
  }

  _consumeJustPressed(slotIdx, pad) {
    const prev = this._prevButtons[slotIdx];
    const justPressed = new Array(18).fill(false);

    for (let i = 0; i < 17; i++) {
      const threshold = i === 6 || i === 7 ? TRIGGER_THRESHOLD : 0.5;
      const nowDown = isBtnPressed(pad, i, threshold);
      justPressed[i] = nowDown && !prev[i];
      prev[i] = nowDown;
    }
    return justPressed;
  }

  /**
   * Polls up to 2 Xbox/standard controllers each frame.
   * Returns rich input frame state for main.js, CatSystem, and HudSystem.
   */
  poll(dt, { mode = 'menu' } = {}) {
    const pads = this._refreshConnectedPads();
    const pad1 = pads[0] || null;
    const pad2 = pads[1] || null;

    const out = {
      connectedCount: pads.length,
      gamepadActive: this.gamepadActive,
      coopActive: false,
      menuAction: null, // 'select_byte' | 'select_orange' | 'start_rush' | 'start_sandbox' | 'play_again' | 'continue_sandbox' | 'resume'
      resetRequested: false,
      pauseRequested: false,
      p1: null,
      p2: null,
    };

    if (!pad1) {
      this._prevButtons[0].fill(false);
      this._prevButtons[1].fill(false);
      this._prevMenuStickDir = 0;
      this.coopActive = false;
      return out;
    }

    const jp1 = this._consumeJustPressed(0, pad1);
    const [lx1, ly1, lMag1] = applyRadialDeadzone(pad1.axes?.[0] || 0, pad1.axes?.[1] || 0);
    const [rx1, ry1, rMag1] = applyRadialDeadzone(pad1.axes?.[2] || 0, pad1.axes?.[3] || 0);

    if (lMag1 > 0.05 || rMag1 > 0.05 || jp1.some(Boolean)) {
      this.gamepadActive = true;
      out.gamepadActive = true;
    }

    // Handle Start Screen & Game Over Modal navigation with Controller 1
    if (mode === 'menu') {
      const stickDir = lx1 < -0.45 ? -1 : lx1 > 0.45 ? 1 : 0;
      const stickLeftJust = stickDir === -1 && this._prevMenuStickDir !== -1;
      const stickRightJust = stickDir === 1 && this._prevMenuStickDir !== 1;
      this._prevMenuStickDir = stickDir;

      if (jp1[14] || jp1[4] || stickLeftJust) {
        out.menuAction = 'select_byte';
      } else if (jp1[15] || jp1[5] || stickRightJust) {
        out.menuAction = 'select_orange';
      } else if (jp1[0] || jp1[9]) {
        // Xbox A or Start/Menu -> Start 3:00 Rush
        out.menuAction = 'start_rush';
      } else if (jp1[3]) {
        // Xbox Y -> Endless Sandbox
        out.menuAction = 'start_sandbox';
      }
      return out;
    }

    if (mode === 'paused') {
      // Start/Menu, A or B -> Resume
      if (jp1[9] || jp1[0] || jp1[1]) {
        out.menuAction = 'resume';
      }
      return out;
    }

    if (mode === 'gameover') {
      if (jp1[0] || jp1[9]) {
        out.menuAction = 'play_again';
      } else if (jp1[3] || jp1[1]) {
        out.menuAction = 'continue_sandbox';
      }
      return out;
    }

    this._prevMenuStickDir = 0;

    // Check Controller 2 for automatic 2-Player Couch Co-Op
    if (pad2) {
      const jp2 = this._consumeJustPressed(1, pad2);
      const [lx2, ly2, lMag2] = applyRadialDeadzone(pad2.axes?.[0] || 0, pad2.axes?.[1] || 0);
      const [rx2, ry2, rMag2] = applyRadialDeadzone(pad2.axes?.[2] || 0, pad2.axes?.[3] || 0);

      const p2HasInput = lMag2 > 0.05 || rMag2 > 0.05 || jp2.some(Boolean);
      if (p2HasInput) {
        this.coopActive = true;
        this._p2IdleTimer = 0;
      } else if (this.coopActive) {
        this._p2IdleTimer += dt;
        // If P2 puts the controller down for >45s, gracefully hand back to Buddy AI until touched again
        if (this._p2IdleTimer > 45) {
          this.coopActive = false;
        }
      }

      if (this.coopActive) {
        out.coopActive = true;
        out.p2 = {
          moveX: lx2,
          moveY: -ly2, // Up on stick (-1) -> +1 forward
          moveMag: lMag2,
          lookX: rx2,
          lookY: ry2,
          sprint: isBtnPressed(pad2, 6, TRIGGER_THRESHOLD) || isBtnPressed(pad2, 10),
          crouch: isBtnPressed(pad2, 11),
          jumpJust: jp2[0],
          swipeJust: jp2[2] || jp2[7],
          interactJust: jp2[1] || jp2[3],
          meowJust: jp2[4] || jp2[5] || jp2[13],
        };
      }
    } else {
      this._prevButtons[1].fill(false);
      this.coopActive = false;
    }

    if (jp1[8]) {
      // Xbox View / Back button -> Reset Room
      out.resetRequested = true;
    }
    if (jp1[9]) {
      // Xbox Start / Menu button -> Pause
      out.pauseRequested = true;
    }

    let zoomDelta = 0;
    if (isBtnPressed(pad1, 14)) zoomDelta += dt * 2.4; // D-Pad Left = Zoom Out
    if (isBtnPressed(pad1, 15)) zoomDelta -= dt * 2.4; // D-Pad Right = Zoom In

    out.p1 = {
      moveX: lx1,
      moveY: -ly1,
      moveMag: lMag1,
      lookX: rx1,
      lookY: ry1,
      lookMag: rMag1,
      zoomDelta,
      sprint: isBtnPressed(pad1, 6, TRIGGER_THRESHOLD) || isBtnPressed(pad1, 10),
      crouch: isBtnPressed(pad1, 11),
      jumpJust: jp1[0],
      swipeJust: jp1[2] || jp1[7],
      interactJust: jp1[1] || jp1[3],
      swapJust: !out.coopActive && (jp1[4] || jp1[5]),
      callBuddyJust: !out.coopActive && jp1[12],
      meowJust: jp1[13] || (out.coopActive && (jp1[4] || jp1[5])),
    };

    return out;
  }
}
