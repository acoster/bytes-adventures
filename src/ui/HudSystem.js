import * as THREE from 'three';
import { LEVELS, LEVEL_ORDER, DEFAULT_LEVEL_ID } from '../core/constants.js';
import { getBestScore, recordRoundScore } from '../core/saveData.js';

const COMBO_DECAY_SECONDS = 6.5;
const MAX_COMBO = 8;

const _projVec = new THREE.Vector3();

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

function getByteSvg() {
  return `
    <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="40" cy="42" r="34" fill="#272b2f" stroke="#78b37d" stroke-width="2"/>
      <!-- Greenish collar with reflective stripe & lime buckle -->
      <path d="M24 61 Q40 69 56 61 L54 67 Q40 74 26 67 Z" fill="#4f8355"/>
      <path d="M28 63.5 Q40 69.5 52 63.5" stroke="#dff5e3" stroke-width="2.1" stroke-linecap="round"/>
      <rect x="24" y="60.5" width="5.5" height="5.5" rx="1.4" transform="rotate(16 24 60.5)" fill="#c2e83a"/>
      <!-- Sleek pointed silver-grey Russian Blue ears -->
      <polygon points="16,34 19,10 35,24" fill="#7c8086" stroke="#a5a9af" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="64,34 61,10 45,24" fill="#7c8086" stroke="#a5a9af" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="20,30 22,15 32,25" fill="#ab9a9e"/>
      <polygon points="60,30 58,15 48,25" fill="#ab9a9e"/>
      <!-- Sleek silver-grey angular head -->
      <ellipse cx="40" cy="44.5" rx="23" ry="19.5" fill="#8a8e94"/>
      <ellipse cx="40" cy="48.5" rx="14" ry="10.5" fill="#9ea2a8"/>
      <!-- Subtle silver brow sheen -->
      <path d="M31 31 L36 36 M49 31 L44 36" stroke="#bcbec4" stroke-width="2" stroke-linecap="round"/>
      <!-- Pale sage-lime Russian Blue eyes -->
      <ellipse cx="30.5" cy="41.5" rx="6" ry="5.2" fill="#9ed670" transform="rotate(-8 30.5 41.5)"/>
      <ellipse cx="49.5" cy="41.5" rx="6" ry="5.2" fill="#9ed670" transform="rotate(8 49.5 41.5)"/>
      <ellipse cx="30.5" cy="41.5" rx="1.7" ry="4.1" fill="#12181f"/>
      <ellipse cx="49.5" cy="41.5" rx="1.7" ry="4.1" fill="#12181f"/>
      <circle cx="32.2" cy="39.6" r="1.3" fill="#f6efe4"/>
      <circle cx="51.2" cy="39.6" r="1.3" fill="#f6efe4"/>
      <!-- Charcoal nose & sly smile -->
      <polygon points="37,48.5 43,48.5 40,52.3" fill="#32353b"/>
      <path d="M40 52.1 Q36.5 56 33 54 M40 52.1 Q43.5 56 47 54" stroke="#32353b" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      <!-- Silver whiskers -->
      <path d="M12 46.5 L25 48.5 M11 51.5 L25 51.5 M68 46.5 L55 48.5 M69 51.5 L55 51.5" stroke="#e4e7ec" stroke-width="1.4" stroke-linecap="round"/>
    </svg>
  `;
}

function getOrangeSvg() {
  return `
    <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="40" cy="42" r="34" fill="#2c2119" stroke="#e87a24" stroke-width="2"/>
      <!-- Rounded tabby ears -->
      <polygon points="15,36 20,13 36,25" fill="#d96b18" stroke="#e87a24" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="65,36 60,13 44,25" fill="#d96b18" stroke="#e87a24" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="19,32 22,18 33,26" fill="#eda398"/>
      <polygon points="61,32 58,18 47,26" fill="#eda398"/>
      <!-- Chonky round marmalade head -->
      <ellipse cx="40" cy="46" rx="25.5" ry="21.5" fill="#e87a24"/>
      <!-- Tabby cheek stripes -->
      <path d="M16 44 Q21 43 23 45 M17 49 Q21 48 24 50 M64 44 Q59 43 57 45 M63 49 Q59 48 56 50" stroke="#9e3d06" stroke-width="2.2" stroke-linecap="round"/>
      <!-- Classic Tabby Forehead 'M' -->
      <path d="M31 32 L34 26 L40 31 L46 26 L49 32" stroke="#9e3d06" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <!-- Fluffy cream muzzle & chin -->
      <ellipse cx="40" cy="53" rx="13.5" ry="9.5" fill="#f6efe4"/>
      <!-- Wide chaotic amber-gold eyes -->
      <circle cx="30" cy="42.5" r="5.8" fill="#f59e0b"/>
      <circle cx="50" cy="42.5" r="5.8" fill="#f59e0b"/>
      <ellipse cx="30" cy="42.5" rx="2.5" ry="4.3" fill="#1a1410"/>
      <ellipse cx="50" cy="42.5" rx="2.5" ry="4.3" fill="#1a1410"/>
      <circle cx="31.8" cy="40.5" r="1.5" fill="#ffffff"/>
      <circle cx="51.8" cy="40.5" r="1.5" fill="#ffffff"/>
      <!-- Pink nose & mischievous grin -->
      <polygon points="36.8,49.5 43.2,49.5 40,53.2" fill="#e07373"/>
      <path d="M40 53 Q36 57 32.5 54.8 M40 53 Q44 57 47.5 54.8" stroke="#6b3410" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      <!-- Cream whiskers -->
      <path d="M10 49 L25 51 M11 54 L25 53.5 M70 49 L55 51 M69 54 L55 53.5" stroke="#f6efe4" stroke-width="1.5" stroke-linecap="round"/>
    </svg>
  `;
}

function formatClock(seconds) {
  const clamped = Math.max(0, Math.ceil(Number.isFinite(seconds) ? seconds : 180));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeCatastropheRank(score, completedObjectives) {
  if (score >= 5200 || (score >= 4200 && completedObjectives >= 5)) {
    return {
      rank: 'Supreme Agents of Entropy',
      flavor:
        'Total workshop annihilation! Every server unplugged, prints turned to spaghetti, and tools everywhere.',
    };
  }
  if (score >= 2800 || completedObjectives >= 3) {
    return {
      rank: '3AM Gremlin Duo',
      flavor:
        'Glorious nocturnal havoc! The human is walking downstairs to a dark server rack and spilled espresso.',
    };
  }
  if (score >= 1100 || completedObjectives >= 1) {
    return {
      rank: 'Shelf Menace',
      flavor:
        'Solid paw-work! Plenty of storage boxes, spools, and desk gadgets met the concrete floor.',
    };
  }
  return {
    rank: 'Polite Loaf',
    flavor:
      'Suspiciously well-behaved... Did you curl up for a nap next to the warm 3D printer?',
  };
}

export class HudSystem {
  constructor({ container, events, camera, callbacks = {} }) {
    this.container = container || document.body;
    this.events = events;
    this.camera = camera;
    this.callbacks = callbacks;

    // Score & progression state
    this.score = 0;
    this.displayedScore = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.itemsWrecked = 0;
    this._scoreHasStartedCombo = false;

    // Active level & objective definitions
    this.selectedLevelId = DEFAULT_LEVEL_ID;
    this.currentObjectives = LEVELS[DEFAULT_LEVEL_ID].objectives;

    this.objectiveState = new Map();
    for (const obj of this.currentObjectives) {
      this.objectiveState.set(obj.id, {
        ...obj,
        count: 0,
        completed: false,
      });
    }

    // Auto-collapse checklist on mobile / narrow / landscape-phone viewports so 3D view stays wide open
    const isCompactScreen =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 840 || window.innerHeight <= 540);

    // UI state
    this.selectedStartCat = 'byte';
    this.activeCatId = 'byte';
    this.mode = 'rush';
    this.buddyAIEnabled = true;
    this.soundMuted = false;
    this.musicEnabled = true;
    this.checklistCollapsed = isCompactScreen;
    this.mobileMenuOpen = false;
    this.touchActive = false;
    this.startScreenVisible = true;
    this.gameOverVisible = false;
    this.pauseVisible = false;
    this._pauseAvailable = false;
    this._lastPromptText = '';

    // Active floating 2D popups
    this.popups = [];

    this._buildDom();
    this._bindDomActions();
    this._bindGameEvents();
    this.showStartScreen();
  }

  _renderLevelPickerMarkup() {
    return LEVEL_ORDER.map((id) => {
      const lvl = LEVELS[id];
      const selected = id === this.selectedLevelId;
      return `
        <button type="button" class="bc-level-choice ${selected ? 'is-selected' : ''}" data-level="${id}" role="radio" aria-checked="${selected}">
          <div class="bc-level-top-row">
            <span class="bc-level-name">${escapeHtml(lvl.name)}</span>
          </div>
          <span class="bc-level-desc">${escapeHtml(lvl.pickerDescription || '')}</span>
          <span class="bc-level-best" data-best-for="${id}">${this._bestScoreLabel(id)}</span>
        </button>
      `;
    }).join('');
  }

  _bestScoreLabel(levelId) {
    const best = getBestScore(levelId);
    return best > 0 ? `Best: ${best.toLocaleString()}` : '';
  }

  _refreshBestScoreLabels() {
    this.els.levelPicker?.querySelectorAll('.bc-level-best').forEach((el) => {
      el.textContent = this._bestScoreLabel(el.dataset.bestFor);
    });
  }

  _renderChecklistMarkup(objectivesList) {
    return objectivesList
      .map(
        (obj) => `
        <div class="bc-obj-row" data-obj-id="${escapeHtml(obj.id)}">
          <div class="bc-obj-top">
            <div class="bc-obj-title-wrap">
              <span class="bc-obj-check" aria-hidden="true">✓</span>
              <span class="bc-obj-title">${escapeHtml(obj.title)}</span>
            </div>
            <span class="bc-obj-progress-text">0/${escapeHtml(obj.target)}</span>
          </div>
          <div class="bc-obj-desc">${escapeHtml(obj.description)}</div>
          <div class="bc-obj-bar"><div class="bc-obj-bar-fill"></div></div>
        </div>
      `
      )
      .join('');
  }

  _buildDom() {
    this.root = document.createElement('div');
    this.root.className = 'bc-hud-root is-start-open';

    const checklistRowsHtml = this._renderChecklistMarkup(this.currentObjectives);

    this.root.innerHTML = `
      <!-- Floating 3D -> 2D Score Popups -->
      <div class="bc-popup-layer" id="bc-popup-layer"></div>

      <!-- In-Game HUD Chrome -->
      <div class="bc-ingame-layer">
        <!-- Top-Left: Score + Combo Gauge + Collapsible Chaos Checklist -->
        <aside class="bc-top-left" aria-label="Score and Chaos Objectives">
          <div class="bc-panel bc-score-panel">
            <div class="bc-score-header">
              <span class="bc-score-label">Chaos Score</span>
              <span class="bc-wreck-count" id="hud-wreck-count">0 wrecked</span>
            </div>
            <div class="bc-score-main-row">
              <div class="bc-score-digits" id="hud-score-digits">0</div>
              <div class="bc-combo-badge" id="hud-combo-badge">x1</div>
            </div>
            <div class="bc-combo-meter" title="Combo decay timer">
              <div class="bc-combo-fill" id="hud-combo-fill"></div>
            </div>
          </div>

          <div class="bc-panel bc-checklist-panel bc-interactive ${this.checklistCollapsed ? 'is-collapsed' : ''}" id="hud-checklist-panel">
            <button type="button" class="bc-checklist-toggle" id="btn-toggle-checklist" aria-expanded="${!this.checklistCollapsed}">
              <span id="hud-checklist-heading">Chaos Checklist (0/${this.currentObjectives.length})</span>
              <span class="bc-checklist-chevron" aria-hidden="true">▾</span>
            </button>
            <div class="bc-checklist-body" id="hud-checklist-body">
              ${checklistRowsHtml}
            </div>
          </div>
        </aside>

        <!-- Top-Center: Round Timer / Sandbox Badge -->
        <header class="bc-top-center">
          <div class="bc-timer-row">
            <div class="bc-panel bc-timer-panel" id="hud-timer-panel">
              <span class="bc-timer-caption" id="hud-timer-caption">Rush Timer</span>
              <span class="bc-timer-digits" id="hud-timer-digits">03:00</span>
              <span class="bc-sandbox-badge" id="hud-sandbox-badge" style="display: none;">SANDBOX FREEPLAY</span>
            </div>
            <button type="button" class="bc-tool-btn bc-pause-btn bc-interactive is-hidden" id="btn-pause" title="Pause (Esc / P)" aria-label="Pause">
              <span class="bc-pause-icon" aria-hidden="true"></span>
            </button>
          </div>
        </header>

        <!-- Top-Right: Quick Workshop Toolbar (collapses cleanly behind Options pill on mobile) -->
        <nav class="bc-top-right bc-interactive" id="hud-top-right" aria-label="Game Controls Toolbar">
          <button type="button" class="bc-tool-btn bc-mobile-options-btn" id="btn-mobile-options" aria-expanded="false">
            ⚙ Options
          </button>
          <div class="bc-top-right-items" id="hud-top-right-items">
            <button type="button" class="bc-tool-btn" id="btn-switch-level" title="Cycle to the next level">
              <span id="lbl-switch-level">Level: ${escapeHtml(LEVELS[this.selectedLevelId].shortName)} ⇄</span>
            </button>
            <button type="button" class="bc-tool-btn" id="btn-switch-mode" title="Switch between 3:00 Rush and Endless Sandbox">
              <span id="lbl-switch-mode">Mode: Rush</span>
            </button>
            <button type="button" class="bc-tool-btn" id="btn-reset-room" title="Restore all props in current level">
              Reset Room
            </button>
            <button type="button" class="bc-tool-btn" id="btn-toggle-buddy">
              <span class="bc-state-dot"></span>
              <span id="lbl-buddy-ai">Buddy AI: ON</span>
            </button>
            <button type="button" class="bc-tool-btn" id="btn-toggle-mute">
              <span class="bc-state-dot"></span>
              <span id="lbl-sound">Sound: ON</span>
            </button>
            <button type="button" class="bc-tool-btn" id="btn-toggle-music">
              <span class="bc-state-dot"></span>
              <span id="lbl-music">Music: ON</span>
            </button>
          </div>
        </nav>

        <!-- Bottom-Left: Active Cat Tag-Team Switcher -->
        <section class="bc-bottom-left bc-interactive" aria-label="Cat Tag-Team Switcher">
          <div class="bc-panel bc-tagteam-panel">
            <div class="bc-cat-roster">
              <button type="button" class="bc-cat-pill is-active" data-cat="byte" id="btn-pill-byte">
                <div class="bc-cat-mini-avatar">${getByteSvg()}</div>
                <div class="bc-cat-pill-meta">
                  <span class="bc-cat-pill-name">Byte</span>
                  <span class="bc-cat-pill-status" id="status-cat-byte">ACTIVE</span>
                </div>
              </button>
              <button type="button" class="bc-cat-pill" data-cat="orange" id="btn-pill-orange">
                <div class="bc-cat-mini-avatar">${getOrangeSvg()}</div>
                <div class="bc-cat-pill-meta">
                  <span class="bc-cat-pill-name">Orange</span>
                  <span class="bc-cat-pill-status" id="status-cat-orange">BUDDY</span>
                </div>
              </button>
            </div>
            <div class="bc-tagteam-actions">
              <button type="button" class="bc-mini-action-btn" id="btn-swap-cat">
                <kbd class="bc-kbd">Tab</kbd> Swap Cat
              </button>
              <button type="button" class="bc-mini-action-btn" id="btn-call-buddy">
                <kbd class="bc-kbd">Q</kbd> Call Buddy
              </button>
            </div>
          </div>
        </section>

        <!-- Bottom-Center: Contextual Interaction Prompt + Quick Action Bar -->
        <section class="bc-bottom-center" aria-label="Cat Actions">
          <button type="button" class="bc-interact-prompt bc-interactive is-hidden" id="hud-interact-prompt">
            <kbd class="bc-kbd" id="hud-interact-key">E</kbd>
            <span id="hud-interact-text">Interact</span>
          </button>
          <div class="bc-panel bc-quick-actions bc-interactive">
            <button type="button" class="bc-action-btn" id="btn-act-swipe">
              Swipe <kbd class="bc-kbd" id="kbd-act-swipe">F</kbd>
            </button>
            <button type="button" class="bc-action-btn" id="btn-act-jump">
              Jump <kbd class="bc-kbd" id="kbd-act-jump">Space</kbd>
            </button>
            <button type="button" class="bc-action-btn" id="btn-act-yank">
              Yank <kbd class="bc-kbd" id="kbd-act-yank">E</kbd>
            </button>
            <button type="button" class="bc-action-btn" id="btn-act-meow">
              Meow <kbd class="bc-kbd" id="kbd-act-meow">M</kbd>
            </button>
          </div>
        </section>

        <!-- Bottom-Right: Compact Controls Legend -->
        <aside class="bc-bottom-right" aria-label="Keyboard, Mouse, and Xbox Controller Controls">
          <div class="bc-panel bc-controls-legend" id="hud-controls-legend">
            <span class="bc-legend-item"><kbd class="bc-kbd">WASD</kbd> Move</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Drag / Mouse</kbd> Look</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Space</kbd> Jump</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Shift</kbd> Zoomies</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Click / F</kbd> Swipe</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Right-Click / E</kbd> Yank/Open</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Tab</kbd> Swap Cat</span>
          </div>
        </aside>
      </div>

      <!-- Start / Title Screen Modal -->
      <div class="bc-modal-backdrop" id="modal-start-screen" role="dialog" aria-modal="true" aria-labelledby="start-modal-title">
        <div class="bc-modal-dialog">
          <div>
            <h1 class="bc-title-heading" id="start-modal-title">BYTE &amp; ORANGE: CAT CATASTROPHE</h1>
            <p class="bc-title-subtitle" id="start-modal-subtitle">
              ${escapeHtml(LEVELS[this.selectedLevelId].description)}
            </p>
          </div>

          <div>
            <p class="bc-section-label">Choose Level</p>
            <div class="bc-level-picker-grid" id="hud-level-picker" role="radiogroup" aria-label="Choose Level">
              ${this._renderLevelPickerMarkup()}
            </div>
          </div>

          <div>
            <p class="bc-section-label">Choose Starting Cat (Swap Anytime with Tab or LB/RB)</p>
            <div class="bc-cat-picker-grid" role="radiogroup" aria-label="Choose Starting Cat">
              <button type="button" class="bc-cat-choice is-selected" data-cat="byte" id="select-cat-byte" role="radio" aria-checked="true">
                <div class="bc-cat-portrait">${getByteSvg()}</div>
                <div class="bc-cat-info">
                  <div class="bc-cat-name-row">
                    <span class="bc-cat-name">Byte</span>
                    <span class="bc-cat-selected-tag" id="tag-select-byte">Selected</span>
                  </div>
                  <span class="bc-cat-breed">Russian Blue</span>
                  <span class="bc-cat-perk">High Jump &amp; Speed · Shelf Stalker</span>
                </div>
              </button>

              <button type="button" class="bc-cat-choice" data-cat="orange" id="select-cat-orange" role="radio" aria-checked="false">
                <div class="bc-cat-portrait">${getOrangeSvg()}</div>
                <div class="bc-cat-info">
                  <div class="bc-cat-name-row">
                    <span class="bc-cat-name">Orange</span>
                    <span class="bc-cat-selected-tag" id="tag-select-orange">Pick Me</span>
                  </div>
                  <span class="bc-cat-breed">Orange Tabby</span>
                  <span class="bc-cat-perk">Heavy Knockback Slam · Power Wrecker</span>
                </div>
              </button>
            </div>
          </div>

          <div class="bc-start-options-row">
            <button type="button" class="bc-tool-btn bc-start-toggle-btn" id="btn-start-toggle-buddy" role="switch" aria-checked="true">
              <span class="bc-state-dot"></span>
              <span id="lbl-start-buddy-ai">Buddy AI: ON</span>
              <span class="bc-start-toggle-hint">Partner cat roams &amp; causes chaos automatically</span>
            </button>
          </div>

          <div class="bc-modal-actions">
            <button type="button" class="bc-btn-primary" id="btn-start-rush">
              Start 3:00 Catastrophe Rush <kbd class="bc-kbd" style="margin-left:6px;">A</kbd>
            </button>
            <button type="button" class="bc-btn-secondary" id="btn-start-sandbox">
              Endless Sandbox Mode <kbd class="bc-kbd" style="margin-left:6px;">Y</kbd>
            </button>
          </div>

          <div class="bc-start-footnote">
            <span>Xbox &amp; Gamepad Ready (1P or 2P Couch Co-Op)!</span>
            <span>On Xbox Edge: hold <kbd class="bc-kbd">≡</kbd> Menu → "Use game controls"</span>
          </div>
        </div>
      </div>

      <!-- End-of-Round Chaos Summary Modal -->
      <div class="bc-modal-backdrop is-hidden" id="modal-game-over" role="dialog" aria-modal="true" aria-labelledby="gameover-modal-title">
        <div class="bc-modal-dialog">
          <div>
            <h2 class="bc-title-heading" id="gameover-modal-title"></h2>
            <p class="bc-title-subtitle" id="gameover-modal-subtitle"></p>
          </div>

          <div class="bc-rank-banner">
            <span class="bc-rank-kicker">Official Catastrophe Rank</span>
            <span class="bc-rank-title" id="summary-rank-title">3AM Gremlin Duo</span>
            <span class="bc-rank-flavor" id="summary-rank-flavor">Glorious nocturnal havoc!</span>
          </div>

          <div class="bc-summary-stats">
            <div class="bc-stat-cell">
              <span class="bc-stat-val" id="summary-final-score">0</span>
              <span class="bc-stat-lbl">Final Score</span>
              <span class="bc-stat-best" id="summary-best"></span>
            </div>
            <div class="bc-stat-cell">
              <span class="bc-stat-val" id="summary-max-combo">x1</span>
              <span class="bc-stat-lbl">Highest Combo</span>
            </div>
            <div class="bc-stat-cell">
              <span class="bc-stat-val" id="summary-objectives">0 / ${this.currentObjectives.length}</span>
              <span class="bc-stat-lbl">Objectives</span>
            </div>
            <div class="bc-stat-cell">
              <span class="bc-stat-val" id="summary-items-wrecked">0</span>
              <span class="bc-stat-lbl">Items Wrecked</span>
            </div>
          </div>

          <div class="bc-modal-actions">
            <button type="button" class="bc-btn-primary" id="btn-play-again">
              Wreck It Again!
            </button>
            <button type="button" class="bc-btn-secondary" id="btn-continue-sandbox">
              Keep Playing in Sandbox
            </button>
          </div>
        </div>
      </div>

      <!-- Pause Modal -->
      <div class="bc-modal-backdrop is-hidden" id="modal-pause" role="dialog" aria-modal="true" aria-labelledby="pause-modal-title">
        <div class="bc-modal-dialog bc-pause-dialog">
          <div>
            <h2 class="bc-title-heading" id="pause-modal-title">PAUSED</h2>
            <p class="bc-title-subtitle">The cats are holding very still. The clock is stopped.</p>
          </div>
          <div class="bc-modal-actions">
            <button type="button" class="bc-btn-primary" id="btn-resume">
              Resume <kbd class="bc-kbd" style="margin-left:6px;">A</kbd>
            </button>
            <button type="button" class="bc-btn-secondary" id="btn-pause-restart">
              Start Over
            </button>
          </div>
        </div>
      </div>
    `;

    this.container.appendChild(this.root);

    // Cache frequently updated DOM elements
    this.els = {
      popupLayer: this.root.querySelector('#bc-popup-layer'),
      scoreDigits: this.root.querySelector('#hud-score-digits'),
      wreckCount: this.root.querySelector('#hud-wreck-count'),
      comboBadge: this.root.querySelector('#hud-combo-badge'),
      comboFill: this.root.querySelector('#hud-combo-fill'),
      checklistPanel: this.root.querySelector('#hud-checklist-panel'),
      checklistBody: this.root.querySelector('#hud-checklist-body'),
      btnToggleChecklist: this.root.querySelector('#btn-toggle-checklist'),
      checklistHeading: this.root.querySelector('#hud-checklist-heading'),
      timerCaption: this.root.querySelector('#hud-timer-caption'),
      timerDigits: this.root.querySelector('#hud-timer-digits'),
      sandboxBadge: this.root.querySelector('#hud-sandbox-badge'),
      topRight: this.root.querySelector('#hud-top-right'),
      btnMobileOptions: this.root.querySelector('#btn-mobile-options'),
      btnSwitchLevel: this.root.querySelector('#btn-switch-level'),
      lblSwitchLevel: this.root.querySelector('#lbl-switch-level'),
      btnSwitchMode: this.root.querySelector('#btn-switch-mode'),
      lblSwitchMode: this.root.querySelector('#lbl-switch-mode'),
      btnResetRoom: this.root.querySelector('#btn-reset-room'),
      btnToggleBuddy: this.root.querySelector('#btn-toggle-buddy'),
      lblBuddyAi: this.root.querySelector('#lbl-buddy-ai'),
      btnToggleMute: this.root.querySelector('#btn-toggle-mute'),
      lblSound: this.root.querySelector('#lbl-sound'),
      btnToggleMusic: this.root.querySelector('#btn-toggle-music'),
      lblMusic: this.root.querySelector('#lbl-music'),
      pillByte: this.root.querySelector('#btn-pill-byte'),
      pillOrange: this.root.querySelector('#btn-pill-orange'),
      statusByte: this.root.querySelector('#status-cat-byte'),
      statusOrange: this.root.querySelector('#status-cat-orange'),
      btnSwapCat: this.root.querySelector('#btn-swap-cat'),
      btnCallBuddy: this.root.querySelector('#btn-call-buddy'),
      interactPrompt: this.root.querySelector('#hud-interact-prompt'),
      interactKey: this.root.querySelector('#hud-interact-key'),
      interactText: this.root.querySelector('#hud-interact-text'),
      kbdActSwipe: this.root.querySelector('#kbd-act-swipe'),
      kbdActJump: this.root.querySelector('#kbd-act-jump'),
      kbdActYank: this.root.querySelector('#kbd-act-yank'),
      kbdActMeow: this.root.querySelector('#kbd-act-meow'),
      controlsLegend: this.root.querySelector('#hud-controls-legend'),
      btnActSwipe: this.root.querySelector('#btn-act-swipe'),
      btnActJump: this.root.querySelector('#btn-act-jump'),
      btnActYank: this.root.querySelector('#btn-act-yank'),
      btnActMeow: this.root.querySelector('#btn-act-meow'),
      startModal: this.root.querySelector('#modal-start-screen'),
      startSubtitle: this.root.querySelector('#start-modal-subtitle'),
      levelPicker: this.root.querySelector('#hud-level-picker'),
      gameOverTitle: this.root.querySelector('#gameover-modal-title'),
      gameOverSubtitle: this.root.querySelector('#gameover-modal-subtitle'),
      selectByte: this.root.querySelector('#select-cat-byte'),
      selectOrange: this.root.querySelector('#select-cat-orange'),
      tagSelectByte: this.root.querySelector('#tag-select-byte'),
      tagSelectOrange: this.root.querySelector('#tag-select-orange'),
      btnStartToggleBuddy: this.root.querySelector('#btn-start-toggle-buddy'),
      lblStartBuddyAi: this.root.querySelector('#lbl-start-buddy-ai'),
      btnStartRush: this.root.querySelector('#btn-start-rush'),
      btnStartSandbox: this.root.querySelector('#btn-start-sandbox'),
      gameOverModal: this.root.querySelector('#modal-game-over'),
      summaryRankTitle: this.root.querySelector('#summary-rank-title'),
      summaryRankFlavor: this.root.querySelector('#summary-rank-flavor'),
      summaryFinalScore: this.root.querySelector('#summary-final-score'),
      summaryMaxCombo: this.root.querySelector('#summary-max-combo'),
      summaryObjectives: this.root.querySelector('#summary-objectives'),
      summaryItemsWrecked: this.root.querySelector('#summary-items-wrecked'),
      summaryBest: this.root.querySelector('#summary-best'),
      btnPause: this.root.querySelector('#btn-pause'),
      pauseModal: this.root.querySelector('#modal-pause'),
      btnResume: this.root.querySelector('#btn-resume'),
      btnPauseRestart: this.root.querySelector('#btn-pause-restart'),
      btnPlayAgain: this.root.querySelector('#btn-play-again'),
      btnContinueSandbox: this.root.querySelector('#btn-continue-sandbox'),
      objRows: new Map(),
    };

    this._cacheObjectiveRowRefs();
  }

  _cacheObjectiveRowRefs() {
    this.els.objRows.clear();
    const rowsById = new Map();
    this.root.querySelectorAll('.bc-obj-row').forEach((r) => rowsById.set(r.dataset.objId, r));
    for (const obj of this.currentObjectives) {
      const row = rowsById.get(String(obj.id));
      if (row) {
        this.els.objRows.set(obj.id, {
          row,
          progressText: row.querySelector('.bc-obj-progress-text'),
          barFill: row.querySelector('.bc-obj-bar-fill'),
        });
      }
    }
  }

  setLevel(levelId) {
    const cfg = LEVELS[levelId] || LEVELS[DEFAULT_LEVEL_ID];
    this.selectedLevelId = cfg.id;
    this.currentObjectives = cfg.objectives;

    this.objectiveState.clear();
    for (const obj of this.currentObjectives) {
      this.objectiveState.set(obj.id, {
        ...obj,
        count: 0,
        completed: false,
      });
    }

    if (this.els.checklistBody) {
      this.els.checklistBody.innerHTML = this._renderChecklistMarkup(this.currentObjectives);
      this._cacheObjectiveRowRefs();
      this._updateChecklistHeader();
    }

    this.els.levelPicker?.querySelectorAll('.bc-level-choice').forEach((btn) => {
      const isSelected = btn.dataset.level === cfg.id;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    if (this.els.startSubtitle) {
      this.els.startSubtitle.textContent = cfg.description;
    }
    if (this.els.lblSwitchLevel) {
      this.els.lblSwitchLevel.textContent = `Level: ${cfg.shortName} ⇄`;
    }
  }

  setStartCat(catId) {
    this.selectedStartCat = catId === 'orange' ? 'orange' : 'byte';
    const isByte = this.selectedStartCat === 'byte';
    this.els.selectByte.classList.toggle('is-selected', isByte);
    this.els.selectByte.setAttribute('aria-checked', String(isByte));
    this.els.tagSelectByte.textContent = isByte ? 'Selected' : 'Pick Me';

    this.els.selectOrange.classList.toggle('is-selected', !isByte);
    this.els.selectOrange.setAttribute('aria-checked', String(!isByte));
    this.els.tagSelectOrange.textContent = !isByte ? 'Selected' : 'Pick Me';
  }

  /** Restores toggles and the starting cat saved from an earlier visit. */
  applySavedSettings({ soundMuted, musicEnabled, buddyAIEnabled, startCat } = {}) {
    if (typeof soundMuted === 'boolean') this.soundMuted = soundMuted;
    if (typeof musicEnabled === 'boolean') this.musicEnabled = musicEnabled;
    if (typeof buddyAIEnabled === 'boolean') this.buddyAIEnabled = buddyAIEnabled;
    if (startCat) {
      this.setStartCat(startCat);
      this.activeCatId = this.selectedStartCat;
    }
    this._syncToolbarToggles();
  }

  /** Shows the pause button only while a single-player round or sandbox is running. */
  setPauseAvailable(available) {
    const next = Boolean(available);
    if (next === this._pauseAvailable) return;
    this._pauseAvailable = next;
    this.els.btnPause?.classList.toggle('is-hidden', !next);
  }

  showPause() {
    this.pauseVisible = true;
    this._setOptionsMenuOpen?.(false);
    this.els.pauseModal?.classList.remove('is-hidden');
  }

  hidePause() {
    this.pauseVisible = false;
    this.els.pauseModal?.classList.add('is-hidden');
  }

  _bindDomActions() {
    // Prevent HUD clicks from triggering 3D canvas pointer lock or swipe
    const stopCanvasClick = (ev) => {
      ev.stopPropagation();
    };
    this.root
      .querySelectorAll('.bc-interactive, .bc-modal-backdrop')
      .forEach((el) => {
        el.addEventListener('pointerdown', stopCanvasClick);
        el.addEventListener('mousedown', stopCanvasClick);
      });

    // Start Screen level selection (previews the chosen 3D level live behind modal!)
    const chooseLevel = (levelId) => {
      if (levelId === this.selectedLevelId) return;
      this.setLevel(levelId);
      this.callbacks.onSelectLevel?.(levelId);
    };

    this.els.levelPicker?.querySelectorAll('.bc-level-choice').forEach((btn) => {
      btn.addEventListener('click', () => chooseLevel(btn.dataset.level));
    });

    // Start Screen character selection
    this.els.selectByte.addEventListener('click', () => this.setStartCat('byte'));
    this.els.selectOrange.addEventListener('click', () => this.setStartCat('orange'));

    // Pause
    this.els.btnPause?.addEventListener('click', () => this.callbacks.onPause?.());
    this.els.btnResume?.addEventListener('click', () => this.callbacks.onResume?.());
    this.els.btnPauseRestart?.addEventListener('click', () => this.callbacks.onRestartRound?.());

    // Start Game buttons
    this.els.btnStartRush.addEventListener('click', () => {
      this.mode = 'rush';
      this.activeCatId = this.selectedStartCat;
      this.resetScore();
      this.hideStartScreen();
      this._syncModeUi();
      this._syncActiveCatUi();
      this.callbacks.onStartGame?.('rush', this.selectedStartCat, this.selectedLevelId);
    });

    this.els.btnStartSandbox.addEventListener('click', () => {
      this.mode = 'sandbox';
      this.activeCatId = this.selectedStartCat;
      this.resetScore();
      this.hideStartScreen();
      this._syncModeUi();
      this._syncActiveCatUi();
      this.callbacks.onStartGame?.('sandbox', this.selectedStartCat, this.selectedLevelId);
    });

    // Collapsible Chaos Checklist
    this.els.btnToggleChecklist.addEventListener('click', () => {
      this.checklistCollapsed = !this.checklistCollapsed;
      this.els.checklistPanel.classList.toggle('is-collapsed', this.checklistCollapsed);
      this.els.btnToggleChecklist.setAttribute(
        'aria-expanded',
        String(!this.checklistCollapsed)
      );
    });

    // Collapsible top-right Options drawer (PC & mobile)
    this._setOptionsMenuOpen = (open) => {
      this.mobileMenuOpen = Boolean(open);
      this.els.topRight?.classList.toggle('is-open', this.mobileMenuOpen);
      this.els.btnMobileOptions?.setAttribute('aria-expanded', String(this.mobileMenuOpen));
    };

    this.els.btnMobileOptions?.addEventListener('click', () => {
      this._setOptionsMenuOpen(!this.mobileMenuOpen);
    });

    this._onDocumentPointerDown = (ev) => {
      if (this.mobileMenuOpen && this.els.topRight && !this.els.topRight.contains(ev.target)) {
        this._setOptionsMenuOpen(false);
      }
    };
    this._onDocumentKeyDown = (ev) => {
      if (ev.key === 'Escape' && this.mobileMenuOpen) {
        this._setOptionsMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', this._onDocumentPointerDown);
    document.addEventListener('keydown', this._onDocumentKeyDown);

    // Tapping the contextual prompt pill directly triggers Interact / Yank!
    this.els.interactPrompt?.addEventListener('click', () => {
      if (this.callbacks.onInteract) {
        this.callbacks.onInteract();
      } else {
        this._emitSyntheticKey('KeyE', 'e');
      }
    });

    // Top-right toolbar buttons
    this.els.btnSwitchLevel?.addEventListener('click', () => {
      const idx = LEVEL_ORDER.indexOf(this.selectedLevelId);
      const nextLevel = LEVEL_ORDER[(idx + 1) % LEVEL_ORDER.length];
      this.setLevel(nextLevel);
      this.resetScore();
      this._setOptionsMenuOpen(false);
      this.callbacks.onSwitchLevel?.(nextLevel);
    });

    this.els.btnSwitchMode.addEventListener('click', () => {
      const nextMode = this.mode === 'rush' ? 'sandbox' : 'rush';
      this.mode = nextMode;
      this._syncModeUi();
      this.callbacks.onStartGame?.(nextMode, this.activeCatId, this.selectedLevelId);
    });

    this.els.btnResetRoom.addEventListener('click', () => {
      this.callbacks.onResetRoom?.();
    });

    const toggleBuddyAI = () => {
      const res = this.callbacks.onToggleBuddyAI?.();
      if (typeof res === 'boolean') {
        this.buddyAIEnabled = res;
      } else {
        this.buddyAIEnabled = !this.buddyAIEnabled;
      }
      this._syncToolbarToggles();
    };
    this.els.btnToggleBuddy.addEventListener('click', toggleBuddyAI);
    this.els.btnStartToggleBuddy?.addEventListener('click', toggleBuddyAI);

    this.els.btnToggleMute.addEventListener('click', () => {
      const res = this.callbacks.onToggleMute?.();
      if (typeof res === 'boolean') {
        this.soundMuted = res;
      } else {
        this.soundMuted = !this.soundMuted;
      }
      this._syncToolbarToggles();
    });

    this.els.btnToggleMusic.addEventListener('click', () => {
      const res = this.callbacks.onToggleMusic?.();
      if (typeof res === 'boolean') {
        this.musicEnabled = res;
      } else {
        this.musicEnabled = !this.musicEnabled;
      }
      this._syncToolbarToggles();
    });

    // Bottom-left Tag-Team Switcher
    this.els.pillByte.addEventListener('click', () => {
      this.activeCatId = 'byte';
      this._syncActiveCatUi();
      this.callbacks.onSwitchCat?.('byte');
    });

    this.els.pillOrange.addEventListener('click', () => {
      this.activeCatId = 'orange';
      this._syncActiveCatUi();
      this.callbacks.onSwitchCat?.('orange');
    });

    this.els.btnSwapCat.addEventListener('click', () => {
      const target = this.activeCatId === 'byte' ? 'orange' : 'byte';
      this.activeCatId = target;
      this._syncActiveCatUi();
      this.callbacks.onSwitchCat?.(target);
    });

    this.els.btnCallBuddy.addEventListener('click', () => {
      this.callbacks.onSummonBuddy?.();
    });

    // Bottom-center mouse/touch quick action buttons
    this.els.btnActSwipe.addEventListener('click', () => {
      if (this.callbacks.onSwipe) {
        this.callbacks.onSwipe();
      } else {
        this._emitSyntheticKey('KeyF', 'f');
      }
    });

    this.els.btnActJump.addEventListener('click', () => {
      if (this.callbacks.onJump) {
        this.callbacks.onJump();
      } else {
        this._emitSyntheticKey('Space', ' ');
      }
    });

    this.els.btnActYank.addEventListener('click', () => {
      if (this.callbacks.onInteract) {
        this.callbacks.onInteract();
      } else {
        this._emitSyntheticKey('KeyE', 'e');
      }
    });

    this.els.btnActMeow.addEventListener('click', () => {
      if (this.callbacks.onMeow) {
        this.callbacks.onMeow();
      } else {
        this._emitSyntheticKey('KeyM', 'm');
      }
    });

    // End-of-Round Summary Modal buttons
    this.els.btnPlayAgain.addEventListener('click', () => {
      this.hideGameOver();
      this.mode = 'rush';
      this.resetScore();
      this._syncModeUi();
      this.callbacks.onStartGame?.('rush', this.activeCatId);
    });

    this.els.btnContinueSandbox.addEventListener('click', () => {
      this.hideGameOver();
      this.mode = 'sandbox';
      this._syncModeUi();
      if (this.callbacks.onContinueSandbox) {
        this.callbacks.onContinueSandbox();
      } else {
        this.callbacks.onStartGame?.('sandbox', this.activeCatId, {
          continueCurrentSession: true,
        });
      }
    });
  }

  _emitSyntheticKey(code, key) {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code, key, bubbles: true })
    );
    setTimeout(() => {
      window.dispatchEvent(
        new KeyboardEvent('keyup', { code, key, bubbles: true })
      );
    }, 85);
  }

  _bindGameEvents() {
    if (!this.events) return;

    this._unsubChaosScore = this.events.on('chaos:score', (payload = {}) => {
      this._handleChaosScore(payload);
    });

    this._unsubCatSwitched = this.events.on('cat:switched', (payload = {}) => {
      if (payload.activeCatId) {
        this.activeCatId = payload.activeCatId;
        this._syncActiveCatUi();
      }
    });
  }

  _handleChaosScore(payload = {}) {
    // Ignore background physics settle ticks while still on initial Start Screen
    if (this.startScreenVisible) return;

    const rawPoints = Number.isFinite(payload.points) ? payload.points : 50;
    const label = payload.label || 'Chaos!';
    const category = payload.category || null;
    const worldPos = payload.worldPos || null;

    if (this._scoreHasStartedCombo && this.comboTimer > 0) {
      this.combo = Math.min(MAX_COMBO, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this._scoreHasStartedCombo = true;
    this.comboTimer = COMBO_DECAY_SECONDS;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }

    const awarded = Math.round(rawPoints * this.combo);
    this.score += awarded;
    this.itemsWrecked += 1;

    // Pop animation on score counter
    this.els.scoreDigits.classList.add('is-popping');
    clearTimeout(this._popTimeout);
    this._popTimeout = setTimeout(() => {
      this.els.scoreDigits.classList.remove('is-popping');
    }, 150);

    this.els.wreckCount.textContent = `${this.itemsWrecked} wrecked`;
    this._syncComboUi();

    // Spawn 3D -> 2D projected floating score popup
    const comboSuffix = this.combo > 1 ? ` (x${this.combo})` : '';
    this._spawnFloatingPopup({
      ptsText: `+${awarded}`,
      labelText: `${String(label).toUpperCase()}${comboSuffix}`,
      worldPos,
      isCombo: this.combo >= 2,
      isObjective: false,
    });

    // Update matching Chaos Checklist objectives
    if (category) {
      let newlyCompleted = null;
      for (const [, st] of this.objectiveState) {
        if (st.category === category && !st.completed) {
          st.count = Math.min(st.target, st.count + 1);
          if (st.count >= st.target) {
            st.completed = true;
            newlyCompleted = st;
          }
          this._renderObjectiveRow(st);
        }
      }
      this._updateChecklistHeader();

      if (newlyCompleted) {
        const bonus = 300;
        this.score += bonus;
        this._spawnFloatingPopup({
          ptsText: `+${bonus}`,
          labelText: `CHECKLIST DONE: ${newlyCompleted.title.toUpperCase()}!`,
          worldPos,
          isCombo: false,
          isObjective: true,
          offsetY: -34,
        });
      }
    }
  }

  _renderObjectiveRow(st) {
    const refs = this.els.objRows.get(st.id);
    if (!refs) return;
    refs.progressText.textContent = `${st.count}/${st.target}`;
    const pct = Math.min(100, Math.round((st.count / st.target) * 100));
    refs.barFill.style.width = `${pct}%`;
    refs.row.classList.toggle('is-complete', st.completed);
  }

  _updateChecklistHeader() {
    const completed = this._countCompletedObjectives();
    this.els.checklistHeading.textContent = `Chaos Checklist (${completed}/${this.currentObjectives.length})`;
  }

  _countCompletedObjectives() {
    let n = 0;
    for (const [, st] of this.objectiveState) {
      if (st.completed) n++;
    }
    return n;
  }

  _spawnFloatingPopup({
    ptsText,
    labelText,
    worldPos,
    isCombo = false,
    isObjective = false,
    offsetY = 0,
  }) {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;

    let screenX = vw * 0.5 + (Math.random() - 0.5) * 80;
    let screenY = vh * 0.44 + offsetY;

    if (worldPos && this.camera) {
      _projVec.set(
        Number.isFinite(worldPos.x) ? worldPos.x : 0,
        (Number.isFinite(worldPos.y) ? worldPos.y : 0.4) + 0.28,
        Number.isFinite(worldPos.z) ? worldPos.z : 0
      );
      _projVec.project(this.camera);

      if (_projVec.z > 1) {
        _projVec.x = -_projVec.x;
        _projVec.y = -_projVec.y;
      }

      screenX = (_projVec.x * 0.5 + 0.5) * vw;
      screenY = (-_projVec.y * 0.5 + 0.5) * vh + offsetY;
    }

    // Clamp safely within viewport margins so popups never clip off-screen
    const padX = Math.min(150, vw * 0.18);
    const padY = 82;
    screenX = Math.max(padX, Math.min(vw - padX, screenX));
    screenY = Math.max(padY, Math.min(vh - 115, screenY));

    const el = document.createElement('div');
    el.className = `bc-chaos-popup${isCombo ? ' is-combo' : ''}${
      isObjective ? ' is-objective' : ''
    }`;
    el.innerHTML = `<span class="bc-popup-pts">${escapeHtml(ptsText)}</span><span>${escapeHtml(labelText)}</span>`;
    el.style.left = `${screenX}px`;
    el.style.top = `${screenY}px`;

    this.els.popupLayer.appendChild(el);
    this.popups.push({
      el,
      x: screenX,
      y: screenY,
      age: 0,
      life: isObjective ? 1.75 : 1.32,
    });
  }

  _syncComboUi() {
    this.els.comboBadge.textContent = `x${this.combo}`;
    this.els.comboBadge.classList.toggle('is-hot', this.combo >= 2 && this.combo < MAX_COMBO);
    this.els.comboBadge.classList.toggle('is-max', this.combo >= MAX_COMBO);

    const ratio =
      this.comboTimer > 0
        ? Math.max(0, Math.min(1, this.comboTimer / COMBO_DECAY_SECONDS))
        : 0;
    this.els.comboFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    this.els.comboFill.classList.toggle('is-high', this.combo >= 4);
  }

  _syncModeUi(timeRemaining) {
    const isSandbox = this.mode === 'sandbox';
    this.els.timerCaption.style.display = isSandbox ? 'none' : '';
    this.els.timerDigits.style.display = isSandbox ? 'none' : '';
    this.els.sandboxBadge.style.display = isSandbox ? '' : 'none';

    this.els.lblSwitchMode.textContent = isSandbox
      ? 'Switch Mode: Rush'
      : 'Switch Mode: Sandbox';

    if (!isSandbox && timeRemaining !== undefined) {
      this.els.timerDigits.textContent = formatClock(timeRemaining);
      this.els.timerDigits.classList.toggle(
        'is-urgent',
        timeRemaining > 0 && timeRemaining <= 20
      );
    }
  }

  _syncActiveCatUi() {
    const isByte = this.activeCatId === 'byte';
    if (this.coopActive) {
      this.els.pillByte.classList.add('is-active');
      this.els.pillOrange.classList.add('is-active');
      this.els.statusByte.textContent = isByte ? 'PLAYER 1' : 'PLAYER 2';
      this.els.statusOrange.textContent = !isByte ? 'PLAYER 1' : 'PLAYER 2';
      return;
    }
    this.els.pillByte.classList.toggle('is-active', isByte);
    this.els.pillOrange.classList.toggle('is-active', !isByte);
    this.els.statusByte.textContent = isByte
      ? 'ACTIVE'
      : this.buddyAIEnabled
      ? 'BUDDY AI'
      : 'RESTING';
    this.els.statusOrange.textContent = !isByte
      ? 'ACTIVE'
      : this.buddyAIEnabled
      ? 'BUDDY AI'
      : 'RESTING';
  }

  _syncGamepadUi(gamepadActive, coopActive) {
    if (
      gamepadActive === this._lastGamepadActive &&
      coopActive === this._lastCoopActive
    ) {
      return;
    }
    this._lastGamepadActive = gamepadActive;
    this._lastCoopActive = coopActive;
    this.coopActive = Boolean(coopActive);
    this._syncActiveCatUi();

    if (this.els.interactKey) {
      this.els.interactKey.textContent = gamepadActive ? 'B / E' : 'E';
    }
    if (this.els.kbdActSwipe) {
      this.els.kbdActSwipe.textContent = gamepadActive ? 'X / RT' : 'F';
    }
    if (this.els.kbdActJump) {
      this.els.kbdActJump.textContent = gamepadActive ? 'A' : 'Space';
    }
    if (this.els.kbdActYank) {
      this.els.kbdActYank.textContent = gamepadActive ? 'B / Y' : 'E';
    }
    if (this.els.kbdActMeow) {
      this.els.kbdActMeow.textContent = gamepadActive ? 'D-Down' : 'M';
    }
    if (this.els.controlsLegend) {
      this.els.controlsLegend.innerHTML = gamepadActive
        ? `
            <span class="bc-legend-item"><kbd class="bc-kbd">${coopActive ? '🎮 2P Co-Op' : '🎮 Pad'}</kbd> Active</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">L-Stick</kbd> Move</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">R-Stick</kbd> Look</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">A</kbd> Jump</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">LT</kbd> Zoomies</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">X / RT</kbd> Swipe</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">B / Y</kbd> Yank/Open</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">LB / RB</kbd> ${coopActive ? 'Meow' : 'Swap Cat'}</span>
          `
        : `
            <span class="bc-legend-item"><kbd class="bc-kbd">WASD</kbd> Move</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Drag / Mouse</kbd> Look</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Space</kbd> Jump</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Shift</kbd> Zoomies</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Click / F</kbd> Swipe</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Right-Click / E</kbd> Yank/Open</span>
            <span class="bc-legend-item"><kbd class="bc-kbd">Tab</kbd> Swap Cat</span>
          `;
    }
  }

  handleGamepadMenuAction(action) {
    if (!action) return;
    switch (action) {
      case 'select_byte':
        this.els.selectByte?.click();
        break;
      case 'select_orange':
        this.els.selectOrange?.click();
        break;
      case 'start_rush':
        this.els.btnStartRush?.click();
        break;
      case 'start_sandbox':
        this.els.btnStartSandbox?.click();
        break;
      case 'play_again':
        this.els.btnPlayAgain?.click();
        break;
      case 'continue_sandbox':
        this.els.btnContinueSandbox?.click();
        break;
      case 'resume':
        this.els.btnResume?.click();
        break;
      default:
        break;
    }
  }

  _syncToolbarToggles() {
    const buddyText = `Buddy AI: ${this.buddyAIEnabled ? 'ON' : 'OFF'}`;
    this.els.lblBuddyAi.textContent = buddyText;
    this.els.btnToggleBuddy.classList.toggle('is-off', !this.buddyAIEnabled);
    if (this.els.lblStartBuddyAi) {
      this.els.lblStartBuddyAi.textContent = buddyText;
    }
    if (this.els.btnStartToggleBuddy) {
      this.els.btnStartToggleBuddy.classList.toggle('is-off', !this.buddyAIEnabled);
      this.els.btnStartToggleBuddy.setAttribute('aria-checked', String(this.buddyAIEnabled));
    }

    const soundOn = !this.soundMuted;
    this.els.lblSound.textContent = `Sound: ${soundOn ? 'ON' : 'OFF'}`;
    this.els.btnToggleMute.classList.toggle('is-off', !soundOn);

    this.els.lblMusic.textContent = `Music: ${this.musicEnabled ? 'ON' : 'OFF'}`;
    this.els.btnToggleMusic.classList.toggle('is-off', !this.musicEnabled);

    this._syncActiveCatUi();
  }

  updatePrompt(interactable) {
    if (!interactable) {
      if (this._lastPromptText !== '') {
        this._lastPromptText = '';
        this.els.interactPrompt.classList.add('is-hidden');
      }
      return;
    }

    const rawPrompt =
      typeof interactable === 'string'
        ? interactable
        : interactable.prompt || 'Interact';
    const cleaned = rawPrompt.replace(/^\[E\]\s*/i, '').trim();

    if (cleaned !== this._lastPromptText) {
      this._lastPromptText = cleaned;
      this.els.interactText.textContent = cleaned;
      this.els.interactPrompt.classList.remove('is-hidden');
    }
  }

  setTouchMode(isTouch) {
    const next = Boolean(isTouch);
    if (this.touchActive === next) return;
    this.touchActive = next;
    this.root.classList.toggle('is-touch-mode', next);
    if (this.els.interactKey) {
      this.els.interactKey.textContent = next
        ? 'TAP'
        : this._lastGamepadActive
          ? 'B / E'
          : 'E';
    }
  }

  update(
    dt = 0.016,
    {
      timeRemaining,
      mode,
      activeCatId,
      nearbyInteractable = null,
      buddyAIEnabled,
      gamepadActive = false,
      coopActive = false,
      touchActive = false,
    } = {}
  ) {
    const step = Math.min(Math.max(dt, 0.001), 0.1);
    if (touchActive && !this.touchActive) {
      this.setTouchMode(true);
    }
    this._syncGamepadUi(Boolean(gamepadActive), Boolean(coopActive));

    // Smooth rolling score digits
    if (this.displayedScore < this.score) {
      const diff = this.score - this.displayedScore;
      const inc = Math.max(1, Math.ceil(diff * Math.min(1, step * 14)));
      this.displayedScore = Math.min(this.score, this.displayedScore + inc);
      this.els.scoreDigits.textContent = this.displayedScore.toLocaleString();
    } else if (this.displayedScore > this.score) {
      this.displayedScore = this.score;
      this.els.scoreDigits.textContent = this.displayedScore.toLocaleString();
    }

    // Combo decay timer (~6.5s)
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - step);
      if (this.comboTimer === 0) {
        this.combo = 1;
        this._scoreHasStartedCombo = false;
      }
      this._syncComboUi();
    }

    // Sync external state
    if (mode && mode !== this.mode) {
      this.mode = mode;
    }
    this._syncModeUi(timeRemaining);

    if (typeof buddyAIEnabled === 'boolean' && buddyAIEnabled !== this.buddyAIEnabled) {
      this.buddyAIEnabled = buddyAIEnabled;
      this._syncToolbarToggles();
    }

    if (activeCatId && activeCatId !== this.activeCatId) {
      this.activeCatId = activeCatId;
      this._syncActiveCatUi();
    }

    this.updatePrompt(nearbyInteractable);

    // Animate rising 2D chaos popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += step;
      if (p.age >= p.life) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      const risePx = (1 - Math.pow(1 - t, 2)) * 58;
      const scale = t < 0.14 ? 0.82 + (t / 0.14) * 0.24 : 1.06 - t * 0.08;
      const opacity = t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38;

      p.el.style.transform = `translate(-50%, calc(-50% - ${risePx.toFixed(1)}px)) scale(${scale.toFixed(3)})`;
      p.el.style.opacity = Math.max(0, opacity).toFixed(3);
    }
  }

  getScoreState() {
    const completedObjectives = this._countCompletedObjectives();
    return {
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      itemsWrecked: this.itemsWrecked,
      completedObjectives,
    };
  }

  resetScore() {
    this.score = 0;
    this.displayedScore = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.itemsWrecked = 0;
    this._scoreHasStartedCombo = false;

    this.els.scoreDigits.textContent = '0';
    this.els.wreckCount.textContent = '0 wrecked';
    this._syncComboUi();

    for (const [, st] of this.objectiveState) {
      st.count = 0;
      st.completed = false;
      this._renderObjectiveRow(st);
    }
    this._updateChecklistHeader();

    for (const p of this.popups) {
      p.el.remove();
    }
    this.popups.length = 0;
  }

  showStartScreen() {
    this.startScreenVisible = true;
    this.gameOverVisible = false;
    this.root.classList.add('is-start-open');
    this.els.startModal.classList.remove('is-hidden');
    this.els.gameOverModal.classList.add('is-hidden');
  }

  hideStartScreen() {
    this.startScreenVisible = false;
    this.root.classList.remove('is-start-open');
    this.els.startModal.classList.add('is-hidden');
  }

  showGameOver() {
    this.gameOverVisible = true;
    const { score, maxCombo, itemsWrecked, completedObjectives } =
      this.getScoreState();
    const { rank, flavor } = computeCatastropheRank(score, completedObjectives);

    const levelCfg = LEVELS[this.selectedLevelId] || LEVELS[DEFAULT_LEVEL_ID];
    this.els.gameOverTitle.textContent = levelCfg.gameOverTitle || "TIME'S UP!";
    this.els.gameOverSubtitle.textContent =
      levelCfg.gameOverSubtitle || 'Here is the official damage report:';
    this.els.summaryRankTitle.textContent = rank;
    this.els.summaryRankFlavor.textContent = flavor;
    this.els.summaryFinalScore.textContent = score.toLocaleString();
    this.els.summaryMaxCombo.textContent = `x${maxCombo}`;
    this.els.summaryObjectives.textContent = `${completedObjectives} / ${this.currentObjectives.length}`;
    this.els.summaryItemsWrecked.textContent = itemsWrecked.toLocaleString();

    const { previousBest, isNewBest } = recordRoundScore(levelCfg.id, score);
    if (this.els.summaryBest) {
      this.els.summaryBest.classList.toggle('is-new-best', isNewBest);
      if (isNewBest) {
        this.els.summaryBest.textContent = 'New best!';
      } else {
        this.els.summaryBest.textContent = previousBest > 0 ? `Best: ${previousBest.toLocaleString()}` : '';
      }
    }
    this._refreshBestScoreLabels();

    this.els.gameOverModal.classList.remove('is-hidden');
  }

  hideGameOver() {
    this.gameOverVisible = false;
    this.els.gameOverModal.classList.add('is-hidden');
  }

  dispose() {
    clearTimeout(this._popTimeout);
    if (this._onDocumentPointerDown) {
      document.removeEventListener('pointerdown', this._onDocumentPointerDown);
      this._onDocumentPointerDown = null;
    }
    if (this._onDocumentKeyDown) {
      document.removeEventListener('keydown', this._onDocumentKeyDown);
      this._onDocumentKeyDown = null;
    }
    this._unsubChaosScore?.();
    this._unsubCatSwitched?.();
    this._unsubChaosScore = null;
    this._unsubCatSwitched = null;

    for (const p of this.popups) {
      p.el.remove();
    }
    this.popups.length = 0;

    if (this.els?.objRows) {
      this.els.objRows.clear();
    }
    if (this.root) {
      this.root.remove();
      this.root = null;
    }
  }
}
