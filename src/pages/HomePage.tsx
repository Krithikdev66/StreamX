import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Compass,
  FileUp,
  Film,
  Flame,
  FolderKanban,
  Globe2,
  GraduationCap,
  Link2,
  Music,
  Newspaper,
  Play,
  Radio,
  Sparkles,
  Trophy,
  Tv,
} from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { IPTVChannel, StandardCategory } from '../types/iptv';
import { ChannelCard } from '../components/ChannelCard';
import { extractMultipleHttpUrls } from '../utils/m3uParser';

const POPULAR_CATEGORIES: {
  name: StandardCategory | 'Indian';
  description: string;
  icon: React.ElementType;
}[] = [
  { name: 'Indian', description: 'Hindi, Tamil, Telugu, Malayalam & regional live TV', icon: Globe2 },
  { name: 'Sports', description: 'Live matches, leagues & tournaments', icon: Trophy },
  { name: 'News', description: '24/7 global & financial journalism', icon: Newspaper },
  { name: 'Entertainment', description: 'Prime time shows, variety & series', icon: Sparkles },
  { name: 'Movies', description: 'Box office cinema & feature films', icon: Film },
  { name: 'Music', description: 'Concerts, hits & live music television', icon: Music },
  { name: 'Kids', description: 'Animation, family & junior broadcasts', icon: Tv },
  { name: 'Documentary', description: 'Nature, history, science & wildlife', icon: BookOpen },
  { name: 'Education', description: 'Academic lectures & skill channels', icon: GraduationCap },
  { name: 'Regional', description: 'International & local broadcasts', icon: Globe2 },
];

export const HomePage: React.FC = () => {
  const {
    channels,
    activePlaylist,
    isLoadingPlaylist,
    playlistError,
    watchHistory,
    isFavorite,
    toggleFavorite,
    selectChannelToWatch,
    openSourceModal,
    changeQuickIptvLink,
    uploadM3UFile,
    currentChannel,
  } = useIPTV();

  const navigate = useNavigate();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [quickUrl, setQuickUrl] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const playableChannels = useMemo(
    () =>
      channels.filter(
        (ch) =>
          ch.streamUrl.startsWith('http://') || ch.streamUrl.startsWith('https://')
      ),
    [channels]
  );

  const featuredChannel: IPTVChannel | null = useMemo(() => {
    if (currentChannel && playableChannels.some((c) => c.id === currentChannel.id)) {
      return currentChannel;
    }
    return playableChannels.length > 0 ? playableChannels[0] : null;
  }, [currentChannel, playableChannels]);

  const continueWatchingChannels = useMemo(() => {
    return watchHistory
      .map((item) => item.channel)
      .filter(
        (ch) =>
          ch.streamUrl.startsWith('http://') || ch.streamUrl.startsWith('https://')
      )
      .slice(0, 4);
  }, [watchHistory]);

  const trendingChannels = useMemo(() => {
    return playableChannels.slice(0, 8);
  }, [playableChannels]);

  const recentlyAddedChannels = useMemo(() => {
    return [...playableChannels]
      .sort((a, b) => b.addedAt - a.addedAt)
      .slice(0, 8);
  }, [playableChannels]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    let indianCount = 0;
    for (const ch of playableChannels) {
      map.set(ch.category, (map.get(ch.category) || 0) + 1);
      if (ch.country.toLowerCase() === 'india') {
        indianCount += 1;
      }
    }
    map.set('Indian', indianCount);
    return map;
  }, [playableChannels]);

  const handleWatchChannel = (channel: IPTVChannel) => {
    selectChannelToWatch(channel);
    navigate('/live');
  };

  const handleQuickSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    const urls = extractMultipleHttpUrls(quickUrl);
    if (urls.length === 0) {
      setSetupError('Please enter one or more valid HTTP or HTTPS M3U/M3U8 playlist links.');
      return;
    }
    try {
      await changeQuickIptvLink(quickUrl, 'Custom IPTV Source');
      setQuickUrl('');
    } catch (err: unknown) {
      setSetupError(
        err instanceof Error ? err.message : 'Unable to connect to playlist URL.'
      );
    }
  };

  const handleQuickFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSetupError(null);
    try {
      const content = await file.text();
      const name = file.name.replace(/\.(m3u8?|txt)$/i, '');
      await uploadM3UFile(name, content, true);
    } catch (err: unknown) {
      setSetupError(
        err instanceof Error ? err.message : 'Could not parse uploaded M3U file.'
      );
    }
  };

  return (
    <div className="space-y-10">
      {/* A. HERO SECTION */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800 bg-[#151923]">
        {/* Background Visual Layer */}
        <div className="absolute inset-0">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/streamx_hero_cinema_backdrop_1796310373382.jpg"
              alt="StreamX Global Broadcast Studio"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover opacity-45"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#090B10] via-[#151923] to-blue-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#090B10] via-[#090B10]/85 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-transparent to-black/30" />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 flex flex-col justify-between gap-8 p-6 sm:p-10 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-blue-400">
              <span>StreamX – Your Live TV Universe</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">
                Source: {activePlaylist.name}
              </span>
              {featuredChannel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-emerald-400">
                    FEATURED LIVE CHANNEL
                  </span>
                </>
              )}
            </div>

            {featuredChannel ? (
              <>
                <h1
                  style={{ textWrap: 'balance' }}
                  className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl"
                >
                  {featuredChannel.name}
                </h1>
                <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                  Watch live {featuredChannel.category.toLowerCase()} broadcast from{' '}
                  {featuredChannel.country} ({featuredChannel.language}). Instant HLS
                  and HTML5 adaptive streaming powered by your active playlist.
                </p>
              </>
            ) : (
              <>
                <h1
                  style={{ textWrap: 'balance' }}
                  className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl"
                >
                  Your Live Television Universe, Ready to Stream
                </h1>
                <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                  Connect an authorized M3U/M3U8 IPTV playlist or upload a local channel
                  file to unlock live television, automatic category sorting, and XMLTV EPG
                  schedules.
                </p>
              </>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {featuredChannel ? (
                <button
                  type="button"
                  onClick={() => handleWatchChannel(featuredChannel)}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Watch Live</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openSourceModal}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <Radio className="h-4 w-4" />
                  <span>Connect IPTV Source</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('/discover')}
                className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-2.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Compass className="h-4 w-4" />
                <span>Browse Channels</span>
              </button>
            </div>
          </div>

          {/* Right Summary Card */}
          <div className="w-full max-w-xs rounded-xl border border-slate-800 bg-[#090B10]/90 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Active IPTV Source</span>
              <button
                type="button"
                onClick={openSourceModal}
                className="font-semibold text-blue-400 hover:underline"
              >
                Manage
              </button>
            </div>
            <p className="mt-1 font-display text-sm font-semibold text-white truncate">
              {activePlaylist.name}
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
              <span className="text-slate-400">Playable Channels</span>
              <span className="font-mono font-bold text-white">
                {playableChannels.length.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SETUP / ONBOARDING CARD WHEN NO DEFAULT URL IS CONFIGURED OR 0 CHANNELS LOADED */}
      {!isLoadingPlaylist && playableChannels.length === 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800/80 dark:bg-[#151923]">
          <div className="max-w-3xl space-y-4">
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider">
                {activePlaylist.status === 'unconfigured'
                  ? 'Default IPTV Source Not Configured'
                  : 'No Playable Channels Loaded'}
              </span>
            </div>

            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Configure Your Default IPTV Playlist or Connect a Custom M3U Source
            </h2>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {activePlaylist.status === 'unconfigured' ? (
                <>
                  The administrator placeholder{' '}
                  <code className="font-mono text-blue-600 dark:text-blue-400">
                    VITE_DEFAULT_IPTV_URL=&quot;ADMIN_CONFIGURED_PLAYLIST_URL&quot;
                  </code>{' '}
                  has not been assigned a live M3U/M3U8 playlist link yet. Administrators
                  can set <code className="font-mono">VITE_DEFAULT_IPTV_URL</code> in the
                  environment configuration, or you can immediately connect your own custom
                  M3U/M3U8 playlist link or upload a local <code className="font-mono">.m3u</code>{' '}
                  file below.
                </>
              ) : (
                playlistError ||
                'Your active playlist currently has no playable channels. Connect a valid M3U/M3U8 URL or upload a local file below.'
              )}
            </p>

            {setupError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300">
                {setupError}
              </div>
            )}

            <form
              onSubmit={handleQuickSetupSubmit}
              className="flex flex-col gap-3 pt-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="Enter 1 or multiple M3U / M3U8 playlist URLs separated by commas or spaces..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
                />
              </div>
              <button
                type="submit"
                disabled={isLoadingPlaylist}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
              >
                Connect Playlist URL
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".m3u,.m3u8,.txt"
                onChange={handleQuickFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <FileUp className="h-4 w-4" />
                <span>Upload M3U File</span>
              </button>
            </form>
          </div>
        </section>
      )}

      {/* B. CONTINUE WATCHING */}
      {continueWatchingChannels.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Continue Watching
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Jump right back into your recently streamed live broadcasts
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              View History
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {continueWatchingChannels.map((ch) => (
              <ChannelCard
                key={`continue_${ch.id}`}
                channel={ch}
                isFavorite={isFavorite(ch.id)}
                isActive={currentChannel?.id === ch.id}
                onWatch={handleWatchChannel}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* C. TRENDING LIVE CHANNELS */}
      {trendingChannels.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-blue-500" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Trending Live Channels
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Available live streams from {activePlaylist.name}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/live')}
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Open Live TV
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {trendingChannels.map((ch) => (
              <ChannelCard
                key={`trending_${ch.id}`}
                channel={ch}
                isFavorite={isFavorite(ch.id)}
                isActive={currentChannel?.id === ch.id}
                onWatch={handleWatchChannel}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* D. POPULAR CATEGORIES */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-purple-500" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Popular Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Browse channels automatically organized by M3U group-title
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            All Categories
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const count = categoryCounts.get(cat.name) || 0;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => navigate(`/categories?category=${encodeURIComponent(cat.name)}`)}
                className="group flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-blue-500 dark:border-slate-800/80 dark:bg-[#151923] dark:hover:border-blue-500"
              >
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {cat.description}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-400 dark:text-slate-500">
                  {count} ch
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* E. RECENTLY ADDED CHANNELS */}
      {recentlyAddedChannels.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recently Added Channels
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Newly discovered streams from your active IPTV playlist
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/discover')}
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Discover More
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {recentlyAddedChannels.map((ch) => (
              <ChannelCard
                key={`recent_${ch.id}`}
                channel={ch}
                isFavorite={isFavorite(ch.id)}
                isActive={currentChannel?.id === ch.id}
                onWatch={handleWatchChannel}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
