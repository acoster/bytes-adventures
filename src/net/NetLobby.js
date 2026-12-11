import qrcode from 'qrcode-generator';
import './net.css';
import { NetSync } from './NetSync.js';
import { normalizeRoomCode, isValidRoomCode } from './transport.js';

import { CAT_SPECS } from '../core/constants.js';
import '../characters/index.js';
const catDisplayName = (id, fallback) => CAT_SPECS[id]?.name || fallback;

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else node.setAttribute(k, v);
  }
  for (const child of [].concat(children)) {
    if (child) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

/**
 * "Two phones" lobby: host a game and show its code and QR, or join with a code.
 * Opening the game with ?join=CODE skips straight to joining.
 */
export class NetLobby {
  constructor(game) {
    this.game = game;
    this.net = new NetSync(game, { onStatus: (s) => this._onStatus(s) });
    game.net = this.net;

    this._buildStartButton();
    this._buildOverlay();
    this._buildToast();

    const params = new URLSearchParams(window.location.search);
    const joinCode = normalizeRoomCode(params.get('join'));
    if (isValidRoomCode(joinCode)) {
      this.open();
      this._join(joinCode);
    }
  }

  _buildStartButton() {
    const actions = document.querySelector('#modal-start-screen .bc-modal-actions');
    if (!actions) return;
    const btn = el('button', {
      type: 'button',
      class: 'bc-btn-secondary bc-net-start-btn',
      id: 'btn-start-netplay',
    }, ['Play on Two Phones', el('span', { class: 'bc-net-badge', text: 'Experimental' })]);
    btn.addEventListener('click', () => {
      this.game.sound?.unlock();
      this.open();
    });
    actions.appendChild(btn);
    this.startBtn = btn;
  }

  _buildOverlay() {
    this.overlay = el('div', {
      class: 'bc-modal-backdrop bc-net-lobby is-hidden',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'net-lobby-title',
    });
    this.dialog = el('div', { class: 'bc-modal-dialog bc-net-dialog' });
    this.overlay.appendChild(this.dialog);
    // Keep taps on the lobby from reaching the canvas camera controls
    for (const type of ['pointerdown', 'mousedown', 'touchstart']) {
      this.overlay.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    }
    (this.game.hudRootEl || document.body).appendChild(this.overlay);
  }

  _buildToast() {
    this.toast = el('div', { class: 'bc-net-toast is-hidden', role: 'status', 'aria-live': 'polite' });
    (this.game.hudRootEl || document.body).appendChild(this.toast);
  }

  showToast(text, ms = 4500) {
    this.toast.textContent = text;
    this.toast.classList.remove('is-hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toast.classList.add('is-hidden'), ms);
  }

  open() {
    this.overlay.classList.remove('is-hidden');
    if (this.net.role === 'host') this._renderHosting();
    else if (!this.net.role) this._renderChoose();
  }

  close() {
    this.overlay.classList.add('is-hidden');
  }

  _render(children) {
    this.dialog.replaceChildren(...children.filter(Boolean));
  }

  _heading(text) {
    return el('h2', { class: 'bc-title-heading', id: 'net-lobby-title', text });
  }

  _experimentalNote() {
    return el('p', {
      class: 'bc-net-experimental',
      text: 'Experimental: two-phone play is new and may stutter, drift or disconnect. If it misbehaves, reload both phones.',
    });
  }

  _renderChoose(errorText = '') {
    const input = el('input', {
      class: 'bc-net-code-input',
      type: 'text',
      inputmode: 'text',
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: 'false',
      maxlength: '4',
      placeholder: 'CODE',
      'aria-label': 'Game code',
    });
    input.addEventListener('input', () => {
      input.value = normalizeRoomCode(input.value);
    });
    const joinBtn = el('button', { type: 'button', class: 'bc-btn-primary', text: 'Join' });
    const tryJoin = () => {
      const code = normalizeRoomCode(input.value);
      if (!isValidRoomCode(code)) {
        this._renderChoose('Codes are 4 letters or digits, shown on the host phone.');
        return;
      }
      this._join(code);
    };
    joinBtn.addEventListener('click', tryJoin);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryJoin();
    });

    const hostBtn = el('button', { type: 'button', class: 'bc-btn-primary', text: 'Host on This Phone' });
    hostBtn.addEventListener('click', () => this._host());
    const backBtn = el('button', { type: 'button', class: 'bc-btn-secondary', text: 'Back' });
    backBtn.addEventListener('click', () => this.close());

    this._render([
      this._heading('Play on Two Phones'),
      el('p', {
        class: 'bc-title-subtitle',
        text: 'Both phones should be on the same Wi-Fi. One phone hosts the game, the other joins with its code and plays the second cat.',
      }),
      this._experimentalNote(),
      el('div', { class: 'bc-net-section' }, [
        el('p', { class: 'bc-section-label', text: 'First phone' }),
        el('div', { class: 'bc-modal-actions' }, [hostBtn]),
      ]),
      el('div', { class: 'bc-net-section' }, [
        el('p', { class: 'bc-section-label', text: 'Second phone' }),
        el('div', { class: 'bc-net-join-row' }, [input, joinBtn]),
      ]),
      errorText ? el('p', { class: 'bc-net-error', text: errorText }) : null,
      el('div', { class: 'bc-modal-actions' }, [backBtn]),
    ]);
  }

  /** The installed game runs offline, but the phones need the internet to find each other. */
  _offlineError() {
    const localOnly = new URLSearchParams(window.location.search).get('net') === 'local';
    if (localOnly || navigator.onLine !== false) return '';
    return 'This phone is offline. Two-phone play needs an internet connection to link the phones; single-player works offline.';
  }

  async _host() {
    const offline = this._offlineError();
    if (offline) {
      this._renderChoose(offline);
      return;
    }
    this._render([this._heading('Starting a game...'), el('p', { class: 'bc-title-subtitle', text: 'Getting a game code.' })]);
    try {
      this.code = await this.net.host();
      this._renderHosting();
    } catch (err) {
      this.net.role = null;
      this._renderChoose(err.message);
    }
  }

  _joinUrl() {
    const url = new URL(window.location.href);
    const keep = new URLSearchParams();
    for (const k of ['gfx', 'net', 'peer']) {
      if (url.searchParams.has(k)) keep.set(k, url.searchParams.get(k));
    }
    keep.set('join', this.code);
    return `${url.origin}${url.pathname}?${keep.toString()}`;
  }

  _renderHosting() {
    const url = this._joinUrl();
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const qrBox = el('div', { class: 'bc-net-qr', 'aria-label': 'QR code to join' });
    qrBox.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });

    const joined = this.net.connected;
    const guestCat = catDisplayName(this.net._clientCatId, 'the other cat');
    const doneBtn = el('button', {
      type: 'button',
      class: joined ? 'bc-btn-primary' : 'bc-btn-secondary',
      text: joined ? 'Pick a Level and Start' : 'Back to Start Screen',
    });
    doneBtn.addEventListener('click', () => this.close());

    this._render([
      this._heading(joined ? 'Player 2 Is In' : 'Waiting for Player 2'),
      el('p', {
        class: 'bc-title-subtitle',
        text: joined
          ? `Player 2 plays ${guestCat}. Choose your cat and a level, then start: they get the other cat.`
          : 'On the second phone, scan this code with the camera, or open the game and tap Play on Two Phones, then Join.',
      }),
      el('div', { class: 'bc-net-host-row' }, [
        qrBox,
        el('div', { class: 'bc-net-code-block' }, [
          el('p', { class: 'bc-section-label', text: 'Game code' }),
          el('div', { class: 'bc-net-code', text: this.code || '' }),
          el('p', { class: 'bc-net-status', text: joined ? 'Connected' : 'Waiting...' }),
        ]),
      ]),
      el('div', { class: 'bc-modal-actions' }, [doneBtn]),
    ]);
  }

  async _join(code) {
    const offline = this._offlineError();
    if (offline) {
      this._renderChoose(offline);
      return;
    }
    this._render([
      this._heading('Joining...'),
      el('p', { class: 'bc-title-subtitle', text: `Connecting to game ${code}.` }),
    ]);
    try {
      await this.net.join(code);
      this.game.hud.hideStartScreen();
      this.startBtn?.remove();
      document.body.classList.add('bc-net-active', 'bc-net-client');
      // A reload (for example after the phone slept) rejoins the same game
      const url = new URL(window.location.href);
      url.searchParams.set('join', code);
      window.history.replaceState(null, '', url);
    } catch (err) {
      this.net.role = null;
      this._renderChoose(err.message);
    }
  }

  _onStatus(s) {
    switch (s.kind) {
      case 'joined':
        document.body.classList.add('bc-net-active');
        this.showToast('Player 2 joined.');
        if (!this.overlay.classList.contains('is-hidden')) this._renderHosting();
        break;
      case 'left':
        document.body.classList.remove('bc-net-active');
        this.showToast(s.text, 6000);
        if (!this.overlay.classList.contains('is-hidden')) this._renderHosting();
        break;
      case 'waiting': {
        const cat = catDisplayName(this.net._clientCatId, 'the second cat');
        this.overlay.classList.remove('is-hidden');
        this._render([
          this._heading('Connected'),
          el('p', { class: 'bc-title-subtitle', text: `You play ${cat}. Waiting for the host phone to start the game.` }),
        ]);
        break;
      }
      case 'started':
        this.close();
        break;
      case 'lost':
      case 'error': {
        const reload = el('button', { type: 'button', class: 'bc-btn-primary', text: 'Reload' });
        reload.addEventListener('click', () => window.location.reload());
        this.overlay.classList.remove('is-hidden');
        this._render([
          this._heading(s.kind === 'lost' ? 'Connection Lost' : 'Cannot Join'),
          el('p', { class: 'bc-title-subtitle', text: s.text }),
          el('div', { class: 'bc-modal-actions' }, [reload]),
        ]);
        break;
      }
      case 'warn':
        this.showToast(s.text, 6000);
        break;
      default:
        break;
    }
  }
}
