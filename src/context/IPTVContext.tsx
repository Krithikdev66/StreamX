import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AppSettings,
  ChannelMetadataOverride,
  EPGProgram,
  IPTVChannel,
  IPTVPlaylist,
  StandardCategory,
  ToastMessage,
  WatchHistoryItem,
} from '../types/iptv';
import {
  applyOverridesToChannels,
  cacheParsedChannels,
  DEFAULT_PLAYLIST_ID,
  DEFAULT_SETTINGS,
  getAdminDefaultIptvUrl,
  getAdminDefaultIptvUrls,
  loadActivePlaylistId,
  loadCachedChannels,
  loadChannelOverrides,
  loadCustomPlaylists,
  loadFavorites,
  loadSettings,
  loadWatchHistory,
  normalizeLegacyPlaylistUrl,
  removeCachedChannels,
  resetAllStorage,
  saveActivePlaylistId,
  saveChannelOverridesMap,
  saveCustomPlaylists,
  saveFavorites,
  saveSettings,
  saveWatchHistory,
} from '../utils/storage';
import {
  clearAllIndexedDBCache,
  loadPlaylistFromIndexedDB,
  mergeUpdatedChannels,
  removePlaylistFromIndexedDB,
  savePlaylistToIndexedDB,
} from '../utils/idbCache';
import { fetchRemoteTextResource } from '../utils/playlistFetcher';
import { extractMultipleHttpUrls, parseM3UPlaylist } from '../utils/m3uParser';
import { parseXMLTV } from '../utils/epgParser';

interface IPTVContextValue {
  // Playlists & Sources
  defaultPlaylist: IPTVPlaylist;
  defaultPlaylists: IPTVPlaylist[];
  customPlaylists: IPTVPlaylist[];
  allPlaylists: IPTVPlaylist[];
  activePlaylistId: string;
  activePlaylist: IPTVPlaylist;
  channels: IPTVChannel[]; // Channels of the active playlist (with manual overrides applied)
  allAvailableChannels: IPTVChannel[]; // Combined channels across all loaded playlists & directory
  directoryChannels: IPTVChannel[];
  isLoadingPlaylist: boolean;
  playlistError: string | null;
  fallbackNotice: string | null;
  clearFallbackNotice: () => void;

  // Source Manager Modal
  isSourceModalOpen: boolean;
  openSourceModal: () => void;
  closeSourceModal: () => void;

  // Playlist Actions
  useDefaultSource: () => Promise<void>;
  changeQuickIptvLink: (url: string, name?: string) => Promise<void>;
  addRemotePlaylist: (
    name: string,
    url: string,
    activateImmediately?: boolean
  ) => Promise<void>;
  uploadM3UFile: (
    name: string,
    fileContent: string,
    activateImmediately?: boolean
  ) => Promise<void>;
  activatePlaylist: (playlistId: string) => Promise<void>;
  renamePlaylist: (playlistId: string, newName: string) => void;
  deletePlaylist: (playlistId: string) => Promise<void>;
  refreshPlaylist: (playlistId: string) => Promise<void>;

  // Live Player & Active Channel
  currentChannel: IPTVChannel | null;
  selectChannelToWatch: (channel: IPTVChannel) => void;

  // Search
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;

  // Favorites & History
  favorites: IPTVChannel[];
  isFavorite: (channelId: string) => boolean;
  toggleFavorite: (channel: IPTVChannel) => void;
  clearFavorites: () => void;
  watchHistory: WatchHistoryItem[];
  clearWatchHistory: () => void;

  // Manual Channel Metadata Corrections (Section 34)
  channelOverrides: Record<string, ChannelMetadataOverride>;
  editingChannel: IPTVChannel | null;
  openEditChannelModal: (channel: IPTVChannel) => void;
  closeEditChannelModal: () => void;
  saveChannelMetadataOverride: (
    channel: IPTVChannel,
    override: { country: string; language: string; category: StandardCategory }
  ) => void;
  resetChannelMetadataOverride: (channel: IPTVChannel) => void;

  // Toasts (Section 35)
  toasts: ToastMessage[];
  addToast: (
    title: string,
    type?: 'success' | 'error' | 'info' | 'warning'
  ) => void;
  dismissToast: (id: string) => void;

  // EPG
  epgData: Record<string, EPGProgram[]>;
  isLoadingEpg: boolean;
  epgError: string | null;
  loadEpgFromUrl: (url: string) => Promise<void>;

  // Public Directory
  isLoadingDirectory: boolean;
  directoryError: string | null;
  loadPublicDirectory: (url: string) => Promise<void>;

  // Settings & Data Management
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  clearCachedPlaylistData: () => Promise<void>;
  importSettingsAndOverrides: (payload: {
    settings?: Partial<AppSettings>;
    channelOverrides?: Record<string, ChannelMetadataOverride>;
  }) => void;
  resetApplication: () => void;
}

const IPTVContext = createContext<IPTVContextValue | null>(null);

export const IPTVProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const adminDefaultUrls = useMemo(() => getAdminDefaultIptvUrls(), []);
  const adminDefaultUrl = getAdminDefaultIptvUrl();

  const [defaultPlaylists, setDefaultPlaylists] = useState<IPTVPlaylist[]>(
    () => {
      if (adminDefaultUrls.length === 0) {
        const cached = loadCachedChannels(DEFAULT_PLAYLIST_ID);
        return [
          {
            id: DEFAULT_PLAYLIST_ID,
            name: 'Default IPTV Source',
            type: 'default',
            url: 'ADMIN_CONFIGURED_PLAYLIST_URL',
            channelCount: cached ? cached.length : 0,
            lastUpdated: Date.now(),
            status: 'unconfigured',
          },
        ];
      }

      const getFriendlyDefaultTitle = (
        url: string,
        idx: number,
        total: number
      ) => {
        if (url.includes('/categories/kids.m3u'))
          return 'Kids & Disney Channels (Default 2)';
        if (url.includes('/categories/movies.m3u'))
          return 'Movies & Cinema (Default 3)';
        if (url.includes('iptv-org.github.io/iptv/index.m3u')) {
          return total === 1
            ? 'Default IPTV Source (Global)'
            : 'Global Live TV (Default 1)';
        }
        return total === 1
          ? 'Default IPTV Source'
          : `Default IPTV Source ${idx + 1}`;
      };

      return adminDefaultUrls.map((url, idx) => {
        const id =
          idx === 0 ? DEFAULT_PLAYLIST_ID : `${DEFAULT_PLAYLIST_ID}_${idx + 1}`;
        const cached = loadCachedChannels(id);
        return {
          id,
          name: getFriendlyDefaultTitle(url, idx, adminDefaultUrls.length),
          type: 'default',
          url,
          channelCount: cached ? cached.length : 0,
          lastUpdated: Date.now(),
          status: cached && cached.length > 0 ? 'connected' : 'loading',
        };
      });
    }
  );

  const defaultPlaylist = defaultPlaylists[0];

  const [customPlaylists, setCustomPlaylists] = useState<IPTVPlaylist[]>(() =>
    loadCustomPlaylists()
  );
  const [activePlaylistId, setActivePlaylistId] = useState<string>(() =>
    loadActivePlaylistId()
  );
  const [channelOverrides, setChannelOverrides] = useState<
    Record<string, ChannelMetadataOverride>
  >(() => loadChannelOverrides());
  const [editingChannel, setEditingChannel] = useState<IPTVChannel | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (
      title: string,
      type: 'success' | 'error' | 'info' | 'warning' = 'info'
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const [rawChannelsByPlaylist, setRawChannelsByPlaylist] = useState<
    Record<string, IPTVChannel[]>
  >(() => {
    const initial: Record<string, IPTVChannel[]> = {};
    const defaultCached = loadCachedChannels(DEFAULT_PLAYLIST_ID);
    if (defaultCached) {
      initial[DEFAULT_PLAYLIST_ID] = defaultCached;
    }
    for (let idx = 1; idx < adminDefaultUrls.length; idx++) {
      const id = `${DEFAULT_PLAYLIST_ID}_${idx + 1}`;
      const c = loadCachedChannels(id);
      if (c) initial[id] = c;
    }
    const customs = loadCustomPlaylists();
    for (const cp of customs) {
      const c = loadCachedChannels(cp.id);
      if (c) {
        initial[cp.id] = c;
      } else if (cp.rawContent) {
        try {
          initial[cp.id] = parseM3UPlaylist(cp.rawContent, cp.id, cp.name);
        } catch {
          // ignore
        }
      }
    }
    return initial;
  });

  const [rawDirectoryChannels, setRawDirectoryChannels] = useState<
    IPTVChannel[]
  >([]);
  const [isLoadingDirectory, setIsLoadingDirectory] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const [isLoadingPlaylist, setIsLoadingPlaylist] = useState(false);
  const [playlistError, setPlaylistError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);

  const [currentChannel, setCurrentChannel] = useState<IPTVChannel | null>(
    null
  );
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

  const [favorites, setFavorites] = useState<IPTVChannel[]>(() =>
    loadFavorites()
  );
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>(() =>
    loadWatchHistory()
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [epgData, setEpgData] = useState<Record<string, EPGProgram[]>>({});
  const [isLoadingEpg, setIsLoadingEpg] = useState(false);
  const [epgError, setEpgError] = useState<string | null>(null);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const allPlaylists = useMemo(
    () => [...defaultPlaylists, ...customPlaylists],
    [defaultPlaylists, customPlaylists]
  );

  const activePlaylist = useMemo(() => {
    return (
      allPlaylists.find((p) => p.id === activePlaylistId) || defaultPlaylist
    );
  }, [allPlaylists, activePlaylistId, defaultPlaylist]);

  // Apply manual metadata overrides to all channels dynamically
  const channelsByPlaylist = useMemo(() => {
    const result: Record<string, IPTVChannel[]> = {};
    for (const [plId, list] of Object.entries(rawChannelsByPlaylist)) {
      result[plId] = applyOverridesToChannels(list, channelOverrides);
    }
    return result;
  }, [rawChannelsByPlaylist, channelOverrides]);

  const directoryChannels = useMemo(
    () => applyOverridesToChannels(rawDirectoryChannels, channelOverrides),
    [rawDirectoryChannels, channelOverrides]
  );

  const channels = useMemo(() => {
    return channelsByPlaylist[activePlaylist.id] || [];
  }, [channelsByPlaylist, activePlaylist.id]);

  const allAvailableChannels = useMemo(() => {
    const map = new Map<string, IPTVChannel>();
    for (const list of Object.values(channelsByPlaylist)) {
      for (const ch of list) {
        if (!map.has(ch.streamUrl)) {
          map.set(ch.streamUrl, ch);
        }
      }
    }
    for (const ch of directoryChannels) {
      if (!map.has(ch.streamUrl)) {
        map.set(ch.streamUrl, ch);
      }
    }
    return Array.from(map.values());
  }, [channelsByPlaylist, directoryChannels]);

  useEffect(() => {
    if (!currentChannel && channels.length > 0) {
      setCurrentChannel(channels[0]);
    }
  }, [channels, currentChannel]);

  /**
   * Intelligent Playlist Fetch, Parse & IndexedDB Synchronization (Section 30)
   * - Checks IndexedDB first if `preferCache` is true and cache is not expired.
   * - If refreshing or expired, downloads remote playlist, merges changed channels, and updates IndexedDB.
   * - If network refresh fails, preserves previously working cached playlist data instead of wiping channels.
   */
  const fetchAndParsePlaylist = useCallback(
    async (
      playlist: IPTVPlaylist,
      options: { preferCache?: boolean } = {}
    ): Promise<{
      channels: IPTVChannel[];
      lastUpdated: number;
      fromCache: boolean;
    }> => {
      const { preferCache = false } = options;

      // 1. Check IndexedDB cache
      const cachedIdb = await loadPlaylistFromIndexedDB(playlist.id);
      if (
        preferCache &&
        cachedIdb &&
        cachedIdb.channels.length > 0 &&
        !cachedIdb.isExpired
      ) {
        setRawChannelsByPlaylist((prev) => ({
          ...prev,
          [playlist.id]: cachedIdb.channels,
        }));
        return {
          channels: cachedIdb.channels,
          lastUpdated: cachedIdb.lastRefreshedAt,
          fromCache: true,
        };
      }

      if (playlist.type === 'default') {
        const url = playlist.url || adminDefaultUrl;
        if (
          !url ||
          url === 'ADMIN_CONFIGURED_PLAYLIST_URL' ||
          (!url.startsWith('http://') && !url.startsWith('https://'))
        ) {
          setDefaultPlaylists((prev) =>
            prev.map((p) =>
              p.id === playlist.id
                ? {
                    ...p,
                    status: 'unconfigured',
                    channelCount: 0,
                    errorMessage:
                      'Administrator has not configured VITE_DEFAULT_IPTV_URL yet.',
                  }
                : p
            )
          );
          return { channels: [], lastUpdated: Date.now(), fromCache: false };
        }
      }

      try {
        let rawText = playlist.rawContent || '';
        if (playlist.type !== 'file' && playlist.url) {
          const multiUrls = extractMultipleHttpUrls(playlist.url);
          if (multiUrls.length > 1) {
            const texts = await Promise.all(
              multiUrls.map((u) =>
                fetchRemoteTextResource(
                  u,
                  settings.useCorsProxyFallback,
                  `${playlist.id}_${u}`
                ).catch(() => '')
              )
            );
            rawText = texts.filter(Boolean).join('\n');
          } else {
            rawText = await fetchRemoteTextResource(
              playlist.url,
              settings.useCorsProxyFallback,
              playlist.id
            );
          }
        }

        const freshlyParsed = parseM3UPlaylist(
          rawText,
          playlist.id,
          playlist.name
        );

        // Incremental merge with existing channels so unmodified records keep their references
        const existingList =
          cachedIdb?.channels || rawChannelsByPlaylist[playlist.id];
        const { merged } = mergeUpdatedChannels(existingList, freshlyParsed);

        await savePlaylistToIndexedDB(playlist.id, merged);
        cacheParsedChannels(playlist.id, merged);

        setRawChannelsByPlaylist((prev) => ({
          ...prev,
          [playlist.id]: merged,
        }));

        return {
          channels: merged,
          lastUpdated: Date.now(),
          fromCache: false,
        };
      } catch (err: unknown) {
        // Preserve previously working playlist data if refresh fails (Section 30)
        const fallbackChannels =
          cachedIdb?.channels || rawChannelsByPlaylist[playlist.id];
        if (fallbackChannels && fallbackChannels.length > 0) {
          setRawChannelsByPlaylist((prev) => ({
            ...prev,
            [playlist.id]: fallbackChannels,
          }));
          addToast(
            `Refresh failed for "${playlist.name}" — preserved ${fallbackChannels.length.toLocaleString()} cached channels.`,
            'warning'
          );
          return {
            channels: fallbackChannels,
            lastUpdated: cachedIdb?.lastRefreshedAt || playlist.lastUpdated,
            fromCache: true,
          };
        }
        throw err;
      }
    },
    [
      addToast,
      adminDefaultUrl,
      rawChannelsByPlaylist,
      settings.useCorsProxyFallback,
    ]
  );

  // Initial load on mount: hydrate from IndexedDB cache or fetch all default and custom sources
  useEffect(() => {
    let isMounted = true;

    async function initializeSource() {
      let resolvedDefaultUrls = [...adminDefaultUrls];

      try {
        const cfgRes = await fetch('/api/config');
        if (cfgRes.ok) {
          const cfg = await cfgRes.json();
          if (Array.isArray(cfg.defaultUrls) && cfg.defaultUrls.length > 0) {
            for (const u of cfg.defaultUrls) {
              if (typeof u === 'string' && !resolvedDefaultUrls.includes(u)) {
                resolvedDefaultUrls.push(u);
              }
            }
          }
        }
      } catch {
        // ignore config fetch error
      }

      if (isMounted && resolvedDefaultUrls.length > adminDefaultUrls.length) {
        setDefaultPlaylists(
          resolvedDefaultUrls.map((url, idx) => {
            const id =
              idx === 0
                ? DEFAULT_PLAYLIST_ID
                : `${DEFAULT_PLAYLIST_ID}_${idx + 1}`;
            const cached = loadCachedChannels(id);
            return {
              id,
              name:
                resolvedDefaultUrls.length === 1
                  ? 'Default IPTV Source'
                  : `Default IPTV Source ${idx + 1}`,
              type: 'default',
              url,
              channelCount: cached ? cached.length : 0,
              lastUpdated: Date.now(),
              status: cached && cached.length > 0 ? 'connected' : 'loading',
            };
          })
        );
      }

      const savedId = loadActivePlaylistId();
      const savedCustoms = loadCustomPlaylists();
      const targetCustom = savedCustoms.find((p) => p.id === savedId);

      setIsLoadingPlaylist(true);
      setPlaylistError(null);

      // Hydrate all saved custom playlists from IndexedDB cache or remote URL
      for (const cp of savedCustoms) {
        try {
          const res = await fetchAndParsePlaylist(cp, { preferCache: true });
          if (!isMounted) return;
          setCustomPlaylists((prev) =>
            prev.map((p) =>
              p.id === cp.id
                ? {
                    ...p,
                    status: 'connected',
                    channelCount: res.channels.length,
                    lastUpdated: res.lastUpdated,
                    fromCache: res.fromCache,
                    errorMessage: undefined,
                  }
                : p
            )
          );
          if (cp.id === savedId) {
            setActivePlaylistId(cp.id);
          }
        } catch (err: unknown) {
          if (!isMounted) return;
          const msg =
            err instanceof Error
              ? err.message
              : 'Saved custom playlist failed to load.';
          setCustomPlaylists((prev) =>
            prev.map((p) =>
              p.id === cp.id ? { ...p, status: 'error', errorMessage: msg } : p
            )
          );
          if (targetCustom && cp.id === targetCustom.id) {
            setFallbackNotice(
              `Saved playlist "${targetCustom.name}" could not be reached (${msg}). Switched to Default IPTV Source.`
            );
            setActivePlaylistId(DEFAULT_PLAYLIST_ID);
            saveActivePlaylistId(DEFAULT_PLAYLIST_ID);
          }
        }
      }

      // Always load Default IPTV Source(s) (using IndexedDB cache if fresh, otherwise network)
      if (resolvedDefaultUrls.length === 0) {
        setDefaultPlaylists((prev) =>
          prev.map((p) => ({
            ...p,
            status: 'unconfigured',
            channelCount: 0,
          }))
        );
        setIsLoadingPlaylist(false);
        return;
      }

      try {
        for (let idx = 0; idx < resolvedDefaultUrls.length; idx++) {
          const url = resolvedDefaultUrls[idx];
          const id =
            idx === 0
              ? DEFAULT_PLAYLIST_ID
              : `${DEFAULT_PLAYLIST_ID}_${idx + 1}`;
          const name = url.includes('/categories/kids.m3u')
            ? 'Kids & Disney Channels (Default 2)'
            : url.includes('/categories/movies.m3u')
            ? 'Movies & Cinema (Default 3)'
            : resolvedDefaultUrls.length === 1
            ? 'Default IPTV Source (Global)'
            : `Global Live TV (Default ${idx + 1})`;
          try {
            const res = await fetchAndParsePlaylist(
              {
                id,
                name,
                type: 'default',
                url,
                channelCount: 0,
                lastUpdated: Date.now(),
                status: 'loading',
              },
              { preferCache: true }
            );
            if (!isMounted) return;
            setDefaultPlaylists((prev) =>
              prev.map((p) =>
                p.id === id
                  ? {
                      ...p,
                      status: 'connected',
                      channelCount: res.channels.length,
                      lastUpdated: res.lastUpdated,
                      fromCache: res.fromCache,
                      errorMessage: undefined,
                    }
                  : p
              )
            );
          } catch (innerErr: unknown) {
            if (!isMounted) return;
            const msg =
              innerErr instanceof Error
                ? innerErr.message
                : 'Unable to load default playlist.';
            setDefaultPlaylists((prev) =>
              prev.map((p) =>
                p.id === id ? { ...p, status: 'error', errorMessage: msg } : p
              )
            );
            if (idx === 0 && savedId === DEFAULT_PLAYLIST_ID) {
              setPlaylistError(msg);
            }
          }
        }
      } finally {
        if (isMounted) {
          setIsLoadingPlaylist(false);
        }
      }
    }

    initializeSource();
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminDefaultUrls]);

  // Load EPG if configured
  const loadEpgFromUrl = useCallback(
    async (url: string) => {
      const trimmed = url.trim();
      if (!trimmed) {
        setEpgData({});
        setEpgError(null);
        return;
      }
      setIsLoadingEpg(true);
      setEpgError(null);
      try {
        const xmlText = await fetchRemoteTextResource(
          trimmed,
          settings.useCorsProxyFallback,
          'xmltv_epg'
        );
        const parsed = parseXMLTV(xmlText);
        setEpgData(parsed);
        addToast('XMLTV EPG program guide loaded.', 'success');
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to load or parse XMLTV EPG guide.';
        setEpgError(msg);
        addToast(msg, 'error');
      } finally {
        setIsLoadingEpg(false);
      }
    },
    [addToast, settings.useCorsProxyFallback]
  );

  useEffect(() => {
    if (settings.epgUrl && settings.epgUrl.startsWith('http')) {
      loadEpgFromUrl(settings.epgUrl);
    }
  }, [settings.epgUrl, loadEpgFromUrl]);

  // Load Public Directory if configured
  const loadPublicDirectory = useCallback(
    async (url: string) => {
      const trimmed = url.trim();
      if (!trimmed) {
        setRawDirectoryChannels([]);
        setDirectoryError(null);
        return;
      }
      setIsLoadingDirectory(true);
      setDirectoryError(null);
      try {
        const text = await fetchRemoteTextResource(
          trimmed,
          settings.useCorsProxyFallback,
          'public_directory'
        );
        const parsed = parseM3UPlaylist(
          text,
          'public_directory',
          'Authorized Public Directory'
        );
        setRawDirectoryChannels(parsed);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not load public IPTV directory playlist.';
        setDirectoryError(msg);
      } finally {
        setIsLoadingDirectory(false);
      }
    },
    [settings.useCorsProxyFallback]
  );

  useEffect(() => {
    if (
      settings.publicDirectoryUrl &&
      settings.publicDirectoryUrl.startsWith('http')
    ) {
      loadPublicDirectory(settings.publicDirectoryUrl);
    }
  }, [settings.publicDirectoryUrl, loadPublicDirectory]);

  const useDefaultSource = useCallback(async () => {
    setPlaylistError(null);
    setActivePlaylistId(DEFAULT_PLAYLIST_ID);
    saveActivePlaylistId(DEFAULT_PLAYLIST_ID);

    if (
      !defaultPlaylist.url ||
      defaultPlaylist.url === 'ADMIN_CONFIGURED_PLAYLIST_URL' ||
      !defaultPlaylist.url.startsWith('http')
    ) {
      setDefaultPlaylists((prev) =>
        prev.map((p) =>
          p.id === DEFAULT_PLAYLIST_ID
            ? { ...p, status: 'unconfigured', channelCount: 0 }
            : p
        )
      );
      return;
    }

    setIsLoadingPlaylist(true);
    try {
      const res = await fetchAndParsePlaylist(defaultPlaylist, {
        preferCache: true,
      });
      setDefaultPlaylists((prev) =>
        prev.map((p) =>
          p.id === DEFAULT_PLAYLIST_ID
            ? {
                ...p,
                status: 'connected',
                channelCount: res.channels.length,
                lastUpdated: res.lastUpdated,
                fromCache: res.fromCache,
                errorMessage: undefined,
              }
            : p
        )
      );
      if (res.channels.length > 0) {
        setCurrentChannel(res.channels[0]);
      }
      addToast(`Switched to ${defaultPlaylist.name}.`, 'success');
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not connect to Default IPTV Source.';
      setDefaultPlaylists((prev) =>
        prev.map((p) =>
          p.id === DEFAULT_PLAYLIST_ID
            ? { ...p, status: 'error', errorMessage: msg }
            : p
        )
      );
      setPlaylistError(msg);
      throw new Error(msg);
    } finally {
      setIsLoadingPlaylist(false);
    }
  }, [addToast, defaultPlaylist, fetchAndParsePlaylist]);

  const addRemotePlaylist = useCallback(
    async (name: string, urlInput: string, activateImmediately = true) => {
      const rawUrls = extractMultipleHttpUrls(urlInput);
      const urls = rawUrls.map((u) => normalizeLegacyPlaylistUrl(u) || u);
      if (urls.length === 0) {
        const err =
          'Invalid IPTV URL. Please enter one or more valid HTTP or HTTPS M3U/M3U8 links.';
        setPlaylistError(err);
        throw new Error(err);
      }

      setIsLoadingPlaylist(true);
      setPlaylistError(null);
      try {
        const addedPlaylists: IPTVPlaylist[] = [];
        let firstActivatedId: string | null = null;
        let firstActivatedChannels: IPTVChannel[] = [];
        const baseName = name.trim() || 'Custom IPTV Playlist';

        for (let i = 0; i < urls.length; i++) {
          const singleUrl = urls[i];

          // Prevent duplicate playlist imports (Section 30)
          const existingDuplicate = [
            ...defaultPlaylists,
            ...customPlaylists,
          ].find((p) => p.url?.toLowerCase() === singleUrl.toLowerCase());

          if (existingDuplicate) {
            const res = await fetchAndParsePlaylist(existingDuplicate, {
              preferCache: true,
            });
            if (i === 0) {
              firstActivatedId = existingDuplicate.id;
              firstActivatedChannels = res.channels;
            }
            addToast(
              `Playlist "${existingDuplicate.name}" is already imported.`,
              'info'
            );
            continue;
          }

          const rawText = await fetchRemoteTextResource(
            singleUrl,
            settings.useCorsProxyFallback
          );
          const id = `custom_${Date.now()}_${i}`;
          const cleanName =
            urls.length === 1 ? baseName : `${baseName} ${i + 1}`;
          const parsed = parseM3UPlaylist(rawText, id, cleanName);

          const newPlaylist: IPTVPlaylist = {
            id,
            name: cleanName,
            type: 'remote',
            url: singleUrl,
            channelCount: parsed.length,
            lastUpdated: Date.now(),
            status: 'connected',
            fromCache: false,
          };

          await savePlaylistToIndexedDB(id, parsed);
          cacheParsedChannels(id, parsed);
          setRawChannelsByPlaylist((prev) => ({ ...prev, [id]: parsed }));
          addedPlaylists.push(newPlaylist);

          if (i === 0) {
            firstActivatedId = id;
            firstActivatedChannels = parsed;
          }
        }

        if (addedPlaylists.length > 0) {
          setCustomPlaylists((prev) => {
            const updated = [...addedPlaylists, ...prev];
            saveCustomPlaylists(updated);
            return updated;
          });
          addToast(
            `Imported ${addedPlaylists.length} playlist(s) with ${addedPlaylists
              .reduce((acc, p) => acc + p.channelCount, 0)
              .toLocaleString()} channels.`,
            'success'
          );
        }

        if (activateImmediately && firstActivatedId) {
          setActivePlaylistId(firstActivatedId);
          saveActivePlaylistId(firstActivatedId);
          if (firstActivatedChannels.length > 0) {
            setCurrentChannel(firstActivatedChannels[0]);
          }
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Playlist could not be loaded.';
        setPlaylistError(msg);
        addToast(msg, 'error');
        throw new Error(msg);
      } finally {
        setIsLoadingPlaylist(false);
      }
    },
    [
      addToast,
      customPlaylists,
      defaultPlaylists,
      fetchAndParsePlaylist,
      settings.useCorsProxyFallback,
    ]
  );

  const changeQuickIptvLink = useCallback(
    async (url: string, name = 'Custom IPTV Link') => {
      await addRemotePlaylist(name, url, true);
    },
    [addRemotePlaylist]
  );

  const uploadM3UFile = useCallback(
    async (
      name: string,
      fileContent: string,
      activateImmediately = true
    ) => {
      setIsLoadingPlaylist(true);
      setPlaylistError(null);
      try {
        const id = `file_${Date.now()}`;
        const cleanName = name.trim() || 'Uploaded M3U Playlist';
        const parsed = parseM3UPlaylist(fileContent, id, cleanName);

        const newPlaylist: IPTVPlaylist = {
          id,
          name: cleanName,
          type: 'file',
          rawContent: fileContent,
          channelCount: parsed.length,
          lastUpdated: Date.now(),
          status: 'connected',
          fromCache: false,
        };

        await savePlaylistToIndexedDB(id, parsed);
        cacheParsedChannels(id, parsed);
        setRawChannelsByPlaylist((prev) => ({ ...prev, [id]: parsed }));

        setCustomPlaylists((prev) => {
          const updated = [newPlaylist, ...prev];
          saveCustomPlaylists(updated);
          return updated;
        });

        addToast(
          `Uploaded "${cleanName}" (${parsed.length.toLocaleString()} channels).`,
          'success'
        );

        if (activateImmediately) {
          setActivePlaylistId(id);
          saveActivePlaylistId(id);
          if (parsed.length > 0) {
            setCurrentChannel(parsed[0]);
          }
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Invalid M3U file format.';
        setPlaylistError(msg);
        addToast(msg, 'error');
        throw new Error(msg);
      } finally {
        setIsLoadingPlaylist(false);
      }
    },
    [addToast]
  );

  const activatePlaylist = useCallback(
    async (playlistId: string) => {
      if (playlistId === DEFAULT_PLAYLIST_ID) {
        await useDefaultSource();
        return;
      }

      const target =
        defaultPlaylists.find((p) => p.id === playlistId) ||
        customPlaylists.find((p) => p.id === playlistId);
      if (!target) {
        throw new Error('Selected playlist was not found.');
      }

      const existingChannels = channelsByPlaylist[playlistId];
      if (existingChannels && existingChannels.length > 0) {
        setActivePlaylistId(playlistId);
        saveActivePlaylistId(playlistId);
        setCurrentChannel(existingChannels[0]);
        setPlaylistError(null);
        addToast(`Activated "${target.name}".`, 'success');
        return;
      }

      setIsLoadingPlaylist(true);
      setPlaylistError(null);
      try {
        const res = await fetchAndParsePlaylist(target, { preferCache: true });
        if (target.type === 'default') {
          setDefaultPlaylists((prev) =>
            prev.map((p) =>
              p.id === playlistId
                ? {
                    ...p,
                    status: 'connected' as const,
                    channelCount: res.channels.length,
                    lastUpdated: res.lastUpdated,
                    fromCache: res.fromCache,
                    errorMessage: undefined,
                  }
                : p
            )
          );
        } else {
          setCustomPlaylists((prev) => {
            const updated = prev.map((p) =>
              p.id === playlistId
                ? {
                    ...p,
                    status: 'connected' as const,
                    channelCount: res.channels.length,
                    lastUpdated: res.lastUpdated,
                    fromCache: res.fromCache,
                    errorMessage: undefined,
                  }
                : p
            );
            saveCustomPlaylists(updated);
            return updated;
          });
        }
        setActivePlaylistId(playlistId);
        saveActivePlaylistId(playlistId);
        if (res.channels.length > 0) {
          setCurrentChannel(res.channels[0]);
        }
        addToast(`Activated "${target.name}".`, 'success');
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not load selected playlist.';
        if (target.type === 'default') {
          setDefaultPlaylists((prev) =>
            prev.map((p) =>
              p.id === playlistId
                ? { ...p, status: 'error' as const, errorMessage: msg }
                : p
            )
          );
        } else {
          setCustomPlaylists((prev) => {
            const updated = prev.map((p) =>
              p.id === playlistId
                ? { ...p, status: 'error' as const, errorMessage: msg }
                : p
            );
            saveCustomPlaylists(updated);
            return updated;
          });
        }
        setPlaylistError(msg);
        addToast(msg, 'error');
        throw new Error(msg);
      } finally {
        setIsLoadingPlaylist(false);
      }
    },
    [
      addToast,
      channelsByPlaylist,
      customPlaylists,
      defaultPlaylists,
      fetchAndParsePlaylist,
      useDefaultSource,
    ]
  );

  const renamePlaylist = useCallback(
    (playlistId: string, newName: string) => {
      const clean = newName.trim();
      if (!clean || playlistId.startsWith(DEFAULT_PLAYLIST_ID)) return;

      setCustomPlaylists((prev) => {
        const updated = prev.map((p) =>
          p.id === playlistId ? { ...p, name: clean } : p
        );
        saveCustomPlaylists(updated);
        return updated;
      });

      setRawChannelsByPlaylist((prev) => {
        const list = prev[playlistId];
        if (!list) return prev;
        const updatedList = list.map((ch) => ({ ...ch, playlistName: clean }));
        savePlaylistToIndexedDB(playlistId, updatedList).catch(() => {});
        cacheParsedChannels(playlistId, updatedList);
        return { ...prev, [playlistId]: updatedList };
      });

      addToast(`Renamed playlist to "${clean}".`, 'success');
    },
    [addToast]
  );

  const deletePlaylist = useCallback(
    async (playlistId: string) => {
      if (playlistId.startsWith(DEFAULT_PLAYLIST_ID)) return;

      await removePlaylistFromIndexedDB(playlistId);
      removeCachedChannels(playlistId);
      setRawChannelsByPlaylist((prev) => {
        const next = { ...prev };
        delete next[playlistId];
        return next;
      });

      const remaining = customPlaylists.filter((p) => p.id !== playlistId);
      setCustomPlaylists(remaining);
      saveCustomPlaylists(remaining);
      addToast('Removed custom playlist.', 'info');

      if (activePlaylistId === playlistId) {
        if (remaining.length > 0) {
          await activatePlaylist(remaining[0].id);
        } else {
          await useDefaultSource();
        }
      }
    },
    [activePlaylistId, activatePlaylist, addToast, customPlaylists, useDefaultSource]
  );

  const refreshPlaylist = useCallback(
    async (playlistId: string) => {
      const target =
        defaultPlaylists.find((p) => p.id === playlistId) ||
        customPlaylists.find((p) => p.id === playlistId);
      if (!target) return;

      setIsLoadingPlaylist(true);
      setPlaylistError(null);
      try {
        const res = await fetchAndParsePlaylist(target, { preferCache: false });
        if (target.type === 'default') {
          setDefaultPlaylists((prev) =>
            prev.map((p) =>
              p.id === playlistId
                ? {
                    ...p,
                    status: 'connected' as const,
                    channelCount: res.channels.length,
                    lastUpdated: res.lastUpdated,
                    fromCache: res.fromCache,
                    errorMessage: undefined,
                  }
                : p
            )
          );
        } else {
          setCustomPlaylists((prev) => {
            const updated = prev.map((p) =>
              p.id === playlistId
                ? {
                    ...p,
                    status: 'connected' as const,
                    channelCount: res.channels.length,
                    lastUpdated: res.lastUpdated,
                    fromCache: res.fromCache,
                    errorMessage: undefined,
                  }
                : p
            );
            saveCustomPlaylists(updated);
            return updated;
          });
        }
        addToast(
          `Refreshed "${target.name}" (${res.channels.length.toLocaleString()} channels).`,
          'success'
        );
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Failed to refresh playlist.';
        if (target.type === 'default') {
          setDefaultPlaylists((prev) =>
            prev.map((p) =>
              p.id === playlistId
                ? { ...p, status: 'error' as const, errorMessage: msg }
                : p
            )
          );
        } else {
          setCustomPlaylists((prev) => {
            const updated = prev.map((p) =>
              p.id === playlistId
                ? { ...p, status: 'error' as const, errorMessage: msg }
                : p
            );
            saveCustomPlaylists(updated);
            return updated;
          });
        }
        addToast(msg, 'error');
        throw new Error(msg);
      } finally {
        setIsLoadingPlaylist(false);
      }
    },
    [addToast, customPlaylists, defaultPlaylists, fetchAndParsePlaylist]
  );

  const selectChannelToWatch = useCallback((channel: IPTVChannel) => {
    setCurrentChannel(channel);
    setWatchHistory((prev) => {
      const filtered = prev.filter(
        (item) => item.channel.streamUrl !== channel.streamUrl
      );
      const updated: WatchHistoryItem[] = [
        { channel, lastWatchedAt: Date.now() },
        ...filtered,
      ].slice(0, 100);
      saveWatchHistory(updated);
      return updated;
    });
  }, []);

  const isFavorite = useCallback(
    (channelId: string) => {
      return favorites.some((f) => f.id === channelId);
    },
    [favorites]
  );

  const toggleFavorite = useCallback(
    (channel: IPTVChannel) => {
      setFavorites((prev) => {
        const exists = prev.some(
          (f) => f.id === channel.id || f.streamUrl === channel.streamUrl
        );
        const updated = exists
          ? prev.filter(
              (f) => f.id !== channel.id && f.streamUrl !== channel.streamUrl
            )
          : [channel, ...prev];
        saveFavorites(updated);
        addToast(
          exists
            ? `Removed "${channel.name}" from Favorites.`
            : `Added "${channel.name}" to Favorites.`,
          exists ? 'info' : 'success'
        );
        return updated;
      });
    },
    [addToast]
  );

  const clearFavorites = useCallback(() => {
    setFavorites([]);
    saveFavorites([]);
    addToast('Cleared all favorite channels.', 'info');
  }, [addToast]);

  const clearWatchHistory = useCallback(() => {
    setWatchHistory([]);
    saveWatchHistory([]);
    addToast('Cleared watch history.', 'info');
  }, [addToast]);

  // Manual Channel Metadata Corrections (Section 34)
  const saveChannelMetadataOverride = useCallback(
    (
      channel: IPTVChannel,
      override: { country: string; language: string; category: StandardCategory }
    ) => {
      setChannelOverrides((prev) => {
        const updated: Record<string, ChannelMetadataOverride> = {
          ...prev,
          [channel.streamUrl]: {
            country: override.country,
            language: override.language,
            category: override.category,
            updatedAt: Date.now(),
          },
        };
        saveChannelOverridesMap(updated);
        return updated;
      });
      addToast(
        `Saved classification for "${channel.name}" (${override.country} · ${override.language}).`,
        'success'
      );
    },
    [addToast]
  );

  const resetChannelMetadataOverride = useCallback(
    (channel: IPTVChannel) => {
      setChannelOverrides((prev) => {
        const next = { ...prev };
        delete next[channel.streamUrl];
        delete next[channel.tvgId];
        saveChannelOverridesMap(next);
        return next;
      });
      addToast(
        `Restored original playlist classification for "${channel.name}".`,
        'info'
      );
    },
    [addToast]
  );

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...partial };
      saveSettings(updated);
      return updated;
    });
  }, []);

  const clearCachedPlaylistData = useCallback(async () => {
    await clearAllIndexedDBCache();
    addToast('Cleared IndexedDB cached playlist data.', 'success');
  }, [addToast]);

  const importSettingsAndOverrides = useCallback(
    (payload: {
      settings?: Partial<AppSettings>;
      channelOverrides?: Record<string, ChannelMetadataOverride>;
    }) => {
      if (payload.settings && typeof payload.settings === 'object') {
        setSettings((prev) => {
          const merged = { ...prev, ...payload.settings };
          saveSettings(merged);
          return merged;
        });
      }
      if (
        payload.channelOverrides &&
        typeof payload.channelOverrides === 'object'
      ) {
        setChannelOverrides((prev) => {
          const merged = { ...prev, ...payload.channelOverrides };
          saveChannelOverridesMap(merged);
          return merged;
        });
      }
      addToast('Imported settings and channel corrections.', 'success');
    },
    [addToast]
  );

  const resetApplication = useCallback(() => {
    resetAllStorage();
    clearAllIndexedDBCache().catch(() => {});
    setCustomPlaylists([]);
    setFavorites([]);
    setWatchHistory([]);
    setChannelOverrides({});
    setSettings(DEFAULT_SETTINGS);
    setActivePlaylistId(DEFAULT_PLAYLIST_ID);
    setCurrentChannel(null);
    setEpgData({});
    setRawDirectoryChannels([]);
    addToast('Factory reset completed.', 'info');
  }, [addToast]);

  const value: IPTVContextValue = {
    defaultPlaylist,
    defaultPlaylists,
    customPlaylists,
    allPlaylists,
    activePlaylistId,
    activePlaylist,
    channels,
    allAvailableChannels,
    directoryChannels,
    isLoadingPlaylist,
    playlistError,
    fallbackNotice,
    clearFallbackNotice: () => setFallbackNotice(null),
    isSourceModalOpen,
    openSourceModal: () => setIsSourceModalOpen(true),
    closeSourceModal: () => setIsSourceModalOpen(false),
    useDefaultSource,
    changeQuickIptvLink,
    addRemotePlaylist,
    uploadM3UFile,
    activatePlaylist,
    renamePlaylist,
    deletePlaylist,
    refreshPlaylist,
    currentChannel,
    selectChannelToWatch,
    globalSearchQuery,
    setGlobalSearchQuery,
    favorites,
    isFavorite,
    toggleFavorite,
    clearFavorites,
    watchHistory,
    clearWatchHistory,
    channelOverrides,
    editingChannel,
    openEditChannelModal: (ch) => setEditingChannel(ch),
    closeEditChannelModal: () => setEditingChannel(null),
    saveChannelMetadataOverride,
    resetChannelMetadataOverride,
    toasts,
    addToast,
    dismissToast,
    epgData,
    isLoadingEpg,
    epgError,
    loadEpgFromUrl,
    isLoadingDirectory,
    directoryError,
    loadPublicDirectory,
    settings,
    updateSettings,
    clearCachedPlaylistData,
    importSettingsAndOverrides,
    resetApplication,
  };

  return <IPTVContext.Provider value={value}>{children}</IPTVContext.Provider>;
};

export function useIPTV(): IPTVContextValue {
  const ctx = useContext(IPTVContext);
  if (!ctx) {
    throw new Error('useIPTV must be used within an IPTVProvider');
  }
  return ctx;
}
