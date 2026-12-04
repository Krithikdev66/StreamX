import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Edit3,
  Heart,
  Loader2,
  Play,
  RefreshCw,
  Tv,
  XCircle,
} from 'lucide-react';
import { IPTVChannel, StreamAvailabilityStatus } from '../types/iptv';
import {
  getChannelInitials,
  isLogoKnownBroken,
  markLogoAsBroken,
  markLogoAsVerified,
} from '../utils/logoCache';
import {
  checkChannelStreamAvailability,
  getCachedStreamAvailability,
} from '../utils/streamChecker';

interface ChannelCardProps {
  channel: IPTVChannel;
  isFavorite: boolean;
  isActive?: boolean;
  onWatch: (channel: IPTVChannel) => void;
  onToggleFavorite: (channel: IPTVChannel) => void;
  onEditMetadata?: (channel: IPTVChannel) => void;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  isFavorite,
  isActive = false,
  onWatch,
  onToggleFavorite,
  onEditMetadata,
}) => {
  const [imgError, setImgError] = useState(() =>
    isLogoKnownBroken(channel.logo)
  );
  const [availability, setAvailability] = useState<StreamAvailabilityStatus>(
    () => getCachedStreamAvailability(channel.streamUrl)?.status || 'unknown'
  );

  const initials = getChannelInitials(channel.name);

  const handleCheckAvailability = async (
    e: React.MouseEvent,
    forceRetry = false
  ) => {
    e.stopPropagation();
    if (availability === 'checking') return;
    setAvailability('checking');
    const result = await checkChannelStreamAvailability(
      channel.streamUrl,
      forceRetry
    );
    setAvailability(result.status);
  };

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-xl border p-4 transition-all duration-150 ${
        isActive
          ? 'border-blue-500 bg-slate-100 dark:bg-[#1A2030]'
          : 'border-slate-200 bg-white hover:border-blue-500/50 dark:border-slate-800/80 dark:bg-[#151923] dark:hover:border-blue-500/50'
      }`}
    >
      {/* Top row: Channel Logo + Status / Edit / Favorite Actions */}
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200/80 bg-slate-100 dark:border-slate-800 dark:bg-[#090B10]">
            {channel.logo && !imgError ? (
              <img
                src={channel.logo}
                alt={`${channel.name} logo`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={() => markLogoAsVerified(channel.logo)}
                onError={() => {
                  markLogoAsBroken(channel.logo);
                  setImgError(true);
                }}
                className="h-full w-full object-contain p-1.5"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-500 dark:text-slate-400">
                {initials ? (
                  <span className="font-display text-sm font-bold tracking-tight">
                    {initials}
                  </span>
                ) : (
                  <Tv className="h-5 w-5" />
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isActive && (
              <span className="font-mono text-[10px] font-semibold tracking-wider text-blue-600 dark:text-blue-400">
                PLAYING
              </span>
            )}

            {/* On-Demand Stream Availability Checker Button (revealed on hover or when checked) */}
            <button
              type="button"
              onClick={(e) =>
                handleCheckAvailability(e, availability === 'unavailable')
              }
              title={
                availability === 'available'
                  ? 'Stream Verified Available (Click to re-check)'
                  : availability === 'unavailable'
                  ? 'Stream Unavailable (Click to retry check)'
                  : availability === 'checking'
                  ? 'Checking stream reachability...'
                  : 'Check if stream is reachable'
              }
              aria-label="Check stream availability"
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[10px] font-mono font-medium transition-all ${
                availability === 'unknown'
                  ? 'opacity-0 group-hover:opacity-100 focus:opacity-100 border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-400 dark:hover:text-slate-200'
                  : availability === 'available'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : availability === 'unavailable'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#090B10]'
              }`}
            >
              {availability === 'checking' ? (
                <Loader2 className="h-3 w-3 animate-spin text-blue-500" />
              ) : availability === 'available' ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Available</span>
                </>
              ) : availability === 'unavailable' ? (
                <>
                  <XCircle className="h-3 w-3" />
                  <span className="hidden sm:inline">Retry</span>
                  <RefreshCw className="h-2.5 w-2.5 ml-0.5" />
                </>
              ) : (
                <Activity className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Manual Country/Language Classification Edit Button (revealed on hover or when overridden) */}
            {onEditMetadata && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditMetadata(channel);
                }}
                title="Correct channel country or language"
                aria-label={`Edit classification for ${channel.name}`}
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-all ${
                  channel.hasManualOverride
                    ? 'border-purple-500/40 bg-purple-500/10 text-purple-500'
                    : 'opacity-0 group-hover:opacity-100 focus:opacity-100 border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-700 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(channel);
              }}
              aria-label={
                isFavorite
                  ? `Remove ${channel.name} from favorites`
                  : `Add ${channel.name} to favorites`
              }
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                isFavorite
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                  : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-700 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Channel Title & Unboxed Metadata */}
        <div className="mt-3.5">
          <h3
            title={channel.name}
            className="truncate font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {channel.name}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-blue-600 dark:text-blue-400">
              {channel.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[110px]" title={channel.country}>
              {channel.country}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[100px]" title={channel.language}>
              {channel.language}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono text-[11px] uppercase tracking-wider ${
                availability === 'unavailable'
                  ? 'text-rose-500'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {availability === 'available'
                ? 'ONLINE'
                : availability === 'unavailable'
                ? 'OFFLINE'
                : 'LIVE'}
            </span>
          </div>
        </div>
      </div>

      {/* Watch Action Button */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/70">
        <button
          type="button"
          onClick={() => onWatch(channel)}
          className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isActive
              ? 'bg-blue-600 text-white hover:bg-blue-500'
              : 'bg-slate-900 text-white hover:bg-blue-600 dark:bg-[#1F2637] dark:text-slate-100 dark:hover:bg-blue-600 dark:hover:text-white'
          }`}
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>{isActive ? 'Watching Live' : 'Watch Live'}</span>
        </button>
      </div>
    </div>
  );
};
