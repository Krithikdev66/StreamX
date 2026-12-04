import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Play, Radio, Tv } from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { STANDARD_CATEGORIES, StandardCategory } from '../types/iptv';
import { VideoPlayer } from '../components/VideoPlayer';
import { EPGDisplay } from '../components/EPGDisplay';
import { SearchBar } from '../components/SearchBar';
import { filterAndSortChannels } from '../utils/channelFilter';

export const LiveTVPage: React.FC = () => {
  const {
    channels,
    currentChannel,
    selectChannelToWatch,
    isFavorite,
    toggleFavorite,
    epgData,
    isLoadingEpg,
    settings,
    updateSettings,
    openSourceModal,
    activePlaylist,
    allPlaylists,
    activePlaylistId,
    activatePlaylist,
  } = useIPTV();

  const navigate = useNavigate();
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<StandardCategory | 'Indian' | 'All'>('All');

  const filteredChannels = useMemo(() => {
    return filterAndSortChannels(channels, {
      searchQuery: sidebarSearch,
      category: selectedCategory,
    });
  }, [channels, sidebarSearch, selectedCategory]);

  const currentIndex = useMemo(() => {
    if (!currentChannel) return -1;
    return filteredChannels.findIndex((c) => c.id === currentChannel.id);
  }, [filteredChannels, currentChannel]);

  const handlePreviousChannel = () => {
    if (currentIndex > 0) {
      selectChannelToWatch(filteredChannels[currentIndex - 1]);
    }
  };

  const handleNextChannel = () => {
    if (currentIndex >= 0 && currentIndex < filteredChannels.length - 1) {
      selectChannelToWatch(filteredChannels[currentIndex + 1]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Live TV Player
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active Source: {activePlaylist.name} · {channels.length.toLocaleString()} channels available
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={activePlaylistId}
            onChange={(e) => {
              activatePlaylist(e.target.value).catch(() => {});
            }}
            aria-label="Select IPTV Source"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-[#151923] dark:text-slate-200"
          >
            {allPlaylists.map((pl) => (
              <option key={pl.id} value={pl.id}>
                {pl.name} ({pl.channelCount} ch)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openSourceModal}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            <Radio className="h-3.5 w-3.5 text-blue-500" />
            <span>Manage Sources</span>
          </button>
        </div>
      </div>

      {/* Main 12-Column Grid: Video Player & EPG on Left, Instant Channel Switcher on Right */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <VideoPlayer
            channel={currentChannel}
            autoplay={settings.autoplay}
            preferredQuality={settings.preferredQuality}
            initialVolume={settings.playerVolume}
            initialMuted={settings.playerMuted}
            autoplayNextOnError={settings.autoplayNextOnError}
            arrowKeyChannelZapping={settings.arrowKeyChannelZapping}
            onVolumePersist={(vol, muted) =>
              updateSettings({ playerVolume: vol, playerMuted: muted })
            }
            isFavorite={currentChannel ? isFavorite(currentChannel.id) : false}
            onToggleFavorite={toggleFavorite}
            onPreviousChannel={handlePreviousChannel}
            onNextChannel={handleNextChannel}
            hasPrevious={currentIndex > 0}
            hasNext={currentIndex >= 0 && currentIndex < filteredChannels.length - 1}
          />

          <EPGDisplay
            channel={currentChannel}
            epgData={epgData}
            isLoadingEpg={isLoadingEpg}
            onConfigureEpgClick={() => navigate('/settings')}
          />
        </div>

        {/* Right Column: Live Channel Switcher List */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#151923] xl:col-span-4 xl:h-[720px]">
          <div className="border-b border-slate-200 p-4 space-y-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Channel Lineup
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {filteredChannels.length} channels
              </span>
            </div>

            <SearchBar
              value={sidebarSearch}
              onChange={setSidebarSearch}
              placeholder="Filter channel lineup..."
            />

            {/* Category filter tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['All', 'Indian', ...STANDARD_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#090B10] dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 max-h-[520px] xl:max-h-none">
            {filteredChannels.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <Tv className="h-8 w-8 text-slate-400" />
                <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  No matching channels in lineup
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {channels.length === 0
                    ? 'Click "IPTV SOURCE" in the header to connect a playlist.'
                    : 'Try clearing your search or category filter.'}
                </p>
              </div>
            ) : (
              filteredChannels.slice(0, 300).map((ch) => {
                const isSelected = currentChannel?.id === ch.id;
                const fav = isFavorite(ch.id);
                return (
                  <div
                    key={ch.id}
                    onClick={() => selectChannelToWatch(ch)}
                    className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors ${
                      isSelected
                        ? 'bg-blue-600/10 dark:bg-blue-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-[#1A2030]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#090B10]">
                        {ch.logo ? (
                          <img
                            src={ch.logo}
                            alt={ch.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display =
                                'none';
                            }}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <Tv className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`truncate font-display text-xs font-semibold ${
                            isSelected
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {ch.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {ch.category} · {ch.country}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(ch);
                        }}
                        aria-label="Toggle favorite"
                        className={`flex h-7 w-7 items-center justify-center rounded-md ${
                          fav
                            ? 'text-rose-500'
                            : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                      </button>
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600/10 text-blue-600 dark:text-blue-400">
                        <Play className="h-3 w-3 fill-current" />
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
