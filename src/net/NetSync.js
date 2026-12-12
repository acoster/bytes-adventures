import { DEFAULT_CAT_ID } from '../core/constants.js';
import { getNextCharacterId } from '../characters/index.js';
import { hostRoom, joinRoom } from './transport.js';
import {
  encodeSnapshot,
  decodeSnapshot,
  isSnapshot,
  applyPropState,
  MAX_PROPS_PER_SNAPSHOT,
} from './snapshot.js';

const PROTOCOL = 1;
const SNAPSHOT_HZ = 30;
const KEYFRAME_SEC = 1.0;
const INPUT_HZ = 30;
const REMOTE_INPUT_TIMEOUT_SEC = 1.0;
// Both sides stream at 30 Hz, so this much silence means the other phone is gone
// (closed tab, locked screen). WebRTC itself can take 30 s to notice.
const LINK_SILENCE_TIMEOUT_SEC = 5.0;

// Client-side correction of its own (predicted) cat toward the host's position
const OWN_CAT_SNAP_DIST = 1.2;
const OWN_CAT_DRIFT_DIST = 0.35;

const otherCat = (id) => getNextCharacterId(id);

function plainVec(v) {
  return v ? { x: Number(v.x) || 0, y: Number(v.y) || 0, z: Number(v.z) || 0 } : null;
}

/**
 * Two-player network play. The host runs the whole simulation; the client sends
 * its stick and buttons and mirrors the host's world from snapshots, predicting
 * only its own cat so movement feels immediate.
 */
export class NetSync {
  constructor(game, { onStatus } = {}) {
    this.game = game;
    this.onStatus = onStatus || null;
    this.role = null; // null | 'host' | 'client'
    this.link = null;
    this.room = null;
    this.local = new URLSearchParams(window.location.search).get('net') === 'local';

    this._seq = 0;
    this._sendAccum = 0;
    this._keyframeAccum = KEYFRAME_SEC;
    this._inputAccum = 0;
    this._lastSentSleeping = [];
    this._remoteInputAge = 0;
    this._clientCatId = 'orange';
    this.stats = { sent: 0, received: 0, bytesIn: 0, bytesOut: 0 };

    this._installEventHooks();
  }

  get connected() {
    return Boolean(this.link && !this.link.closed);
  }

  // =========================================================================
  // Session setup
  // =========================================================================
  async host() {
    this.role = 'host';
    this.room = await hostRoom({
      local: this.local,
      onLink: (link) => this._acceptClient(link),
      onStatus: (s) => this.onStatus?.(s),
    });
    this.game.registry.onPropBroken = (rec) => this._send({ t: 'brk', i: rec.index });
    this._wrapInteractables();
    return this.room.code;
  }

  async join(code) {
    const link = await joinRoom(code, { local: this.local });
    this.role = 'client';
    this.link = link;
    this._silence = 0;
    link.onData = (d) => this._onClientData(d);
    link.onClose = () => this._onLinkClosed();

    const { game } = this;
    game.registry.netMirror = true;
    game.registry.onPropBroken = null;
    game.catSystem.actionInterceptor = (ctrl, kind) => this._clientAction(ctrl, kind);
    this._interceptClientCallbacks();
    this._send({ t: 'join', v: PROTOCOL });
  }

  _acceptClient(link) {
    if (this.connected) {
      // Two-player prototype: one guest at a time
      link.send(JSON.stringify({ t: 'full' }));
      setTimeout(() => link.close(), 200);
      return;
    }
    this.link = link;
    this._silence = 0;
    link.onData = (d) => this._onHostData(d);
    link.onClose = () => this._onLinkClosed();
  }

  _onLinkClosed() {
    const wasRole = this.role;
    this.link = null;
    if (wasRole === 'host') {
      // The guest's cat goes back to the Buddy AI until someone joins again
      this.game.catSystem.setNetRole(null);
      this.game.catSystem.setBuddyAI(this.game.buddyAIEnabled);
      this.onStatus?.({ kind: 'left', text: 'The other player left. Their cat is back on Buddy AI.' });
    } else if (wasRole === 'client') {
      this.onStatus?.({ kind: 'lost', text: 'Lost the connection to the host phone.' });
    }
  }

  _send(msg) {
    if (!this.connected) return;
    const data = typeof msg === 'string' || msg instanceof ArrayBuffer ? msg : JSON.stringify(msg);
    this.stats.sent++;
    this.stats.bytesOut += typeof data === 'string' ? data.length : data.byteLength;
    this.link.send(data);
  }

  // =========================================================================
  // Game hooks (called from main.js)
  // =========================================================================
  onLevelLoaded() {
    if (this.role !== 'host') return;
    this._wrapInteractables();
    this._lastSentSleeping = [];
    this._keyframeAccum = KEYFRAME_SEC;
    this._send({ t: 'level', id: this.game.currentLevelId });
  }

  onGameStarted(startingCat) {
    if (this.role !== 'host' || !this.connected) return;
    this._clientCatId = this.game.catSystem.getOtherCatId(startingCat);
    this.game.catSystem.setNetRole('host', startingCat);
    this._keyframeAccum = KEYFRAME_SEC;
    this._send({
      t: 'start',
      mode: this.game.mode,
      level: this.game.currentLevelId,
      partnerCat: this.game.catSystem.partnerCatId,
      clientCat: this._clientCatId,
    });
  }

  onRoomReset() {
    if (this.role !== 'host') return;
    this._keyframeAccum = KEYFRAME_SEC;
    this._send({ t: 'reset' });
  }

  onGameOver() {
    if (this.role === 'host') this._send({ t: 'over' });
  }

  onContinueSandbox() {
    if (this.role === 'host') this._send({ t: 'sandbox' });
  }

  /** Called every frame after physics and cats have stepped. */
  update(dt) {
    if (!this.connected) return;
    this._silence = (this._silence || 0) + dt;
    if (this._silence > LINK_SILENCE_TIMEOUT_SEC) {
      this._silence = 0;
      const link = this.link;
      link.onClose = null;
      link.close();
      this._onLinkClosed();
      return;
    }
    if (this.role === 'host') this._hostUpdate(dt);
    else if (this.role === 'client') this._clientUpdate(dt);
  }

  // =========================================================================
  // Host
  // =========================================================================
  _installEventHooks() {
    const { events } = this.game;
    events.on('chaos:score', (p) => {
      if (this.role !== 'host' || !this.connected) return;
      this._send({
        t: 'ev',
        e: 'chaos:score',
        p: {
          points: p.points,
          label: p.label,
          category: p.category,
          itemId: p.itemId,
          worldPos: plainVec(p.worldPos),
        },
      });
    });
    events.on('cat:action', (p) => {
      if (this.role !== 'host' || !this.connected) return;
      // The guest already played its own cat's actions locally
      if (p.catId === this.game.catSystem.remoteCatId) return;
      this._send({
        t: 'ev',
        e: 'cat:action',
        p: { catId: p.catId, action: p.action, meowBaseHz: p.meowBaseHz, worldPos: plainVec(p.worldPos) },
      });
    });

    // On the client, only scores relayed from the host count
    const emit = events.emit.bind(events);
    events.emit = (name, payload = {}) => {
      if (this.role === 'client' && name === 'chaos:score' && !payload.__net) return;
      emit(name, payload);
    };
  }

  _wrapInteractables() {
    const items = this.game.registry.interactables;
    items.forEach((item, index) => {
      if (item.__netWrapped) return;
      const original = item.onInteract;
      item.__netWrapped = true;
      item.onInteract = (info) => {
        if (this.role === 'host') this._send({ t: 'ia', i: index, cat: info?.id || null });
        return original(info);
      };
    });
  }

  _hello() {
    const { game } = this;
    const started = game.mode !== 'menu';
    if (started) {
      // Guest arriving mid-round takes over the cat the host is not playing
      const hostCat = game.catSystem.activeCatId;
      this._clientCatId = game.catSystem.getOtherCatId(hostCat);
      game.catSystem.setNetRole('host', hostCat);
    } else {
      this._clientCatId = game.catSystem.partnerCatId;
    }
    this._send({
      t: 'hello',
      v: PROTOCOL,
      level: game.currentLevelId,
      mode: game.mode,
      started,
      partnerCat: game.catSystem.partnerCatId,
      clientCat: this._clientCatId,
      propCount: game.registry.dynamicProps.length,
      interactCount: game.registry.interactables.length,
    });
    this._keyframeAccum = KEYFRAME_SEC;
    this.onStatus?.({ kind: 'joined', text: 'Player 2 joined.' });
  }

  _onHostData(data) {
    this._countIn(data);
    if (typeof data !== 'string') return;
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    const { game } = this;
    const cs = game.catSystem;
    switch (msg.t) {
      case 'join':
        this._hello();
        break;
      case 'in':
        cs.remoteInput = {
          mx: Number(msg.mx) || 0,
          mz: Number(msg.mz) || 0,
          sprint: Boolean(msg.sprint),
          crouch: Boolean(msg.crouch),
        };
        this._remoteInputAge = 0;
        break;
      case 'act': {
        if (!cs.netRole || !cs.inputEnabled) break;
        const ctrl = cs.controllers[cs.remoteCatId];
        if (msg.k === 'jump') ctrl.requestJump();
        else if (msg.k === 'swipe') ctrl.swipe();
        else if (msg.k === 'yank') ctrl.interact();
        else if (msg.k === 'meow') ctrl.meow();
        break;
      }
      case 'req':
        this._handleGuestRequest(msg);
        break;
      default:
        break;
    }
  }

  _handleGuestRequest(msg) {
    const { game } = this;
    const { hud } = game;
    if (msg.what === 'start') {
      const mode = msg.mode === 'sandbox' ? 'sandbox' : 'rush';
      hud.hideGameOver?.();
      hud.hideStartScreen();
      hud.mode = mode;
      hud.resetScore();
      hud._syncModeUi?.();
      const startCat = game.mode === 'menu' ? hud.selectedStartCat || DEFAULT_CAT_ID : game.catSystem.activeCatId;
      game.startGame(mode, startCat, game.currentLevelId);
    } else if (msg.what === 'reset') {
      game.resetRoom();
    } else if (msg.what === 'level' && msg.level) {
      hud.setLevel(msg.level);
      hud.resetScore();
      hud.callbacks.onSwitchLevel?.(msg.level);
    } else if (msg.what === 'sandbox' && game.mode === 'gameover') {
      hud.hideGameOver?.();
      hud.mode = 'sandbox';
      hud._syncModeUi?.();
      hud.callbacks.onContinueSandbox?.();
    }
  }

  _hostUpdate(dt) {
    const cs = this.game.catSystem;
    this._remoteInputAge += dt;
    if (cs.remoteInput && this._remoteInputAge > REMOTE_INPUT_TIMEOUT_SEC) cs.remoteInput = null;

    this._sendAccum += dt;
    this._keyframeAccum += dt;
    if (this._sendAccum < 1 / SNAPSHOT_HZ) return;
    this._sendAccum = 0;

    const props = this.game.registry.dynamicProps;
    const keyframe = this._keyframeAccum >= KEYFRAME_SEC;
    if (keyframe) this._keyframeAccum = 0;

    const list = [];
    for (const rec of props) {
      const sleeping = rec.body.sleepState === 2;
      const wasSleeping = this._lastSentSleeping[rec.index];
      if (keyframe || !sleeping || wasSleeping !== true) list.push(rec);
      this._lastSentSleeping[rec.index] = sleeping;
    }

    const cats = cs.controllers;
    const base = {
      timeRemaining: this.game.timeRemaining,
      mode: this.game.mode,
      cats,
      catOrder: cs.getRosterIds(),
    };
    for (let i = 0; i === 0 || i < list.length; i += MAX_PROPS_PER_SNAPSHOT) {
      this._send(
        encodeSnapshot({ ...base, seq: this._seq++, props: list.slice(i, i + MAX_PROPS_PER_SNAPSHOT) })
      );
    }
  }

  // =========================================================================
  // Client
  // =========================================================================
  _interceptClientCallbacks() {
    const cb = this.game.hud.callbacks;
    const req = (what, extra = {}) => this._send({ t: 'req', what, ...extra });
    cb.onStartGame = (mode) => req('start', { mode });
    cb.onResetRoom = () => req('reset');
    cb.onSwitchLevel = (level) => req('level', { level });
    cb.onSelectLevel = () => {};
    cb.onContinueSandbox = () => req('sandbox');
    cb.onSwitchCat = () => {};
    cb.onSummonBuddy = () => {};
  }

  _clientAction(ctrl, kind) {
    if (kind === 'jump') ctrl.requestJump();
    else ctrl.playActionLocally(kind);
    this._send({ t: 'act', k: kind });
    return true;
  }

  _clientUpdate(dt) {
    this._inputAccum += dt;
    if (this._inputAccum < 1 / INPUT_HZ) return;
    this._inputAccum = 0;
    const cs = this.game.catSystem;
    const own = cs.controllers[cs.activeCatId];
    const r = (v) => Math.round(v * 1000) / 1000;
    this._send({
      t: 'in',
      mx: r(own.moveIntent.x),
      mz: r(own.moveIntent.z),
      sprint: own.isSprinting,
      crouch: own.isCrouching,
    });
  }

  _countIn(data) {
    this._silence = 0;
    this.stats.received++;
    this.stats.bytesIn += typeof data === 'string' ? data.length : data?.byteLength || 0;
  }

  _onClientData(raw) {
    this._countIn(raw);
    if (raw instanceof Blob) {
      raw.arrayBuffer().then((buf) => this._onClientData(buf));
      return;
    }
    if (isSnapshot(raw)) {
      this._applySnapshot(raw);
      return;
    }
    if (typeof raw !== 'string') return;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    this._handleHostMessage(msg);
  }

  _handleHostMessage(msg) {
    const { game } = this;
    const cs = game.catSystem;
    switch (msg.t) {
      case 'hello': {
        if (msg.v !== PROTOCOL) {
          this.onStatus?.({ kind: 'error', text: 'The two phones run different game versions. Reload both.' });
          return;
        }
        if (msg.level !== game.currentLevelId) game.loadLevel(msg.level);
        if (msg.partnerCat) {
          cs.setPartnerCat(msg.partnerCat);
          game.hud.setPartnerCat?.(cs.partnerCatId);
        }
        this._clientCatId = msg.clientCat || cs.partnerCatId;
        cs.setNetRole('client', this._clientCatId);
        if (game.registry.dynamicProps.length !== msg.propCount ||
            game.registry.interactables.length !== msg.interactCount) {
          this.onStatus?.({ kind: 'warn', text: 'The two phones built the level differently; objects may not match.' });
        }
        if (msg.started) {
          this._clientStart(msg.mode === 'gameover' ? 'rush' : msg.mode, msg.level, this._clientCatId, msg.partnerCat);
          if (msg.mode === 'gameover') this._clientGameOver();
        }
        else this.onStatus?.({ kind: 'waiting', text: 'Connected. Waiting for the host to start.' });
        break;
      }
      case 'full':
        this.onStatus?.({ kind: 'error', text: 'That game already has two players.' });
        break;
      case 'start':
        this._clientStart(msg.mode, msg.level, msg.clientCat, msg.partnerCat);
        break;
      case 'level':
        if (msg.id !== game.currentLevelId) {
          game.loadLevel(msg.id);
          game.hud.resetScore();
        }
        break;
      case 'reset':
        game.resetRoom();
        break;
      case 'over':
        this._clientGameOver();
        break;
      case 'sandbox':
        game.hud.hideGameOver?.();
        game.hud.mode = 'sandbox';
        game.hud._syncModeUi?.();
        game.mode = 'sandbox';
        cs.setInputEnabled(true);
        cs.setMenuCameraMode(false);
        game.touchControls.setEnabled(true);
        break;
      case 'ev':
        if (msg.e === 'chaos:score') game.events.emit('chaos:score', { ...msg.p, __net: true });
        else if (msg.e === 'cat:action') game.events.emit('cat:action', msg.p);
        break;
      case 'brk': {
        const rec = game.registry.dynamicProps[msg.i];
        if (rec) game.registry._triggerBreak(rec);
        break;
      }
      case 'ia': {
        const item = game.registry.interactables[msg.i];
        const ctrl = cs.controllers[msg.cat] || cs.controllers[cs.activeCatId];
        if (item) {
          try {
            item.onInteract(ctrl.getPublicInfo());
          } catch (err) {
            console.warn('[net] interact replay failed', err);
          }
        }
        break;
      }
      default:
        break;
    }
  }

  _clientStart(mode, level, clientCat, partnerCat = null) {
    const { game } = this;
    const { hud } = game;
    if (partnerCat) {
      game.catSystem.setPartnerCat(partnerCat);
      hud.setPartnerCat?.(game.catSystem.partnerCatId);
    }
    this._clientCatId = clientCat || this._clientCatId;
    game.catSystem.setNetRole('client', this._clientCatId);
    game.startGame(mode, this._clientCatId, level, game.catSystem.partnerCatId);
    game.catSystem.setNetRole('client', this._clientCatId);
    hud.hideGameOver?.();
    hud.hideStartScreen();
    hud.mode = game.mode;
    hud.resetScore();
    hud._syncModeUi?.();
    this.onStatus?.({ kind: 'started', text: '' });
  }

  _clientGameOver() {
    const { game } = this;
    game.mode = 'gameover';
    game.catSystem.setInputEnabled(false);
    game.catSystem.setMenuCameraMode(true);
    game.touchControls.setEnabled(false);
    game.sound.playFanfare?.();
    game.hud.showGameOver();
  }

  _applySnapshot(buf) {
    const { game } = this;
    const cs = game.catSystem;
    const props = game.registry.dynamicProps;
    decodeSnapshot(buf, {
      catOrder: cs.getRosterIds(),
      onHeader: (h) => {
        if (h.seq < (this._lastSeq ?? -1) && this._lastSeq - h.seq < 1e6) return;
        this._lastSeq = h.seq;
        if (game.mode === 'rush' || game.mode === 'sandbox') game.timeRemaining = h.timeRemaining;
      },
      onCat: (id, s) => {
        const ctrl = cs.controllers[id];
        const b = ctrl.body;
        if (id === cs.activeCatId && cs.netRole === 'client') {
          // Own cat: keep the local prediction unless it drifted from the host's truth
          const dx = s.px - b.position.x;
          const dy = s.py - b.position.y;
          const dz = s.pz - b.position.z;
          const err = Math.hypot(dx, dy, dz);
          const slow = Math.hypot(b.velocity.x, b.velocity.z) < 0.3;
          if (err > OWN_CAT_SNAP_DIST) {
            b.position.set(s.px, s.py, s.pz);
            b.velocity.set(s.vx, s.vy, s.vz);
          } else if (err > OWN_CAT_DRIFT_DIST || (slow && err > 0.03)) {
            const k = err > OWN_CAT_DRIFT_DIST ? 0.25 : 0.15;
            b.position.x += dx * k;
            b.position.y += dy * k;
            b.position.z += dz * k;
          }
          return;
        }
        b.position.set(s.px, s.py, s.pz);
        b.velocity.set(s.vx, s.vy, s.vz);
        ctrl.applyNetState(s);
      },
      onProp: (index, view, offset) => {
        const rec = props[index];
        if (rec) applyPropState(rec, view, offset);
      },
    });
  }

  close() {
    this.link?.close();
    this.room?.close();
    this.link = null;
    this.room = null;
  }
}
