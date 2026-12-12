/**
 * Settings and best scores kept on this device between visits (localStorage).
 *
 * Everything here is best-effort: private browsing, storage quotas or a missing
 * localStorage (Node smoke test) just mean nothing is remembered.
 */
const STORAGE_KEY = 'bytes-adventures:save:v1';

const DEFAULTS = {
  soundMuted: false,
  musicEnabled: true,
  buddyAIEnabled: true,
  lastCat: 'byte',
  lastPartnerCat: 'orange',
  lastLevel: null,
  bestScores: {}, // levelId -> best 3:00 Rush score
};

function getStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    // Some browsers throw on access when storage is blocked
    return null;
  }
}

function read() {
  const storage = getStorage();
  if (!storage) return { ...DEFAULTS, bestScores: {} };
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULTS, bestScores: {} };
    const bestScores = {};
    if (parsed.bestScores && typeof parsed.bestScores === 'object') {
      for (const [id, score] of Object.entries(parsed.bestScores)) {
        if (Number.isFinite(score) && score > 0) bestScores[id] = Math.floor(score);
      }
    }
    return {
      soundMuted: parsed.soundMuted === true,
      musicEnabled: parsed.musicEnabled !== false,
      buddyAIEnabled: parsed.buddyAIEnabled !== false,
      lastCat: typeof parsed.lastCat === 'string' && parsed.lastCat ? parsed.lastCat : 'byte',
      lastPartnerCat:
        typeof parsed.lastPartnerCat === 'string' && parsed.lastPartnerCat
          ? parsed.lastPartnerCat
          : 'orange',
      lastLevel: typeof parsed.lastLevel === 'string' ? parsed.lastLevel : null,
      bestScores,
    };
  } catch {
    return { ...DEFAULTS, bestScores: {} };
  }
}

let cache = null;

export function loadSave() {
  if (!cache) cache = read();
  return cache;
}

/** Merges `patch` into the saved data and writes it out. */
export function updateSave(patch) {
  const next = { ...loadSave(), ...patch };
  cache = next;
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Quota or privacy mode: keep the in-memory copy for this visit
    }
  }
  return next;
}

export function getBestScore(levelId) {
  return loadSave().bestScores[levelId] || 0;
}

/**
 * Records a finished round. Returns the previous best and whether this round beat it.
 * A score of 0 is never recorded.
 */
export function recordRoundScore(levelId, score) {
  const previousBest = getBestScore(levelId);
  const isNewBest = score > previousBest;
  if (isNewBest) {
    updateSave({ bestScores: { ...loadSave().bestScores, [levelId]: Math.floor(score) } });
  }
  return { previousBest, isNewBest, best: Math.max(previousBest, Math.floor(score)) };
}
