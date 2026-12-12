/**
 * Binary world snapshots sent from the host to the client.
 *
 * Layout (Float32):
 *   header  [MAGIC, seq, timeRemaining, modeCode, propCount]
 *   2 cats  [px, py, pz, vx, vy, vz, yaw, flags, swipeT, yankT, meowT, swipeSide]
 *   props   [index, px, py, pz, qx, qy, qz, qw, vx, vy, vz, wx, wy, wz, flags]
 *
 * A keyframe lists every prop; other snapshots list only props that are awake
 * or fell asleep since the last send. A keyframe of the largest level is about
 * 9 KB, under the 16 KB that every browser's data channel accepts in one message.
 */

import { getPrimaryCharacterId, getPartnerCharacterIds } from '../characters/index.js';

export const SNAPSHOT_MAGIC = 7337;
const HEADER = 5;
const CAT_STRIDE = 12;
const PROP_STRIDE = 15;
export const MAX_PROPS_PER_SNAPSHOT = 220;
export const CAT_ORDER = [getPrimaryCharacterId(), getPartnerCharacterIds()[0]];

const MODE_CODES = { menu: 0, rush: 1, sandbox: 2, gameover: 3 };
const MODE_NAMES = ['menu', 'rush', 'sandbox', 'gameover'];

const CAT_GROUNDED = 1;
const CAT_SPRINT = 2;
const CAT_CROUCH = 4;
const PROP_SLEEPING = 1;
const PROP_VISIBLE = 2;

export function encodeSnapshot({ seq, timeRemaining, mode, cats, props, catOrder = null }) {
  const order = Array.isArray(catOrder) && catOrder.length > 0 ? catOrder : Object.keys(cats);
  const buf = new Float32Array(HEADER + order.length * CAT_STRIDE + props.length * PROP_STRIDE);
  buf[0] = SNAPSHOT_MAGIC;
  buf[1] = seq;
  buf[2] = timeRemaining;
  buf[3] = MODE_CODES[mode] ?? 0;
  buf[4] = props.length;
  let o = HEADER;
  for (const id of order) {
    const c = cats[id];
    const b = c.body;
    const s = c.getNetState();
    buf[o++] = b.position.x;
    buf[o++] = b.position.y;
    buf[o++] = b.position.z;
    buf[o++] = b.velocity.x;
    buf[o++] = b.velocity.y;
    buf[o++] = b.velocity.z;
    buf[o++] = s.yaw;
    buf[o++] =
      (s.grounded ? CAT_GROUNDED : 0) | (s.sprint ? CAT_SPRINT : 0) | (s.crouch ? CAT_CROUCH : 0);
    buf[o++] = s.swipeTimer;
    buf[o++] = s.yankTimer;
    buf[o++] = s.meowTimer;
    buf[o++] = s.swipeSide;
  }
  for (const rec of props) {
    const b = rec.body;
    buf[o++] = rec.index;
    buf[o++] = b.position.x;
    buf[o++] = b.position.y;
    buf[o++] = b.position.z;
    buf[o++] = b.quaternion.x;
    buf[o++] = b.quaternion.y;
    buf[o++] = b.quaternion.z;
    buf[o++] = b.quaternion.w;
    buf[o++] = b.velocity.x;
    buf[o++] = b.velocity.y;
    buf[o++] = b.velocity.z;
    buf[o++] = b.angularVelocity.x;
    buf[o++] = b.angularVelocity.y;
    buf[o++] = b.angularVelocity.z;
    buf[o++] =
      (b.sleepState === 2 ? PROP_SLEEPING : 0) | (rec.mesh.visible ? PROP_VISIBLE : 0);
  }
  return buf.buffer;
}

export function isSnapshot(data) {
  return data instanceof ArrayBuffer && data.byteLength >= HEADER * 4 &&
    new Float32Array(data, 0, 1)[0] === SNAPSHOT_MAGIC;
}

/**
 * Decodes a snapshot. Calls onCat(id, state) for each cat and onProp(index, view, offset)
 * for each prop so the caller can write straight into physics bodies.
 */
export function decodeSnapshot(data, { onHeader, onCat, onProp, catOrder = CAT_ORDER }) {
  const buf = new Float32Array(data);
  const count = buf[4] | 0;
  onHeader?.({ seq: buf[1], timeRemaining: buf[2], mode: MODE_NAMES[buf[3] | 0] || 'menu', count });
  let o = HEADER;
  for (const id of catOrder) {
    const flags = buf[o + 7] | 0;
    onCat?.(id, {
      px: buf[o], py: buf[o + 1], pz: buf[o + 2],
      vx: buf[o + 3], vy: buf[o + 4], vz: buf[o + 5],
      yaw: buf[o + 6],
      grounded: Boolean(flags & CAT_GROUNDED),
      sprint: Boolean(flags & CAT_SPRINT),
      crouch: Boolean(flags & CAT_CROUCH),
      swipeTimer: buf[o + 8],
      yankTimer: buf[o + 9],
      meowTimer: buf[o + 10],
      swipeSide: buf[o + 11],
    });
    o += CAT_STRIDE;
  }
  for (let i = 0; i < count; i++) {
    onProp?.(buf[o] | 0, buf, o);
    o += PROP_STRIDE;
  }
}

export function applyPropState(rec, buf, o) {
  const b = rec.body;
  b.position.set(buf[o + 1], buf[o + 2], buf[o + 3]);
  b.quaternion.set(buf[o + 4], buf[o + 5], buf[o + 6], buf[o + 7]);
  b.velocity.set(buf[o + 8], buf[o + 9], buf[o + 10]);
  b.angularVelocity.set(buf[o + 11], buf[o + 12], buf[o + 13]);
  const flags = buf[o + 14] | 0;
  rec.mesh.visible = Boolean(flags & PROP_VISIBLE);
  b.aabbNeedsUpdate = true;
  if (flags & PROP_SLEEPING) {
    b.updateInertiaWorld(true);
    if (b.sleepState !== 2) b.sleep();
  } else if (b.sleepState === 2) {
    b.wakeUp();
  }
}
