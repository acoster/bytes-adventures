import * as THREE from 'three';

/**
 * Cuts draw calls by merging meshes that share a material into one geometry.
 *
 * Two kinds of batch are built after a level loads:
 *  - Static scenery: meshes under the level root that are not part of a dynamic prop are
 *    merged per material, in level space.
 *  - Props: the sub-meshes of each dynamic prop are merged per material, in the prop's own
 *    space, and the merged mesh is parented to the prop so it moves with the physics body.
 *    Every prop keeps its own root object, so each prop is still a separate mesh.
 *
 * The original meshes stay in the scene graph, so game code can keep moving, hiding, or
 * re-parenting them. They are only taken out of rendering (their layer mask is cleared).
 * Every frame, `sync()` compares each watched object with the pose it had when the batch was
 * built. When anything that a batch baked in changes (local matrix, visibility, parent,
 * material, or geometry), the affected meshes are cut out of their batch and render on their
 * own again. Nothing needs to be tagged by hand for that to stay correct; `userData.noBatch`
 * on an object keeps it and its children out of batching altogether.
 *
 * Material instances are never merged with each other, so code that changes a material at
 * runtime (screens, lamp glow) still changes every mesh that uses it.
 */

const STATIC_CELL_SIZE = 6; // metres; a material spread wider than this is split per cell
const STATIC_SPLIT_EXTENT = 10;
const _defaultOnBeforeRender = THREE.Object3D.prototype.onBeforeRender;
const _rootInv = new THREE.Matrix4();
const _rel = new THREE.Matrix4();
const _normalMat = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _sphere = new THREE.Sphere();

function batchDisabledByUrl() {
  if (typeof window === 'undefined' || !window.location) return false;
  return new URLSearchParams(window.location.search).get('batch') === '0';
}

function attributeSignature(geometry) {
  const names = Object.keys(geometry.attributes).sort();
  return names.map((n) => `${n}:${geometry.attributes[n].itemSize}`).join(',');
}

function isEligible(mesh) {
  if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || mesh.isBatchedMesh) {
    return false;
  }
  const mat = mesh.material;
  const geo = mesh.geometry;
  if (!mat || Array.isArray(mat) || !geo?.isBufferGeometry || !geo.attributes.position) {
    return false;
  }
  if (mat.transparent) return false; // merged triangles would lose per-object depth sorting
  if (mesh.renderOrder !== 0 || mesh.layers.mask !== 1) return false;
  if (mesh.onBeforeRender !== _defaultOnBeforeRender) return false;
  if (mesh.customDepthMaterial || mesh.customDistanceMaterial) return false;
  if (geo.morphAttributes && Object.keys(geo.morphAttributes).length > 0) return false;
  if (geo.drawRange.start !== 0 || geo.drawRange.count !== Infinity) return false;
  if (mesh.userData.noBatch || mesh.userData.isBatch) return false;
  return true;
}

function mergeSources(sources, rootInv) {
  const attrNames = Object.keys(sources[0].mesh.geometry.attributes);
  let vertexCount = 0;
  let indexCount = 0;
  for (const s of sources) {
    const g = s.mesh.geometry;
    vertexCount += g.attributes.position.count;
    indexCount += g.index ? g.index.count : g.attributes.position.count;
  }

  const arrays = {};
  for (const name of attrNames) {
    const itemSize = sources[0].mesh.geometry.attributes[name].itemSize;
    arrays[name] = new Float32Array(vertexCount * itemSize);
  }
  const IndexArray = vertexCount > 65535 ? Uint32Array : Uint16Array;
  const index = new IndexArray(indexCount);

  let vOffset = 0;
  let iOffset = 0;
  for (const s of sources) {
    const g = s.mesh.geometry;
    const count = g.attributes.position.count;
    _rel.multiplyMatrices(rootInv, s.mesh.matrixWorld);
    _normalMat.getNormalMatrix(_rel);
    const flip = _rel.determinant() < 0;

    for (const name of attrNames) {
      const attr = g.attributes[name];
      const size = attr.itemSize;
      const out = arrays[name];
      for (let i = 0; i < count; i++) {
        const o = (vOffset + i) * size;
        if (name === 'position') {
          _v.fromBufferAttribute(attr, i).applyMatrix4(_rel);
          out[o] = _v.x;
          out[o + 1] = _v.y;
          out[o + 2] = _v.z;
        } else if (name === 'normal') {
          _v.fromBufferAttribute(attr, i).applyMatrix3(_normalMat).normalize();
          out[o] = _v.x;
          out[o + 1] = _v.y;
          out[o + 2] = _v.z;
        } else if (name === 'tangent') {
          _v.set(attr.getX(i), attr.getY(i), attr.getZ(i)).transformDirection(_rel);
          out[o] = _v.x;
          out[o + 1] = _v.y;
          out[o + 2] = _v.z;
          out[o + 3] = attr.getW(i);
        } else {
          for (let c = 0; c < size; c++) out[o + c] = attr.getComponent(i, c);
        }
      }
    }

    const srcIndexCount = g.index ? g.index.count : count;
    for (let i = 0; i < srcIndexCount; i += 3) {
      const a = g.index ? g.index.getX(i) : i;
      const b = g.index ? g.index.getX(i + 1) : i + 1;
      const c = g.index ? g.index.getX(i + 2) : i + 2;
      // A mirrored transform flips the winding, so swap two corners to keep faces outward
      index[iOffset + i] = vOffset + a;
      index[iOffset + i + 1] = vOffset + (flip ? c : b);
      index[iOffset + i + 2] = vOffset + (flip ? b : c);
    }
    s.start = iOffset;
    s.count = srcIndexCount;
    vOffset += count;
    iOffset += srcIndexCount;
  }

  const merged = new THREE.BufferGeometry();
  for (const name of attrNames) {
    const itemSize = sources[0].mesh.geometry.attributes[name].itemSize;
    merged.setAttribute(name, new THREE.BufferAttribute(arrays[name], itemSize));
  }
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

export class MeshBatcher {
  constructor() {
    this.enabled = !batchDisabledByUrl();
    this._reset();
  }

  _reset() {
    this.batches = [];
    this.records = [];
    this.watched = [];
    this._watchByObj = new Map();
    this._readmitPending = false;
    this.stats = { sourceMeshes: 0, batches: 0, evicted: 0 };
  }

  /** Forgets the current batches (their meshes are disposed with the level). */
  clear() {
    this._reset();
  }

  /** Puts every batched mesh back to rendering on its own and removes the batch meshes. */
  restoreAll() {
    for (const rec of this.records) {
      rec.mesh.layers.mask = rec.layersMask;
    }
    for (const b of this.batches) {
      b.mesh.removeFromParent();
      b.mesh.geometry.dispose();
    }
    this._reset();
  }

  /**
   * Builds batches for a freshly built level.
   * @param {import('./registry.js').WorldRegistry} registry
   */
  build(registry) {
    this._reset();
    if (!this.enabled) return this.stats;
    const levelRoot = registry.scene;
    levelRoot.updateMatrixWorld(true);

    const propRoots = new Set(registry.dynamicProps.map((p) => p.mesh));
    this._batchRoot(levelRoot, propRoots, true);
    for (const root of propRoots) {
      this._batchRoot(root, null, false);
    }
    this.stats.batches = this.batches.length;
    this.stats.sourceMeshes = this.records.length;
    return this.stats;
  }

  _collect(root, skipRoots) {
    const found = [];
    const visit = (obj, chain) => {
      // Hidden subtrees stay as they are: batching them would draw them
      if (!obj.visible || obj.userData.noBatch || obj.userData.isBatch) return;
      if (isEligible(obj)) {
        found.push({ mesh: obj, chain: chain.slice() });
      }
      for (const child of obj.children) {
        if (skipRoots?.has(child)) continue;
        chain.push(child);
        visit(child, chain);
        chain.pop();
      }
    };
    // The root itself is never watched: it may move freely (props) and its visibility
    // already applies to the batch meshes parented under it.
    visit(root, []);
    return found;
  }

  _batchRoot(root, skipRoots, isStatic) {
    const found = this._collect(root, skipRoots);
    if (found.length < 2) return;

    const groups = new Map();
    for (const f of found) {
      const m = f.mesh;
      const key = [
        m.material.id,
        m.castShadow ? 1 : 0,
        m.receiveShadow ? 1 : 0,
        m.frustumCulled ? 1 : 0,
        attributeSignature(m.geometry),
      ].join('|');
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(f);
    }

    _rootInv.copy(root.matrixWorld).invert();
    for (const list of groups.values()) {
      for (const part of isStatic ? this._splitSpatially(list) : [list]) {
        if (part.length >= 2) this._makeBatch(root, part);
      }
    }
  }

  /** Splits a widely spread static group into grid cells so off-screen parts can be culled. */
  _splitSpatially(list) {
    const box = new THREE.Box3();
    for (const f of list) {
      const g = f.mesh.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      _sphere.copy(g.boundingSphere).applyMatrix4(f.mesh.matrixWorld);
      f.center = _sphere.center.clone();
      box.expandByPoint(f.center);
    }
    const size = box.getSize(_v);
    if (Math.max(size.x, size.z) <= STATIC_SPLIT_EXTENT) return [list];
    const cells = new Map();
    for (const f of list) {
      const key = `${Math.floor(f.center.x / STATIC_CELL_SIZE)},${Math.floor(f.center.z / STATIC_CELL_SIZE)}`;
      let cell = cells.get(key);
      if (!cell) cells.set(key, (cell = []));
      cell.push(f);
    }
    return [...cells.values()];
  }

  _watch(obj) {
    let w = this._watchByObj.get(obj);
    if (!w) {
      w = {
        obj,
        matrix: obj.matrix.clone(),
        parent: obj.parent,
        visible: obj.visible,
        records: [],
        live: 0,
      };
      this._watchByObj.set(obj, w);
      this.watched.push(w);
    }
    return w;
  }

  _makeBatch(root, sources) {
    const first = sources[0].mesh;
    const geometry = mergeSources(sources, _rootInv);
    const mesh = new THREE.Mesh(geometry, first.material);
    mesh.name = `batch:${first.material.name || first.material.type}`;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.frustumCulled = first.frustumCulled;
    mesh.matrixAutoUpdate = false;
    mesh.userData.isBatch = true;
    root.add(mesh);
    mesh.updateMatrixWorld(true);

    const batch = {
      mesh,
      originalIndex: geometry.index.array.slice(),
      live: sources.length,
    };
    this.batches.push(batch);

    for (const s of sources) {
      const rec = {
        mesh: s.mesh,
        batch,
        start: s.start,
        count: s.count,
        material: s.mesh.material,
        geometry: s.mesh.geometry,
        positionVersion: s.mesh.geometry.attributes.position.version,
        indexVersion: s.mesh.geometry.index?.version ?? -1,
        layersMask: s.mesh.layers.mask,
        chain: [],
        evicted: false,
      };
      for (const obj of s.chain) {
        const w = this._watch(obj);
        w.records.push(rec);
        w.live++;
        rec.chain.push(w);
      }
      s.mesh.layers.disableAll();
      this.records.push(rec);
    }
  }

  _evict(rec) {
    if (rec.evicted) return;
    rec.evicted = true;
    const { batch } = rec;
    const index = batch.mesh.geometry.index;
    index.array.fill(0, rec.start, rec.start + rec.count);
    index.addUpdateRange(rec.start, rec.count);
    index.needsUpdate = true;
    batch.live--;
    batch.mesh.visible = batch.live > 0;
    for (const w of rec.chain) w.live--;
    rec.mesh.layers.mask = rec.layersMask;
    this.stats.evicted++;
  }

  _readmit(rec) {
    const { batch } = rec;
    const index = batch.mesh.geometry.index;
    index.array.set(batch.originalIndex.subarray(rec.start, rec.start + rec.count), rec.start);
    index.addUpdateRange(rec.start, rec.count);
    index.needsUpdate = true;
    batch.live++;
    batch.mesh.visible = true;
    for (const w of rec.chain) w.live++;
    rec.mesh.layers.disableAll();
    rec.evicted = false;
    this.stats.evicted--;
  }

  static _watchChanged(w) {
    const o = w.obj;
    return o.visible !== w.visible || o.parent !== w.parent || !o.matrix.equals(w.matrix);
  }

  static _recordChanged(rec) {
    const m = rec.mesh;
    return (
      m.material !== rec.material ||
      m.geometry !== rec.geometry ||
      m.geometry.attributes.position?.version !== rec.positionVersion ||
      (m.geometry.index?.version ?? -1) !== rec.indexVersion
    );
  }

  /**
   * Asks the next `sync()` to put meshes that are back in their original pose (after a
   * room reset) into their batches again.
   */
  requestReadmit() {
    this._readmitPending = true;
  }

  /**
   * Call once per frame after `scene.updateMatrixWorld()` and before rendering.
   */
  sync() {
    if (this.records.length === 0) return;

    if (this._readmitPending) {
      this._readmitPending = false;
      for (const rec of this.records) {
        if (!rec.evicted || MeshBatcher._recordChanged(rec)) continue;
        if (rec.chain.every((w) => !MeshBatcher._watchChanged(w))) this._readmit(rec);
      }
    }

    for (const w of this.watched) {
      if (w.live === 0) continue;
      if (MeshBatcher._watchChanged(w)) {
        for (const rec of w.records) this._evict(rec);
      }
    }
    for (const rec of this.records) {
      if (!rec.evicted && MeshBatcher._recordChanged(rec)) this._evict(rec);
    }
  }
}
