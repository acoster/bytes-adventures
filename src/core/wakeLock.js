/**
 * Keeps the screen on while the game is being played, using the Screen Wake Lock API.
 *
 * Browsers drop the lock whenever the page is hidden (screen off, app switch, tab switch),
 * so it is requested again when the page becomes visible. A request can also fail without
 * user activation on some browsers; a later tap or key press retries it, at most every few
 * seconds. Browsers without the API simply keep their normal sleep behaviour.
 */
const RETRY_AFTER_FAIL_MS = 5000;

export class ScreenWakeLock {
  constructor() {
    this.supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
    this.wanted = false;
    this.sentinel = null;
    this.pending = false;
    this.lastFailAt = -Infinity;
    if (!this.supported) return;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this._acquire();
    });
    const retry = () => {
      if (performance.now() - this.lastFailAt >= RETRY_AFTER_FAIL_MS) this._acquire();
    };
    window.addEventListener('pointerdown', retry, { capture: true, passive: true });
    window.addEventListener('keydown', retry, { capture: true, passive: true });
  }

  get active() {
    return Boolean(this.sentinel);
  }

  /** Cheap to call every frame: it only acts when the wanted state changes. */
  setWanted(wanted) {
    wanted = Boolean(wanted);
    if (!this.supported || wanted === this.wanted) return;
    this.wanted = wanted;
    if (wanted) {
      this.lastFailAt = -Infinity;
      this._acquire();
    } else {
      this._release();
    }
  }

  async _acquire() {
    if (!this.wanted || this.sentinel || this.pending) return;
    if (document.visibilityState !== 'visible') return;
    this.pending = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (!this.wanted) {
        sentinel.release().catch(() => {});
        return;
      }
      this.sentinel = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.sentinel === sentinel) this.sentinel = null;
      });
    } catch {
      // Not allowed right now (no user activation, battery saver, permissions policy)
      this.lastFailAt = performance.now();
    } finally {
      this.pending = false;
    }
  }

  _release() {
    const sentinel = this.sentinel;
    this.sentinel = null;
    sentinel?.release().catch(() => {});
  }
}
