import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import './styles/main.css';

import { EventBus } from './core/events.js';
import { WorldRegistry } from './core/registry.js';
import { buildBasementRoom } from './world/BasementRoom.js';
import { buildComputerZone } from './world/ComputerZone.js';
import { buildMakerAndToolZone } from './world/MakerAndToolZone.js';
import { buildStorageAndLavaZone } from './world/StorageAndLavaZone.js';
import { buildCableSystem } from './world/CableSystem.js';
import { CatSystem } from './cats/CatSystem.js';
import { GamepadManager } from './cats/GamepadManager.js';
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
    this.timeRemaining = RUSH_DURATION_SEC;
    this.buddyAIEnabled = true;
    this.elapsed = 0;

    this._initRendererAndScene();
    this._initPhysics();
    this.registry = new WorldRegistry({
      scene: this.scene,
      world: this.world,
      events: this.events,
    });

    this._buildWorld();
    this._initSystems();
    this._bindResize();

    this.clock = new THREE.Clock();
    this._animate = this._animate.bind(this);
    requestAnimationFrame(this._animate);
  }

  _getSafeRenderScale() {
    const w = Math.max(1, window.innerWidth || 1280);
    const h = Math.max(1, window.innerHeight || 720);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    // Cap internal framebuffer at ~1920x1080 so 4K Xbox TVs stay well within UWP WebGL VRAM limits
    const maxDim = Math.max(w * dpr, h * dpr);
    const capScale = maxDim > 1920 ? 1920 / Math.max(w, h) : dpr;
    return Math.max(0.75, Math.min(dpr, capScale));
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161920);
    this.scene.fog = new THREE.FogExp2(0x161920, 0.018);

    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      45
    );
    this.camera.position.set(0, 2.3, 3.8);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: 'default',
    });
    this.renderer.setClearColor(0x161920, 1);
    this.renderer.setPixelRatio(this._getSafeRenderScale());
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;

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

  _buildWorld() {
    this.roomInfo = buildBasementRoom(this.registry);
    this.computerZone = buildComputerZone(this.registry) || {};
    this.makerZone = buildMakerAndToolZone(this.registry) || {};
    this.storageZone = buildStorageAndLavaZone(this.registry) || {};

    const zones = [this.computerZone, this.makerZone, this.storageZone];
    const getDevicePlugPos = (deviceId) => {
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
    };

    this.cableSystem = buildCableSystem(this.registry, { getDevicePlugPos });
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
        onStartGame: (selectedMode, startingCat) => {
          this.sound.unlock();
          this.startGame(selectedMode, startingCat);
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
        },
      },
    });
  }

  startGame(selectedMode = 'rush', startingCat = 'byte') {
    this.resetRoom(false);
    this.mode = selectedMode === 'sandbox' ? 'sandbox' : 'rush';
    this.timeRemaining = RUSH_DURATION_SEC;
    this.catSystem.switchCat(startingCat);
    this.catSystem.setMenuCameraMode(false);
    this.catSystem.setInputEnabled(true);
    this.catSystem.setBuddyAI(this.buddyAIEnabled);
    this.hud.hideStartScreen();
    this.events.emit('game:mode', { mode: this.mode });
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
    }
    this.events.emit('game:reset', {});
  }

  _bindResize() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(this._getSafeRenderScale());
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _animate() {
    requestAnimationFrame(this._animate);

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    const gpFrame = this.gamepad.poll(dt, { mode: this.mode });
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
        if (typeof this.sound.playFanfare === 'function') {
          this.sound.playFanfare();
        }
        this.hud.showGameOver();
        this.events.emit('game:over', this.hud.getScoreState());
      }
    }

    this.world.step(1 / 60, dt, 4);
    this.registry.update(dt, this.elapsed);
    this.catSystem.update(dt, this.elapsed, gpFrame);
    this.vfx.update(dt, this.elapsed);

    const activeCat = this.catSystem.getActiveCat();
    const nearbyInteractable =
      this.mode === 'rush' || this.mode === 'sandbox'
        ? this.catSystem.getNearbyInteractable()
        : null;

    this.hud.update(dt, {
      timeRemaining: this.timeRemaining,
      mode: this.mode,
      activeCatId: activeCat ? activeCat.id : 'byte',
      nearbyInteractable,
      buddyAIEnabled: this.buddyAIEnabled,
      gamepadActive: gpFrame.gamepadActive,
      coopActive: gpFrame.coopActive,
    });

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__GAME__ = new BasementCatastropheGame();
});
