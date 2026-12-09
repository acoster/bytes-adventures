import { CAT_SPECS } from '../core/constants.js';
import byteMeow1Url from './samples/byte-meow-1.mp3';
import byteMeow2Url from './samples/byte-meow-2.mp3';
import byteMeow3Url from './samples/byte-meow-3.mp3';
import orangeMeow1Url from './samples/orange-meow-1.mp3';
import orangeMeow2Url from './samples/orange-meow-2.mp3';
import orangeMeow3Url from './samples/orange-meow-3.mp3';

// Real recorded cat meow samples (CC0 / CC BY 4.0 — see src/audio/samples/ATTRIBUTION.md)
// Each entry pairs a bundled MP3 URL with natural pitch-rate bounds tailored to Byte vs Orange.
const MEOW_SAMPLES = {
  byte: [
    { url: byteMeow1Url, rateMin: 0.98, rateMax: 1.05, gain: 0.62 },
    { url: byteMeow2Url, rateMin: 1.05, rateMax: 1.13, gain: 0.56 },
    { url: byteMeow3Url, rateMin: 1.04, rateMax: 1.12, gain: 0.56 },
  ],
  orange: [
    { url: orangeMeow1Url, rateMin: 0.96, rateMax: 1.03, gain: 0.60 },
    { url: orangeMeow2Url, rateMin: 0.85, rateMax: 0.92, gain: 0.58 },
    { url: orangeMeow3Url, rateMin: 0.84, rateMax: 0.91, gain: 0.58 },
  ],
};

function decodeDataUrlToArrayBuffer(url) {
  const comma = url.indexOf(',');
  const base64 = comma >= 0 ? url.slice(comma + 1) : url;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function loadAudioArrayBuffer(url) {
  if (typeof url === 'string' && url.startsWith('data:')) {
    return decodeDataUrlToArrayBuffer(url);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Audio fetch failed (${res.status})`);
  return res.arrayBuffer();
}

// Sneaky pizzicato upright-bass walking groove (MIDI notes, null = rest)
// D2=38, F2=41, G2=43, Ab2=44, A2=45, Bb2=46, C3=48, D3=50
const SNEAKY_BASS_PATTERN = [
  { midi: 38, dur: 0.22, vel: 0.85 }, // D2
  { midi: null },
  { midi: 41, dur: 0.16, vel: 0.65 }, // F2
  { midi: 43, dur: 0.18, vel: 0.72 }, // G2
  { midi: 44, dur: 0.14, vel: 0.68 }, // Ab2 (bluesy chromatic sneak)
  { midi: 45, dur: 0.24, vel: 0.85 }, // A2
  { midi: null },
  { midi: 48, dur: 0.15, vel: 0.60 }, // C3
  { midi: 50, dur: 0.20, vel: 0.78 }, // D3
  { midi: null },
  { midi: 48, dur: 0.16, vel: 0.65 }, // C3
  { midi: 45, dur: 0.18, vel: 0.72 }, // A2
  { midi: 43, dur: 0.16, vel: 0.68 }, // G2
  { midi: 41, dur: 0.20, vel: 0.74 }, // F2
  { midi: null },
  { midi: 36, dur: 0.15, vel: 0.62 }, // C2 pickup into D2
];

// Joyful pentatonic/Lydian scale frequencies for score marimba ticks
const SCORE_SCALE_HZ = [
  523.25, // C5 (x1)
  587.33, // D5 (x2)
  659.25, // E5 (x3)
  739.99, // F#5 (x4)
  783.99, // G5 (x5)
  880.00, // A5 (x6)
  987.77, // B5 (x7)
  1046.50, // C6 (x8)
];

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class SoundEngine {
  constructor({ events } = {}) {
    this.events = events;
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.musicEnabled = true;

    this._comboCount = 1;
    this._lastScoreWallTime = 0;
    this._lastImpactWallTime = 0;
    this._lastZoomiesWallTime = 0;

    this._musicTimer = null;
    this._stepIndex = 0;
    this._nextNoteTime = 0;

    this._meowBuffers = { byte: [], orange: [] };
    this._lastMeowIdx = { byte: -1, orange: -1 };
    this._meowLoading = false;

    this._bindUnlockGesture();
    this._bindEvents();
  }

  _bindUnlockGesture() {
    if (typeof window === 'undefined') return;
    const handler = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', handler, { passive: true });
    window.addEventListener('touchstart', handler, { passive: true });
    window.addEventListener('touchend', handler, { passive: true });
    window.addEventListener('keydown', handler, { passive: true });
    this._unlockHandler = handler;
  }

  _ensureContext() {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0.0 : 0.85;

      // Subtle dynamics compressor so multi-prop avalanches never clip
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = 0.92;

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.22 : 0.0;

      this.sfxGain.connect(compressor);
      this.musicGain.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      this._buildNoiseBuffer(ctx);
      this._loadMeowBuffers(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  _loadMeowBuffers(ctx) {
    if (this._meowLoading) return;
    this._meowLoading = true;

    for (const [catId, specs] of Object.entries(MEOW_SAMPLES)) {
      specs.forEach((spec) => {
        loadAudioArrayBuffer(spec.url)
          .then((arrayBuf) => ctx.decodeAudioData(arrayBuf))
          .then((audioBuf) => {
            this._meowBuffers[catId].push({ buffer: audioBuf, spec });
          })
          .catch(() => {
            // Fall back to synthesized meow if any sample fails to load or decode
          });
      });
    }
  }

  _buildNoiseBuffer(ctx) {
    const length = Math.floor(ctx.sampleRate * 1.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  unlock() {
    try {
      const ctx = this._ensureContext();
      if (!ctx) return false;
      if (!this._paused && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
        ctx.resume().catch(() => {});
        // iOS Safari silent 1-sample buffer unlock
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      }
      if (this.musicEnabled && !this._musicTimer) {
        this._startMusicScheduler();
      }
      return true;
    } catch {
      return false;
    }
  }

  /** Freezes all sound (music included) while the game is paused. */
  setPaused(bool) {
    this._paused = Boolean(bool);
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (this._paused && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      } else if (!this._paused && ctx.state !== 'running' && ctx.state !== 'closed') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore audio context errors
    }
  }

  /** Sets the saved music preference. Before the first tap it only records it. */
  setMusicEnabled(bool) {
    const next = Boolean(bool);
    if (!this.ctx) {
      this.musicEnabled = next;
    } else if (next !== this.musicEnabled) {
      this.toggleMusic();
    }
    return this.musicEnabled;
  }

  setMuted(bool) {
    this.muted = Boolean(bool);
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : 0.85, now, 0.025);
      } catch {
        // Ignore audio scheduling errors
      }
    }
    return this.muted;
  }

  toggleMute() {
    this.unlock();
    return this.setMuted(!this.muted);
  }

  toggleMusic() {
    this.unlock();
    this.musicEnabled = !this.musicEnabled;
    if (this.ctx && this.musicGain) {
      try {
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(
          this.musicEnabled ? 0.22 : 0.0,
          now,
          0.04
        );
      } catch {
        // Ignore
      }
    }
    if (this.musicEnabled && this.ctx && !this._musicTimer) {
      this._startMusicScheduler();
    }
    return this.musicEnabled;
  }

  _canPlay() {
    if (this.muted) return false;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return false;
    return true;
  }

  _bindEvents() {
    if (!this.events) return;

    this.events.on('cat:action', (payload = {}) => {
      const { catId = 'byte', action } = payload;
      if (action === 'meow') {
        this._playMeow(catId);
      } else if (action === 'swipe') {
        this._playSwipe(catId);
      } else if (action === 'jump') {
        this._playJump(catId);
      } else if (action === 'yank') {
        this._playYank();
      } else if (action === 'zoomies') {
        this._playZoomies();
      }
    });

    this.events.on('cable:unplugged', () => {
      this._playCableUnplugged();
    });

    this.events.on('impact:sound', (payload = {}) => {
      const { material = 'plastic', intensity = 0.5 } = payload;
      this._playImpact(material, intensity);
    });

    this.events.on('chaos:score', (payload = {}) => {
      this._playChaosScore(payload);
    });

    this.events.on('drawer:toggled', () => {
      this._playDrawerSlide();
    });

    this.events.on('cat:switched', (payload = {}) => {
      this._playSwitchChirp(payload.activeCatId);
    });
  }

  /**
   * Real recorded cat meow sample playback:
   * - 'byte': sleek higher Russian Blue chirp/meow variations
   * - 'orange': rounder deeper Orange Tabby meow variations
   * Falls back to synthesized meow if samples are still decoding.
   */
  _playMeow(catId = 'byte') {
    if (!this._canPlay()) return;
    const key = catId === 'orange' ? 'orange' : 'byte';
    const pool = this._meowBuffers[key];

    if (pool && pool.length > 0) {
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;

        let idx = Math.floor(Math.random() * pool.length);
        if (pool.length > 1 && idx === this._lastMeowIdx[key]) {
          idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
        }
        this._lastMeowIdx[key] = idx;

        const { buffer, spec } = pool[idx];
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value =
          spec.rateMin + Math.random() * (spec.rateMax - spec.rateMin);

        const gain = ctx.createGain();
        gain.gain.value = spec.gain ?? 0.58;

        src.connect(gain);
        gain.connect(this.sfxGain);
        src.start(now);
        return;
      } catch {
        // Fall through to synth fallback
      }
    }

    this._playSynthMeow(catId);
  }

  /**
   * Fallback multi-formant frequency-swept meow used only if sample decoding hasn't finished yet.
   */
  _playSynthMeow(catId = 'byte') {
    if (!this._canPlay()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const isOrange = catId === 'orange';
      const baseHz =
        (isOrange ? CAT_SPECS.orange?.meowBaseHz || 420 : CAT_SPECS.byte?.meowBaseHz || 620) *
        (0.95 + Math.random() * 0.1);
      const dur = isOrange ? 0.48 : 0.34;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';

      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';

      // Pitch contour: rising attack into vowel peak, falling "ow" tail
      osc.frequency.setValueAtTime(baseHz * 0.84, now);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 1.24, now + dur * 0.32);
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.78, now + dur);

      subOsc.frequency.setValueAtTime(baseHz * 0.84, now);
      subOsc.frequency.exponentialRampToValueAtTime(baseHz * 1.24, now + dur * 0.32);
      subOsc.frequency.exponentialRampToValueAtTime(baseHz * 0.78, now + dur);

      // Vibrato / purr-trill LFO (stronger rolling "mrrr-" on Orange)
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(isOrange ? 24 : 7.5, now);
      if (isOrange) {
        lfo.frequency.exponentialRampToValueAtTime(6.2, now + dur * 0.45);
      }
      lfoGain.gain.setValueAtTime(isOrange ? 18 : 6, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfoGain.connect(subOsc.frequency);

      // Dual formant filters shaping "m - ee - a - ow"
      const formant1 = ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.Q.value = 3.8;
      formant1.frequency.setValueAtTime(isOrange ? 520 : 680, now);
      formant1.frequency.exponentialRampToValueAtTime(isOrange ? 980 : 1280, now + dur * 0.36);
      formant1.frequency.exponentialRampToValueAtTime(isOrange ? 580 : 740, now + dur);

      const formant2 = ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.Q.value = 4.5;
      formant2.frequency.setValueAtTime(isOrange ? 1350 : 1750, now);
      formant2.frequency.exponentialRampToValueAtTime(isOrange ? 2050 : 2550, now + dur * 0.35);
      formant2.frequency.exponentialRampToValueAtTime(isOrange ? 1250 : 1600, now + dur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28, now + 0.035);
      env.gain.setValueAtTime(0.26, now + dur * 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const mix = ctx.createGain();
      mix.gain.value = 0.55;

      osc.connect(mix);
      subOsc.connect(mix);
      mix.connect(formant1);
      mix.connect(formant2);
      formant1.connect(env);
      formant2.connect(env);
      env.connect(this.sfxGain);

      osc.start(now);
      subOsc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      subOsc.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
    } catch {
      // Never throw if audio fails
    }
  }

  /**
   * Airy paw whoosh + soft padded thwack
   */
  _playSwipe(catId = 'byte') {
    if (!this._canPlay()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const heavy = catId === 'orange';

      // 1. Airy paw whoosh (filtered noise sweep)
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 1.8;
        filter.frequency.setValueAtTime(heavy ? 1150 : 1550, now);
        filter.frequency.exponentialRampToValueAtTime(heavy ? 320 : 460, now + 0.13);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.001, now);
        nGain.gain.linearRampToValueAtTime(0.22, now + 0.025);
        nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.sfxGain);

        noise.start(now);
        noise.stop(now + 0.15);
      }

      // 2. Soft paw-pad thwack
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(heavy ? 175 : 225, now + 0.015);
      osc.frequency.exponentialRampToValueAtTime(heavy ? 58 : 78, now + 0.095);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(heavy ? 0.25 : 0.19, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + 0.01);
      osc.stop(now + 0.11);
    } catch {
      // Ignore
    }
  }

  /**
   * Subtle springy hop / trill
   */
  _playJump(catId = 'byte') {
    if (!this._canPlay()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const startHz = catId === 'orange' ? 210 : 265;
      const endHz = catId === 'orange' ? 430 : 545;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.13);

      const trill = ctx.createOscillator();
      trill.type = 'triangle';
      trill.frequency.setValueAtTime(startHz * 1.5, now + 0.03);
      trill.frequency.exponentialRampToValueAtTime(endHz * 1.5, now + 0.14);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);

      const trillGain = ctx.createGain();
      trillGain.gain.value = 0.35;

      osc.connect(gain);
      trill.connect(trillGain);
      trillGain.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(now);
      trill.start(now + 0.03);
      osc.stop(now + 0.16);
      trill.stop(now + 0.16);
    } catch {
      // Ignore
    }
  }

  /**
   * Soft paw scamper on zoomies (throttled)
   */
  _playZoomies() {
    if (!this._canPlay() || !this.noiseBuffer) return;
    const wallNow = performance.now();
    if (wallNow - this._lastZoomiesWallTime < 220) return;
    this._lastZoomiesWallTime = wallNow;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.055;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 650 + i * 180;
        bp.Q.value = 2.5;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.045);

        src.connect(bp);
        bp.connect(g);
        g.connect(this.sfxGain);
        src.start(t0);
        src.stop(t0 + 0.05);
      }
    } catch {
      // Ignore
    }
  }

  /**
   * Teeth tug + snappy pop!
   */
  _playYank() {
    if (!this._canPlay()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 1. Gritty rubber/teeth tug
      const tugOsc = ctx.createOscillator();
      tugOsc.type = 'sawtooth';
      tugOsc.frequency.setValueAtTime(145, now);
      tugOsc.frequency.linearRampToValueAtTime(92, now + 0.065);

      const tugFilter = ctx.createBiquadFilter();
      tugFilter.type = 'lowpass';
      tugFilter.frequency.value = 520;

      const tugGain = ctx.createGain();
      tugGain.gain.setValueAtTime(0.16, now);
      tugGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      tugOsc.connect(tugFilter);
      tugFilter.connect(tugGain);
      tugGain.connect(this.sfxGain);
      tugOsc.start(now);
      tugOsc.stop(now + 0.075);

      // 2. Crisp suction POP!
      const popStart = now + 0.065;
      const popOsc = ctx.createOscillator();
      popOsc.type = 'sine';
      popOsc.frequency.setValueAtTime(210, popStart);
      popOsc.frequency.exponentialRampToValueAtTime(670, popStart + 0.055);

      const popGain = ctx.createGain();
      popGain.gain.setValueAtTime(0.001, popStart);
      popGain.gain.linearRampToValueAtTime(0.24, popStart + 0.008);
      popGain.gain.exponentialRampToValueAtTime(0.001, popStart + 0.075);

      popOsc.connect(popGain);
      popGain.connect(this.sfxGain);
      popOsc.start(popStart);
      popOsc.stop(popStart + 0.08);
    } catch {
      // Ignore
    }
  }

  /**
   * 'cable:unplugged': snappy rubber plug POP + crisp electric BZZT spark crackle
   * + descending power-down synth whine!
   */
  _playCableUnplugged() {
    if (!this._canPlay()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 1. Snappy rubber plug POP
      const pop = ctx.createOscillator();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(185, now);
      pop.frequency.exponentialRampToValueAtTime(760, now + 0.05);

      const popGain = ctx.createGain();
      popGain.gain.setValueAtTime(0.32, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      pop.connect(popGain);
      popGain.connect(this.sfxGain);
      pop.start(now);
      pop.stop(now + 0.08);

      // 2. Crisp electric BZZT spark crackle
      if (this.noiseBuffer) {
        for (let b = 0; b < 3; b++) {
          const t0 = now + 0.03 + b * 0.038;
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;

          const hp = ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.value = 2600 + b * 650;
          hp.Q.value = 3.2;

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.24, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.032);

          src.connect(hp);
          hp.connect(g);
          g.connect(this.sfxGain);
          src.start(t0);
          src.stop(t0 + 0.035);
        }
      }

      // 60Hz/120Hz arc buzz bite
      const buzz = ctx.createOscillator();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueAtTime(120, now + 0.03);
      const buzzGain = ctx.createGain();
      buzzGain.gain.setValueAtTime(0.14, now + 0.03);
      buzzGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      buzz.connect(buzzGain);
      buzzGain.connect(this.sfxGain);
      buzz.start(now + 0.03);
      buzz.stop(now + 0.16);

      // 3. Descending power-down synth whine
      const whineStart = now + 0.08;
      const whine = ctx.createOscillator();
      whine.type = 'sawtooth';
      whine.frequency.setValueAtTime(920, whineStart);
      whine.frequency.exponentialRampToValueAtTime(72, whineStart + 0.56);

      const whineFilter = ctx.createBiquadFilter();
      whineFilter.type = 'lowpass';
      whineFilter.frequency.setValueAtTime(2400, whineStart);
      whineFilter.frequency.exponentialRampToValueAtTime(180, whineStart + 0.56);

      const whineGain = ctx.createGain();
      whineGain.gain.setValueAtTime(0.18, whineStart);
      whineGain.gain.exponentialRampToValueAtTime(0.0008, whineStart + 0.58);

      whine.connect(whineFilter);
      whineFilter.connect(whineGain);
      whineGain.connect(this.sfxGain);
      whine.start(whineStart);
      whine.stop(whineStart + 0.6);
    } catch {
      // Ignore
    }
  }

  /**
   * 'impact:sound' { material, intensity }
   */
  _playImpact(material = 'plastic', rawIntensity = 0.5) {
    if (!this._canPlay()) return;
    const wallNow = performance.now();
    if (wallNow - this._lastImpactWallTime < 22) return;
    this._lastImpactWallTime = wallNow;

    const intensity = Math.max(0.12, Math.min(1.0, rawIntensity));
    const jitter = 0.92 + Math.random() * 0.16;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      if (material === 'ceramic' || material === 'glass') {
        // High crystalline resonant clink + shatter noise burst on hard impacts
        const freqs =
          material === 'glass'
            ? [2480, 3560, 5120]
            : [1890, 2760, 4120];

        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f * jitter, now);

          const g = ctx.createGain();
          const amp = (0.18 / (idx + 1)) * intensity;
          const decay = 0.12 + (2 - idx) * 0.04;
          g.gain.setValueAtTime(amp, now);
          g.gain.exponentialRampToValueAtTime(0.0008, now + decay);

          osc.connect(g);
          g.connect(this.sfxGain);
          osc.start(now);
          osc.stop(now + decay + 0.01);
        });

        if (intensity > 0.36 && this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 3400;

          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.24 * intensity, now);
          ng.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

          src.connect(hp);
          hp.connect(ng);
          ng.connect(this.sfxGain);
          src.start(now);
          src.stop(now + 0.2);
        }
      } else if (material === 'metal') {
        // Bright metallic clang / wrench clatter using inharmonic FM partials
        const carrierHz = 760 * jitter;
        const modHz = carrierHz * 2.41;

        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();

        carrier.type = 'sine';
        mod.type = 'triangle';
        carrier.frequency.setValueAtTime(carrierHz, now);
        mod.frequency.setValueAtTime(modHz, now);

        modGain.gain.setValueAtTime(950 * intensity, now);
        modGain.gain.exponentialRampToValueAtTime(18, now + 0.22);

        const ring = ctx.createOscillator();
        ring.type = 'sine';
        ring.frequency.setValueAtTime(carrierHz * 2.76, now);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.22 * intensity, now);
        env.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

        const ringGain = ctx.createGain();
        ringGain.gain.value = 0.35;

        mod.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(env);
        ring.connect(ringGain);
        ringGain.connect(env);
        env.connect(this.sfxGain);

        mod.start(now);
        carrier.start(now);
        ring.start(now);
        mod.stop(now + 0.29);
        carrier.stop(now + 0.29);
        ring.stop(now + 0.29);
      } else if (material === 'cardboard') {
        // Warm low boxy thump
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(138 * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.13);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.32 * intensity, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.16);

        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 360;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.16 * intensity, now);
          ng.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          src.connect(lp);
          lp.connect(ng);
          ng.connect(this.sfxGain);
          src.start(now);
          src.stop(now + 0.1);
        }
      } else if (material === 'electronics') {
        // Plastic-metal chassis clack + subtle spring/PCB rattle
        const bodyOsc = ctx.createOscillator();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(340 * jitter, now);
        bodyOsc.frequency.exponentialRampToValueAtTime(140, now + 0.09);

        const springOsc = ctx.createOscillator();
        springOsc.type = 'square';
        springOsc.frequency.setValueAtTime(1320 * jitter, now);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.2 * intensity, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

        const spGain = ctx.createGain();
        spGain.gain.setValueAtTime(0.06 * intensity, now);
        spGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);

        bodyOsc.connect(env);
        springOsc.connect(spGain);
        spGain.connect(this.sfxGain);
        env.connect(this.sfxGain);

        bodyOsc.start(now);
        springOsc.start(now);
        bodyOsc.stop(now + 0.14);
        springOsc.stop(now + 0.09);

        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1850;
          bp.Q.value = 2.4;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.15 * intensity, now + 0.01);
          ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
          src.connect(bp);
          bp.connect(ng);
          ng.connect(this.sfxGain);
          src.start(now + 0.01);
          src.stop(now + 0.12);
        }
      } else {
        // Default 'plastic': hollow woody-plastic clack
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'triangle';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(490 * jitter, now);
        osc1.frequency.exponentialRampToValueAtTime(290 * jitter, now + 0.065);
        osc2.frequency.setValueAtTime(930 * jitter, now);
        osc2.frequency.exponentialRampToValueAtTime(610 * jitter, now + 0.05);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.22 * intensity, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

        osc1.connect(env);
        osc2.connect(env);
        env.connect(this.sfxGain);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.08);
        osc2.stop(now + 0.08);
      }
    } catch {
      // Ignore
    }
  }

  /**
   * 'chaos:score': subtle satisfying marimba/bell score tick pitched up with current combo!
   */
  _playChaosScore(payload = {}) {
    if (!this._canPlay()) return;

    const wallNow = performance.now();
    if (typeof payload.combo === 'number') {
      this._comboCount = Math.max(1, Math.min(8, payload.combo));
    } else if (wallNow - this._lastScoreWallTime <= 6500 && this._lastScoreWallTime > 0) {
      this._comboCount = Math.min(8, this._comboCount + 1);
    } else {
      this._comboCount = 1;
    }
    this._lastScoreWallTime = wallNow;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const baseHz = SCORE_SCALE_HZ[this._comboCount - 1] || 523.25;

      // Warm marimba bar fundamental + 4th-harmonic bell overtone
      const fund = ctx.createOscillator();
      fund.type = 'sine';
      fund.frequency.setValueAtTime(baseHz, now);

      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(baseHz * 3.98, now);

      const fundEnv = ctx.createGain();
      fundEnv.gain.setValueAtTime(0.001, now);
      fundEnv.gain.linearRampToValueAtTime(0.22, now + 0.006);
      fundEnv.gain.exponentialRampToValueAtTime(0.0008, now + 0.21);

      const overEnv = ctx.createGain();
      overEnv.gain.setValueAtTime(0.001, now);
      overEnv.gain.linearRampToValueAtTime(0.07, now + 0.004);
      overEnv.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);

      fund.connect(fundEnv);
      overtone.connect(overEnv);
      fundEnv.connect(this.sfxGain);
      overEnv.connect(this.sfxGain);

      fund.start(now);
      overtone.start(now);
      fund.stop(now + 0.22);
      overtone.stop(now + 0.075);

      // Subtle octave sparkle on high combos (x4+)
      if (this._comboCount >= 4) {
        const chime = ctx.createOscillator();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(baseHz * 2, now + 0.035);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.09, now + 0.035);
        cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
        chime.connect(cg);
        cg.connect(this.sfxGain);
        chime.start(now + 0.035);
        chime.stop(now + 0.2);
      }
    } catch {
      // Ignore
    }
  }

  _playDrawerSlide() {
    if (!this._canPlay() || !this.noiseBuffer) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.linearRampToValueAtTime(1650, now + 0.22);
      bp.Q.value = 3.0;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.25);
    } catch {
      // Ignore
    }
  }

  _playSwitchChirp(catId = 'byte') {
    if (!this._canPlay()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const f1 = catId === 'orange' ? 392 : 523.25;
      const f2 = catId === 'orange' ? 493.88 : 659.25;

      [f1, f2].forEach((freq, idx) => {
        const t = now + idx * 0.055;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.09);
      });
    } catch {
      // Ignore
    }
  }

  /**
   * Celebratory round-end / milestone brass & marimba fanfare!
   */
  playFanfare() {
    if (!this._canPlay()) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = [
        { hz: 523.25, t: 0.00, d: 0.14 }, // C5
        { hz: 659.25, t: 0.11, d: 0.14 }, // E5
        { hz: 783.99, t: 0.22, d: 0.14 }, // G5
        { hz: 1046.50, t: 0.34, d: 0.48 }, // C6
        { hz: 783.99, t: 0.34, d: 0.45 }, // G5 harmony
        { hz: 659.25, t: 0.34, d: 0.45 }, // E5 harmony
      ];

      for (const n of notes) {
        const start = now + n.t;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n.hz, start);

        const shimmer = ctx.createOscillator();
        shimmer.type = 'sine';
        shimmer.frequency.setValueAtTime(n.hz * 2, start);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.18, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, start + n.d);

        const sg = ctx.createGain();
        sg.gain.value = 0.25;

        osc.connect(g);
        shimmer.connect(sg);
        sg.connect(g);
        g.connect(this.sfxGain);

        osc.start(start);
        shimmer.start(start);
        osc.stop(start + n.d + 0.02);
        shimmer.stop(start + n.d + 0.02);
      }
    } catch {
      // Ignore
    }
  }

  /**
   * Subtle Sneaky Cat Upright-Bass Loop Scheduler
   */
  _startMusicScheduler() {
    if (this._musicTimer || !this.ctx) return;
    this._nextNoteTime = this.ctx.currentTime + 0.08;
    this._stepIndex = 0;

    this._musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (!this.musicEnabled || this.muted) {
        this._nextNoteTime = this.ctx.currentTime + 0.1;
        return;
      }

      const lookahead = 0.16;
      while (this._nextNoteTime < this.ctx.currentTime + lookahead) {
        this._scheduleSneakyStep(this._stepIndex, this._nextNoteTime);
        // Slightly swung 8th-note feel (~106 BPM)
        const isEven = this._stepIndex % 2 === 0;
        const stepDur = isEven ? 0.31 : 0.25;
        this._nextNoteTime += stepDur;
        this._stepIndex = (this._stepIndex + 1) % SNEAKY_BASS_PATTERN.length;
      }
    }, 60);
  }

  _scheduleSneakyStep(stepIdx, time) {
    try {
      const ctx = this.ctx;
      const step = SNEAKY_BASS_PATTERN[stepIdx];

      if (step && step.midi) {
        const hz = midiToHz(step.midi);
        const dur = step.dur || 0.2;
        const vel = step.vel || 0.7;

        // Warm plucked upright bass (triangle + fundamental sine + woody lowpass pluck)
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz * 1.015, time);
        osc.frequency.exponentialRampToValueAtTime(hz, time + 0.025);

        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(hz, time);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 1.6;
        filter.frequency.setValueAtTime(620, time);
        filter.frequency.exponentialRampToValueAtTime(195, time + dur);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, time);
        env.gain.linearRampToValueAtTime(0.42 * vel, time + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.04);

        osc.connect(filter);
        sub.connect(filter);
        filter.connect(env);
        env.connect(this.musicGain);

        osc.start(time);
        sub.start(time);
        osc.stop(time + dur + 0.05);
        sub.stop(time + dur + 0.05);
      }

      // Subtle brushed finger-snap / hi-hat tick on backbeats (steps 4 & 12)
      if ((stepIdx === 4 || stepIdx === 12) && this.noiseBuffer) {
        const brush = ctx.createBufferSource();
        brush.buffer = this.noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 3800;
        bp.Q.value = 2.8;

        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.055, time);
        bg.gain.exponentialRampToValueAtTime(0.0008, time + 0.038);

        brush.connect(bp);
        bp.connect(bg);
        bg.connect(this.musicGain);
        brush.start(time);
        brush.stop(time + 0.042);
      }
    } catch {
      // Ignore
    }
  }
}
