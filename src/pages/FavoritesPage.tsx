import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { IPTVChannel } from '../types/iptv';
import { ChannelCard } from '../components/ChannelCard';
import { SearchBar } from '../components/SearchBar';
import { filterAndSortChannels } from '../utils/channelFilter';

export const FavoritesPage: React.FC = () => {
  const {
    favorites,
    isFavorite,
    toggleFavorite,
    clearFavorites,
    selectChannelToWatch,
    currentChannel,
  } = useIPTV();

  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFavorites = useMemo(() => {
    return filterAndSortChannels(favorites, { searchQuery });
  }, [favorites, searchQuery]);

  const handleWatch = (channel: IPTVChannel) => {
    selectChannelToWatch(channel);
    navigate('/live');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Favorite Channels
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Quickly access and stream your saved live TV channels ({favorites.length} saved).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-64">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search favorites..."
            />
          </div>
          {favorites.length > 0 && (
            <button
              type="button"
              onClick={clearFavorites}
              className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Favorites</span>
            </button>
          )}
        </div>
      </div>

      {filteredFavorites.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800/80 dark:bg-[#151923]">
          <Heart className="h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
            {favorites.length === 0
              ? 'No Favorite Channels Saved Yet'
              : 'No Matching Favorites'}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {favorites.length === 0
              ? 'Click the heart icon on any channel card or inside the Live TV player to bookmark your favorite channels here.'
              : 'Try clearing your search filter.'}
          </p>
          {favorites.length === 0 && (
            <button
              type="button"
              onClick={() => navigate('/discover')}
              className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Browse Channels
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredFavorites.map((ch) => (
            <ChannelCard
              key={ch.id}
              channel={ch}
              isFavorite={isFavorite(ch.id)}
              isActive={currentChannel?.id === ch.id}
              onWatch={handleWatch}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
};
