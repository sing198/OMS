const WISHLIST_STORAGE_KEY = 'wishlist';

function normalizeId(id) {
  if (id === null || id === undefined || id === '') return null;
  const num = Number(id);
  return Number.isFinite(num) ? num : String(id);
}

export function getWishlistIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(WISHLIST_STORAGE_KEY));
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const ids = [];
    for (const item of raw) {
      const normalized = normalizeId(item);
      if (normalized !== null && !seen.has(normalized)) {
        seen.add(normalized);
        ids.push(normalized);
      }
    }
    return ids;
  } catch {
    return [];
  }
}

export function isWishlisted(id) {
  const normalized = normalizeId(id);
  if (normalized === null) return false;
  return getWishlistIds().includes(normalized);
}

export function toggleWishlistId(id) {
  const normalized = normalizeId(id);
  const current = getWishlistIds();
  if (normalized === null) {
    return { wishlisted: false, ids: current };
  }

  const exists = current.includes(normalized);
  const nextIds = exists
    ? current.filter((item) => item !== normalized)
    : [...current, normalized];

  try {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(nextIds));
  } catch {
    // Ignore storage write failures (e.g. private browsing quota)
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('wishlistUpdated'));
  }

  return { wishlisted: !exists, ids: nextIds };
}
