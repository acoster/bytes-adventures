import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import './styles/main.css';

import { LEVELS, DEFAULT_LEVEL_ID, CAT_SPECS, DEFAULT_CAT_ID } from './core/constants.js';
import { EventBus } from './core/events.js';
import { WorldRegistry } from './core/registry.js';
import { buildLevel } from './levels/index.js';
import './characters/index.js';
import { LOW_GFX, shouldDisableShadows, getWebGLRendererName } from './core/gfxQuality.js';
import { MeshBatcher } from './core/MeshBatcher.js';

import { CatSystem } from './cats/CatSystem.js';
import { GamepadManager } from './cats/GamepadManager.js';
import { TouchControls } from './cats/TouchControls.js';
import { VfxSystem } from './fx/VfxSystem.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { HudSystem } from './ui/HudSystem.js';
import { NetLobby } from './net/NetLobby.js';
import { ScreenWakeLock } from './core/wakeLock.js';
import { registerServiceWorker } from './pwa/register.js';
import { loadSave, updateSave } from './core/saveData.js';

const RUSH_DURATION_SEC = 180;

class BasementCatastropheGame {
  constructor() {
    this.viewportEl = document.getElementById('game-viewport');
    this.hudRootEl = document.getElementById('hud-root');

    this.events = new EventBus();
    this.mode = 'menu'; // 'menu' | 'rush' | 'sandbox' | 'gameover'
    this.editorMode = false;
    this.editor = null;
    const urlParams = new URLSearchParams(window.location.search);
    const requestedLevel = urlParams.get('level');
    // Settings and best scores from earlier visits on this device (src/core/saveData.js)
    const save = loadSave();
    if (requestedLevel && LEVELS[requestedLevel]) {
      this.currentLevelId = requestedLevel;
    } else if (save.lastLevel && LEVELS[save.lastLevel]) {
      this.currentLevelId = save.lastLevel;
    } else {
      this.currentLevelId = DEFAULT_LEVEL_ID;
    }
    this.timeRemaining = RUSH_DURATION_SEC;
    this.buddyAIEnabled = save.buddyAIEnabled;
    this.paused = false;
    this.elapsed = 0;
    // Keeps the screen on during a round, and on both phones for the whole two-phone session
    this.wakeLock = new ScreenWakeLock();

    this._initRendererAndScene();
    this._initPhysics();

    // Dedicated container group for level geometry & lights so switching levels is 100% leak-free
    this.levelSceneGroup = new THREE.Group();
    this.levelSceneGroup.name = 'ActiveLevelRoot';
    this.scene.add(this.levelSceneGroup);

    // Merges static scenery and prop sub-meshes to cut draw calls (src/core/MeshBatcher.js)
    this.batcher = new MeshBatcher();

    this.registry = new WorldRegistry({
      scene: this.levelSceneGroup,
      world: this.world,
      events: this.events,
    });

    this._initialPartnerCat = save.lastPartnerCat;
    this._initSystems();
    this.sound.setMuted(save.soundMuted);
    this.sound.setMusicEnabled(save.musicEnabled);
    this.hud.applySavedSettings({
      soundMuted: save.soundMuted,
      musicEnabled: save.musicEnabled,
      buddyAIEnabled: save.buddyAIEnabled,
      partnerCat: this.catSystem.partnerCatId,
    });
    this.loadLevel(this.currentLevelId);
    this._bindPauseControls();
    // Two-phone play over WebRTC (src/net/); sets this.net
    this.lobby = new NetLobby(this);
    this._bindResize();
    this._initEditorHooks(urlParams, requestedLevel);

    this.timer = new THREE.Timer();
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  async openWorldEditor(levelId = null) {
    if (!this.editor) {
      const { WorldEditor } = await import('./editor/WorldEditor.js');
      this.editor = new WorldEditor(this);
    }
    this.editor.enter(levelId);
  }

  _initEditorHooks(urlParams, requestedLevel) {
    const wantsEditor =
      urlParams.get('edit') === '1' ||
      urlParams.get('edit') === 'true' ||
      urlParams.get('editor') === '1';

    if (wantsEditor) {
      this.openWorldEditor(requestedLevel && LEVELS[requestedLevel] ? requestedLevel : null);
    }

    if (import.meta.env?.DEV) {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'F2' && !this.editor) {
          e.preventDefault();
          this.openWorldEditor();
        }
      });
    }
  }

  _getSafeRenderScale() {
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 720);
    const isCoarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    const maxDpr = isCoarse ? 1.35 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, LOW_GFX ? 1 : maxDpr);
    const maxDim = Math.max(w * dpr, h * dpr);
    const capPx = isCoarse ? 1440 : 1920;
    const capScale = maxDim > capPx ? capPx / Math.max(w, h) : dpr;
    return Math.max(0.75, Math.min(dpr, capScale));
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false; // see _renderFrame()
    this.scene.background = new THREE.Color(LEVELS[DEFAULT_LEVEL_ID].skyColor);
    this.scene.fog = new THREE.FogExp2(LEVELS[DEFAULT_LEVEL_ID].fogColor, LEVELS[DEFAULT_LEVEL_ID].fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      65
    );
    this.camera.position.set(-3.2, 2.1, 4.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !LOW_GFX,
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: LOW_GFX ? 'high-performance' : 'default',
    });
    this.renderer.setClearColor(LEVELS[DEFAULT_LEVEL_ID].skyColor, 1);
    this.renderer.setPixelRatio(this._getSafeRenderScale());
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const gl = this.renderer.getContext();
    const shadowsDisabled = shouldDisableShadows(gl);
    this.renderer.shadowMap.enabled = !shadowsDisabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LEVELS[DEFAULT_LEVEL_ID].exposure;

    const canvas = this.renderer.domElement;
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        const gpu = getWebGLRendererName(this.renderer.getContext());
        if (this.renderer.shadowMap.enabled) {
          this.renderer.shadowMap.enabled = false;
        }
        console.warn('[WebGL] Context lost — attempting automatic restore (shadows disabled)', gpu);
      },
      false
    );
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        if (this.renderer.shadowMap.enabled) {
          this.renderer.shadowMap.needsUpdate = true;
        }
      },
      false
    );

    this.viewportEl.appendChild(canvas);
  }

  _initPhysics() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -14.5, 0),
      allowSleep: true,
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.defaultContactMaterial.friction = 0.35;
    this.world.defaultContactMaterial.restitution = 0.22;
  }

  loadLevel(levelId = DEFAULT_LEVEL_ID) {
    const cfg = LEVELS[levelId] || LEVELS[DEFAULT_LEVEL_ID];
    this.currentLevelId = cfg.id;
    this.elapsed = 0;

    const catBodies = new Set();
    if (this.catSystem) {
      const cats = this.catSystem.getCats();
      for (const cat of Object.values(cats)) {
        if (cat?.body) catBodies.add(cat.body);
      }
    }

    this.batcher.clear();
    this.registry.clearLevel({ keepBodies: catBodies });
    if (this.vfx) {
      this.vfx.reset();
    }

    // Apply sky, fog, and tone-mapping exposure for the chosen level
    this.scene.background = new THREE.Color(cfg.skyColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    this.renderer.setClearColor(cfg.skyColor, 1);
    this.renderer.toneMappingExposure = cfg.exposure;

    // World geometry, props, and cables come from the level registry (src/levels/)
    this.level = buildLevel(cfg.id, this.registry);
    // The World Editor picks and moves individual meshes, so it works on an unbatched level
    if (!this.editor?.active) {
      this.batcher.build(this.registry);
    }

    if (this.catSystem) {
      this.catSystem.setLevelConfig(cfg);
    }
    if (this.hud) {
      this.hud.setLevel(cfg.id);
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.net?.onLevelLoaded();
  }

  _initSystems() {
    this.catSystem = new CatSystem({
      scene: this.scene,
      world: this.world,
      registry: this.registry,
      events: this.events,
      camera: this.camera,
      domElement: this.renderer.domElement,
      partnerCatId: this._initialPartnerCat,
    });
    this.catSystem.setInputEnabled(false);
    this.catSystem.setMenuCameraMode(true);

    this.gamepad = new GamepadManager({
      events: this.events,
    });

    this.vfx = new VfxSystem({
      scene: this.scene,
      events: this.events,
    });

    this.sound = new SoundEngine({
      events: this.events,
    });

    this.hud = new HudSystem({
      container: this.hudRootEl,
      events: this.events,
      camera: this.camera,
      callbacks: {
        onSelectLevel: (levelId) => {
          this.sound.unlock();
          if (levelId !== this.currentLevelId) {
            this.loadLevel(levelId);
          }
          updateSave({ lastLevel: levelId });
        },
        onSelectPartnerCat: (partnerId) => {
          this.sound.unlock();
          const chosen = this.catSystem.setPartnerCat(partnerId);
          updateSave({ lastPartnerCat: chosen });
        },
        onSwitchLevel: (levelId) => {
          this.sound.unlock();
          this.loadLevel(levelId);
          if (this.mode === 'rush') {
            this.timeRemaining = RUSH_DURATION_SEC;
          }
          updateSave({ lastLevel: levelId });
        },
        onStartGame: (selectedMode, startingCat, levelId, partnerCat = null) => {
          this.sound.unlock();
          this.startGame(selectedMode, startingCat, levelId, partnerCat);
          updateSave({
            lastCat: CAT_SPECS[startingCat] ? startingCat : DEFAULT_CAT_ID,
            lastPartnerCat: this.catSystem.partnerCatId,
            lastLevel: this.currentLevelId,
          });
        },
        onSwitchCat: (catId) => {
          this.sound.unlock();
          this.catSystem.switchCat(catId);
        },
        onResetRoom: () => {
          this.sound.unlock();
          this.resetRoom();
        },
        onToggleBuddyAI: () => {
          this.buddyAIEnabled = !this.buddyAIEnabled;
          this.catSystem.setBuddyAI(this.buddyAIEnabled);
          updateSave({ buddyAIEnabled: this.buddyAIEnabled });
          return this.buddyAIEnabled;
        },
        onSummonBuddy: () => {
          this.sound.unlock();
          this.catSystem.callBuddy();
        },
        onToggleMute: () => {
          this.sound.unlock();
          const muted = this.sound.toggleMute();
          updateSave({ soundMuted: muted });
          return muted;
        },
        onToggleMusic: () => {
          this.sound.unlock();
          const musicEnabled = this.sound.toggleMusic();
          updateSave({ musicEnabled });
          return musicEnabled;
        },
        onPause: () => this.pause(),
        onResume: () => this.resume(),
        onRestartRound: () => {
          this.resume();
          this.resetRoom();
        },
        onSwipe: () => {
          this.sound.unlock();
          this.catSystem.triggerSwipe();
        },
        onInteract: () => {
          this.sound.unlock();
          this.catSystem.triggerInteract();
        },
        onJump: () => {
          this.sound.unlock();
          if (typeof this.catSystem.triggerJump === 'function') {
            this.catSystem.triggerJump();
          }
        },
        onMeow: () => {
          this.sound.unlock();
          this.catSystem.triggerMeow();
        },
        onContinueSandbox: () => {
          this.mode = 'sandbox';
          this.catSystem.setInputEnabled(true);
          this.catSystem.setMenuCameraMode(false);
          this.touchControls.setEnabled(true);
          this.net?.onContinueSandbox();
        },
      },
    });

    this.touchControls = new TouchControls({
      container: this.hudRootEl,
      domElement: this.renderer.domElement,
      callbacks: {
        onUnlockAudio: () => this.sound.unlock(),
        onTouchModeChanged: (isTouch) => {
          this.hud.setTouchMode(isTouch);
        },
      },
    });
    if (this.touchControls.touchActive) {
      this.hud.setTouchMode(true);
    }
  }

  startGame(selectedMode = 'rush', startingCat = DEFAULT_CAT_ID, levelId = null, partnerCat = null) {
    if (partnerCat) {
      this.catSystem.setPartnerCat(partnerCat);
      this.hud.setPartnerCat(this.catSystem.partnerCatId);
    }
    if (levelId && levelId !== this.currentLevelId) {
      this.loadLevel(levelId);
    } else {
      this.resetRoom(false);
    }
    this.mode = selectedMode === 'sandbox' ? 'sandbox' : 'rush';
    this.timeRemaining = RUSH_DURATION_SEC;
    this.catSystem.switchCat(startingCat);
    this.catSystem.setMenuCameraMode(false);
    this.catSystem.setInputEnabled(true);
    this.catSystem.setBuddyAI(this.buddyAIEnabled);
    this.touchControls.setEnabled(true);
    this.hud.hideStartScreen();
    this.events.emit('game:mode', { mode: this.mode, levelId: this.currentLevelId });
    this.net?.onGameStarted(startingCat);
  }

  resetRoom(keepMode = true) {
    // Restart the settle grace window (registry ignores falls/breaks for the first 0.8s)
    this.elapsed = 0;
    this.registry.resetAll();
    this.batcher.requestReadmit();
    this.catSystem.reset();
    this.vfx.reset();
    this.hud.resetScore();
    if (keepMode && this.mode === 'rush') {
      this.timeRemaining = RUSH_DURATION_SEC;
    } else if (this.mode === 'gameover') {
      this.mode = 'rush';
      this.timeRemaining = RUSH_DURATION_SEC;
      this.catSystem.setInputEnabled(true);
      this.catSystem.setMenuCameraMode(false);
      this.touchControls?.setEnabled(true);
    }
    this.events.emit('game:reset', {});
    this.net?.onRoomReset();
  }

  /** Pause is single-player only: in a two-phone game the host runs physics for both. */
  _canPause() {
    return (
      !this.editorMode &&
      !this.net?.role &&
      (this.mode === 'rush' || this.mode === 'sandbox') &&
      !this.hud.startScreenVisible
    );
  }

  pause() {
    if (this.paused || !this._canPause()) return;
    this.paused = true;
    this.catSystem.setInputEnabled(false);
    this.touchControls.setEnabled(false);
    this.sound.setPaused(true);
    this.hud.showPause();
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.hud.hidePause();
    this.sound.setPaused(false);
    this.sound.unlock();
    if (this.mode === 'rush' || this.mode === 'sandbox') {
      this.catSystem.setInputEnabled(true);
      this.touchControls.setEnabled(true);
    }
  }

  _bindPauseControls() {
    // Capture phase, so Esc closing the Options drawer is seen before the HUD closes it
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat || (e.code !== 'KeyP' && e.key !== 'Escape')) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        if (this.paused) {
          this.resume();
        } else if (!(e.key === 'Escape' && this.hud.mobileMenuOpen)) {
          this.pause();
        }
      },
      true
    );
    // Switching apps or locking the phone mid-round pauses, so nobody comes back to a lost round
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
  }

  _bindResize() {
    const onViewportChange = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this._getSafeRenderScale());
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', () => {
      setTimeout(onViewportChange, 120);
    });
    window.visualViewport?.addEventListener('resize', onViewportChange);
  }

  _animate(timestamp) {
    requestAnimationFrame(this._animate);

    this.timer.update(timestamp);
    const rawDt = this.timer.getDelta();
    const dt = Math.min(rawDt, 0.05);

    if (this.editorMode && this.editor && !this.editor.playtesting) {
      this.editor.update(dt);
      this._renderFrame();
      return;
    }

    // Two-phone play started while paused: the host must keep running
    if (this.paused && !this._canPause()) this.resume();
    this.hud.setPauseAvailable(this._canPause());

    if (this.paused) {
      this.wakeLock.setWanted(false);
      const pausedPad = this.gamepad.poll(dt, { mode: 'paused' });
      if (pausedPad.menuAction) {
        this.hud.handleGamepadMenuAction(pausedPad.menuAction);
      }
      this._renderFrame();
      return;
    }

    this.elapsed += dt;
    this.wakeLock.setWanted(this.mode === 'rush' || this.mode === 'sandbox' || Boolean(this.net?.role));

    const gpFrame = this.gamepad.poll(dt, { mode: this.mode });
    const touchFrame = this.touchControls.poll();

    if (gpFrame.pauseRequested) {
      this.pause();
    }

    if (gpFrame.menuAction) {
      this.sound.unlock();
      this.hud.handleGamepadMenuAction(gpFrame.menuAction);
    }
    if (gpFrame.resetRequested) {
      this.sound.unlock();
      this.resetRoom();
    }

    // A network guest takes the clock and the end of the round from the host
    const isNetGuest = this.net?.role === 'client';
    if (this.mode === 'rush' && !isNetGuest) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.mode = 'gameover';
        this.catSystem.setInputEnabled(false);
        this.catSystem.setMenuCameraMode(true);
        this.touchControls.setEnabled(false);
        if (typeof this.sound.playFanfare === 'function') {
          this.sound.playFanfare();
        }
        this.hud.showGameOver();
        this.events.emit('game:over', this.hud.getScoreState());
        this.net?.onGameOver();
      }
    }

    this.world.step(1 / 60, dt, 4);
    this.registry.update(dt, this.elapsed);
    this.catSystem.update(dt, this.elapsed, gpFrame, touchFrame);
    this.net?.update(dt);
    this.vfx.update(dt, this.elapsed);

    const activeCat = this.catSystem.getActiveCat();
    const nearbyInteractable =
      this.mode === 'rush' || this.mode === 'sandbox'
        ? this.catSystem.getNearbyInteractable()
        : null;

    this.touchControls.setNearbyInteractable(nearbyInteractable);

    this.hud.update(dt, {
      timeRemaining: this.timeRemaining,
      mode: this.mode,
      activeCatId: activeCat ? activeCat.id : DEFAULT_CAT_ID,
      nearbyInteractable,
      buddyAIEnabled: this.buddyAIEnabled,
      gamepadActive: gpFrame.gamepadActive,
      coopActive: gpFrame.coopActive,
      touchActive: touchFrame.touchActive,
    });

    this._renderFrame();
  }

  _renderFrame() {
    // World matrices are updated here instead of inside render() so the batcher can see
    // this frame's poses and un-merge anything that moved before it is drawn.
    this.scene.updateMatrixWorld();
    this.batcher.sync();
    this.renderer.render(this.scene, this.camera);
  }
}

/**
 * Shows boot failures on screen. Console browsers (Xbox, TVs) have no dev tools, so an
 * exception during startup would otherwise just leave a blank page.
 */
function showBootError(err) {
  if (document.getElementById('boot-error')) return;
  let webgl = 'unavailable';
  try {
    const c = document.createElement('canvas');
    webgl = c.getContext('webgl2') ? 'WebGL 2' : c.getContext('webgl') ? 'WebGL 1 only' : 'unavailable';
  } catch {
    // keep 'unavailable'
  }
  const box = document.createElement('div');
  box.id = 'boot-error';
  box.setAttribute('role', 'alert');
  box.style.cssText =
    'position:fixed;inset:0;z-index:99999;padding:6vh 6vw;background:#14161c;color:#e8e8e8;' +
    'font:20px/1.5 system-ui,sans-serif;white-space:pre-wrap;overflow:auto';
  box.textContent =
    'The game could not start.\n\n' +
    `${err?.message || err}\n\n` +
    `WebGL: ${webgl}\nGraphics: ${LOW_GFX ? 'low' : 'high'} (add ?gfx=low or ?gfx=high to the URL to change)\n` +
    `Browser: ${navigator.userAgent}`;
  document.body.appendChild(box);
}

registerServiceWorker();

window.addEventListener('DOMContentLoaded', () => {
  // Errors in the first frames (level build, first render) are boot failures too.
  const onEarlyError = (e) => showBootError(e.error || e.reason || e.message);
  window.addEventListener('error', onEarlyError);
  window.addEventListener('unhandledrejection', onEarlyError);
  setTimeout(() => {
    window.removeEventListener('error', onEarlyError);
    window.removeEventListener('unhandledrejection', onEarlyError);
  }, 10000);

  try {
    window.__GAME__ = new BasementCatastropheGame();
  } catch (err) {
    console.error(err);
    showBootError(err);
  }
});
