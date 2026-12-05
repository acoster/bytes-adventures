import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import './styles/main.css';

import { LEVELS } from './core/constants.js';
import { EventBus } from './core/events.js';
import { WorldRegistry } from './core/registry.js';

// Level 1: Classic Basement Workshop
import { buildBasementRoom } from './world/BasementRoom.js';
import { buildComputerZone } from './world/ComputerZone.js';
import { buildMakerAndToolZone } from './world/MakerAndToolZone.js';
import { buildStorageAndLavaZone } from './world/StorageAndLavaZone.js';
import { buildCableSystem } from './world/CableSystem.js';

// Level 2: Swiss Blueprint Ground-Floor Flat & Grassy Garden (Wohnung 1)
import { buildFlatShellAndGarden } from './world/flat/FlatShellAndGarden.js';
import { buildFlatLivingAndKitchen } from './world/flat/FlatLivingAndKitchen.js';
import { buildFlatRoomsAndBaths } from './world/flat/FlatRoomsAndBaths.js';
import { buildFlatCableSystem } from './world/flat/FlatCableSystem.js';

import { CatSystem } from './cats/CatSystem.js';
import { GamepadManager } from './cats/GamepadManager.js';
import { TouchControls } from './cats/TouchControls.js';
import { VfxSystem } from './fx/VfxSystem.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { HudSystem } from './ui/HudSystem.js';

const RUSH_DURATION_SEC = 180;

class BasementCatastropheGame {
  constructor() {
    this.viewportEl = document.getElementById('game-viewport');
    this.hudRootEl = document.getElementById('hud-root');

    this.events = new EventBus();
    this.mode = 'menu'; // 'menu' | 'rush' | 'sandbox' | 'gameover'
    this.currentLevelId = 'flat';
    this.timeRemaining = RUSH_DURATION_SEC;
    this.buddyAIEnabled = true;
    this.elapsed = 0;

    this._initRendererAndScene();
    this._initPhysics();

    // Dedicated container group for level geometry & lights so switching levels is 100% leak-free
    this.levelSceneGroup = new THREE.Group();
    this.levelSceneGroup.name = 'ActiveLevelRoot';
    this.scene.add(this.levelSceneGroup);

    this.registry = new WorldRegistry({
      scene: this.levelSceneGroup,
      world: this.world,
      events: this.events,
    });

    this._initSystems();
    this.loadLevel(this.currentLevelId);
    this._bindResize();

    this.timer = new THREE.Timer();
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  _getSafeRenderScale() {
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 720);
    const isCoarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    const maxDpr = isCoarse ? 1.35 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const maxDim = Math.max(w * dpr, h * dpr);
    const capPx = isCoarse ? 1440 : 1920;
    const capScale = maxDim > capPx ? capPx / Math.max(w, h) : dpr;
    return Math.max(0.75, Math.min(dpr, capScale));
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(LEVELS.flat.skyColor);
    this.scene.fog = new THREE.FogExp2(LEVELS.flat.fogColor, LEVELS.flat.fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      65
    );
    this.camera.position.set(-3.2, 2.1, 4.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: 'default',
    });
    this.renderer.setClearColor(LEVELS.flat.skyColor, 1);
    this.renderer.setPixelRatio(this._getSafeRenderScale());
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LEVELS.flat.exposure;

    const canvas = this.renderer.domElement;
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        console.warn('[WebGL] Context lost — attempting automatic restore');
      },
      false
    );
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        this.renderer.shadowMap.needsUpdate = true;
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

  loadLevel(levelId = 'flat') {
    const cfg = LEVELS[levelId] || LEVELS.flat;
    this.currentLevelId = cfg.id;
    this.elapsed = 0;

    const catBodies = new Set();
    if (this.catSystem) {
      const cats = this.catSystem.getCats();
      if (cats.byte?.body) catBodies.add(cats.byte.body);
      if (cats.orange?.body) catBodies.add(cats.orange.body);
    }

    this.registry.clearLevel({ keepBodies: catBodies });
    if (this.vfx) {
      this.vfx.reset();
    }

    // Apply sky, fog, and tone-mapping exposure for the chosen level
    this.scene.background = new THREE.Color(cfg.skyColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
    this.renderer.setClearColor(cfg.skyColor, 1);
    this.renderer.toneMappingExposure = cfg.exposure;

    if (cfg.id === 'flat') {
      this._buildFlatWorld();
    } else {
      this._buildBasementWorld();
    }

    if (this.catSystem) {
      this.catSystem.setLevelConfig(cfg);
    }
    if (this.hud) {
      this.hud.setLevel(cfg.id);
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  _buildBasementWorld() {
    this.roomInfo = buildBasementRoom(this.registry);
    this.computerZone = buildComputerZone(this.registry) || {};
    this.makerZone = buildMakerAndToolZone(this.registry) || {};
    this.storageZone = buildStorageAndLavaZone(this.registry) || {};

    const zones = [this.computerZone, this.makerZone, this.storageZone];
    const getDevicePlugPos = (deviceId) => this._resolveAnchorFromZones(zones, deviceId);
    this.cableSystem = buildCableSystem(this.registry, { getDevicePlugPos });
  }

  _buildFlatWorld() {
    this.roomInfo = buildFlatShellAndGarden(this.registry);
    this.flatLivingZone = buildFlatLivingAndKitchen(this.registry) || {};
    this.flatRoomsZone = buildFlatRoomsAndBaths(this.registry) || {};

    const zones = [this.flatLivingZone, this.flatRoomsZone];
    const getDevicePlugPos = (deviceId) => this._resolveAnchorFromZones(zones, deviceId);
    this.cableSystem = buildFlatCableSystem(this.registry, { getDevicePlugPos });
  }

  _resolveAnchorFromZones(zones, deviceId) {
    for (const z of zones) {
      if (typeof z.getAnchor === 'function') {
        const v = z.getAnchor(deviceId);
        if (v) return v;
      }
      if (z.anchors && z.anchors[deviceId]) {
        return z.anchors[deviceId];
      }
    }
    const prop = this.registry.propById.get(deviceId);
    if (prop) {
      return new THREE.Vector3(
        prop.body.position.x,
        prop.body.position.y,
        prop.body.position.z
      );
    }
    return null;
  }

  _initSystems() {
    this.catSystem = new CatSystem({
      scene: this.scene,
      world: this.world,
      registry: this.registry,
      events: this.events,
      camera: this.camera,
      domElement: this.renderer.domElement,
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
        },
        onSwitchLevel: (levelId) => {
          this.sound.unlock();
          this.loadLevel(levelId);
          if (this.mode === 'rush') {
            this.timeRemaining = RUSH_DURATION_SEC;
          }
        },
        onStartGame: (selectedMode, startingCat, levelId) => {
          this.sound.unlock();
          this.startGame(selectedMode, startingCat, levelId);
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
          return this.buddyAIEnabled;
        },
        onSummonBuddy: () => {
          this.sound.unlock();
          this.catSystem.callBuddy();
        },
        onToggleMute: () => {
          this.sound.unlock();
          return this.sound.toggleMute();
        },
        onToggleMusic: () => {
          this.sound.unlock();
          return this.sound.toggleMusic();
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

  startGame(selectedMode = 'rush', startingCat = 'byte', levelId = null) {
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
  }

  resetRoom(keepMode = true) {
    this.registry.resetAll();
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
    this.elapsed += dt;

    const gpFrame = this.gamepad.poll(dt, { mode: this.mode });
    const touchFrame = this.touchControls.poll();

    if (gpFrame.menuAction) {
      this.sound.unlock();
      this.hud.handleGamepadMenuAction(gpFrame.menuAction);
    }
    if (gpFrame.resetRequested) {
      this.sound.unlock();
      this.resetRoom();
    }

    if (this.mode === 'rush') {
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
      }
    }

    this.world.step(1 / 60, dt, 4);
    this.registry.update(dt, this.elapsed);
    this.catSystem.update(dt, this.elapsed, gpFrame, touchFrame);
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
      activeCatId: activeCat ? activeCat.id : 'byte',
      nearbyInteractable,
      buddyAIEnabled: this.buddyAIEnabled,
      gamepadActive: gpFrame.gamepadActive,
      coopActive: gpFrame.coopActive,
      touchActive: touchFrame.touchActive,
    });

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__GAME__ = new BasementCatastropheGame();
});
