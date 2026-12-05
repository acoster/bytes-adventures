import { getPropType, listPropTypes } from './PropLibrary.js';

/**
 * Keys forwarded verbatim from a prop definition to `registry.addDynamicProp(...)`.
 * Everything else in a definition is treated as a factory (visual) option.
 */
const ADD_PROP_KEYS = [
  'id',
  'rot',
  'mass',
  'material',
  'linearDamping',
  'angularDamping',
  'scoreValue',
  'label',
  'category',
  'soundMaterial',
  'fragile',
  'breakBonus',
  'breakLabel',
  'breakEffect',
  'breakColor',
  'toppleAngleDeg',
  'fallDropThreshold',
  'sleepInitially',
];

const PHYSICS_KEYS = ['boxSize', 'cylinder', 'sphereRadius', 'shapes'];

function chain(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return (...args) => {
    a(...args);
    b(...args);
  };
}

function resolveMaterial(registry, material, ctxLabel) {
  if (material == null) return null;
  if (typeof material !== 'string') return material;
  const m = registry.materials[material];
  if (!m) {
    throw new Error(
      `spawnProps: ${ctxLabel} uses unknown physics material "${material}" ` +
        `(known: ${Object.keys(registry.materials).join(', ')})`
    );
  }
  return m;
}

function physicsHalfHeight(p) {
  if (p.boxSize) return p.boxSize[1] * 0.5;
  if (p.cylinder) return p.cylinder.height * 0.5;
  if (p.sphereRadius) return p.sphereRadius;
  return 0;
}

/**
 * Builds a single prop from a plain-data definition and registers it.
 *
 * def = { type, id, pos, rot?, onSurface?, surfaceGap?, onReset?,
 *         ...factoryOpts, ...addDynamicPropOverrides }
 *
 * Precedence (low → high): factory defaults < `shared` defaults < def.
 * Physics: factory physics unless the def/shared supplies boxSize | cylinder | sphereRadius | shapes.
 * Callbacks: factory `onBreak`/`onUpdate` run first, then the def's (they are chained, not replaced).
 * `onSurface: true` treats pos[1] as the supporting surface Y and lifts the body by its
 * resting half-height (+ `surfaceGap`, default 0.002).
 */
export function spawnProp(registry, def, shared = null) {
  if (!def || typeof def !== 'object') {
    throw new Error(`spawnProps: prop definition must be an object, got ${def}`);
  }
  const d = shared ? { ...shared, ...def } : def;
  if (Array.isArray(registry._capturePropDefs)) {
    registry._capturePropDefs.push(d);
  }
  if (registry.propsManagedByJson) {
    return d.id && registry.propById ? registry.propById.get(d.id) || null : null;
  }
  const label = `prop "${d.id ?? '(no id)'}" (type "${d.type}")`;

  if (!d.type) {
    throw new Error(`spawnProps: ${label} is missing a "type"`);
  }
  const factory = getPropType(d.type);
  if (!factory) {
    throw new Error(
      `spawnProps: unknown prop type "${d.type}" for id "${d.id ?? '(no id)'}". ` +
        `Known types: ${listPropTypes().join(', ')}. Use registerPropType() to add custom types.`
    );
  }
  if (!Array.isArray(d.pos) || d.pos.length !== 3 || d.pos.some((v) => typeof v !== 'number')) {
    throw new Error(`spawnProps: ${label} needs pos: [x, y, z] (got ${JSON.stringify(d.pos)})`);
  }
  if (d.id && registry.propById && registry.propById.has(d.id)) {
    throw new Error(`spawnProps: duplicate prop id "${d.id}"`);
  }

  const built = factory(d, { registry });
  if (!built || !built.mesh) {
    throw new Error(`spawnProps: factory for type "${d.type}" returned no mesh`);
  }

  const factoryDefaults = built.defaults || {};
  const params = { ...factoryDefaults };

  // Physics shape: def/shared override replaces the factory's shape entirely.
  const overridePhysics = PHYSICS_KEYS.some((k) => d[k] != null);
  const physics = overridePhysics
    ? Object.fromEntries(PHYSICS_KEYS.filter((k) => d[k] != null).map((k) => [k, d[k]]))
    : built.physics || {};
  Object.assign(params, physics);

  for (const key of ADD_PROP_KEYS) {
    if (d[key] !== undefined) params[key] = d[key];
  }
  params.onBreak = chain(factoryDefaults.onBreak, d.onBreak);
  params.onUpdate = chain(factoryDefaults.onUpdate, d.onUpdate);
  params.material = resolveMaterial(registry, params.material, label);
  params.mesh = built.mesh;

  if (d.onSurface) {
    const hh = built.halfHeight != null && !overridePhysics ? built.halfHeight : physicsHalfHeight(physics);
    const gap = d.surfaceGap ?? 0.002;
    params.pos = [d.pos[0], d.pos[1] + hh + gap, d.pos[2]];
  } else {
    params.pos = [d.pos[0], d.pos[1], d.pos[2]];
  }

  const record = registry.addDynamicProp(params);
  record.propType = d.type;
  record.parts = built.parts || {};

  const onReset = chain(built.onReset, d.onReset);
  if (onReset) {
    registry.registerReset(() => onReset(record));
  }
  return record;
}

/**
 * Spawns a list of plain-data prop definitions.
 * Returns the array of registry records, with `records.byId[id]` for convenient lookup.
 *
 * @param {WorldRegistry} registry
 * @param {Array<object>} defs
 * @param {object} [options]
 * @param {object} [options.defaults] shared overrides applied to every def (def wins), e.g. `{ category: 'desk' }`
 */
export function spawnProps(registry, defs, { defaults = null } = {}) {
  if (!Array.isArray(defs)) {
    throw new Error('spawnProps: defs must be an array of prop definitions');
  }
  const records = defs.map((def) => spawnProp(registry, def, defaults)).filter(Boolean);
  records.byId = Object.fromEntries(records.map((r) => [r.id, r]));
  return records;
}
