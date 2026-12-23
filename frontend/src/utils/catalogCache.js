const SWR_PRODUCTS_KEY = "ys_swr_products_v3";
const SWR_CATEGORIES_KEY = "ys_swr_categories_v3";
const SWR_MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours local SWR window (always revalidated in background)

const LEGACY_CACHE_KEYS = [
  "ys_cached_products_v2",
  "ys_cached_categories_v2",
  "ys_cached_featured",
  "ys_cached_collections",
  "ys_cached_quick_stories_v2",
];

let legacyPurged = false;

function purgeLegacyCaches() {
  if (legacyPurged || typeof window === "undefined") return;
  legacyPurged = true;
  try {
    for (const key of LEGACY_CACHE_KEYS) {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage access issues
  }
}

/**
 * Inject Cloudinary automatic format, quality, and responsive width limits
 * so large camera/WhatsApp uploads load as lightweight WebP/AVIF thumbnails.
 */
export function optimizeCloudinaryUrl(url, { width = 600, quality = "auto:good" } = {}) {
  if (!url || typeof url !== "string") return "";
  let normalized = url.trim();
  if (!normalized) return "";

  if (normalized.startsWith("http://res.cloudinary.com/")) {
    normalized = `https://${normalized.slice("http://".length)}`;
  }

  if (!normalized.includes("res.cloudinary.com") || !normalized.includes("/image/upload/")) {
    return normalized;
  }

  const marker = "/image/upload/";
  const idx = normalized.indexOf(marker);
  const prefix = normalized.slice(0, idx + marker.length);
  const suffix = normalized.slice(idx + marker.length);

  // Skip if automatic format/quality optimization is already present
  const firstSegment = suffix.split("/")[0] || "";
  if (firstSegment.includes("f_auto") || firstSegment.includes("q_auto")) {
    return normalized;
  }

  const transform = `f_auto,q_${quality},w_${width},c_limit`;
  return `${prefix}${transform}/${suffix}`;
}

export function getProductPrimaryImage(product) {
  if (!product) return "";
  return (
    product.images?.[0]?.image ||
    product.image ||
    (Array.isArray(product.images) && typeof product.images[0] === "string"
      ? product.images[0]
      : "")
  );
}

export function sortProductsNewest(list = []) {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    const timeA = a?.created_at ? Date.parse(a.created_at) : 0;
    const timeB = b?.created_at ? Date.parse(b.created_at) : 0;
    if (timeB !== timeA) return timeB - timeA;
    return Number(b?.id || 0) - Number(a?.id || 0);
  });
}

function readSwrArray(key) {
  if (typeof window === "undefined") return [];
  purgeLegacyCaches();
  try {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.data) &&
      parsed.data.length > 0 &&
      Date.now() - Number(parsed.savedAt || 0) < SWR_MAX_AGE_MS
    ) {
      return parsed.data;
    }
  } catch {
    // ignore corrupted storage
  }
  return [];
}

function writeSwrArray(key, list) {
  if (typeof window === "undefined" || !Array.isArray(list) || list.length === 0) return;
  purgeLegacyCaches();
  const payload = JSON.stringify({ savedAt: Date.now(), data: list });
  try {
    sessionStorage.setItem(key, payload);
  } catch {
    // ignore session quota errors
  }
  try {
    localStorage.setItem(key, payload);
  } catch {
    // Retry with slimmed catalog fields if full payload exceeds localStorage quota
    try {
      const slim = list.map((item) => ({
        ...item,
        description: item.description ? String(item.description).slice(0, 140) : "",
        images: Array.isArray(item.images) ? item.images.slice(0, 2) : item.images,
      }));
      localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data: slim }));
    } catch {
      // ignore if storage is completely unavailable
    }
  }
}

export function getCachedProducts() {
  return readSwrArray(SWR_PRODUCTS_KEY);
}

export function setCachedProducts(list) {
  writeSwrArray(SWR_PRODUCTS_KEY, list);
}

export function getCachedCategories() {
  return readSwrArray(SWR_CATEGORIES_KEY);
}

export function setCachedCategories(list) {
  writeSwrArray(SWR_CATEGORIES_KEY, list);
}

export function clearCatalogCache() {
  if (typeof window === "undefined") return;
  purgeLegacyCaches();
  try {
    for (const key of [SWR_PRODUCTS_KEY, SWR_CATEGORIES_KEY]) {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export function emitCatalogUpdate(type, data) {
  if (typeof window === "undefined" || !Array.isArray(data) || data.length === 0) return;
  window.dispatchEvent(new CustomEvent("ys:catalog-updated", { detail: { type, data } }));
}

export function subscribeCatalogUpdate(type, onData) {
  if (typeof window === "undefined") return () => {};
  const handler = (event) => {
    if (event?.detail?.type === type && Array.isArray(event.detail.data)) {
      onData(event.detail.data);
    }
  };
  window.addEventListener("ys:catalog-updated", handler);
  return () => window.removeEventListener("ys:catalog-updated", handler);
}
