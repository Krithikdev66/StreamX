import {
  AppSettings,
  ChannelMetadataOverride,
  IPTVChannel,
  IPTVPlaylist,
  WatchHistoryItem,
} from '../types/iptv';

const STORAGE_KEYS = {
  ACTIVE_PLAYLIST_ID: 'streamx_active_playlist_id_v1',
  CUSTOM_PLAYLISTS: 'streamx_custom_playlists_v1',
  FAVORITE_CHANNELS: 'streamx_favorites_v1',
  WATCH_HISTORY: 'streamx_watch_history_v1',
  SETTINGS: 'streamx_settings_v1',
  CHANNEL_OVERRIDES: 'streamx_channel_overrides_v1',
  CACHED_CHANNELS_PREFIX: 'streamx_channels_cache_v3_',
};

export const DEFAULT_PLAYLIST_ID = 'default_admin_source';
export const LEGACY_DENVER_URL = 'https://game.denver69.fun/Jtv/irXmNO/Playlist.m3u';
export const IPTV_ORG_DEFAULT_URL = 'https://iptv-org.github.io/iptv/index.m3u';
export const IPTV_ORG_INDIA_URL = 'https://iptv-org.github.io/iptv/countries/in.m3u';
export const IPTV_ORG_KIDS_URL = 'https://iptv-org.github.io/iptv/categories/kids.m3u';
export const IPTV_ORG_MOVIES_URL = 'https://iptv-org.github.io/iptv/categories/movies.m3u';

export function normalizeLegacyPlaylistUrl(url?: string): string | undefined {
  if (!url) return url;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (lower === LEGACY_DENVER_URL.toLowerCase()) {
    return IPTV_ORG_DEFAULT_URL;
  }
  if (lower.includes('stream-7b694ce7e.nmbs.top')) {
    return IPTV_ORG_KIDS_URL;
  }
  return trimmed;
}

export function getAdminDefaultIptvUrls(): string[] {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env || {};
  const rawCandidates = [
    env.VITE_DEFAULT_IPTV_URL,
    env.VITE_DEFAULT_IPTV_URLS,
    env.VITE_DEFAULT_IPTV_URL_1,
    env.VITE_DEFAULT_IPTV_URL_2,
    env.VITE_DEFAULT_IPTV_URL_3,
    env.VITE_DEFAULT_IPTV_URL_4,
  ];

  const urls: string[] = [];
  for (const val of rawCandidates) {
    if (typeof val !== 'string' || !val.trim()) continue;
    const parts = val
      .split(/[\r\n,;]+|\s+(?=https?:\/\/)/i)
      .map((s) => normalizeLegacyPlaylistUrl(s) || '')
      .filter(
        (s) =>
          s.length > 0 &&
          s !== 'ADMIN_CONFIGURED_PLAYLIST_URL' &&
          (s.startsWith('http://') || s.startsWith('https://'))
      );
    for (const p of parts) {
      if (!urls.includes(p)) {
        urls.push(p);
      }
    }
  }

  if (urls.length === 0) {
    urls.push(
      IPTV_ORG_DEFAULT_URL,
      IPTV_ORG_INDIA_URL,
      IPTV_ORG_KIDS_URL,
      IPTV_ORG_MOVIES_URL
    );
  } else if (
    urls.some((u) => u.includes('iptv-org.github.io/iptv/')) &&
    !urls.includes(IPTV_ORG_INDIA_URL)
  ) {
    urls.splice(1, 0, IPTV_ORG_INDIA_URL);
  }

  return urls;
}

export function getAdminDefaultIptvUrl(): string {
  const urls = getAdminDefaultIptvUrls();
  return urls.length > 0 ? urls[0] : IPTV_ORG_DEFAULT_URL;
}

export function getAdminPublicDirectoryUrl(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env || {};
  const envUrl = env.VITE_PUBLIC_DIRECTORY_URL;
  if (typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return normalizeLegacyPlaylistUrl(envUrl) || '';
  }
  return '';
}

export function getAdminDefaultEpgUrl(): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env || {};
  const envUrl = env.VITE_DEFAULT_EPG_URL;
  if (typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim();
  }
  return '';
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  autoplay: true,
  preferredQuality: 'auto',
  epgUrl: getAdminDefaultEpgUrl(),
  publicDirectoryUrl: getAdminPublicDirectoryUrl(),
  useCorsProxyFallback: true,
  playerVolume: 1,
  playerMuted: false,
  autoplayNextOnError: false,
  arrowKeyChannelZapping: true,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    if (parsed.publicDirectoryUrl) {
      parsed.publicDirectoryUrl = normalizeLegacyPlaylistUrl(parsed.publicDirectoryUrl);
    }
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActivePlaylistId(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_PLAYLIST_ID) || DEFAULT_PLAYLIST_ID;
  } catch {
    return DEFAULT_PLAYLIST_ID;
  }
}

export function saveActivePlaylistId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PLAYLIST_ID, id);
  } catch {
    // ignore
  }
}

export function loadCustomPlaylists(): IPTVPlaylist[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_PLAYLISTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    let didMigrate = false;
    const migrated = parsed.map((pl: IPTVPlaylist) => {
      if (pl.url) {
        const normalized = normalizeLegacyPlaylistUrl(pl.url);
        if (normalized && normalized !== pl.url) {
          didMigrate = true;
          removeCachedChannels(pl.id);
          return {
            ...pl,
            url: normalized,
          };
        }
      }
      return pl;
    });

    if (didMigrate) {
      saveCustomPlaylists(migrated);
    }

    return migrated;
  } catch {
    return [];
  }
}

export function saveCustomPlaylists(playlists: IPTVPlaylist[]): void {
  try {
    // Store playlist metadata separately from large channel records in LocalStorage
    const metadataOnly = playlists.map((p) => ({
      ...p,
      rawContent:
        p.rawContent && p.rawContent.length > 500_000
          ? undefined
          : p.rawContent,
    }));
    localStorage.setItem(STORAGE_KEYS.CUSTOM_PLAYLISTS, JSON.stringify(metadataOnly));
  } catch {
    try {
      const minimal = playlists.map(({ rawContent: _rc, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_PLAYLISTS, JSON.stringify(minimal));
    } catch {
      // ignore
    }
  }
}

// Legacy small-playlist LocalStorage helpers (primary cache now uses IndexedDB in idbCache.ts)
export function cacheParsedChannels(playlistId: string, channels: IPTVChannel[]): void {
  try {
    if (channels.length > 1000) {
      localStorage.removeItem(`${STORAGE_KEYS.CACHED_CHANNELS_PREFIX}${playlistId}`);
      return;
    }
    localStorage.setItem(
      `${STORAGE_KEYS.CACHED_CHANNELS_PREFIX}${playlistId}`,
      JSON.stringify(channels)
    );
  } catch {
    // ignore
  }
}

export function loadCachedChannels(playlistId: string): IPTVChannel[] | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEYS.CACHED_CHANNELS_PREFIX}${playlistId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function removeCachedChannels(playlistId: string): void {
  try {
    localStorage.removeItem(`${STORAGE_KEYS.CACHED_CHANNELS_PREFIX}${playlistId}`);
  } catch {
    // ignore
  }
}

export function loadFavorites(): IPTVChannel[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FAVORITE_CHANNELS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: IPTVChannel[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FAVORITE_CHANNELS, JSON.stringify(favorites));
  } catch {
    // ignore
  }
}

export function loadWatchHistory(): WatchHistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WATCH_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWatchHistory(history: WatchHistoryItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WATCH_HISTORY, JSON.stringify(history.slice(0, 100)));
  } catch {
    // ignore
  }
}

/**
 * Manual Channel Metadata Corrections (Section 34 & 36)
 * Stored separately from original playlist metadata so refreshes never overwrite user edits.
 */
export function loadChannelOverrides(): Record<string, ChannelMetadataOverride> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CHANNEL_OVERRIDES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveChannelOverridesMap(
  overrides: Record<string, ChannelMetadataOverride>
): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CHANNEL_OVERRIDES, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

export function applyOverridesToChannels(
  channels: IPTVChannel[],
  overrides: Record<string, ChannelMetadataOverride>
): IPTVChannel[] {
  if (!overrides || Object.keys(overrides).length === 0) {
    return channels;
  }
  return channels.map((ch) => {
    const ov = overrides[ch.streamUrl] || overrides[ch.tvgId];
    if (!ov) {
      if (!ch.hasManualOverride) return ch;
      return {
        ...ch,
        country: ch.originalCountry || ch.country,
        language: ch.originalLanguage || ch.language,
        category: ch.originalCategory || ch.category,
        hasManualOverride: false,
      };
    }
    return {
      ...ch,
      originalCountry: ch.originalCountry || ch.country,
      originalLanguage: ch.originalLanguage || ch.language,
      originalCategory: ch.originalCategory || ch.category,
      country: ov.country || ch.originalCountry || ch.country,
      language: ov.language || ch.originalLanguage || ch.language,
      category: ov.category || ch.originalCategory || ch.category,
      hasManualOverride: true,
    };
  });
}

/**
 * Redacts query parameters/tokens/credentials from URLs before exporting playlist info
 * so private playlist credentials are never exported unintentionally.
 */
export function sanitizeUrlForExport(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const parsed = new URL(rawUrl);
    parsed.username = '';
    parsed.password = '';
    if (
      parsed.searchParams.has('token') ||
      parsed.searchParams.has('password') ||
      parsed.searchParams.has('key') ||
      parsed.searchParams.has('auth') ||
      parsed.searchParams.has('username')
    ) {
      return `${parsed.origin}${parsed.pathname}?REDACTED_CREDENTIALS=true`;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function resetAllStorage(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('streamx_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}
