const STORAGE_KEY = 'srm_faculty_finder_saved';

export function getSavedIds() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setSavedIds(ids) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function isSaved(id) {
  return getSavedIds().includes(id);
}

export function toggleSaved(id) {
  const ids = getSavedIds();
  const exists = ids.includes(id);
  const next = exists ? ids.filter((item) => item !== id) : [...ids, id];
  setSavedIds(next);
  return !exists;
}
