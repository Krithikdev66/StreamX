import { IPTVChannel } from '../types/iptv';

const DB_NAME = 'streamx_iptv_db_v1';
const DB_VERSION = 1;
const STORE_META = 'playlist_meta';
const STORE_CHANNELS = 'playlist_channels';

// Default cache expiration: 6 hours
export const DEFAULT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface CachedPlaylistRecord {
  playlistId: string;
  channels: IPTVChannel[];
  lastRefreshedAt: number;
  expiresAt: number;
  isExpired: boolean;
}

interface PlaylistMetaEntry {
  playlistId: string;
  channelCount: number;
  lastRefreshedAt: number;
  expiresAt: number;
}

interface PlaylistChannelsEntry {
  playlistId: string;
  channels: IPTVChannel[];
}

// In-memory fallback for environments where IndexedDB is unavailable (e.g. Node tests or restricted iframes)
const memoryMetaStore = new Map<string, PlaylistMetaEntry>();
const memoryChannelStore = new Map<string, IPTVChannel[]>();

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDBAvailable()) {
      reject(new Error('IndexedDB is not available in this environment.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'playlistId' });
      }
      if (!db.objectStoreNames.contains(STORE_CHANNELS)) {
        db.createObjectStore(STORE_CHANNELS, { keyPath: 'playlistId' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
}

/**
 * Merges incoming parsed channels with existing cached channels.
 * Updates changed channels while preserving existing unmodified channel records and timestamps.
 */
export function mergeUpdatedChannels(
  existing: IPTVChannel[] | undefined,
  incoming: IPTVChannel[]
): { merged: IPTVChannel[]; changedCount: number } {
  if (!existing || existing.length === 0) {
    return { merged: incoming, changedCount: incoming.length };
  }

  const existingByStreamUrl = new Map<string, IPTVChannel>();
  for (const ch of existing) {
    existingByStreamUrl.set(ch.streamUrl, ch);
  }

  let changedCount = 0;
  const merged: IPTVChannel[] = incoming.map((inc) => {
    const prev = existingByStreamUrl.get(inc.streamUrl);
    if (!prev) {
      changedCount++;
      return inc;
    }
    const isUnchanged =
      prev.name === inc.name &&
      prev.logo === inc.logo &&
      prev.category === inc.category &&
      prev.country === inc.country &&
      prev.language === inc.language &&
      prev.tvgId === inc.tvgId;

    if (isUnchanged) {
      return prev;
    }
    changedCount++;
    return {
      ...inc,
      id: prev.id,
      addedAt: prev.addedAt,
    };
  });

  if (existing.length !== incoming.length) {
    changedCount = Math.max(changedCount, Math.abs(existing.length - incoming.length));
  }

  return { merged, changedCount };
}

/**
 * Saves playlist metadata and full channel list (10,000+ channels supported) to IndexedDB.
 */
export async function savePlaylistToIndexedDB(
  playlistId: string,
  channels: IPTVChannel[],
  ttlMs = DEFAULT_CACHE_TTL_MS
): Promise<void> {
  const now = Date.now();
  const meta: PlaylistMetaEntry = {
    playlistId,
    channelCount: channels.length,
    lastRefreshedAt: now,
    expiresAt: now + ttlMs,
  };

  memoryMetaStore.set(playlistId, meta);
  memoryChannelStore.set(playlistId, channels);

  if (!isIndexedDBAvailable()) {
    return;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_CHANNELS], 'readwrite');
      tx.objectStore(STORE_META).put(meta);
      tx.objectStore(STORE_CHANNELS).put({
        playlistId,
        channels,
      } satisfies PlaylistChannelsEntry);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Fallback to memory store silently if IndexedDB quota or private mode blocks write
  }
}

/**
 * Loads cached playlist metadata and channels from IndexedDB.
 * Automatically reports whether the cache has expired so the caller can decide whether to background-refresh.
 */
export async function loadPlaylistFromIndexedDB(
  playlistId: string
): Promise<CachedPlaylistRecord | null> {
  if (!isIndexedDBAvailable()) {
    const meta = memoryMetaStore.get(playlistId);
    const channels = memoryChannelStore.get(playlistId);
    if (!meta || !channels) return null;
    return {
      playlistId,
      channels,
      lastRefreshedAt: meta.lastRefreshedAt,
      expiresAt: meta.expiresAt,
      isExpired: Date.now() > meta.expiresAt,
    };
  }

  try {
    const db = await openDatabase();
    const result = await new Promise<CachedPlaylistRecord | null>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_CHANNELS], 'readonly');
      const metaReq = tx.objectStore(STORE_META).get(playlistId);
      const chanReq = tx.objectStore(STORE_CHANNELS).get(playlistId);

      tx.oncomplete = () => {
        db.close();
        const meta = metaReq.result as PlaylistMetaEntry | undefined;
        const chanEntry = chanReq.result as PlaylistChannelsEntry | undefined;
        if (!meta || !chanEntry || !Array.isArray(chanEntry.channels)) {
          resolve(null);
          return;
        }
        memoryMetaStore.set(playlistId, meta);
        memoryChannelStore.set(playlistId, chanEntry.channels);
        resolve({
          playlistId,
          channels: chanEntry.channels,
          lastRefreshedAt: meta.lastRefreshedAt,
          expiresAt: meta.expiresAt,
          isExpired: Date.now() > meta.expiresAt,
        });
      };

      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
    return result;
  } catch {
    const meta = memoryMetaStore.get(playlistId);
    const channels = memoryChannelStore.get(playlistId);
    if (!meta || !channels) return null;
    return {
      playlistId,
      channels,
      lastRefreshedAt: meta.lastRefreshedAt,
      expiresAt: meta.expiresAt,
      isExpired: Date.now() > meta.expiresAt,
    };
  }
}

export async function removePlaylistFromIndexedDB(playlistId: string): Promise<void> {
  memoryMetaStore.delete(playlistId);
  memoryChannelStore.delete(playlistId);

  if (!isIndexedDBAvailable()) return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_CHANNELS], 'readwrite');
      tx.objectStore(STORE_META).delete(playlistId);
      tx.objectStore(STORE_CHANNELS).delete(playlistId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // ignore
  }
}

export async function clearAllIndexedDBCache(): Promise<void> {
  memoryMetaStore.clear();
  memoryChannelStore.clear();

  if (!isIndexedDBAvailable()) return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_CHANNELS], 'readwrite');
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_CHANNELS).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // ignore
  }
}
