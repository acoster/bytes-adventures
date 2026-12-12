import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import './editor.css';

import { LEVELS, LEVEL_ORDER, CAT_SPECS, CAT_ORDER, DEFAULT_CAT_ID } from '../core/constants.js';
import '../characters/index.js';
import {
  getJsonMap,
  isJsonLevel,
  listJsonLevelIds,
  registerJsonLevel,
} from '../levels/index.js';
import {
  SURFACE_PRESETS,
  colorToHexString,
  createBlankJsonMap,
  normalizeJsonMap,
} from '../world/json/JsonLevelBuilder.js';
import { listPropTypes } from '../world/props/PropLibrary.js';
import { getAnchorType, listAnchorTypes } from '../world/json/AnchorRegistry.js';

const round3 = (n) => Math.round(n * 1000) / 1000;
const cloneJson = (obj) => JSON.parse(JSON.stringify(obj));

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function uniqueId(prefix, existingSet) {
  let i = 1;
  while (existingSet.has(`${prefix}_${i}`)) i++;
  return `${prefix}_${i}`;
}

export class WorldEditor {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.playtesting = false;
    this.devSaveAvailable = false;

    this.leftTab = 'add'; // 'add' | 'outliner'
    this.rightTab = 'inspector'; // 'inspector' | 'map'
    this.propFilter = '';

    this.selected = null; // { kind: 'block'|'wall'|'prop'|'room'|'spawn', id: string }
    this.placeSpec = null; // { kind: 'prop', type } | { kind: 'block' } | { kind: 'wall' }
    this.gizmoMode = 'translate'; // 'translate' | 'rotate' | 'scale'
    this.snapEnabled = true;
    this.snapStep = 0.05;
    this.showColliders = false;

    this.undoStack = [];
    this._dragStartMap = null;
    this._dragOrigSize = null;
    this._dragPropOffsetY = 0;
    this._pointerDownPos = null;
    this._toastTimer = null;

    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this._initHelpers();
    this._initControls();
    this._initDom();
    this._bindEvents();
    this._checkDevServer();
  }

  _initHelpers() {
    this.helpersGroup = new THREE.Group();
    this.helpersGroup.name = 'WorldEditorHelpers';
    this.helpersGroup.visible = false;
    this.game.scene.add(this.helpersGroup);

    this.gridHelper = new THREE.GridHelper(18, 36, 0x38bdf8, 0x334155);
    this.gridHelper.position.y = 0.004;
    this.gridHelper.material.transparent = true;
    this.gridHelper.material.opacity = 0.28;
    this.helpersGroup.add(this.gridHelper);

    // Surface snap placement ring
    const ringGeo = new THREE.RingGeometry(0.11, 0.17, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    this.placeMarker = new THREE.Mesh(ringGeo, ringMat);
    this.placeMarker.visible = false;
    this.placeMarker.renderOrder = 999;
    this.helpersGroup.add(this.placeMarker);

    // Spawn markers for all registered characters
    this.spawnMarkers = new THREE.Group();
    this.helpersGroup.add(this.spawnMarkers);
    this.spawnMarkerById = new Map();
    for (const id of CAT_ORDER) {
      const marker = this._makeSpawnMarker(id, CAT_SPECS[id]?.ui?.editorColor ?? 0x60a5fa);
      this.spawnMarkerById.set(id, marker);
      this.spawnMarkers.add(marker);
    }

    // Collider wireframe overlay group
    this.colliderGroup = new THREE.Group();
    this.colliderGroup.visible = false;
    this.helpersGroup.add(this.colliderGroup);
  }

  _makeSpawnMarker(catId, color) {
    const group = new THREE.Group();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.42, 12),
      new THREE.MeshBasicMaterial({ color, wireframe: false, transparent: true, opacity: 0.78 })
    );
    cone.position.y = 0.21;
    const base = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.24, 16),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.01;
    group.add(cone, base);
    group.userData.editorRef = { kind: 'spawn', id: catId };
    cone.userData.editorRef = { kind: 'spawn', id: catId };
    base.userData.editorRef = { kind: 'spawn', id: catId };
    return group;
  }

  _initControls() {
    const dom = this.game.renderer.domElement;
    this.orbit = new OrbitControls(this.game.camera, dom);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.08;
    this.orbit.maxDistance = 32;
    this.orbit.enabled = false;

    this.transform = new TransformControls(this.game.camera, dom);
    this.transform.setMode(this.gizmoMode);
    this.transform.setTranslationSnap(this.snapStep);
    this.transform.setRotationSnap(THREE.MathUtils.degToRad(15));
    this.transform.setScaleSnap(0.05);
    this.transform.enabled = false;

    this.transformHelper = this.transform.getHelper();
    this.helpersGroup.add(this.transformHelper);

    this.transform.addEventListener('dragging-changed', (ev) => {
      this.orbit.enabled = !ev.value && this.active && !this.playtesting;
      if (ev.value) {
        this._beginGizmoDrag();
      } else {
        this._commitGizmoDrag();
      }
    });
  }

  _initDom() {
    this.root = document.createElement('div');
    this.root.id = 'world-editor-root';
    this.root.style.display = 'none';
    document.body.appendChild(this.root);

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'we-toast';
    document.body.appendChild(this.toastEl);

    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = '.json,application/json';
    this.fileInput.style.display = 'none';
    document.body.appendChild(this.fileInput);
    this.fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this._importFile(file);
      this.fileInput.value = '';
    });
  }

  async _checkDevServer() {
    try {
      const res = await fetch('/__editor/health');
      if (res.ok) {
        const data = await res.json();
        this.devSaveAvailable = Boolean(data?.devSave);
        if (this.active) this.renderUI();
      }
    } catch {
      this.devSaveAvailable = false;
    }
  }

  _bindEvents() {
    const dom = this.game.renderer.domElement;

    this._onPointerDown = (e) => {
      if (!this.active || this.playtesting) return;
      if (e.button !== 0) return;
      this._pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this._onPointerMove = (e) => {
      if (!this.active || this.playtesting) return;
      if (!this.placeSpec) {
        this.placeMarker.visible = false;
        return;
      }
      const hit = this._raycastSurface(e);
      if (hit) {
        const pt = this._snapPoint(hit.point);
        this.placeMarker.position.set(pt.x, hit.point.y + 0.008, pt.z);
        this.placeMarker.visible = true;
      } else {
        this.placeMarker.visible = false;
      }
    };

    this._onPointerUp = (e) => {
      if (!this.active || this.playtesting) return;
      if (e.button !== 0 || !this._pointerDownPos) return;
      const dx = e.clientX - this._pointerDownPos.x;
      const dy = e.clientY - this._pointerDownPos.y;
      this._pointerDownPos = null;
      if (dx * dx + dy * dy > 25) return; // was an orbit/gizmo drag
      if (this.transform.dragging) return;

      if (this.placeSpec) {
        this._handlePlaceClick(e);
      } else {
        this._handleSelectClick(e);
      }
    };

    this._onKeyDown = (e) => {
      if (e.key === 'F2' && import.meta.env?.DEV) {
        e.preventDefault();
        if (this.active) this.exit();
        else this.enter();
        return;
      }
      if (!this.active) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Tab') {
        e.preventDefault();
        this.setPlaytest(!this.playtesting);
        return;
      }
      if (this.playtesting) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        this.saveToDisk();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        this.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        this.duplicateSelected();
        return;
      }

      const k = e.key.toLowerCase();
      if (k === 'escape') {
        if (this.placeSpec) {
          this.placeSpec = null;
          this.placeMarker.visible = false;
          this.renderUI();
        } else {
          this.select(null);
        }
      } else if (k === 'q') {
        this.placeSpec = null;
        this.placeMarker.visible = false;
        this.renderUI();
      } else if (k === 'w') {
        this.setGizmoMode('translate');
      } else if (k === 'e') {
        this.setGizmoMode('rotate');
      } else if (k === 'r') {
        this.setGizmoMode('scale');
      } else if (k === 'x') {
        this.toggleSnap();
      } else if (k === 'c') {
        this.toggleColliders();
      } else if (k === 'f') {
        this.focusSelected();
      } else if (k === 'delete' || k === 'backspace') {
        e.preventDefault();
        this.deleteSelected();
      }
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
  }

  enter(levelId = null) {
    this.active = true;
    // Picking and gizmos need the individual meshes, not merged batches
    this.game.batcher?.restoreAll();
    this.playtesting = false;
    this.selected = null;
    this.placeSpec = null;
    this.undoStack.length = 0;

    // If caller didn't specify a level and current level isn't JSON, switch to first JSON map
    const targetLevel =
      levelId ||
      (isJsonLevel(this.game.currentLevelId)
        ? this.game.currentLevelId
        : listJsonLevelIds()[0] || this.game.currentLevelId);

    if (targetLevel !== this.game.currentLevelId) {
      this.game.loadLevel(targetLevel);
    } else {
      this.game.registry.resetAll();
    }

    this.game.editorMode = true;
    this.game.catSystem.setInputEnabled(false);
    this.game.catSystem.setMenuCameraMode(false);
    this.game.touchControls.setEnabled(false);
    this.game.hud.hideStartScreen();
    if (this.game.hudRootEl) this.game.hudRootEl.style.display = 'none';

    this.helpersGroup.visible = true;
    this.orbit.enabled = true;
    this.transform.enabled = true;
    this.root.style.display = 'block';

    this._positionDefaultCamera();
    this._syncSpawnMarkers();
    this._rebuildColliderOverlay();
    this.renderUI();
  }

  exit() {
    this.active = false;
    this.playtesting = false;
    this.placeSpec = null;
    this.select(null);

    this.game.editorMode = false;
    this.helpersGroup.visible = false;
    this.orbit.enabled = false;
    this.transform.enabled = false;
    this.root.style.display = 'none';
    if (this.game.hudRootEl) this.game.hudRootEl.style.display = '';

    this.game.resetRoom(false);
    this.game.startGame('sandbox', 'byte', this.game.currentLevelId);
  }

  setPlaytest(enabled) {
    this.playtesting = Boolean(enabled);
    if (this.playtesting) {
      this.placeSpec = null;
      this.placeMarker.visible = false;
      this.transform.detach();
      this.transform.enabled = false;
      this.orbit.enabled = false;
      this.helpersGroup.visible = false;
      if (this.game.hudRootEl) this.game.hudRootEl.style.display = '';
      this.game.startGame('sandbox', 'byte', this.game.currentLevelId);
      this.toast('Playtesting — press Tab to return to Editor');
    } else {
      this.game.catSystem.setInputEnabled(false);
      this.game.catSystem.setMenuCameraMode(false);
      this.game.touchControls.setEnabled(false);
      if (this.game.hudRootEl) this.game.hudRootEl.style.display = 'none';
      this.game.registry.resetAll();
      this.game.catSystem.reset();
      this.game.vfx.reset();
      this.helpersGroup.visible = true;
      this.orbit.enabled = true;
      this.transform.enabled = true;
      this._positionDefaultCamera();
      this._syncSpawnMarkers();
      this._reattachSelection();
    }
    this.renderUI();
  }

  _positionDefaultCamera() {
    const cfg = LEVELS[this.game.currentLevelId];
    const center = cfg?.menuOrbitCenter || [0, 0.7, 0];
    this.orbit.target.set(center[0], center[1], center[2]);
    this.game.camera.position.set(center[0] + 6.5, center[1] + 5.8, center[2] + 6.5);
    this.orbit.update();
  }

  update(_dt) {
    if (!this.active || this.playtesting) return;
    this.orbit.update();
  }

  get currentMap() {
    return getJsonMap(this.game.currentLevelId);
  }

  _pushUndo() {
    const map = this.currentMap;
    if (!map) return;
    this.undoStack.push(cloneJson(map));
    if (this.undoStack.length > 40) this.undoStack.shift();
  }

  undo() {
    if (!this.currentMap || this.undoStack.length === 0) {
      this.toast('Nothing to undo', true);
      return;
    }
    const prev = this.undoStack.pop();
    this._applyMapAndRebuild(prev, false);
    this.toast('Undid last change');
  }

  _applyMapAndRebuild(mapObj, pushUndo = false) {
    if (pushUndo) this._pushUndo();
    registerJsonLevel(mapObj);
    const keepSelected = this.selected ? { ...this.selected } : null;
    this.transform.detach();
    this.game.loadLevel(mapObj.id);
    this._syncSpawnMarkers();
    this._rebuildColliderOverlay();
    this.selected = keepSelected;
    this._reattachSelection();
    this.renderUI();
  }

  _getCatSpawnPos(map, catId) {
    const cfg = LEVELS[this.game.currentLevelId];
    const explicit =
      map?.meta?.catStarts?.[catId] ||
      map?.meta?.[`${catId}Start`] ||
      cfg?.catStarts?.[catId] ||
      cfg?.[`${catId}Start`];
    if (Array.isArray(explicit) && explicit.length >= 3) return explicit;
    const ctrl = this.game.catSystem?.controllers?.[catId];
    if (ctrl && Array.isArray(ctrl.startPos)) return ctrl.startPos;
    return CAT_SPECS[catId]?.startPos || [0, 0.35, 1.0];
  }

  _setCatSpawnPos(map, catId, pos) {
    if (catId === 'byte' || catId === 'orange') {
      map.meta[`${catId}Start`] = [...pos];
    } else {
      map.meta.catStarts ||= {};
      map.meta.catStarts[catId] = [...pos];
    }
  }

  _syncSpawnMarkers() {
    const map = this.currentMap;
    for (const [id, marker] of this.spawnMarkerById) {
      const p = this._getCatSpawnPos(map, id);
      marker.position.set(p[0], 0.02, p[2]);
    }
    this.spawnMarkers.visible = Boolean(map);
  }

  _rebuildColliderOverlay() {
    while (this.colliderGroup.children.length > 0) {
      const c = this.colliderGroup.children.pop();
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
    this.colliderGroup.visible = this.showColliders;
    if (!this.showColliders) return;

    const addBoxWire = (pos, quat, halfExtents, color) => {
      const geo = new THREE.BoxGeometry(
        halfExtents.x * 2,
        halfExtents.y * 2,
        halfExtents.z * 2
      );
      const edges = new THREE.EdgesGeometry(geo);
      geo.dispose();
      const mat = new THREE.LineBasicMaterial({ color });
      const line = new THREE.LineSegments(edges, mat);
      line.position.set(pos.x, pos.y, pos.z);
      line.quaternion.set(quat.x, quat.y, quat.z, quat.w);
      this.colliderGroup.add(line);
    };

    const climbTags = new Set(this.game.registry.climbables.map((c) => c.tag));
    for (const body of this.game.registry.staticBodies) {
      const isClimb = climbTags.has(body.userData?.tag);
      const color = isClimb ? 0x22c55e : 0x38bdf8;
      for (const s of body.shapes) {
        if (s.halfExtents) {
          addBoxWire(body.position, body.quaternion, s.halfExtents, color);
        }
      }
    }
    for (const rec of this.game.registry.dynamicProps) {
      for (const s of rec.body.shapes) {
        if (s.halfExtents) {
          addBoxWire(rec.body.position, rec.body.quaternion, s.halfExtents, 0xf97316);
        } else if (s.radius != null) {
          const r = s.radius;
          addBoxWire(rec.body.position, rec.body.quaternion, { x: r, y: r, z: r }, 0xf97316);
        }
      }
    }
  }

  _findObjectForRef(ref) {
    if (!ref) return null;
    if (ref.kind === 'spawn') {
      return this.spawnMarkerById.get(ref.id) || null;
    }
    if (ref.kind === 'prop' || ref.kind === 'override') {
      return this.game.registry.propById.get(ref.id)?.mesh || null;
    }
    if (ref.kind === 'cable') {
      return this.game.levelSceneGroup.getObjectByName(`cable_plug_${ref.id}`) || null;
    }
    let found = null;
    this.game.levelSceneGroup.traverse((obj) => {
      if (
        !found &&
        obj.userData?.editorRef?.kind === ref.kind &&
        obj.userData?.editorRef?.id === ref.id
      ) {
        found = obj;
      }
    });
    return found;
  }

  _findEntryForRef(ref, map = this.currentMap) {
    if (!ref || !map) return null;
    if (ref.kind === 'block') return map.blocks.find((b) => b.id === ref.id) || null;
    if (ref.kind === 'wall') return map.walls.find((w) => w.id === ref.id) || null;
    if (ref.kind === 'prop') return map.props.find((p) => p.id === ref.id) || null;
    if (ref.kind === 'room') return map.rooms.find((r) => r.id === ref.id) || null;
    if (ref.kind === 'anchor') return map.anchors?.find((a) => a.id === ref.id) || null;
    if (ref.kind === 'strip') return map.cables?.strips?.find((s) => s.id === ref.id) || null;
    if (ref.kind === 'outlet') return map.cables?.outlets?.find((o) => o.id === ref.id) || null;
    if (ref.kind === 'cable') return map.cables?.items?.find((c) => c.id === ref.id) || null;
    if (ref.kind === 'override') return map.overrides?.[ref.id] || {};
    return null;
  }

  select(ref) {
    this.selected = ref;
    this._reattachSelection();
    if (ref) this.rightTab = 'inspector';
    this.renderUI();
  }

  _reattachSelection() {
    this.transform.detach();
    if (!this.selected || !this.currentMap) return;
    if (this.selected.kind === 'room') return; // rooms edited via bounds fields
    const obj = this._findObjectForRef(this.selected);
    if (obj) {
      const noScale = [
        'prop',
        'spawn',
        'strip',
        'outlet',
        'cable',
        'anchor',
        'override',
      ].includes(this.selected.kind);
      const mode =
        this.gizmoMode === 'scale' && noScale
          ? 'translate'
          : this.gizmoMode === 'rotate' && this.selected.kind === 'cable'
          ? 'translate'
          : this.gizmoMode;
      this.transform.setMode(mode);
      this.transform.attach(obj);
    } else if (this.selected.kind !== 'anchor') {
      this.selected = null;
    }
  }

  _beginGizmoDrag() {
    const map = this.currentMap;
    if (!map || !this.selected) return;
    this._dragStartMap = cloneJson(map);
    const entry = this._findEntryForRef(this.selected, map);
    this._dragOrigSize = entry?.size ? [...entry.size] : null;
    if (this.selected.kind === 'prop' && entry?.onSurface) {
      const rec = this.game.registry.propById.get(this.selected.id);
      this._dragPropOffsetY = rec ? rec.initPos[1] - entry.pos[1] : 0;
    } else if (this.selected.kind === 'anchor' && entry?.onSurface) {
      const obj = this._findObjectForRef(this.selected);
      this._dragPropOffsetY = obj && entry.pos ? obj.position.y - entry.pos[1] : 0;
    } else {
      this._dragPropOffsetY = 0;
    }
  }

  _commitGizmoDrag() {
    const map = this.currentMap;
    if (!map || !this.selected || !this._dragStartMap) return;
    const obj = this._findObjectForRef(this.selected);
    if (!obj) return;

    this.undoStack.push(this._dragStartMap);
    if (this.undoStack.length > 40) this.undoStack.shift();
    this._dragStartMap = null;

    const next = cloneJson(map);
    if (this.selected.kind === 'spawn') {
      this._setCatSpawnPos(next, this.selected.id, [round3(obj.position.x), 0.35, round3(obj.position.z)]);
      this._applyMapAndRebuild(next, false);
      return;
    }

    if (this.selected.kind === 'override') {
      next.overrides ||= {};
      next.overrides[this.selected.id] = {
        ...(next.overrides[this.selected.id] || {}),
        pos: [round3(obj.position.x), round3(obj.position.y), round3(obj.position.z)],
        rot: [round3(obj.rotation.x), round3(obj.rotation.y), round3(obj.rotation.z)],
      };
      this._applyMapAndRebuild(next, false);
      return;
    }

    const entry = this._findEntryForRef(this.selected, next);
    if (!entry) return;

    if (this.selected.kind === 'prop' || this.selected.kind === 'anchor') {
      const y = entry.onSurface
        ? round3(obj.position.y - this._dragPropOffsetY)
        : round3(obj.position.y);
      entry.pos = [round3(obj.position.x), y, round3(obj.position.z)];
      entry.rot = [round3(obj.rotation.x), round3(obj.rotation.y), round3(obj.rotation.z)];
    } else if (this.selected.kind === 'strip' || this.selected.kind === 'outlet') {
      entry.pos = [round3(obj.position.x), round3(obj.position.y), round3(obj.position.z)];
      entry.rotY = round3(obj.rotation.y);
    } else if (this.selected.kind === 'cable') {
      const prev = entry.socketPos || [0, 0.05, 0];
      const dx = obj.position.x - prev[0];
      const dy = obj.position.y - prev[1];
      const dz = obj.position.z - prev[2];
      entry.socketPos = [round3(obj.position.x), round3(obj.position.y), round3(obj.position.z)];
      if (Array.isArray(entry.unpluggedPos)) {
        entry.unpluggedPos = [
          round3(entry.unpluggedPos[0] + dx),
          round3(Math.max(0.025, entry.unpluggedPos[1] + dy)),
          round3(entry.unpluggedPos[2] + dz),
        ];
      }
    } else if (this.selected.kind === 'block' || this.selected.kind === 'wall') {
      entry.pos = [round3(obj.position.x), round3(obj.position.y), round3(obj.position.z)];
      entry.rot = [round3(obj.rotation.x), round3(obj.rotation.y), round3(obj.rotation.z)];
      if (this._dragOrigSize) {
        entry.size = [
          Math.max(0.08, round3(this._dragOrigSize[0] * Math.abs(obj.scale.x))),
          Math.max(0.05, round3(this._dragOrigSize[1] * Math.abs(obj.scale.y))),
          Math.max(0.08, round3(this._dragOrigSize[2] * Math.abs(obj.scale.z))),
        ];
      }
    }

    this._applyMapAndRebuild(next, false);
  }

  _setNdc(e) {
    const rect = this.game.renderer.domElement.getBoundingClientRect();
    this._ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _raycastSurface(e) {
    this._setNdc(e);
    this._raycaster.setFromCamera(this._ndc, this.game.camera);
    const hits = this._raycaster.intersectObjects(this.game.levelSceneGroup.children, true);
    return hits.find((h) => h.object.visible && h.object.isMesh) || null;
  }

  _snapPoint(pt) {
    if (!this.snapEnabled) return pt.clone();
    const s = this.snapStep;
    return new THREE.Vector3(
      Math.round(pt.x / s) * s,
      pt.y,
      Math.round(pt.z / s) * s
    );
  }

  _handleSelectClick(e) {
    if (!this.currentMap) return;
    this._setNdc(e);
    this._raycaster.setFromCamera(this._ndc, this.game.camera);

    // Check spawn markers first
    const spawnHits = this._raycaster.intersectObjects(this.spawnMarkers.children, true);
    if (spawnHits.length > 0 && spawnHits[0].object.userData?.editorRef) {
      this.select(spawnHits[0].object.userData.editorRef);
      return;
    }

    const hits = this._raycaster.intersectObjects(this.game.levelSceneGroup.children, true);
    for (const hit of hits) {
      let cur = hit.object;
      while (cur) {
        if (cur.userData?.editorRef) {
          this.select(cur.userData.editorRef);
          return;
        }
        cur = cur.parent;
      }
    }
    this.select(null);
  }

  _handlePlaceClick(e) {
    const map = this.currentMap;
    if (!map) {
      this.toast('Switch to a JSON map or create a New Map first', true);
      return;
    }
    const hit = this._raycastSurface(e);
    if (!hit) return;

    const pt = this._snapPoint(hit.point);
    const next = cloneJson(map);

    if (this.placeSpec.kind === 'prop') {
      const existing = new Set(next.props.map((p) => p.id));
      const id = uniqueId(this.placeSpec.type, existing);
      next.props.push({
        id,
        type: this.placeSpec.type,
        pos: [round3(pt.x), round3(hit.point.y), round3(pt.z)],
        rot: [0, 0, 0],
        onSurface: true,
        category: next.meta.objectives?.[0]?.category || 'shelf_fall',
      });
      this.selected = { kind: 'prop', id };
      this._applyMapAndRebuild(next, true);
      this.toast(`Placed ${this.placeSpec.type} (${id})`);
    } else if (this.placeSpec.kind === 'block') {
      const existing = new Set(next.blocks.map((b) => b.id));
      const id = uniqueId('block', existing);
      const size = [1.2, 0.55, 0.8];
      next.blocks.push({
        id,
        label: 'Furniture Block',
        pos: [round3(pt.x), round3(hit.point.y + size[1] * 0.5), round3(pt.z)],
        size,
        rot: [0, 0, 0],
        color: '#b07d4f',
        surface: 'wood_oak',
        roughness: 0.65,
        climbable: true,
        physicsMaterial: 'wood',
      });
      this.placeSpec = null;
      this.placeMarker.visible = false;
      this.selected = { kind: 'block', id };
      this._applyMapAndRebuild(next, true);
      this.toast(`Added block (${id})`);
    } else if (this.placeSpec.kind === 'wall') {
      const existing = new Set(next.walls.map((w) => w.id));
      const id = uniqueId('wall', existing);
      const size = [3.0, 2.8, 0.2];
      next.walls.push({
        id,
        pos: [round3(pt.x), round3(hit.point.y + size[1] * 0.5), round3(pt.z)],
        size,
        rot: [0, 0, 0],
        color: '#f0ebe1',
        surface: 'plaster',
      });
      this.placeSpec = null;
      this.placeMarker.visible = false;
      this.selected = { kind: 'wall', id };
      this._applyMapAndRebuild(next, true);
      this.toast(`Added wall (${id})`);
    } else if (this.placeSpec.kind === 'strip') {
      next.cables ||= { standard: 'nema', strips: [], outlets: [], items: [] };
      const id = uniqueId('strip', new Set(next.cables.strips.map((s) => s.id)));
      next.cables.strips.push({
        id,
        pos: [round3(pt.x), round3(Math.max(0.04, hit.point.y + 0.04)), round3(pt.z)],
        rotY: 0,
      });
      this.placeSpec = null;
      this.placeMarker.visible = false;
      this.selected = { kind: 'strip', id };
      this._applyMapAndRebuild(next, true);
      this.toast(`Added power strip (${id})`);
    } else if (this.placeSpec.kind === 'outlet') {
      next.cables ||= { standard: 'nema', strips: [], outlets: [], items: [] };
      const id = uniqueId('outlet', new Set(next.cables.outlets.map((o) => o.id)));
      next.cables.outlets.push({
        id,
        pos: [round3(pt.x), round3(Math.max(0.28, hit.point.y)), round3(pt.z)],
        rotY: 0,
      });
      this.placeSpec = null;
      this.placeMarker.visible = false;
      this.selected = { kind: 'outlet', id };
      this._applyMapAndRebuild(next, true);
      this.toast(`Added wall outlet (${id})`);
    } else if (this.placeSpec.kind === 'cable') {
      next.cables ||= { standard: 'nema', strips: [], outlets: [], items: [] };
      const id = uniqueId('cable', new Set(next.cables.items.map((c) => c.id)));
      const linkedProp =
        this.selected?.kind === 'prop'
          ? next.props.find((p) => p.id === this.selected.id)
          : next.props[0];
      const sockY = round3(Math.max(0.046, hit.point.y + 0.02));
      next.cables.items.push({
        id,
        deviceId: linkedProp ? linkedProp.id : `device_${id}`,
        friendlyName: linkedProp ? `${linkedProp.type} Cable` : 'Power Cable',
        chaosLabel: `Unplugged ${linkedProp ? linkedProp.type : 'Power Cable'}!`,
        socketPos: [round3(pt.x), sockY, round3(pt.z)],
        unpluggedPos: [round3(pt.x), 0.025, round3(pt.z + 0.45)],
        floorMidOffset: [0, 0, 0.16],
        fallbackAnchor: linkedProp
          ? [linkedProp.pos[0], round3(linkedProp.pos[1] + 0.08), linkedProp.pos[2]]
          : [round3(pt.x), round3(sockY + 0.6), round3(pt.z - 0.8)],
        socketType: 'strip',
        collarColor: '#38bdf8',
        braidColors: ['#1b1f27', '#2f3746'],
        interactRadius: 1.15,
        isDynamic: Boolean(linkedProp),
      });
      this.placeSpec = null;
      this.placeMarker.visible = false;
      this.selected = { kind: 'cable', id };
      this._applyMapAndRebuild(next, true);
      this.toast(`Added cable (${id})`);
    } else if (this.placeSpec.kind === 'anchor') {
      next.anchors ||= [];
      const spec = getAnchorType(this.placeSpec.type);
      const id = uniqueId(this.placeSpec.type, new Set(next.anchors.map((a) => a.id)));
      next.anchors.push({
        id,
        type: this.placeSpec.type,
        pos: [round3(pt.x), round3(hit.point.y), round3(pt.z)],
        rot: [0, 0, 0],
        onSurface: true,
        options: cloneJson(spec?.defaultOptions || {}),
      });
      this.placeSpec = null;
      this.placeMarker.visible = false;
      this.selected = { kind: 'anchor', id };
      this._applyMapAndRebuild(next, true);
      this.toast(`Placed scripted anchor "${this.placeSpec?.type || id}" (${id})`);
    }
  }

  setGizmoMode(mode) {
    this.gizmoMode = mode;
    this.placeSpec = null;
    this.placeMarker.visible = false;
    this._reattachSelection();
    this.renderUI();
  }

  toggleSnap() {
    this.snapEnabled = !this.snapEnabled;
    this.transform.setTranslationSnap(this.snapEnabled ? this.snapStep : null);
    this.transform.setRotationSnap(this.snapEnabled ? THREE.MathUtils.degToRad(15) : null);
    this.transform.setScaleSnap(this.snapEnabled ? 0.05 : null);
    this.renderUI();
  }

  toggleColliders() {
    this.showColliders = !this.showColliders;
    this._rebuildColliderOverlay();
    this.renderUI();
  }

  focusSelected() {
    if (!this.selected) return;
    const obj = this._findObjectForRef(this.selected);
    if (!obj) return;
    const target = new THREE.Vector3();
    obj.getWorldPosition(target);
    this.orbit.target.copy(target);
    this.orbit.update();
  }

  _getListForKind(map, kind) {
    if (kind === 'prop') return map.props;
    if (kind === 'block') return map.blocks;
    if (kind === 'wall') return map.walls;
    if (kind === 'room') return map.rooms;
    if (kind === 'anchor') return map.anchors;
    if (kind === 'strip') return map.cables?.strips;
    if (kind === 'outlet') return map.cables?.outlets;
    if (kind === 'cable') return map.cables?.items;
    return null;
  }

  duplicateSelected() {
    const map = this.currentMap;
    if (!map || !this.selected) return;
    if (this.selected.kind === 'spawn' || this.selected.kind === 'room') return;

    const next = cloneJson(map);
    const list = this._getListForKind(next, this.selected.kind);
    if (!list) return;
    const src = list.find((item) => item.id === this.selected.id);
    if (!src) return;

    const existing = new Set(list.map((item) => item.id));
    const copy = cloneJson(src);
    copy.id = uniqueId(src.type || this.selected.kind, existing);
    if (this.selected.kind === 'cable') {
      copy.socketPos = [round3(copy.socketPos[0] + 0.2), copy.socketPos[1], round3(copy.socketPos[2] + 0.1)];
      if (Array.isArray(copy.unpluggedPos)) {
        copy.unpluggedPos = [round3(copy.unpluggedPos[0] + 0.2), copy.unpluggedPos[1], round3(copy.unpluggedPos[2] + 0.1)];
      }
    } else {
      copy.pos = [round3(copy.pos[0] + 0.35), copy.pos[1], round3(copy.pos[2] + 0.2)];
    }
    list.push(copy);

    this.selected = { kind: this.selected.kind, id: copy.id };
    this._applyMapAndRebuild(next, true);
    this.toast(`Duplicated as ${copy.id}`);
  }

  deleteSelected() {
    const map = this.currentMap;
    if (!map || !this.selected) return;
    if (this.selected.kind === 'spawn') {
      this.toast('Cat spawns cannot be deleted (drag them to move)', true);
      return;
    }
    const next = cloneJson(map);
    if (this.selected.kind === 'override') {
      const id = this.selected.id;
      next.overrides ||= {};
      next.overrides[id] = { ...(next.overrides[id] || {}), hidden: true };
      this.selected = null;
      this._applyMapAndRebuild(next, true);
      this.toast(`Hid scripted prop "${id}"`);
      return;
    }
    const list = this._getListForKind(next, this.selected.kind);
    if (!list) return;

    if (this.selected.kind === 'room' && list.length <= 1) {
      this.toast('Keep at least one floor room', true);
      return;
    }

    const idx = list.findIndex((item) => item.id === this.selected.id);
    if (idx < 0) return;
    const removedId = this.selected.id;
    list.splice(idx, 1);
    this.selected = null;
    this._applyMapAndRebuild(next, true);
    this.toast(`Deleted ${removedId}`);
  }

  createNewMap() {
    const rawId = window.prompt('New JSON map id (lowercase letters, numbers, underscores):', 'attic');
    if (!rawId) return;
    const cleanId = rawId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');
    if (!cleanId) return;
    const name = window.prompt('Display name for this level:', cleanId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())) || cleanId;

    const blank = createBlankJsonMap(cleanId, name);
    this.undoStack.length = 0;
    this.selected = null;
    this._applyMapAndRebuild(blank, false);
    this._positionDefaultCamera();
    this.toast(`Created new JSON map "${cleanId}"`);
  }

  async saveToDisk() {
    const map = this.currentMap;
    if (!map) {
      this.toast('No active JSON map to save', true);
      return;
    }
    if (!this.devSaveAvailable) {
      this.exportJson();
      return;
    }
    try {
      const res = await fetch('/__editor/save-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: map.id, map }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Save failed');
      }
      this.toast(`Saved to ${data.path}`);
    } catch (err) {
      this.toast(`Save failed: ${err.message}`, true);
    }
  }

  exportJson() {
    const map = this.currentMap;
    if (!map) return;
    const blob = new Blob([JSON.stringify(map, null, 2) + '\n'], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${map.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast(`Exported ${map.id}.json`);
  }

  async copyJson() {
    const map = this.currentMap;
    if (!map) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(map, null, 2));
      this.toast('Copied JSON map to clipboard');
    } catch {
      this.toast('Clipboard unavailable — use Export .json', true);
    }
  }

  async _importFile(file) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const map = normalizeJsonMap(parsed);
      this.undoStack.length = 0;
      this.selected = null;
      this._applyMapAndRebuild(map, false);
      this._positionDefaultCamera();
      this.toast(`Imported ${map.id} (${map.props.length} props)`);
    } catch (err) {
      this.toast(`Import error: ${err.message}`, true);
    }
  }

  toast(msg, isError = false) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.toggle('error', isError);
    this.toastEl.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 2400);
  }

  renderUI() {
    if (!this.active) return;

    if (this.playtesting) {
      this.root.innerHTML = `
        <div class="we-playtest-bar">
          <span>🎮 Playtesting <strong>${escapeHtml(LEVELS[this.game.currentLevelId]?.shortName || this.game.currentLevelId)}</strong></span>
          <button class="we-btn primary" data-action="stop-playtest">Back to Editor (Tab)</button>
        </div>
      `;
      this._bindDomActions();
      return;
    }

    const map = this.currentMap;
    const levelOpts = LEVEL_ORDER.map((id) => {
      const cfg = LEVELS[id];
      const tag = isJsonLevel(id) ? '[JSON]' : '[JS]';
      return `<option value="${escapeHtml(id)}" ${
        id === this.game.currentLevelId ? 'selected' : ''
      }>${tag} ${escapeHtml(cfg.shortName || id)}</option>`;
    }).join('');

    this.root.innerHTML = `
      <div class="we-topbar">
        <span class="we-brand">🐾 World Editor</span>
        <select class="we-select" data-action="switch-level" title="Switch level">${levelOpts}</select>
        <button class="we-btn" data-action="new-map">+ New Map</button>
        <div class="we-sep"></div>
        <button class="we-btn ${!this.placeSpec && this.gizmoMode === 'translate' ? 'active' : ''}" data-action="gizmo-translate">Move (W)</button>
        <button class="we-btn ${!this.placeSpec && this.gizmoMode === 'rotate' ? 'active' : ''}" data-action="gizmo-rotate">Rotate (E)</button>
        <button class="we-btn ${!this.placeSpec && this.gizmoMode === 'scale' ? 'active' : ''}" data-action="gizmo-scale">Scale (R)</button>
        <button class="we-btn ${this.snapEnabled ? 'active' : ''}" data-action="toggle-snap">Snap ${this.snapEnabled ? 'ON' : 'OFF'} (X)</button>
        <button class="we-btn ${this.showColliders ? 'active' : ''}" data-action="toggle-colliders">Colliders (C)</button>
        <div class="we-sep"></div>
        <button class="we-btn" data-action="undo" title="Undo (Ctrl+Z)">Undo (${this.undoStack.length})</button>
        <button class="we-btn primary" data-action="playtest">▶ Playtest (Tab)</button>
        <div style="flex:1"></div>
        ${
          map
            ? `<button class="we-btn success" data-action="save-disk">${
                this.devSaveAvailable ? '💾 Save to Disk' : '💾 Download JSON'
              }</button>
               <button class="we-btn" data-action="export-json">Export</button>
               <button class="we-btn" data-action="copy-json">Copy</button>`
            : ''
        }
        <button class="we-btn" data-action="import-json">Import</button>
        <button class="we-btn danger" data-action="exit-editor">Exit</button>
      </div>

      <div class="we-panel left">
        <div class="we-tabs">
          <button class="we-tab ${this.leftTab === 'add' ? 'active' : ''}" data-action="left-tab" data-tab="add">Add / Place</button>
          <button class="we-tab ${this.leftTab === 'outliner' ? 'active' : ''}" data-action="left-tab" data-tab="outliner">Outliner</button>
        </div>
        <div class="we-panel-body">
          ${this._renderLeftPanel(map)}
        </div>
      </div>

      <div class="we-panel right">
        <div class="we-tabs">
          <button class="we-tab ${this.rightTab === 'inspector' ? 'active' : ''}" data-action="right-tab" data-tab="inspector">Inspector</button>
          <button class="we-tab ${this.rightTab === 'map' ? 'active' : ''}" data-action="right-tab" data-tab="map">Map Settings</button>
        </div>
        <div class="we-panel-body">
          ${this._renderRightPanel(map)}
        </div>
      </div>

      <div class="we-statusbar">
        <span>${
          this.placeSpec
            ? `🎯 PLACE MODE: Click any floor or furniture surface to place "${
                this.placeSpec.type || this.placeSpec.kind
              }" (Esc to cancel)`
            : 'Orbit: Left-drag · Pan: Right-drag · Zoom: Scroll · W/E/R: Gizmo · Ctrl+D: Duplicate · Del: Remove'
        }</span>
        <span>${
          map
            ? `${map.id}.json · ${map.blocks.length} blocks · ${map.walls.length} walls · ${map.props.length} props · ${map.cables?.items?.length || 0} cables`
            : 'Read-only JS level'
        }</span>
      </div>
    `;

    this._bindDomActions();
  }

  _renderLeftPanel(map) {
    if (!map) {
      const firstJson = listJsonLevelIds()[0];
      return `
        <div class="we-banner">
          <strong>${escapeHtml(this.game.currentLevelId)}</strong> is a procedural JS level (read-only here).
          Switch to a JSON map to place & edit geometry and props visually.
          <div class="we-inline">
            ${
              firstJson
                ? `<button class="we-btn primary" data-action="switch-to-json" data-id="${escapeHtml(
                    firstJson
                  )}">Open ${escapeHtml(firstJson)}</button>`
                : ''
            }
            <button class="we-btn" data-action="new-map">+ New JSON Map</button>
          </div>
        </div>
      `;
    }

    if (this.leftTab === 'add') {
      const allTypes = listPropTypes().filter((t) => t !== 'flatShapes');
      const q = this.propFilter.trim().toLowerCase();
      const filtered = q ? allTypes.filter((t) => t.toLowerCase().includes(q)) : allTypes;

      return `
        <div>
          <div class="we-section-title">Architecture & Furniture</div>
          <div class="we-inline" style="flex-wrap:wrap">
            <button class="we-btn ${this.placeSpec?.kind === 'block' ? 'active' : ''}" data-action="arm-place" data-kind="block">+ Block / Table</button>
            <button class="we-btn ${this.placeSpec?.kind === 'wall' ? 'active' : ''}" data-action="arm-place" data-kind="wall">+ Wall</button>
            <button class="we-btn" data-action="add-room">+ Room Floor</button>
          </div>
        </div>
        <div>
          <div class="we-section-title">Power & Cables</div>
          <div class="we-inline" style="flex-wrap:wrap">
            <button class="we-btn ${this.placeSpec?.kind === 'strip' ? 'active' : ''}" data-action="arm-place" data-kind="strip">+ Power Strip</button>
            <button class="we-btn ${this.placeSpec?.kind === 'outlet' ? 'active' : ''}" data-action="arm-place" data-kind="outlet">+ Wall Outlet</button>
            <button class="we-btn ${this.placeSpec?.kind === 'cable' ? 'active' : ''}" data-action="arm-place" data-kind="cable">+ Cable</button>
          </div>
        </div>
        <div>
          <div class="we-section-title">Scripted Anchors (Interactive)</div>
          <div class="we-inline" style="flex-wrap:wrap">
            ${listAnchorTypes({ placeableOnly: true })
              .map(
                (a) =>
                  `<button class="we-btn ${
                    this.placeSpec?.kind === 'anchor' && this.placeSpec?.type === a.type ? 'active' : ''
                  }" data-action="arm-place" data-kind="anchor" data-type="${escapeHtml(a.type)}">+ ${escapeHtml(
                    a.label
                  )}</button>`
              )
              .join('')}
          </div>
        </div>
        <div>
          <div class="we-section-title">Knockable Props (Click to Place)</div>
          <input class="we-input" style="width:100%;margin-bottom:6px" placeholder="Filter prop types..." value="${escapeHtml(
            this.propFilter
          )}" data-action="filter-props" />
          <div class="we-prop-grid">
            ${filtered
              .map(
                (t) =>
                  `<button class="we-prop-chip ${
                    this.placeSpec?.kind === 'prop' && this.placeSpec?.type === t ? 'armed' : ''
                  }" data-action="arm-place" data-kind="prop" data-type="${escapeHtml(
                    t
                  )}" title="${escapeHtml(t)}">${escapeHtml(t)}</button>`
              )
              .join('')}
          </div>
        </div>
      `;
    }

    // Outliner tab
    const isSel = (kind, id) =>
      this.selected && this.selected.kind === kind && this.selected.id === id ? 'selected' : '';
    const renderList = (title, kind, items, badgeFn) => `
      <div>
        <div class="we-section-title">${title} (${items.length})</div>
        ${items
          .map(
            (item) => `
          <div class="we-outliner-item ${isSel(kind, item.id)}" data-action="select-item" data-kind="${kind}" data-id="${escapeHtml(
              item.id
            )}">
            <span style="overflow:hidden;text-overflow:ellipsis">${escapeHtml(
              item.friendlyName || item.label || item.id
            )}</span>
            <span class="we-badge">${escapeHtml(badgeFn(item))}</span>
          </div>`
          )
          .join('')}
      </div>
    `;

    return `
      <div>
        <div class="we-section-title">Cat Spawns</div>
        ${CAT_ORDER.map(
          (id) => `
          <div class="we-outliner-item ${isSel('spawn', id)}" data-action="select-item" data-kind="spawn" data-id="${escapeHtml(id)}">
            <span>${escapeHtml(CAT_SPECS[id]?.name || id)} Spawn</span><span class="we-badge">cat</span>
          </div>`
        ).join('')}
      </div>
      ${renderList('Scripted Anchors', 'anchor', map.anchors || [], (a) => a.type)}
      ${renderList('Rooms', 'room', map.rooms, (r) => r.floor || 'floor')}
      ${renderList('Blocks / Furniture', 'block', map.blocks, (b) => (b.climbable !== false ? 'climb' : 'static'))}
      ${renderList('Walls', 'wall', map.walls, (w) => w.surface || 'wall')}
      ${renderList('Props', 'prop', map.props, (p) => p.type)}
      ${renderList(
        'Scripted Props',
        'override',
        this.game.registry.dynamicProps
          .filter((r) => r.mesh?.userData?.editorRef?.kind === 'override')
          .map((r) => ({
            id: r.id,
            label: r.label || r.id,
            hidden: Boolean(map.overrides?.[r.id]?.hidden),
          })),
        (item) => (item.hidden ? 'hidden' : 'scripted')
      )}
      ${renderList('Power Strips', 'strip', map.cables?.strips || [], (s) => s.standard || map.cables?.standard || 'nema')}
      ${renderList('Wall Outlets', 'outlet', map.cables?.outlets || [], (o) => o.standard || map.cables?.standard || 'nema')}
      ${renderList('Cables', 'cable', map.cables?.items || [], (c) => c.socketType || 'strip')}
    `;
  }

  _renderRightPanel(map) {
    if (!map) {
      return `<div style="color:#94a3b8;line-height:1.5">Select a JSON map to inspect and edit its objects, materials, and settings.</div>`;
    }

    if (this.rightTab === 'map') {
      const m = map.meta;
      return `
        <div class="we-row">
          <label>Map ID (filename)</label>
          <input class="we-input" data-map-field="id" value="${escapeHtml(map.id)}" disabled />
        </div>
        <div class="we-row">
          <label>Display Name</label>
          <input class="we-input" data-meta-field="name" value="${escapeHtml(m.name)}" />
        </div>
        <div class="we-row">
          <label>Short Name</label>
          <input class="we-input" data-meta-field="shortName" value="${escapeHtml(m.shortName)}" />
        </div>
        <div class="we-row">
          <label>Sky & Fog Color</label>
          <div class="we-inline">
            <input type="color" data-meta-field="skyColor" value="${colorToHexString(m.skyColor)}" />
            <input type="color" data-meta-field="fogColor" value="${colorToHexString(m.fogColor)}" />
            <input class="we-input" type="number" step="0.001" style="width:76px" data-meta-field="fogDensity" value="${m.fogDensity}" title="Fog Density" />
          </div>
        </div>
        <div class="we-row">
          <label>Exposure</label>
          <input class="we-input" type="number" step="0.02" data-meta-field="exposure" value="${m.exposure}" />
        </div>
        <div class="we-section-title" style="margin-top:6px">Play Bounds (minX / maxX / minZ / maxZ)</div>
        <div class="we-vec3" style="grid-template-columns:1fr 1fr">
          <input class="we-input" type="number" step="0.1" data-bounds-field="minX" value="${m.bounds.minX}" />
          <input class="we-input" type="number" step="0.1" data-bounds-field="maxX" value="${m.bounds.maxX}" />
          <input class="we-input" type="number" step="0.1" data-bounds-field="minZ" value="${m.bounds.minZ}" />
          <input class="we-input" type="number" step="0.1" data-bounds-field="maxZ" value="${m.bounds.maxZ}" />
        </div>
      `;
    }

    if (!this.selected) {
      return `
        <div style="color:#94a3b8;line-height:1.55">
          Click any <strong>wall</strong>, <strong>furniture block</strong>, <strong>prop</strong>, or <strong>spawn marker</strong> in the 3D viewport (or Outliner) to inspect and transform it.
        </div>
      `;
    }

    const { kind, id } = this.selected;
    if (kind === 'spawn') {
      const pos = this._getCatSpawnPos(map, id);
      const label = CAT_SPECS[id]?.name || id;
      return `
        <div class="we-section-title">${escapeHtml(label)} Spawn Point</div>
        <div class="we-row">
          <label>Position [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.05" data-spawn-axis="0" value="${pos[0]}" />
            <input class="we-input" type="number" step="0.05" data-spawn-axis="1" value="${pos[1]}" />
            <input class="we-input" type="number" step="0.05" data-spawn-axis="2" value="${pos[2]}" />
          </div>
        </div>
      `;
    }

    const entry = this._findEntryForRef(this.selected, map);
    if (!entry) return '';

    const surfaceOptions = (cur) =>
      SURFACE_PRESETS.map(
        (s) => `<option value="${s}" ${cur === s ? 'selected' : ''}>${s}</option>`
      ).join('');

    if (kind === 'room') {
      return `
        <div class="we-section-title">Room Floor: ${escapeHtml(entry.id)}</div>
        <div class="we-row">
          <label>Bounds [minX, maxX]</label>
          <div class="we-inline">
            <input class="we-input" type="number" step="0.1" style="width:100%" data-field="minX" value="${entry.minX}" />
            <input class="we-input" type="number" step="0.1" style="width:100%" data-field="maxX" value="${entry.maxX}" />
          </div>
        </div>
        <div class="we-row">
          <label>Bounds [minZ, maxZ]</label>
          <div class="we-inline">
            <input class="we-input" type="number" step="0.1" style="width:100%" data-field="minZ" value="${entry.minZ}" />
            <input class="we-input" type="number" step="0.1" style="width:100%" data-field="maxZ" value="${entry.maxZ}" />
          </div>
        </div>
        <div class="we-row">
          <label>Floor Surface</label>
          <select class="we-select" data-field="floor">${surfaceOptions(entry.floor || 'parquet')}</select>
        </div>
        <div class="we-row">
          <label>Floor Tint Color</label>
          <input type="color" data-field="floorColor" value="${colorToHexString(entry.floorColor || '#dec39e')}" />
        </div>
        <label class="we-checkbox">
          <input type="checkbox" data-field="ceiling" ${entry.ceiling ? 'checked' : ''} />
          Has Ceiling
        </label>
        <div class="we-inline" style="margin-top:8px">
          <button class="we-btn danger" data-action="delete-selected">Delete Room</button>
        </div>
      `;
    }

    if (kind === 'block' || kind === 'wall') {
      const pos = entry.pos || [0, 0.5, 0];
      const size = entry.size || [1, 1, 1];
      const rot = entry.rot || [0, 0, 0];
      return `
        <div class="we-section-title">${kind.toUpperCase()}: ${escapeHtml(entry.id)}</div>
        ${
          kind === 'block'
            ? `<div class="we-row"><label>Label</label><input class="we-input" data-field="label" value="${escapeHtml(
                entry.label || ''
              )}" /></div>`
            : ''
        }
        <div class="we-row">
          <label>Position [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.05" data-vec="pos" data-idx="0" value="${pos[0]}" />
            <input class="we-input" type="number" step="0.05" data-vec="pos" data-idx="1" value="${pos[1]}" />
            <input class="we-input" type="number" step="0.05" data-vec="pos" data-idx="2" value="${pos[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Size [W, H, D]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.05" data-vec="size" data-idx="0" value="${size[0]}" />
            <input class="we-input" type="number" step="0.05" data-vec="size" data-idx="1" value="${size[1]}" />
            <input class="we-input" type="number" step="0.05" data-vec="size" data-idx="2" value="${size[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Rotation (rad) [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.05" data-vec="rot" data-idx="0" value="${rot[0]}" />
            <input class="we-input" type="number" step="0.05" data-vec="rot" data-idx="1" value="${rot[1]}" />
            <input class="we-input" type="number" step="0.05" data-vec="rot" data-idx="2" value="${rot[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Surface & Color</label>
          <div class="we-inline">
            <select class="we-select" style="flex:1" data-field="surface">${surfaceOptions(
              entry.surface || 'none'
            )}</select>
            <input type="color" data-field="color" value="${colorToHexString(entry.color || '#b88454')}" />
          </div>
        </div>
        <div class="we-row">
          <label>Roughness</label>
          <input class="we-input" type="number" step="0.05" min="0" max="1" data-field="roughness" value="${
            entry.roughness ?? 0.68
          }" />
        </div>
        <label class="we-checkbox">
          <input type="checkbox" data-field="climbable" ${
            (kind === 'block' ? entry.climbable !== false : Boolean(entry.climbable)) ? 'checked' : ''
          } />
          Climbable by Cats
        </label>
        <div class="we-inline" style="margin-top:8px">
          <button class="we-btn" data-action="duplicate-selected">Duplicate</button>
          <button class="we-btn danger" data-action="delete-selected">Delete</button>
        </div>
      `;
    }

    if (kind === 'strip' || kind === 'outlet') {
      const pos = entry.pos || [0, 0.04, 0];
      const std = entry.standard || map.cables?.standard || 'nema';
      return `
        <div class="we-section-title">${kind === 'strip' ? 'POWER STRIP' : 'WALL OUTLET'}: ${escapeHtml(entry.id)}</div>
        <div class="we-row">
          <label>Position [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="0" value="${pos[0]}" />
            <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="1" value="${pos[1]}" />
            <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="2" value="${pos[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Rotation Y (rad)</label>
          <input class="we-input" type="number" step="0.1" data-field="rotY" value="${entry.rotY ?? 0}" />
        </div>
        <div class="we-row">
          <label>Plug Standard</label>
          <select class="we-select" data-field="standard">
            <option value="nema" ${std === 'nema' ? 'selected' : ''}>US NEMA (3-prong)</option>
            <option value="type_j" ${std === 'type_j' ? 'selected' : ''}>Swiss Type J</option>
          </select>
        </div>
        ${
          kind === 'outlet'
            ? `<label class="we-checkbox">
                <input type="checkbox" data-field="isCounterPillar" ${entry.isCounterPillar ? 'checked' : ''} />
                Countertop Pillar Style
              </label>
              <label class="we-checkbox">
                <input type="checkbox" data-field="isFloorPedestal" ${entry.isFloorPedestal ? 'checked' : ''} />
                Floor Pedestal Style
              </label>`
            : ''
        }
        <div class="we-inline" style="margin-top:8px">
          <button class="we-btn" data-action="duplicate-selected">Duplicate</button>
          <button class="we-btn danger" data-action="delete-selected">Delete</button>
        </div>
      `;
    }

    if (kind === 'cable') {
      const sock = entry.socketPos || [0, 0.05, 0];
      const unp = entry.unpluggedPos || [0, 0.025, 0.4];
      const fb = entry.fallbackAnchor || [0, 0.7, 0];
      const socketTypes = [
        'strip',
        'north_wall',
        'south_wall',
        'west_wall',
        'east_wall',
        'west_pillar',
        'east_pillar',
      ];
      const propIds = map.props.map((p) => p.id);
      const hasLinked = propIds.includes(entry.deviceId);
      return `
        <div class="we-section-title">CABLE: ${escapeHtml(entry.id)}</div>
        <div class="we-row">
          <label>Friendly Name</label>
          <input class="we-input" data-field="friendlyName" value="${escapeHtml(entry.friendlyName || '')}" />
        </div>
        <div class="we-row">
          <label>Connected Prop / Device ID</label>
          <select class="we-select" data-field="deviceId">
            ${
              !hasLinked
                ? `<option value="${escapeHtml(entry.deviceId || '')}" selected>${escapeHtml(
                    entry.deviceId || '(custom)'
                  )} (custom)</option>`
                : ''
            }
            ${propIds
              .map(
                (pid) =>
                  `<option value="${escapeHtml(pid)}" ${entry.deviceId === pid ? 'selected' : ''}>${escapeHtml(
                    pid
                  )}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="we-row">
          <label>Socket Type</label>
          <select class="we-select" data-field="socketType">
            ${socketTypes
              .map(
                (st) =>
                  `<option value="${st}" ${(entry.socketType || 'strip') === st ? 'selected' : ''}>${st}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="we-row">
          <label>Socket Position [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.02" data-vec="socketPos" data-idx="0" value="${sock[0]}" />
            <input class="we-input" type="number" step="0.02" data-vec="socketPos" data-idx="1" value="${sock[1]}" />
            <input class="we-input" type="number" step="0.02" data-vec="socketPos" data-idx="2" value="${sock[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Unplugged Recoil Pos [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.02" data-vec="unpluggedPos" data-idx="0" value="${unp[0]}" />
            <input class="we-input" type="number" step="0.02" data-vec="unpluggedPos" data-idx="1" value="${unp[1]}" />
            <input class="we-input" type="number" step="0.02" data-vec="unpluggedPos" data-idx="2" value="${unp[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Fallback Device Anchor [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.02" data-vec="fallbackAnchor" data-idx="0" value="${fb[0]}" />
            <input class="we-input" type="number" step="0.02" data-vec="fallbackAnchor" data-idx="1" value="${fb[1]}" />
            <input class="we-input" type="number" step="0.02" data-vec="fallbackAnchor" data-idx="2" value="${fb[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Collar Color & Interact Radius</label>
          <div class="we-inline">
            <input type="color" data-field="collarColor" value="${colorToHexString(entry.collarColor || '#38bdf8')}" />
            <input class="we-input" type="number" step="0.05" style="flex:1" data-field="interactRadius" value="${
              entry.interactRadius ?? 1.15
            }" />
          </div>
        </div>
        <label class="we-checkbox">
          <input type="checkbox" data-field="isDynamic" ${entry.isDynamic ? 'checked' : ''} />
          Track Dynamic Prop (auto-yank if knocked)
        </label>
        <div class="we-row">
          <label>Chaos Toast Label</label>
          <input class="we-input" data-field="chaosLabel" value="${escapeHtml(entry.chaosLabel || '')}" />
        </div>
        <div class="we-inline" style="margin-top:8px">
          <button class="we-btn" data-action="duplicate-selected">Duplicate</button>
          <button class="we-btn danger" data-action="delete-selected">Delete</button>
        </div>
      `;
    }

    if (kind === 'anchor') {
      const pos = entry.pos || [0, 0, 0];
      const spec = getAnchorType(entry.type);
      const isPlaceable = Boolean(spec?.placeable);
      return `
        <div class="we-section-title">SCRIPTED ANCHOR: ${escapeHtml(entry.id)}</div>
        <div class="we-row">
          <label>Anchor Type</label>
          <input class="we-input" value="${escapeHtml(entry.type)}" disabled />
        </div>
        ${
          isPlaceable
            ? `<div class="we-row">
                <label>Position [X, Y, Z]</label>
                <div class="we-vec3">
                  <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="0" value="${pos[0]}" />
                  <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="1" value="${pos[1]}" />
                  <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="2" value="${pos[2]}" />
                </div>
              </div>
              <label class="we-checkbox">
                <input type="checkbox" data-field="onSurface" ${entry.onSurface ? 'checked' : ''} />
                Rest on Surface
              </label>
              <div class="we-row">
                <label>Options (JSON)</label>
                <textarea class="we-textarea" rows="5" data-anchor-options="1">${escapeHtml(
                  JSON.stringify(entry.options || {}, null, 2)
                )}</textarea>
              </div>`
            : `<div style="color:#94a3b8;line-height:1.45">Bespoke scripted zone anchor (<strong>${escapeHtml(
                spec?.label || entry.type
              )}</strong>). You can place additional blocks, walls, props, scripted prefabs, and cables on top of it.</div>`
        }
        <div class="we-inline" style="margin-top:8px">
          ${isPlaceable ? '<button class="we-btn" data-action="duplicate-selected">Duplicate</button>' : ''}
          <button class="we-btn danger" data-action="delete-selected">Delete</button>
        </div>
      `;
    }

    if (kind === 'override') {
      const rec = this.game.registry.propById.get(id);
      const ov = map.overrides?.[id] || {};
      const pos = ov.pos || (rec ? [round3(rec.initPos[0]), round3(rec.initPos[1]), round3(rec.initPos[2])] : [0, 0, 0]);
      const rot = ov.rot || (rec ? [round3(rec.mesh.rotation.x), round3(rec.mesh.rotation.y), round3(rec.mesh.rotation.z)] : [0, 0, 0]);
      return `
        <div class="we-section-title">SCRIPTED PROP: ${escapeHtml(id)}</div>
        <div style="color:#94a3b8;line-height:1.4">Drag or rotate with the gizmo to override this scripted prop's placement in JSON.</div>
        <div class="we-row">
          <label>Position [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.02" data-override-vec="pos" data-idx="0" value="${pos[0]}" />
            <input class="we-input" type="number" step="0.02" data-override-vec="pos" data-idx="1" value="${pos[1]}" />
            <input class="we-input" type="number" step="0.02" data-override-vec="pos" data-idx="2" value="${pos[2]}" />
          </div>
        </div>
        <div class="we-row">
          <label>Rotation (rad) [X, Y, Z]</label>
          <div class="we-vec3">
            <input class="we-input" type="number" step="0.05" data-override-vec="rot" data-idx="0" value="${rot[0]}" />
            <input class="we-input" type="number" step="0.05" data-override-vec="rot" data-idx="1" value="${rot[1]}" />
            <input class="we-input" type="number" step="0.05" data-override-vec="rot" data-idx="2" value="${rot[2]}" />
          </div>
        </div>
        <div class="we-inline" style="margin-top:8px">
          <button class="we-btn" data-action="reset-override">Reset Default</button>
          <button class="we-btn danger" data-action="delete-selected">${ov.hidden ? 'Hidden' : 'Hide'}</button>
        </div>
      `;
    }

    // Prop inspector
    const pos = entry.pos || [0, 0, 0];
    const rot = entry.rot || [0, 0, 0];
    const propTypes = listPropTypes().filter((t) => t !== 'flatShapes' || t === entry.type);
    if (entry.type && !propTypes.includes(entry.type)) {
      propTypes.unshift(entry.type);
    }
    return `
      <div class="we-section-title">PROP: ${escapeHtml(entry.id)}</div>
      <div class="we-row">
        <label>Prop Type</label>
        <select class="we-select" data-field="type">
          ${propTypes
            .map(
              (t) => `<option value="${escapeHtml(t)}" ${entry.type === t ? 'selected' : ''}>${escapeHtml(t)}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="we-row">
        <label>Position [X, Y, Z]</label>
        <div class="we-vec3">
          <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="0" value="${pos[0]}" />
          <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="1" value="${pos[1]}" />
          <input class="we-input" type="number" step="0.02" data-vec="pos" data-idx="2" value="${pos[2]}" />
        </div>
      </div>
      <div class="we-row">
        <label>Rotation (rad) [X, Y, Z]</label>
        <div class="we-vec3">
          <input class="we-input" type="number" step="0.05" data-vec="rot" data-idx="0" value="${rot[0]}" />
          <input class="we-input" type="number" step="0.05" data-vec="rot" data-idx="1" value="${rot[1]}" />
          <input class="we-input" type="number" step="0.05" data-vec="rot" data-idx="2" value="${rot[2]}" />
        </div>
      </div>
      <label class="we-checkbox">
        <input type="checkbox" data-field="onSurface" ${entry.onSurface ? 'checked' : ''} />
        Rest on Surface (pos.y = surface top)
      </label>
      <div class="we-row">
        <label>Category (for objectives)</label>
        <input class="we-input" data-field="category" value="${escapeHtml(entry.category || 'shelf_fall')}" />
      </div>
      <div class="we-row">
        <label>Scale / Color Override</label>
        <div class="we-inline">
          <input class="we-input" type="number" step="0.05" style="width:80px" data-field="scale" value="${
            entry.scale ?? 1
          }" />
          <input type="color" data-field="color" value="${colorToHexString(entry.color || '#d9342b')}" />
        </div>
      </div>
      <div class="we-row">
        <label>Score / Mass</label>
        <div class="we-inline">
          <input class="we-input" type="number" step="5" style="width:100%" placeholder="default" data-field="scoreValue" value="${
            entry.scoreValue ?? ''
          }" />
          <input class="we-input" type="number" step="0.05" style="width:100%" placeholder="default" data-field="mass" value="${
            entry.mass ?? ''
          }" />
        </div>
      </div>
      ${
        entry.type === 'officeMonitor'
          ? `<div class="we-row">
              <label>Monitor Screen Title</label>
              <input class="we-input" data-field="screenTitle" placeholder="e.g. editor.ts" value="${escapeHtml(
                entry.screenTitle || ''
              )}" />
            </div>
            <div class="we-row">
              <label>Monitor Screen Text (supports \\n)</label>
              <textarea class="we-textarea" rows="3" data-field="screenText" placeholder="Write text to display on screen...">${escapeHtml(
                entry.screenText || ''
              )}</textarea>
            </div>
            <div class="we-row">
              <label>Monitor Screen Texture URL</label>
              <input class="we-input" data-field="screenTexture" placeholder="/og-image.jpg or https://..." value="${escapeHtml(
                typeof entry.screenTexture === 'string' ? entry.screenTexture : ''
              )}" />
            </div>`
          : ''
      }
      <div class="we-inline" style="margin-top:8px">
        <button class="we-btn" data-action="duplicate-selected">Duplicate</button>
        <button class="we-btn danger" data-action="delete-selected">Delete</button>
      </div>
    `;
  }

  _bindDomActions() {
    this.root.querySelectorAll('[data-action]').forEach((el) => {
      const action = el.dataset.action;
      if (action === 'switch-level') {
        el.addEventListener('change', () => {
          this.undoStack.length = 0;
          this.selected = null;
          this.placeSpec = null;
          this.transform.detach();
          this.game.loadLevel(el.value);
          this._positionDefaultCamera();
          this._syncSpawnMarkers();
          this._rebuildColliderOverlay();
          this.renderUI();
        });
      } else if (action === 'filter-props') {
        el.addEventListener('input', () => {
          this.propFilter = el.value;
          const pos = el.selectionStart;
          this.renderUI();
          const nextInput = this.root.querySelector('[data-action="filter-props"]');
          if (nextInput) {
            nextInput.focus();
            nextInput.setSelectionRange(pos, pos);
          }
        });
      } else {
        el.addEventListener('click', () => this._handleAction(action, el.dataset));
      }
    });

    // Inspector field bindings
    this.root.querySelectorAll('[data-field]').forEach((el) => {
      el.addEventListener('change', () => {
        const map = this.currentMap;
        if (!map || !this.selected) return;
        const next = cloneJson(map);
        const entry = this._findEntryForRef(this.selected, next);
        if (!entry) return;
        const field = el.dataset.field;
        if (el.type === 'checkbox') {
          entry[field] = el.checked;
        } else if (el.type === 'number') {
          if (el.value === '') {
            delete entry[field];
          } else {
            entry[field] = Number(el.value);
          }
        } else {
          entry[field] = el.value;
        }
        this._applyMapAndRebuild(next, true);
      });
    });

    this.root.querySelectorAll('[data-vec]').forEach((el) => {
      el.addEventListener('change', () => {
        const map = this.currentMap;
        if (!map || !this.selected) return;
        const next = cloneJson(map);
        const entry = this._findEntryForRef(this.selected, next);
        if (!entry) return;
        const vecKey = el.dataset.vec;
        const idx = Number(el.dataset.idx);
        if (!Array.isArray(entry[vecKey])) entry[vecKey] = [0, 0, 0];
        entry[vecKey][idx] = Number(el.value) || 0;
        this._applyMapAndRebuild(next, true);
      });
    });

    this.root.querySelectorAll('[data-spawn-axis]').forEach((el) => {
      el.addEventListener('change', () => {
        const map = this.currentMap;
        if (!map || this.selected?.kind !== 'spawn') return;
        const next = cloneJson(map);
        const pos = [...this._getCatSpawnPos(next, this.selected.id)];
        pos[Number(el.dataset.spawnAxis)] = Number(el.value) || 0;
        this._setCatSpawnPos(next, this.selected.id, pos);
        this._applyMapAndRebuild(next, true);
      });
    });

    this.root.querySelectorAll('[data-meta-field]').forEach((el) => {
      el.addEventListener('change', () => {
        const map = this.currentMap;
        if (!map) return;
        const next = cloneJson(map);
        const field = el.dataset.metaField;
        next.meta[field] = el.type === 'number' ? Number(el.value) : el.value;
        this._applyMapAndRebuild(next, true);
      });
    });

    this.root.querySelectorAll('[data-bounds-field]').forEach((el) => {
      el.addEventListener('change', () => {
        const map = this.currentMap;
        if (!map) return;
        const next = cloneJson(map);
        next.meta.bounds[el.dataset.boundsField] = Number(el.value) || 0;
        this._applyMapAndRebuild(next, true);
      });
    });

    this.root.querySelectorAll('[data-anchor-options]').forEach((el) => {
      el.addEventListener('change', () => {
        const map = this.currentMap;
        if (!map || this.selected?.kind !== 'anchor') return;
        try {
          const parsed = JSON.parse(el.value || '{}');
          const next = cloneJson(map);
          const entry = this._findEntryForRef(this.selected, next);
          if (!entry) return;
          entry.options = parsed;
          this._applyMapAndRebuild(next, true);
        } catch (err) {
          this.toast(`Invalid JSON options: ${err.message}`, true);
        }
      });
    });

    this.root.querySelectorAll('[data-override-vec]').forEach((el) => {
      el.addEventListener('change', () => {
        const map = this.currentMap;
        if (!map || this.selected?.kind !== 'override') return;
        const id = this.selected.id;
        const rec = this.game.registry.propById.get(id);
        const next = cloneJson(map);
        next.overrides ||= {};
        const ov = (next.overrides[id] ||= {});
        const key = el.dataset.overrideVec;
        if (!Array.isArray(ov[key])) {
          ov[key] =
            key === 'pos' && rec
              ? [round3(rec.initPos[0]), round3(rec.initPos[1]), round3(rec.initPos[2])]
              : key === 'rot' && rec
              ? [round3(rec.mesh.rotation.x), round3(rec.mesh.rotation.y), round3(rec.mesh.rotation.z)]
              : [0, 0, 0];
        }
        ov[key][Number(el.dataset.idx)] = Number(el.value) || 0;
        this._applyMapAndRebuild(next, true);
      });
    });
  }

  _handleAction(action, dataset) {
    switch (action) {
      case 'new-map':
        this.createNewMap();
        break;
      case 'gizmo-translate':
        this.setGizmoMode('translate');
        break;
      case 'gizmo-rotate':
        this.setGizmoMode('rotate');
        break;
      case 'gizmo-scale':
        this.setGizmoMode('scale');
        break;
      case 'toggle-snap':
        this.toggleSnap();
        break;
      case 'toggle-colliders':
        this.toggleColliders();
        break;
      case 'undo':
        this.undo();
        break;
      case 'playtest':
        this.setPlaytest(true);
        break;
      case 'stop-playtest':
        this.setPlaytest(false);
        break;
      case 'save-disk':
        this.saveToDisk();
        break;
      case 'export-json':
        this.exportJson();
        break;
      case 'copy-json':
        this.copyJson();
        break;
      case 'import-json':
        this.fileInput.click();
        break;
      case 'exit-editor':
        this.exit();
        break;
      case 'left-tab':
        this.leftTab = dataset.tab;
        this.renderUI();
        break;
      case 'right-tab':
        this.rightTab = dataset.tab;
        this.renderUI();
        break;
      case 'switch-to-json':
        this.undoStack.length = 0;
        this.selected = null;
        this.game.loadLevel(dataset.id);
        this._positionDefaultCamera();
        this._syncSpawnMarkers();
        this._rebuildColliderOverlay();
        this.renderUI();
        break;
      case 'arm-place': {
        const spec =
          dataset.kind === 'prop' || dataset.kind === 'anchor'
            ? { kind: dataset.kind, type: dataset.type }
            : { kind: dataset.kind };
        const same =
          this.placeSpec &&
          this.placeSpec.kind === spec.kind &&
          this.placeSpec.type === spec.type;
        this.placeSpec = same ? null : spec;
        if (!this.placeSpec) this.placeMarker.visible = false;
        this.renderUI();
        break;
      }
      case 'add-room': {
        const map = this.currentMap;
        if (!map) return;
        const next = cloneJson(map);
        const id = uniqueId('room', new Set(next.rooms.map((r) => r.id)));
        next.rooms.push({
          id,
          minX: -2,
          maxX: 2,
          minZ: 4.4,
          maxZ: 7.4,
          floor: 'pavers',
          floorColor: '#cfc8bc',
          wallHeight: 2.8,
          ceiling: false,
        });
        this.selected = { kind: 'room', id };
        this._applyMapAndRebuild(next, true);
        this.toast(`Added room floor (${id})`);
        break;
      }
      case 'select-item':
        this.placeSpec = null;
        this.placeMarker.visible = false;
        this.select({ kind: dataset.kind, id: dataset.id });
        break;
      case 'duplicate-selected':
        this.duplicateSelected();
        break;
      case 'delete-selected':
        this.deleteSelected();
        break;
      case 'reset-override': {
        const map = this.currentMap;
        if (!map || this.selected?.kind !== 'override') break;
        const next = cloneJson(map);
        if (next.overrides) delete next.overrides[this.selected.id];
        this._applyMapAndRebuild(next, true);
        this.toast(`Reset "${this.selected.id}" to default`);
        break;
      }
      default:
        break;
    }
  }
}
