const PHOTO_KEY = 'chill-room-sim:bird-photos:v1';
const SCORE_PREFIX = 'chill-room-sim:score:v1:';
const MAX_PHOTOS_SOFT_LIMIT = 45;

/**
 * Loads saved bird photographs from localStorage safely.
 */
export function loadPhotos() {
  try {
    const raw = window.localStorage.getItem(PHOTO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Saves a compressed JPEG bird photo with QuotaExceededError protection.
 */
export function savePhoto(photo) {
  try {
    const list = loadPhotos();
    if (list.length >= MAX_PHOTOS_SOFT_LIMIT) {
      return {
        ok: false,
        quotaExceeded: true,
        error: `Gallery full (${MAX_PHOTOS_SOFT_LIMIT} photos). Delete one in Bird Gallery to save more.`
      };
    }
    list.unshift(photo);
    window.localStorage.setItem(PHOTO_KEY, JSON.stringify(list));
    return { ok: true, count: list.length, photos: list };
  } catch (err) {
    const isQuota =
      err &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22 ||
        err.code === 1014);
    return {
      ok: false,
      quotaExceeded: !!isQuota,
      error: isQuota
        ? 'Browser storage full! Open Bird Gallery on your laptop and delete older photos.'
        : 'Could not save photo to local storage.'
    };
  }
}

/**
 * Deletes a photo by ID from localStorage.
 */
export function deletePhoto(id) {
  try {
    const next = loadPhotos().filter((p) => p.id !== id);
    window.localStorage.setItem(PHOTO_KEY, JSON.stringify(next));
    return { ok: true, photos: next };
  } catch {
    return { ok: false, photos: loadPhotos() };
  }
}

/**
 * Estimates localStorage footprint for saved bird photos in KB.
 */
export function estimatePhotoStorageKB() {
  try {
    const raw = window.localStorage.getItem(PHOTO_KEY) || '';
    return Math.round((raw.length * 2) / 1024);
  } catch {
    return 0;
  }
}

export function getBestScore(gameId) {
  try {
    const val = parseInt(window.localStorage.getItem(SCORE_PREFIX + gameId) || '0', 10);
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

export function setBestScore(gameId, score) {
  try {
    const prev = getBestScore(gameId);
    if (score > prev) {
      window.localStorage.setItem(SCORE_PREFIX + gameId, String(Math.floor(score)));
      return Math.floor(score);
    }
    return prev;
  } catch {
    return Math.floor(score);
  }
}

const CUSTOM_KEY = 'chill-room-sim:custom:v1';

export const DEFAULT_CUSTOMIZATION = {
  skin: '#e8c2a0',
  hairStyle: 'short', // 'short' | 'bob' | 'curly' | 'beanie'
  hairColor: '#4a3326',
  topStyle: 'hoodie', // 'hoodie' | 'cardigan' | 'tee'
  topColor: '#5c7c9a',
  pantsColor: '#3b4252',
  shoeColor: '#d9d2c5',
  accessory: 'none', // 'none' | 'glasses' | 'catEars' | 'scarf'
  wristwear: 'watch', // 'none' | 'watch' | 'bracelet' | 'sport'
  bag: 'none', // 'none' | 'satchel' | 'tote'
  wallTheme: 'cream', // 'cream' | 'sage' | 'clay' | 'slate'
  fairyColor: '#ffc163',
  lampColor: '#ffc668',
  catCollar: '#e07a5f'
};

export function loadCustomization() {
  try {
    const raw = window.localStorage.getItem(CUSTOM_KEY);
    if (!raw) return { ...DEFAULT_CUSTOMIZATION };
    return { ...DEFAULT_CUSTOMIZATION, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CUSTOMIZATION };
  }
}

export function saveCustomization(cfg) {
  try {
    window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota issues
  }
}

const CAT_KEY = 'chill-room-sim:cat-config:v1';

export const DEFAULT_CAT_CONFIG = {
  locked: false,
  name: 'Miso',
  breed: 'cat-option-b-base', // 'cat-option-b-base' | 'li-hua-tabby-cat-ec5a38' | 'siamese-cat-4e8612' | 'ragdoll-cat-e88828' | 'arched-black-cat-407cf6'
  collar: '#e07a5f',
  bell: '#f4c95d', // hex or 'none'
  size: 'normal' // 'tiny' | 'normal' | 'chonky'
};

export function loadCatConfig() {
  try {
    const raw = window.localStorage.getItem(CAT_KEY);
    if (!raw) return { ...DEFAULT_CAT_CONFIG };
    return { ...DEFAULT_CAT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CAT_CONFIG };
  }
}

export function saveCatConfig(cfg) {
  try {
    window.localStorage.setItem(CAT_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearCatConfig() {
  try {
    window.localStorage.removeItem(CAT_KEY);
  } catch {
    // Ignore
  }
}
