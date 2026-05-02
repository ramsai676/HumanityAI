// src/services/cache/responseCache.ts
// LRU response cache for Gemini API calls.
// Keyed by a hash of (model + system_prompt + user_message).
// Entries expire after TTL (configurable per call type).
// Max 200 entries, evicts oldest when full.

import AsyncStorage from '@react-native-async-storage/async-storage';

const CACHE_KEY  = 'gemini_response_cache';
const MAX_SIZE   = 200;

// ── TTLs (milliseconds) ───────────────────────────────────────────────────────
export const TTL = {
  sentience:  5 * 60 * 1000,     //  5 min  — mood changes frequently
  veritas:   60 * 60 * 1000,     //  1 hour — content trust score is stable
  setu:       2 * 60 * 1000,     //  2 min  — intents may repeat quickly
  anant:     30 * 60 * 1000,     // 30 min  — hints for same question are reusable
} as const;

export type CacheCategory = keyof typeof TTL;

// ── Types ─────────────────────────────────────────────────────────────────────
interface CacheEntry {
  key:       string;
  value:     string;
  category:  CacheCategory;
  createdAt: number;       // unix ms
  hits:      number;
}

type CacheStore = Record<string, CacheEntry>;

// ── Simple hash ───────────────────────────────────────────────────────────────
export function hashKey(parts: string[]): string {
  const str = parts.join('||');
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
    h = h >>> 0;   // keep unsigned 32-bit
  }
  return h.toString(36);
}

// ── Load / save ───────────────────────────────────────────────────────────────
async function loadStore(): Promise<CacheStore> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

async function saveStore(store: CacheStore): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(store));
  } catch { /* storage full — silently skip */ }
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Get a cached response, or null if missing / expired. */
export async function getCached(
  keyParts: string[],
  category: CacheCategory,
): Promise<string | null> {
  const store = await loadStore();
  const key   = hashKey(keyParts);
  const entry = store[key];
  if (!entry) return null;

  const age = Date.now() - entry.createdAt;
  if (age > TTL[category]) {
    // Expired — remove lazily
    delete store[key];
    await saveStore(store);
    return null;
  }

  // Update hit count
  store[key] = { ...entry, hits: entry.hits + 1 };
  await saveStore(store);
  return entry.value;
}

/** Store a response. Evicts oldest entry if over MAX_SIZE. */
export async function setCached(
  keyParts: string[],
  value: string,
  category: CacheCategory,
): Promise<void> {
  const store  = await loadStore();
  const key    = hashKey(keyParts);
  const entries = Object.values(store);

  // Evict oldest if at limit
  if (entries.length >= MAX_SIZE) {
    const oldest = entries.sort((a, b) => a.createdAt - b.createdAt)[0];
    if (oldest) delete store[oldest.key];
  }

  store[key] = { key, value, category, createdAt: Date.now(), hits: 0 };
  await saveStore(store);
}

/** Remove all entries for a specific category (e.g. after settings change). */
export async function invalidateCategory(category: CacheCategory): Promise<void> {
  const store   = await loadStore();
  const updated = Object.fromEntries(
    Object.entries(store).filter(([, v]) => v.category !== category)
  );
  await saveStore(updated);
}

/** Full cache stats for the debug UI. */
export async function getCacheStats(): Promise<{
  totalEntries: number;
  byCategory: Record<string, number>;
  oldestEntry: string;
  newestEntry: string;
  totalHits: number;
}> {
  const store   = await loadStore();
  const entries = Object.values(store);
  const byCategory: Record<string, number> = {};
  entries.forEach(e => { byCategory[e.category] = (byCategory[e.category] ?? 0) + 1; });

  const sorted  = entries.sort((a, b) => a.createdAt - b.createdAt);
  return {
    totalEntries: entries.length,
    byCategory,
    oldestEntry: sorted[0]
      ? new Date(sorted[0].createdAt).toLocaleString() : '—',
    newestEntry: sorted[sorted.length - 1]
      ? new Date(sorted[sorted.length - 1].createdAt).toLocaleString() : '—',
    totalHits: entries.reduce((s, e) => s + e.hits, 0),
  };
}

/** Wipe the entire cache. */
export async function clearCache(): Promise<void> {
  await AsyncStorage.removeItem(CACHE_KEY);
}
