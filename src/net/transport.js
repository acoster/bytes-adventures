/**
 * Peer-to-peer links between two devices.
 *
 * The default transport is WebRTC through PeerJS. Its free public broker
 * (0.peerjs.com) is used only for the few seconds of handshake; after that the
 * game data flows directly between the devices, which on home Wi-Fi never
 * leaves the house.
 *
 * `?net=local` swaps in a BroadcastChannel transport so two tabs of the same
 * browser can play together without any network. The smoke tests use it.
 *
 * A link has: send(stringOrArrayBuffer), close(), and the callbacks
 * onData(data), onClose().
 */

const PEER_PREFIX = 'bytes-adventures-';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 4;

export function makeRoomCode() {
  let code = '';
  const rnd = new Uint32Array(CODE_LENGTH);
  crypto.getRandomValues(rnd);
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[rnd[i] % CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);
}

export function isValidRoomCode(code) {
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));
}

function describePeerError(err) {
  switch (err?.type) {
    case 'peer-unavailable':
      return 'No game with that code. Check the code on the host phone.';
    case 'browser-incompatible':
      return 'This browser does not support direct connections (WebRTC).';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Could not reach the matchmaking service. Check the internet connection.';
    default:
      return err?.message || 'Connection failed.';
  }
}

// ---------------------------------------------------------------------------
// PeerJS (WebRTC)
// ---------------------------------------------------------------------------

function wrapPeerConnection(conn, peer) {
  const link = {
    onData: null,
    onClose: null,
    closed: false,
    send(data) {
      if (!link.closed && conn.open) conn.send(data);
    },
    close() {
      if (link.closed) return;
      link.closed = true;
      try {
        conn.close();
      } catch {
        // already closed
      }
    },
  };
  conn.on('data', (data) => link.onData?.(data));
  const handleClose = () => {
    if (link._closeFired) return;
    link._closeFired = true;
    link.closed = true;
    link.onClose?.();
  };
  conn.on('close', handleClose);
  conn.on('error', handleClose);
  // A data channel can die without a close event when a phone locks; the peer
  // connection's state is the reliable signal.
  const pc = conn.peerConnection;
  pc?.addEventListener?.('connectionstatechange', () => {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') handleClose();
  });
  link.peer = peer;
  // Tell the other phone right away when this page goes away
  window.addEventListener('pagehide', () => link.close());
  return link;
}

// `?peer=host:port` points PeerJS at a self-hosted PeerServer instead of the public one
function peerOptions() {
  const opts = { debug: 1 };
  const custom = new URLSearchParams(window.location.search).get('peer');
  const m = custom && /^([\w.-]+):(\d{2,5})$/.exec(custom);
  if (m) {
    opts.host = m[1];
    opts.port = Number(m[2]);
    opts.path = '/';
    opts.secure = window.location.protocol === 'https:';
  }
  return opts;
}

async function loadPeerJs() {
  const mod = await import('peerjs');
  return mod.Peer || mod.default?.Peer || mod.default;
}

async function hostWithPeerJs({ onLink, onStatus }) {
  const Peer = await loadPeerJs();
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = makeRoomCode();
    const result = await new Promise((resolve) => {
      const peer = new Peer(PEER_PREFIX + code.toLowerCase(), peerOptions());
      const fail = (err) => {
        peer.destroy();
        resolve({ err });
      };
      peer.once('error', fail);
      peer.once('open', () => {
        peer.off('error', fail);
        peer.on('error', (err) => onStatus?.({ kind: 'warn', text: describePeerError(err) }));
        peer.on('connection', (conn) => {
          conn.on('open', () => onLink(wrapPeerConnection(conn, peer)));
        });
        resolve({ room: { code, close: () => peer.destroy() } });
      });
    });
    if (result.room) return result.room;
    if (result.err?.type !== 'unavailable-id') throw new Error(describePeerError(result.err));
  }
  throw new Error('Could not reserve a game code. Try again.');
}

async function joinWithPeerJs(code) {
  const Peer = await loadPeerJs();
  return new Promise((resolve, reject) => {
    const peer = new Peer(peerOptions());
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      peer.destroy();
      reject(new Error(describePeerError(err)));
    };
    const timer = setTimeout(
      () => fail({ message: 'Timed out connecting. Are both phones on the same Wi-Fi?' }),
      20000
    );
    peer.on('error', (err) => {
      clearTimeout(timer);
      fail(err);
    });
    peer.on('open', () => {
      const conn = peer.connect(PEER_PREFIX + code.toLowerCase(), {
        reliable: true,
        serialization: 'raw',
      });
      conn.on('open', () => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        const link = wrapPeerConnection(conn, peer);
        const close = link.close;
        link.close = () => {
          close();
          peer.destroy();
        };
        resolve(link);
      });
    });
  });
}

// ---------------------------------------------------------------------------
// BroadcastChannel (same browser, for tests and two-tab play)
// ---------------------------------------------------------------------------

function localLink(channel, selfId, otherId) {
  const link = {
    onData: null,
    onClose: null,
    closed: false,
    send(data) {
      if (!link.closed) channel.postMessage({ to: otherId, kind: 'data', data });
    },
    close() {
      if (link.closed) return;
      link.closed = true;
      channel.postMessage({ to: otherId, kind: 'bye' });
      channel.close();
    },
  };
  channel.addEventListener('message', (ev) => {
    const msg = ev.data;
    if (!msg || msg.to !== selfId || link.closed) return;
    if (msg.kind === 'data') link.onData?.(msg.data);
    else if (msg.kind === 'bye') {
      link.closed = true;
      link.onClose?.();
    }
  });
  window.addEventListener('pagehide', () => link.close());
  return link;
}

async function hostLocal({ onLink }) {
  const code = makeRoomCode();
  const lobby = new BroadcastChannel(`bytes-net-${code}`);
  lobby.addEventListener('message', (ev) => {
    const msg = ev.data;
    if (msg?.kind !== 'join' || !msg.clientId) return;
    const chan = new BroadcastChannel(`bytes-net-${code}-${msg.clientId}`);
    const link = localLink(chan, 'host', msg.clientId);
    lobby.postMessage({ kind: 'welcome', clientId: msg.clientId });
    onLink(link);
  });
  return { code, close: () => lobby.close() };
}

async function joinLocal(code) {
  const clientId = Math.random().toString(36).slice(2, 10);
  const lobby = new BroadcastChannel(`bytes-net-${code}`);
  const chan = new BroadcastChannel(`bytes-net-${code}-${clientId}`);
  const link = localLink(chan, clientId, 'host');
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      lobby.close();
      reject(new Error('No game with that code in this browser.'));
    }, 4000);
    lobby.addEventListener('message', (ev) => {
      if (ev.data?.kind === 'welcome' && ev.data.clientId === clientId) {
        clearTimeout(timer);
        lobby.close();
        resolve(link);
      }
    });
    lobby.postMessage({ kind: 'join', clientId });
  });
}

// ---------------------------------------------------------------------------

export function hostRoom({ local = false, onLink, onStatus }) {
  return local ? hostLocal({ onLink, onStatus }) : hostWithPeerJs({ onLink, onStatus });
}

export function joinRoom(code, { local = false } = {}) {
  return local ? joinLocal(code) : joinWithPeerJs(code);
}
