import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Play, Trash2, Tv } from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { IPTVChannel } from '../types/iptv';

function formatWatchedTimestamp(epochMs: number): string {
  try {
    const diffSeconds = Math.floor((Date.now() - epochMs) / 1000);
    if (diffSeconds < 60) return 'Just now';
    if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
    if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
    return new Date(epochMs).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const RecentlyWatchedPage: React.FC = () => {
  const {
    watchHistory,
    clearWatchHistory,
    selectChannelToWatch,
    currentChannel,
  } = useIPTV();

  const navigate = useNavigate();

  const handlePlay = (channel: IPTVChannel) => {
    selectChannelToWatch(channel);
    navigate('/live');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Recently Watched
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Automatically recorded watch history stored locally in your browser ({watchHistory.length} entries).
          </p>
        </div>

        {watchHistory.length > 0 && (
          <button
            type="button"
            onClick={clearWatchHistory}
            className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Watch History</span>
          </button>
        )}
      </div>

      {watchHistory.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800/80 dark:bg-[#151923]">
          <Clock className="h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
            Your Watch History Is Empty
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Channels you open in the Live TV player will automatically appear here with their last watched timestamp.
          </p>
          <button
            type="button"
            onClick={() => navigate('/live')}
            className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            Go to Live TV
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {watchHistory.map((item) => {
            const { channel, lastWatchedAt } = item;
            const isActive = currentChannel?.id === channel.id;
            return (
              <div
                key={`${channel.id}_${lastWatchedAt}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-blue-500/50 dark:border-slate-800/80 dark:bg-[#151923]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#090B10]">
                    {channel.logo ? (
                      <img
                        src={channel.logo}
                        alt={channel.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                        className="h-full w-full object-contain p-1.5"
                      />
                    ) : (
                      <Tv className="h-5 w-5 text-slate-400" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                      {channel.name}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span>{channel.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px]">
                        Watched {formatWatchedTimestamp(lastWatchedAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handlePlay(channel)}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-white hover:bg-blue-600 dark:bg-[#1F2637] dark:hover:bg-blue-600'
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Watch</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
