/**
 * Character registry — single source of truth wiring JSON character descriptors
 * (`src/characters/descriptors/*.json`) into `CAT_SPECS` and `CAT_ORDER`.
 *
 * To add a character:
 *   1. Create `src/characters/descriptors/<id>.json`.
 *   2. Import it here and call `registerCharacter(<id>Descriptor)`.
 * `CatSystem`, `CatModel`, `CatController`, `HudSystem`, `SoundEngine`, `VfxSystem`,
 * `NetSync`, `WorldEditor`, and `npm test` all pick it up automatically.
 */
import { CAT_SPECS, CAT_ORDER, DEFAULT_CAT_ID } from '../core/constants.js';
import byteDescriptor from './descriptors/byte.json' with { type: 'json' };
import orangeDescriptor from './descriptors/orange.json' with { type: 'json' };
import pixyDescriptor from './descriptors/pixy.json' with { type: 'json' };

export const CHARACTER_DESCRIPTORS = new Map();

function parseColorInt(value, fallback = 0x969a9f) {
  if (typeof value === 'number' && Number.isFinite(value)) return value >>> 0;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
      return parseInt(trimmed.slice(1), 16);
    }
    if (/^0x[0-9a-fA-F]{6}$/i.test(trimmed)) {
      return parseInt(trimmed.slice(2), 16);
    }
  }
  return fallback;
}

function colorToCssHex(value, fallback = '#969a9f') {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `#${(value >>> 0).toString(16).padStart(6, '0')}`;
  }
  return fallback;
}

function normalizeVec3(val, fallback) {
  if (Array.isArray(val) && val.length >= 3) {
    return [Number(val[0]) || 0, Number(val[1]) || 0, Number(val[2]) || 0];
  }
  return [...fallback];
}

function normalizePair(val, fallback) {
  if (Array.isArray(val) && val.length >= 2) {
    return [Number(val[0]) || fallback[0], Number(val[1]) || fallback[1]];
  }
  return [...fallback];
}

function normalizeTriple(val, fallback) {
  if (Array.isArray(val) && val.length >= 3) {
    return [
      Number(val[0]) || fallback[0],
      Number(val[1]) || fallback[1],
      Number(val[2]) || fallback[2],
    ];
  }
  return [...fallback];
}

/**
 * Normalizes a raw JSON character descriptor into the runtime spec used by
 * physics, 3D model, audio, VFX, HUD, networking, and World Editor.
 */
export function normalizeCharacterDescriptor(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('[characters] Character descriptor must be an object');
  }
  const id = String(raw.id || '').trim();
  if (!id) {
    throw new Error('[characters] Character descriptor is missing required field "id"');
  }

  const phys = raw.physics || {};
  const app = raw.appearance || {};
  const vfxRaw = raw.vfx || {};
  const audioRaw = raw.audio || {};
  const uiRaw = raw.ui || {};

  const coatPrimary = parseColorInt(app.coatPrimary ?? raw.coatPrimary, 0x969a9f);
  const coatSecondary = parseColorInt(app.coatSecondary ?? raw.coatSecondary, 0x83878d);
  const coatBelly = parseColorInt(app.coatBelly ?? raw.coatBelly, 0xacafb5);
  const eyeColor = parseColorInt(app.eyeColor ?? raw.eyeColor, 0x9ed670);
  const noseColor = parseColorInt(app.noseColor ?? raw.noseColor, 0x3b3e44);
  const innerEarColor = parseColorInt(app.innerEarColor ?? raw.innerEarColor, 0xab9a9e);
  const whiskerColor = parseColorInt(app.whiskerColor ?? raw.whiskerColor, 0xdde7f5);

  const collarRaw = app.collar ?? null;
  const collar = collarRaw
    ? {
        color: parseColorInt(collarRaw.color, 0x568a5a),
        colorHex: colorToCssHex(collarRaw.color, '#568a5a'),
        trimColor: parseColorInt(collarRaw.trimColor, 0xdcf2df),
        trimColorHex: colorToCssHex(collarRaw.trimColor, '#dcf2df'),
        trimEmissive: parseColorInt(collarRaw.trimEmissive, 0x79c98b),
        claspColor: parseColorInt(collarRaw.claspColor, 0xc2e83a),
        claspColorHex: colorToCssHex(collarRaw.claspColor, '#c2e83a'),
        claspEmissive: parseColorInt(collarRaw.claspEmissive, 0x8eb81d),
      }
    : null;

  const appearance = {
    coatStyle: app.coatStyle || 'russian_blue',
    bodyBuild: app.bodyBuild === 'chonky' ? 'chonky' : 'sleek',
    coatPrimary,
    coatPrimaryHex: colorToCssHex(app.coatPrimary ?? coatPrimary, '#969a9f'),
    coatSecondary,
    coatSecondaryHex: colorToCssHex(app.coatSecondary ?? coatSecondary, '#83878d'),
    coatBelly,
    coatBellyHex: colorToCssHex(app.coatBelly ?? coatBelly, '#acafb5'),
    eyeColor,
    eyeColorHex: colorToCssHex(app.eyeColor ?? eyeColor, '#9ed670'),
    noseColor,
    noseColorHex: colorToCssHex(app.noseColor ?? noseColor, '#3b3e44'),
    innerEarColor,
    innerEarColorHex: colorToCssHex(app.innerEarColor ?? innerEarColor, '#ab9a9e'),
    whiskerColor,
    whiskerColorHex: colorToCssHex(app.whiskerColor ?? whiskerColor, '#dde7f5'),
    hasSocks: Boolean(app.hasSocks),
    hasTabbyM: Boolean(app.hasTabbyM),
    hasFluffyBib: Boolean(app.hasFluffyBib),
    tailStyle: app.tailStyle || 'solid_tip',
    meowHeadTiltSign: app.meowHeadTiltSign === -1 ? -1 : 1,
    collar,
  };

  const vfx = {
    indicatorColor: parseColorInt(vfxRaw.indicatorColor, 0x38e58c),
    slashColor: parseColorInt(vfxRaw.slashColor, 0x9ef7d4),
    swipeAccentColor: parseColorInt(vfxRaw.swipeAccentColor, 0xf59e0b),
    meowNoteColor: parseColorInt(vfxRaw.meowNoteColor, 0x34d399),
    meowRingColor: parseColorInt(vfxRaw.meowRingColor, 0x6d8fa8),
  };

  const meowBaseHz = Number(audioRaw.meowBaseHz ?? raw.meowBaseHz) || 620;
  const audio = {
    meowBaseHz,
    meowDuration: Number(audioRaw.meowDuration) || 0.34,
    meowVibratoHz: Number(audioRaw.meowVibratoHz) || 7.5,
    meowVibratoEndHz:
      typeof audioRaw.meowVibratoEndHz === 'number' ? audioRaw.meowVibratoEndHz : null,
    meowVibratoDepth: Number(audioRaw.meowVibratoDepth) || 6,
    meowFormant1: normalizeTriple(audioRaw.meowFormant1, [680, 1280, 740]),
    meowFormant2: normalizeTriple(audioRaw.meowFormant2, [1750, 2550, 1600]),
    swipeHeavy: Boolean(audioRaw.swipeHeavy),
    swipePitchScale: Number(audioRaw.swipePitchScale) || 1.0,
    jumpHz: normalizePair(audioRaw.jumpHz, [265, 545]),
    switchChirpHz: normalizePair(audioRaw.switchChirpHz, [523.25, 659.25]),
  };

  const accentHex = colorToCssHex(uiRaw.accentColor, '#6d8fa8');
  const ui = {
    accentColor: accentHex,
    accentSoft: uiRaw.accentSoft || 'rgba(109, 143, 168, 0.22)',
    perkColor: colorToCssHex(uiRaw.perkColor, '#8eb6d4'),
    avatarBg: colorToCssHex(uiRaw.avatarBg, '#272b2f'),
    avatarStroke: colorToCssHex(uiRaw.avatarStroke, accentHex),
    editorColor: parseColorInt(uiRaw.editorColor, parseColorInt(accentHex, 0x60a5fa)),
  };

  const scale = normalizeVec3(phys.scale ?? raw.scale, [1, 1, 1]);
  const startPos = normalizeVec3(phys.startPos ?? raw.startPos, [0, 0.35, 1.0]);

  return {
    id,
    name: String(raw.name || id),
    role: raw.role === 'primary' ? 'primary' : 'partner',
    breed: String(raw.breed || 'House Cat'),
    tagline: String(raw.tagline || ''),
    perk: String(raw.perk || raw.tagline || ''),
    mass: Number(phys.mass ?? raw.mass) || 4.2,
    moveSpeed: Number(phys.moveSpeed ?? raw.moveSpeed) || 5.8,
    sprintSpeed: Number(phys.sprintSpeed ?? raw.sprintSpeed) || 8.6,
    jumpImpulse: Number(phys.jumpImpulse ?? raw.jumpImpulse) || 6.7,
    swipeForce: Number(phys.swipeForce ?? raw.swipeForce) || 6.8,
    scale,
    startPos,
    startYawOffset: Number(phys.startYawOffset ?? raw.startYawOffset) || 0,
    // Flat color & audio aliases preserved for compatibility
    coatPrimary,
    coatSecondary,
    coatBelly,
    eyeColor,
    noseColor,
    innerEarColor,
    whiskerColor,
    collarColor: collar ? collar.color : null,
    collarClaspColor: collar ? collar.claspColor : null,
    meowBaseHz,
    appearance,
    vfx,
    audio,
    ui,
  };
}

/**
 * Registers (or updates) a JSON-defined character in `CAT_SPECS` and `CAT_ORDER`.
 */
export function registerCharacter(rawDescriptor) {
  const spec = normalizeCharacterDescriptor(rawDescriptor);
  CHARACTER_DESCRIPTORS.set(spec.id, rawDescriptor);
  CAT_SPECS[spec.id] = spec;
  if (!CAT_ORDER.includes(spec.id)) {
    CAT_ORDER.push(spec.id);
  }
  return spec;
}

export function getCharacterSpec(id) {
  if (id && CAT_SPECS[id]) return CAT_SPECS[id];
  return CAT_SPECS[DEFAULT_CAT_ID] || CAT_SPECS[CAT_ORDER[0]] || null;
}

export function listCharacterIds() {
  return [...CAT_ORDER];
}

export function getPrimaryCharacterId() {
  return CAT_ORDER.find((id) => CAT_SPECS[id]?.role === 'primary') || DEFAULT_CAT_ID;
}

export function getPartnerCharacterIds() {
  const primaryId = getPrimaryCharacterId();
  return CAT_ORDER.filter((id) => id !== primaryId);
}

export function getNextPartnerId(currentId, step = 1) {
  const partners = getPartnerCharacterIds();
  if (partners.length === 0) return getPrimaryCharacterId();
  const idx = partners.indexOf(currentId);
  const start = idx >= 0 ? idx : 0;
  return partners[(start + step + partners.length) % partners.length];
}

export function getNextCharacterId(currentId, step = 1, order = CAT_ORDER) {
  if (!order || order.length === 0) return DEFAULT_CAT_ID;
  const idx = order.indexOf(currentId);
  const start = idx >= 0 ? idx : 0;
  const nextIdx = (start + step + order.length) % order.length;
  return order[nextIdx];
}

/**
 * Generates an expressive SVG portrait driven entirely by a character descriptor.
 */
export function getCatAvatarSvg(specOrId) {
  const spec = typeof specOrId === 'string' ? getCharacterSpec(specOrId) : specOrId;
  if (!spec) return '';

  const app = spec.appearance;
  const ui = spec.ui;
  const isChonky = app.bodyBuild === 'chonky';

  const collarMarkup = app.collar
    ? `
      <path d="M24 61 Q40 69 56 61 L54 67 Q40 74 26 67 Z" fill="${app.collar.colorHex}"/>
      <path d="M28 63.5 Q40 69.5 52 63.5" stroke="${app.collar.trimColorHex}" stroke-width="2.1" stroke-linecap="round"/>
      <rect x="24" y="60.5" width="5.5" height="5.5" rx="1.4" transform="rotate(16 24 60.5)" fill="${app.collar.claspColorHex}"/>`
    : '';

  if (isChonky) {
    const tabbyMarkings = app.hasTabbyM
      ? `
      <path d="M16 44 Q21 43 23 45 M17 49 Q21 48 24 50 M64 44 Q59 43 57 45 M63 49 Q59 48 56 50" stroke="${app.coatSecondaryHex}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M31 32 L34 26 L40 31 L46 26 L49 32" stroke="${app.coatSecondaryHex}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
      : '';

    return `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="40" cy="42" r="34" fill="${ui.avatarBg}" stroke="${ui.avatarStroke}" stroke-width="2"/>
        ${collarMarkup}
        <polygon points="15,36 20,13 36,25" fill="${app.coatPrimaryHex}" stroke="${app.coatSecondaryHex}" stroke-width="1.5" stroke-linejoin="round"/>
        <polygon points="65,36 60,13 44,25" fill="${app.coatPrimaryHex}" stroke="${app.coatSecondaryHex}" stroke-width="1.5" stroke-linejoin="round"/>
        <polygon points="19,32 22,18 33,26" fill="${app.innerEarColorHex}"/>
        <polygon points="61,32 58,18 47,26" fill="${app.innerEarColorHex}"/>
        <ellipse cx="40" cy="46" rx="25.5" ry="21.5" fill="${app.coatPrimaryHex}"/>
        ${tabbyMarkings}
        <ellipse cx="40" cy="53" rx="13.5" ry="9.5" fill="${app.coatBellyHex}"/>
        <circle cx="30" cy="42.5" r="5.8" fill="${app.eyeColorHex}"/>
        <circle cx="50" cy="42.5" r="5.8" fill="${app.eyeColorHex}"/>
        <ellipse cx="30" cy="42.5" rx="2.5" ry="4.3" fill="#1a1410"/>
        <ellipse cx="50" cy="42.5" rx="2.5" ry="4.3" fill="#1a1410"/>
        <circle cx="31.8" cy="40.5" r="1.5" fill="#ffffff"/>
        <circle cx="51.8" cy="40.5" r="1.5" fill="#ffffff"/>
        <polygon points="36.8,49.5 43.2,49.5 40,53.2" fill="${app.noseColorHex}"/>
        <path d="M40 53 Q36 57 32.5 54.8 M40 53 Q44 57 47.5 54.8" stroke="${app.coatSecondaryHex}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <path d="M10 49 L25 51 M11 54 L25 53.5 M70 49 L55 51 M69 54 L55 53.5" stroke="${app.whiskerColorHex}" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    `;
  }

  // Sleek build (e.g. Byte, Pixy); scale head slightly when character is petite
  const avgScale = (spec.scale[0] + spec.scale[1] + spec.scale[2]) / 3;
  const headScale = avgScale < 0.88 ? 0.90 : 1.0;
  const transformOpen =
    headScale < 1 ? `<g transform="translate(40,44) scale(${headScale}) translate(-40,-44)">` : '';
  const transformClose = headScale < 1 ? '</g>' : '';

  return `
    <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="40" cy="42" r="34" fill="${ui.avatarBg}" stroke="${ui.avatarStroke}" stroke-width="2"/>
      ${collarMarkup}
      ${transformOpen}
      <polygon points="16,34 19,10 35,24" fill="${app.coatSecondaryHex}" stroke="${app.coatBellyHex}" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="64,34 61,10 45,24" fill="${app.coatSecondaryHex}" stroke="${app.coatBellyHex}" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="20,30 22,15 32,25" fill="${app.innerEarColorHex}"/>
      <polygon points="60,30 58,15 48,25" fill="${app.innerEarColorHex}"/>
      <ellipse cx="40" cy="44.5" rx="23" ry="19.5" fill="${app.coatPrimaryHex}"/>
      <ellipse cx="40" cy="48.5" rx="14" ry="10.5" fill="${app.coatBellyHex}"/>
      <path d="M31 31 L36 36 M49 31 L44 36" stroke="${app.coatBellyHex}" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="30.5" cy="41.5" rx="6" ry="5.2" fill="${app.eyeColorHex}" transform="rotate(-8 30.5 41.5)"/>
      <ellipse cx="49.5" cy="41.5" rx="6" ry="5.2" fill="${app.eyeColorHex}" transform="rotate(8 49.5 41.5)"/>
      <ellipse cx="30.5" cy="41.5" rx="1.7" ry="4.1" fill="#12181f"/>
      <ellipse cx="49.5" cy="41.5" rx="1.7" ry="4.1" fill="#12181f"/>
      <circle cx="32.2" cy="39.6" r="1.3" fill="#f6efe4"/>
      <circle cx="51.2" cy="39.6" r="1.3" fill="#f6efe4"/>
      <polygon points="37,48.5 43,48.5 40,52.3" fill="${app.noseColorHex}"/>
      <path d="M40 52.1 Q36.5 56 33 54 M40 52.1 Q43.5 56 47 54" stroke="${app.noseColorHex}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      <path d="M12 46.5 L25 48.5 M11 51.5 L25 51.5 M68 46.5 L55 48.5 M69 51.5 L55 51.5" stroke="${app.whiskerColorHex}" stroke-width="1.4" stroke-linecap="round"/>
      ${transformClose}
    </svg>
  `;
}

// Built-in character descriptors
registerCharacter(byteDescriptor);
registerCharacter(orangeDescriptor);
registerCharacter(pixyDescriptor);
