import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FolderKanban } from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { IPTVChannel, STANDARD_CATEGORIES, StandardCategory } from '../types/iptv';
import { ChannelCard } from '../components/ChannelCard';
import { SearchBar } from '../components/SearchBar';
import { filterAndSortChannels } from '../utils/channelFilter';

export const CategoryPage: React.FC = () => {
  const {
    channels,
    isFavorite,
    toggleFavorite,
    selectChannelToWatch,
    currentChannel,
    openSourceModal,
  } = useIPTV();

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  type CategoryTab = StandardCategory | 'Indian' | 'All';
  const isValidCategoryTab = (val: string | null): val is CategoryTab =>
    val === 'Indian' ||
    val === 'All' ||
    (val !== null && STANDARD_CATEGORIES.includes(val as StandardCategory));

  const initialParam = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState<CategoryTab>(
    isValidCategoryTab(initialParam) ? initialParam : 'All'
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const paramCat = searchParams.get('category');
    if (paramCat === 'Indian' || (paramCat && STANDARD_CATEGORIES.includes(paramCat as StandardCategory))) {
      setSelectedCategory(paramCat as CategoryTab);
    }
  }, [searchParams]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    let indianCount = 0;
    for (const ch of channels) {
      map.set(ch.category, (map.get(ch.category) || 0) + 1);
      if (ch.country.toLowerCase() === 'india') {
        indianCount += 1;
      }
    }
    map.set('Indian', indianCount);
    return map;
  }, [channels]);

  const filteredChannels = useMemo(() => {
    return filterAndSortChannels(channels, {
      category: selectedCategory,
      searchQuery,
    });
  }, [channels, selectedCategory, searchQuery]);

  const handleSelectCategory = (cat: CategoryTab) => {
    setSelectedCategory(cat);
    if (cat === 'All') {
      setSearchParams({});
    } else {
      setSearchParams({ category: cat });
    }
  };

  const handleWatch = (channel: IPTVChannel) => {
    selectChannelToWatch(channel);
    navigate('/live');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Channel Categories
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Channels automatically organized by M3U group-title into 10 standard categories. Uncategorized streams are placed under General.
          </p>
        </div>
        <div className="w-full sm:w-72">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Filter within category..."
          />
        </div>
      </div>

      {/* Category Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleSelectCategory('All')}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            selectedCategory === 'All'
              ? 'border-blue-500 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <span>All Categories</span>
          <span className="font-mono text-[11px] opacity-80">
            {channels.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectCategory('Indian')}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            selectedCategory === 'Indian'
              ? 'border-blue-500 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <span>Indian</span>
          <span className="font-mono text-[11px] opacity-80">
            {categoryCounts.get('Indian') || 0}
          </span>
        </button>

        {STANDARD_CATEGORIES.map((cat) => {
          const count = categoryCounts.get(cat) || 0;
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectCategory(cat)}
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <span>{cat}</span>
              <span className="font-mono text-[11px] opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Channel Grid */}
      {filteredChannels.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800/80 dark:bg-[#151923]">
          <FolderKanban className="h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
            No Channels Found in {selectedCategory}
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {channels.length === 0
              ? 'Connect an M3U/M3U8 playlist source to automatically populate channel categories.'
              : 'Try selecting another category tab or clearing your search filter.'}
          </p>
          {channels.length === 0 && (
            <button
              type="button"
              onClick={openSourceModal}
              className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Configure IPTV Source
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredChannels.slice(0, 120).map((ch) => (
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
