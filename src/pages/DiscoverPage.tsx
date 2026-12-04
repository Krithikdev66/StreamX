import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, Globe, Link2, Radio } from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { IPTVChannel, STANDARD_CATEGORIES, StandardCategory } from '../types/iptv';
import {
  extractUniqueCountries,
  extractUniqueLanguages,
  filterAndSortChannels,
} from '../utils/channelFilter';
import { SearchBar } from '../components/SearchBar';
import { ChannelCard } from '../components/ChannelCard';
import { isValidHttpUrl } from '../utils/m3uParser';

export const DiscoverPage: React.FC = () => {
  const {
    allAvailableChannels,
    allPlaylists,
    directoryChannels,
    isLoadingDirectory,
    directoryError,
    loadPublicDirectory,
    settings,
    updateSettings,
    isFavorite,
    toggleFavorite,
    selectChannelToWatch,
    currentChannel,
    globalSearchQuery,
    setGlobalSearchQuery,
    openSourceModal,
    openEditChannelModal,
  } = useIPTV();

  const navigate = useNavigate();

  const [selectedCategory, setSelectedCategory] = useState<StandardCategory | 'All'>('All');
  const [selectedCountry, setSelectedCountry] = useState<string>('All');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [selectedPlaylist, setSelectedPlaylist] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'default' | 'alphabetical' | 'recently_added'>('default');
  const [visibleLimit, setVisibleLimit] = useState(48);

  const [dirUrlInput, setDirUrlInput] = useState(settings.publicDirectoryUrl || '');
  const [dirFeedback, setDirFeedback] = useState<string | null>(null);

  const countries = useMemo(
    () => extractUniqueCountries(allAvailableChannels),
    [allAvailableChannels]
  );

  const languages = useMemo(
    () => extractUniqueLanguages(allAvailableChannels),
    [allAvailableChannels]
  );

  const filteredChannels = useMemo(() => {
    return filterAndSortChannels(allAvailableChannels, {
      searchQuery: globalSearchQuery,
      category: selectedCategory,
      country: selectedCountry,
      language: selectedLanguage,
      playlistId: selectedPlaylist,
      sortBy,
    });
  }, [
    allAvailableChannels,
    globalSearchQuery,
    selectedCategory,
    selectedCountry,
    selectedLanguage,
    selectedPlaylist,
    sortBy,
  ]);

  const handleWatch = (channel: IPTVChannel) => {
    selectChannelToWatch(channel);
    navigate('/live');
  };

  const handleResetFilters = () => {
    setGlobalSearchQuery('');
    setSelectedCategory('All');
    setSelectedCountry('All');
    setSelectedLanguage('All');
    setSelectedPlaylist('All');
    setSortBy('default');
    setVisibleLimit(48);
  };

  const handleConnectDirectory = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirFeedback(null);
    const trimmed = dirUrlInput.trim();
    if (!isValidHttpUrl(trimmed)) {
      setDirFeedback('Please enter a valid HTTP or HTTPS M3U directory URL.');
      return;
    }
    updateSettings({ publicDirectoryUrl: trimmed });
    await loadPublicDirectory(trimmed);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Discover Channels
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Search and filter across all imported playlists and authorized public IPTV channel directories.
          </p>
        </div>

        <button
          type="button"
          onClick={openSourceModal}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
        >
          <Radio className="h-3.5 w-3.5" />
          <span>Import Playlist</span>
        </button>
      </div>

      {/* Authorized Public IPTV Directory Notice / Configuration (only shown when no playlists are loaded) */}
      {allAvailableChannels.length === 0 && directoryChannels.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#151923]">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                <Globe className="h-4 w-4" />
                <span>Authorized Public Channel Directory</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No channels are currently loaded. You can import your own M3U playlists via
                &quot;IPTV SOURCE&quot; or connect a public IPTV directory URL here.
              </p>
              {(directoryError || dirFeedback) && (
                <p className="text-xs text-rose-500">{dirFeedback || directoryError}</p>
              )}
            </div>

            <form
              onSubmit={handleConnectDirectory}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="relative min-w-[260px]">
                <Link2 className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="url"
                  value={dirUrlInput}
                  onChange={(e) => setDirUrlInput(e.target.value)}
                  placeholder="https://example.com/public-directory.m3u"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
                />
              </div>
              <button
                type="submit"
                disabled={isLoadingDirectory}
                className="rounded-xl border border-slate-200 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-blue-600 transition-colors whitespace-nowrap"
              >
                {isLoadingDirectory ? 'Loading Directory...' : 'Connect Directory'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Search & Multi-Dimensional Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800/80 dark:bg-[#151923]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <SearchBar
              value={globalSearchQuery}
              onChange={(val) => {
                setGlobalSearchQuery(val);
                setVisibleLimit(48);
              }}
              placeholder="Search by channel name, country, language, category..."
            />
          </div>

          {/* Category Filter */}
          <div className="md:col-span-2">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value as StandardCategory | 'All');
                setVisibleLimit(48);
              }}
              aria-label="Filter by category"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-100"
            >
              <option value="All">All Categories</option>
              {STANDARD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Country Filter */}
          <div className="md:col-span-2">
            <select
              value={selectedCountry}
              onChange={(e) => {
                setSelectedCountry(e.target.value);
                setVisibleLimit(48);
              }}
              aria-label="Filter by country"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-100"
            >
              <option value="All">All Countries ({countries.length})</option>
              {countries.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
          </div>

          {/* Language Filter */}
          <div className="md:col-span-3">
            <select
              value={selectedLanguage}
              onChange={(e) => {
                setSelectedLanguage(e.target.value);
                setVisibleLimit(48);
              }}
              aria-label="Filter by language"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-100"
            >
              <option value="All">All Languages ({languages.length})</option>
              {languages.map((l) => (
                <option key={l.name} value={l.name}>
                  {l.name} ({l.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Second Filter Row: Playlist filter + Sort order + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Playlist:
              </span>
              <select
                value={selectedPlaylist}
                onChange={(e) => {
                  setSelectedPlaylist(e.target.value);
                  setVisibleLimit(48);
                }}
                aria-label="Filter by playlist"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-100"
              >
                <option value="All">All Loaded Sources</option>
                {allPlaylists.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name}
                  </option>
                ))}
                {directoryChannels.length > 0 && (
                  <option value="public_directory">Authorized Public Directory</option>
                )}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Sort By:
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#090B10]">
                {(
                  [
                    { id: 'default', label: 'Default' },
                    { id: 'alphabetical', label: 'A–Z' },
                    { id: 'recently_added', label: 'Recently Added' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSortBy(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      sortBy === tab.id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Showing {Math.min(visibleLimit, filteredChannels.length)} of{' '}
              {filteredChannels.length.toLocaleString()} channels
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Reset Filters
            </button>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {filteredChannels.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800/80 dark:bg-[#151923]">
          <Compass className="h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
            No Channels Match Your Filter Criteria
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {allAvailableChannels.length === 0
              ? 'No channels are loaded yet. Connect an authorized M3U/M3U8 playlist via IPTV SOURCE to start discovering channels.'
              : 'Try adjusting your search keywords, country, language, or category filters.'}
          </p>
          <div className="mt-4 flex items-center gap-3">
            {allAvailableChannels.length === 0 ? (
              <button
                type="button"
                onClick={openSourceModal}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Open IPTV Source Manager
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Clear All Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredChannels.slice(0, visibleLimit).map((ch) => (
              <ChannelCard
                key={ch.id}
                channel={ch}
                isFavorite={isFavorite(ch.id)}
                isActive={currentChannel?.id === ch.id}
                onWatch={handleWatch}
                onToggleFavorite={toggleFavorite}
                onEditMetadata={openEditChannelModal}
              />
            ))}
          </div>

          {visibleLimit < filteredChannels.length && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 48)}
                className="rounded-xl border border-slate-200 bg-white px-6 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Load More Channels ({filteredChannels.length - visibleLimit} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
