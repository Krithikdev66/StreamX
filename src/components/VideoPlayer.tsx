import React, { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Activity,
  AlertTriangle,
  Heart,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  Settings2,
  SkipBack,
  SkipForward,
  Tv,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { IPTVChannel } from '../types/iptv';
import {
  isLogoKnownBroken,
  markLogoAsBroken,
  markLogoAsVerified,
} from '../utils/logoCache';

interface VideoPlayerProps {
  channel: IPTVChannel | null;
  autoplay?: boolean;
  preferredQuality?: 'auto' | '1080p' | '720p' | '480p' | '360p';
  initialVolume?: number;
  initialMuted?: boolean;
  autoplayNextOnError?: boolean;
  arrowKeyChannelZapping?: boolean;
  onVolumePersist?: (volume: number, muted: boolean) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (channel: IPTVChannel) => void;
  onPreviousChannel?: () => void;
  onNextChannel?: () => void;
  hasPrevious?: boolean;
  hasNext?: boolean;
}

type ConnectionState =
  | 'idle'
  | 'connecting'
  | 'playing'
  | 'buffering'
  | 'reconnecting'
  | 'paused'
  | 'error';

interface QualityOption {
  index: number; // -1 for Auto
  label: string;
  height?: number;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channel,
  autoplay = true,
  preferredQuality = 'auto',
  initialVolume = 1,
  initialMuted = false,
  autoplayNextOnError = false,
  arrowKeyChannelZapping = true,
  onVolumePersist,
  isFavorite = false,
  onToggleFavorite,
  onPreviousChannel,
  onNextChannel,
  hasPrevious = false,
  hasNext = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const connectStartRef = useRef<number>(0);
  const networkRecoveryAttemptsRef = useRef<number>(0);
  const recoveryTimerRef = useRef<number | null>(null);
  const volumeRef = useRef<number>(initialVolume);
  const isMutedRef = useRef<boolean>(initialMuted);
  const usingProxyRef = useRef<boolean>(false);

  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(initialMuted);
  const [volume, setVolume] = useState(initialVolume);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qualityLevels, setQualityLevels] = useState<QualityOption[]>([]);
  const [selectedQualityIndex, setSelectedQualityIndex] = useState<number>(-1);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<number | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [streamTransport, setStreamTransport] = useState<'direct' | 'proxy'>('direct');
  const [reconnectingHint, setReconnectingHint] = useState<string>(
    'Reconnecting live stream...'
  );
  const [isBrowserOffline, setIsBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Playback Diagnostics State (Section 32)
  const [detectedResolution, setDetectedResolution] = useState<string>('Detecting...');
  const [connectionTimeMs, setConnectionTimeMs] = useState<number | null>(null);
  const [bufferHealthSec, setBufferHealthSec] = useState<number>(0);

  const revealControlsTemporarily = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      window.clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = window.setTimeout(() => {
      setShowControls(false);
      setShowQualityMenu(false);
    }, 2500);
  }, []);

  useEffect(() => {
    if (isPlaying && connectionState === 'playing') {
      revealControlsTemporarily();
    } else {
      setShowControls(true);
      if (controlsTimeoutRef.current) {
        window.clearTimeout(controlsTimeoutRef.current);
      }
    }
    return () => {
      if (controlsTimeoutRef.current) {
        window.clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [isPlaying, connectionState, revealControlsTemporarily]);

  useEffect(() => {
    setLogoError(isLogoKnownBroken(channel?.logo));
  }, [channel?.id, channel?.logo]);

  // Apply persisted volume/mute state to video element without restarting stream
  useEffect(() => {
    volumeRef.current = volume;
    isMutedRef.current = isMuted;
    const video = videoRef.current;
    if (!video) return;
    video.volume = Math.max(0, Math.min(1, volume));
    video.muted = isMuted;
  }, [volume, isMuted]);

  const cleanupHls = useCallback(() => {
    if (recoveryTimerRef.current) {
      window.clearTimeout(recoveryTimerRef.current);
      recoveryTimerRef.current = null;
    }
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
  }, []);

  // Monitor browser online/offline network interruptions
  useEffect(() => {
    const handleOffline = () => {
      setIsBrowserOffline(true);
      setConnectionState('reconnecting');
      setErrorDetails('Network connection interrupted. Waiting to reconnect...');
    };
    const handleOnline = () => {
      setIsBrowserOffline(false);
      setRetryCount((c) => c + 1);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const updateDiagnostics = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.videoWidth > 0 && video.videoHeight > 0) {
      setDetectedResolution(`${video.videoWidth}×${video.videoHeight} (${video.videoHeight}p)`);
    }

    try {
      const buffered = video.buffered;
      if (buffered && buffered.length > 0) {
        const currentTime = video.currentTime;
        let ahead = 0;
        for (let i = 0; i < buffered.length; i++) {
          if (buffered.start(i) <= currentTime + 0.5 && buffered.end(i) >= currentTime) {
            ahead = Math.max(0, buffered.end(i) - currentTime);
            break;
          }
        }
        setBufferHealthSec(Math.round(ahead * 10) / 10);
      } else {
        setBufferHealthSec(0);
      }
    } catch {
      setBufferHealthSec(0);
    }
  }, []);

  const loadStreamSource = useCallback(
    (useProxy: boolean) => {
      const video = videoRef.current;
      if (!video || !channel) return;

      cleanupHls();
      setErrorDetails(null);
      setConnectionState(useProxy && usingProxyRef.current ? 'reconnecting' : 'connecting');
      setReconnectingHint(
        useProxy
          ? 'Connecting via stream relay...'
          : 'Reconnecting live stream...'
      );
      setQualityLevels([]);
      setSelectedQualityIndex(-1);
      setDetectedResolution('Detecting...');
      setConnectionTimeMs(null);
      setBufferHealthSec(0);
      connectStartRef.current = Date.now();
      networkRecoveryAttemptsRef.current = 0;
      usingProxyRef.current = useProxy;
      setStreamTransport(useProxy ? 'proxy' : 'direct');

      video.volume = Math.max(0, Math.min(1, volumeRef.current));
      video.muted = isMutedRef.current;

      const rawStreamUrl = channel.streamUrl.trim();
      const lowerUrl = rawStreamUrl.toLowerCase();

      // Detect overtly unsupported protocols or non-browser formats
      if (
        lowerUrl.startsWith('rtmp://') ||
        lowerUrl.startsWith('rtsp://') ||
        lowerUrl.startsWith('udp://') ||
        lowerUrl.startsWith('mms://')
      ) {
        setConnectionState('error');
        setErrorDetails(
          'Unsupported stream protocol (RTMP/RTSP/UDP). Browser playback requires HLS (.m3u8) or standard HTTP MP4/WebM streams.'
        );
        return;
      }

      const effectiveUrl = useProxy
        ? `/api/proxy-stream?url=${encodeURIComponent(rawStreamUrl)}`
        : rawStreamUrl;

      const isLikelyHls =
        lowerUrl.includes('.m3u8') ||
        lowerUrl.includes('format=m3u8') ||
        lowerUrl.includes('/hls/') ||
        !lowerUrl.match(/\.(mp4|webm|ogg)(\?|$)/);

      if (isLikelyHls && Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          backBufferLength: 60,
          manifestLoadingTimeOut: 12000,
          manifestLoadingMaxRetry: useProxy ? 2 : 1,
          manifestLoadingRetryDelay: 600,
          levelLoadingTimeOut: 12000,
          levelLoadingMaxRetry: 2,
          fragLoadingTimeOut: 15000,
          fragLoadingMaxRetry: 2,
        });

        hlsRef.current = hls;
        hls.loadSource(effectiveUrl);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
          setConnectionTimeMs(Date.now() - connectStartRef.current);

          const options: QualityOption[] = [{ index: -1, label: 'Auto' }];
          data.levels.forEach((lvl, idx) => {
            const h = lvl.height;
            const label = h ? `${h}p` : `Level ${idx + 1}`;
            options.push({ index: idx, label, height: h });
          });
          setQualityLevels(options);

          if (data.levels.length > 0 && data.levels[0].height) {
            const lvl = data.levels[0];
            setDetectedResolution(
              lvl.width && lvl.height
                ? `${lvl.width}×${lvl.height} (${lvl.height}p)`
                : `${lvl.height}p`
            );
          }

          // Apply preferred quality setting if available
          if (preferredQuality !== 'auto') {
            const targetHeight = parseInt(preferredQuality.replace('p', ''), 10);
            const matched = options.find((o) => o.height === targetHeight);
            if (matched) {
              hls.currentLevel = matched.index;
              setSelectedQualityIndex(matched.index);
            }
          }

          if (autoplay) {
            video
              .play()
              .then(() => {
                setIsPlaying(true);
                setConnectionState('playing');
              })
              .catch(() => {
                setIsPlaying(false);
                setConnectionState('paused');
              });
          } else {
            setConnectionState('paused');
          }
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
          const level = hls.levels[data.level];
          if (level && level.height) {
            setDetectedResolution(
              level.width && level.height
                ? `${level.width}×${level.height} (${level.height}p)`
                : `${level.height}p`
            );
          }
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;

          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              // If direct playback failed (most commonly CORS or cross-origin redirects),
              // immediately switch to our server-side HLS relay proxy.
              if (!usingProxyRef.current) {
                usingProxyRef.current = true;
                setConnectionState('reconnecting');
                setReconnectingHint('Connecting via stream relay...');
                recoveryTimerRef.current = window.setTimeout(() => {
                  loadStreamSource(true);
                }, 150);
                return;
              }

              // Already in proxy mode: allow 1 automatic recovery attempt before reporting offline
              if (networkRecoveryAttemptsRef.current < 1) {
                networkRecoveryAttemptsRef.current += 1;
                setConnectionState('reconnecting');
                setReconnectingHint('Reconnecting live stream...');
                recoveryTimerRef.current = window.setTimeout(() => {
                  if (hlsRef.current) {
                    hlsRef.current.startLoad();
                  }
                }, 1200);
              } else {
                setConnectionState('error');
                setErrorDetails(
                  'Unable to reach this live broadcast. The channel stream may currently be offline or geo-restricted.'
                );
                cleanupHls();
                if (autoplayNextOnError && hasNext && onNextChannel) {
                  recoveryTimerRef.current = window.setTimeout(() => {
                    onNextChannel();
                  }, 2500);
                }
              }
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              if (networkRecoveryAttemptsRef.current < 2) {
                networkRecoveryAttemptsRef.current += 1;
                hls.recoverMediaError();
              } else {
                setConnectionState('error');
                setErrorDetails(
                  'Media decoding error for this stream. Try retrying or switching channels.'
                );
                cleanupHls();
              }
              break;
            default:
              setConnectionState('error');
              setErrorDetails(
                'Stream unavailable or unsupported codec format.'
              );
              cleanupHls();
              if (autoplayNextOnError && hasNext && onNextChannel) {
                recoveryTimerRef.current = window.setTimeout(() => {
                  onNextChannel();
                }, 2500);
              }
              break;
          }
        });
      } else if (
        video.canPlayType('application/vnd.apple.mpegurl') ||
        !isLikelyHls
      ) {
        video.src = effectiveUrl;
        video.load();
        if (autoplay) {
          video
            .play()
            .then(() => {
              setConnectionTimeMs(Date.now() - connectStartRef.current);
              setIsPlaying(true);
              setConnectionState('playing');
            })
            .catch(() => {
              setIsPlaying(false);
              setConnectionState('paused');
            });
        } else {
          setConnectionState('paused');
        }
      } else {
        setConnectionState('error');
        setErrorDetails('Unsupported video format for this browser.');
      }
    },
    [
      autoplay,
      autoplayNextOnError,
      channel,
      cleanupHls,
      hasNext,
      onNextChannel,
      preferredQuality,
    ]
  );

  const initializeStream = useCallback(() => {
    if (!channel) return;
    const rawUrl = channel.streamUrl.trim().toLowerCase();
    // Use relay proxy immediately for http:// streams on https:// pages to avoid Mixed Content blocks
    const needsProxyForMixedContent =
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      rawUrl.startsWith('http://');
    usingProxyRef.current = false;
    loadStreamSource(needsProxyForMixedContent);
  }, [channel, loadStreamSource]);

  useEffect(() => {
    initializeStream();
    return () => {
      cleanupHls();
    };
  }, [initializeStream, cleanupHls, retryCount]);

  // Toggle Play/Pause
  const handleTogglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || !channel) return;
    if (video.paused) {
      video
        .play()
        .then(() => {
          setIsPlaying(true);
          setConnectionState('playing');
        })
        .catch(() => {
          setConnectionState('error');
          setErrorDetails('Unable to start playback for this stream.');
        });
    } else {
      video.pause();
      setIsPlaying(false);
      setConnectionState('paused');
    }
  }, [channel]);

  // Restart playback
  const handleRestartStream = useCallback(() => {
    setRetryCount((c) => c + 1);
  }, []);

  // Toggle Mute
  const handleToggleMute = useCallback(() => {
    const video = videoRef.current;
    const nextMuted = !isMuted;
    if (video) {
      video.muted = nextMuted;
    }
    setIsMuted(nextMuted);
    onVolumePersist?.(volume, nextMuted);
  }, [isMuted, onVolumePersist, volume]);

  // Change Volume
  const handleVolumeChange = useCallback(
    (newVal: number) => {
      const clamped = Math.max(0, Math.min(1, Math.round(newVal * 100) / 100));
      const nextMuted = clamped === 0;
      const video = videoRef.current;
      if (video) {
        video.volume = clamped;
        video.muted = nextMuted;
      }
      setVolume(clamped);
      setIsMuted(nextMuted);
      onVolumePersist?.(clamped, nextMuted);
    },
    [onVolumePersist]
  );

  // Fullscreen
  const handleToggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Picture in Picture
  const handleTogglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await video.requestPictureInPicture();
      }
    } catch {
      // PiP not supported or blocked
    }
  }, []);

  // Quality selector
  const handleSelectQuality = (index: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = index;
      setSelectedQualityIndex(index);
    }
    setShowQualityMenu(false);
  };

  // Keyboard shortcuts when user is not typing in an input (Section 32)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space' || e.key === 'k') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestartStream();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setShowDiagnostics((s) => !s);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleVolumeChange(volume + 0.1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleVolumeChange(volume - 0.1);
      } else if (
        arrowKeyChannelZapping &&
        e.key === 'ArrowLeft' &&
        hasPrevious &&
        onPreviousChannel
      ) {
        e.preventDefault();
        onPreviousChannel();
      } else if (
        arrowKeyChannelZapping &&
        e.key === 'ArrowRight' &&
        hasNext &&
        onNextChannel
      ) {
        e.preventDefault();
        onNextChannel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    arrowKeyChannelZapping,
    handleTogglePlay,
    handleToggleMute,
    handleToggleFullscreen,
    handleRestartStream,
    handleVolumeChange,
    volume,
    hasPrevious,
    hasNext,
    onPreviousChannel,
    onNextChannel,
  ]);

  if (!channel) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 p-8 text-center dark:border-slate-800 dark:bg-[#151923]">
        <Tv className="h-12 w-12 text-slate-400 dark:text-slate-500" />
        <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          No Channel Selected
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          Select any live channel from your playlist below or connect an IPTV source to begin streaming.
        </p>
      </div>
    );
  }

  const controlsVisible =
    !isPlaying ||
    connectionState !== 'playing' ||
    showControls ||
    showQualityMenu;

  return (
    <div className="flex flex-col gap-4">
      {/* Video Viewport */}
      <div
        ref={containerRef}
        onMouseMove={revealControlsTemporarily}
        onMouseEnter={revealControlsTemporarily}
        onTouchStart={revealControlsTemporarily}
        onMouseLeave={() => {
          if (isPlaying && connectionState === 'playing') {
            if (controlsTimeoutRef.current) {
              window.clearTimeout(controlsTimeoutRef.current);
            }
            setShowControls(false);
            setShowQualityMenu(false);
          }
        }}
        className={`group relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-xl ${
          !controlsVisible ? 'cursor-none' : ''
        }`}
      >
        <video
          ref={videoRef}
          playsInline
          onLoadedMetadata={() => {
            if (connectionTimeMs === null && connectStartRef.current > 0) {
              setConnectionTimeMs(Date.now() - connectStartRef.current);
            }
            updateDiagnostics();
          }}
          onTimeUpdate={updateDiagnostics}
          onProgress={updateDiagnostics}
          onPlaying={() => {
            if (connectionTimeMs === null && connectStartRef.current > 0) {
              setConnectionTimeMs(Date.now() - connectStartRef.current);
            }
            networkRecoveryAttemptsRef.current = 0;
            setIsPlaying(true);
            setConnectionState('playing');
            updateDiagnostics();
          }}
          onPause={() => {
            setIsPlaying(false);
            if (connectionState !== 'error' && connectionState !== 'reconnecting') {
              setConnectionState('paused');
            }
          }}
          onWaiting={() => {
            if (connectionState !== 'error') {
              setConnectionState('buffering');
            }
          }}
          onError={() => {
            if (!hlsRef.current) {
              if (!usingProxyRef.current && channel) {
                usingProxyRef.current = true;
                loadStreamSource(true);
                return;
              }
              setConnectionState('error');
              setErrorDetails(
                'Unable to reach this live broadcast. The channel stream may currently be offline or geo-restricted.'
              );
            }
          }}
          onClick={handleTogglePlay}
          className={`h-full w-full object-contain ${
            controlsVisible ? 'cursor-pointer' : 'cursor-none'
          }`}
        />

        {/* Top Bar Inside Player: Live Status & Resolution Pill (Auto-hides during playback until mouse moves) */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent p-4 transition-all duration-300 ${
            controlsVisible
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 -translate-y-2'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {connectionState === 'playing' && (
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            )}
            {isBrowserOffline && (
              <WifiOff className="h-4 w-4 text-amber-400" />
            )}
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
              {connectionState === 'connecting' && 'CONNECTING STREAM...'}
              {connectionState === 'buffering' && 'BUFFERING...'}
              {connectionState === 'reconnecting' && 'RECONNECTING STREAM...'}
              {connectionState === 'playing' && 'LIVE'}
              {connectionState === 'paused' && 'PAUSED'}
              {connectionState === 'error' && 'STREAM UNAVAILABLE'}
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs text-slate-300">
            {detectedResolution !== 'Detecting...' && (
              <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-blue-300">
                {detectedResolution}
              </span>
            )}
            <span>
              {channel.category} · {channel.country}
            </span>
          </div>
        </div>

        {/* Toggleable Live Stream Diagnostics Panel (Section 32) */}
        {showDiagnostics && (
          <div className="absolute left-4 top-14 z-20 rounded-xl border border-slate-700/80 bg-slate-950/90 p-3.5 font-mono text-[11px] text-slate-200 shadow-2xl backdrop-blur-md space-y-1">
            <div className="flex items-center justify-between gap-6 border-b border-slate-800 pb-1.5 text-blue-400 font-semibold">
              <span>STREAM DIAGNOSTICS</span>
              <span>[D]</span>
            </div>
            <div>Status: <span className="uppercase text-emerald-400">{connectionState}</span></div>
            <div>Resolution: <span className="text-white">{detectedResolution}</span></div>
            <div>
              Connect Time:{' '}
              <span className="text-white">
                {connectionTimeMs !== null ? `${connectionTimeMs} ms` : 'Measuring...'}
              </span>
            </div>
            <div>Buffer Health: <span className="text-white">{bufferHealthSec.toFixed(1)} s</span></div>
            <div>
              Transport:{' '}
              <span className="text-white">
                {streamTransport === 'proxy' ? 'Stream Relay' : 'Direct'}
              </span>
            </div>
            <div>
              Volume:{' '}
              <span className="text-white">
                {isMuted ? 'Muted' : `${Math.round(volume * 100)}%`}
              </span>
            </div>
          </div>
        )}

        {/* Loading / Buffering / Reconnecting Overlay */}
        {(connectionState === 'connecting' ||
          connectionState === 'buffering' ||
          connectionState === 'reconnecting') && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/50 backdrop-blur-[2px]">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            <p className="mt-3 font-mono text-xs text-slate-200">
              {connectionState === 'connecting'
                ? `Connecting to ${channel.name}...`
                : connectionState === 'reconnecting'
                ? isBrowserOffline
                  ? 'Internet connection offline — waiting to reconnect...'
                  : reconnectingHint
                : 'Buffering live feed...'}
            </p>
          </div>
        )}

        {/* Centered Play Button when Paused (e.g. browser autoplay policy) */}
        {connectionState === 'paused' && (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label="Resume live playback"
            className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-600/90 text-white shadow-2xl backdrop-blur-sm transition-transform hover:scale-105 hover:bg-blue-500"
          >
            <Play className="ml-0.5 h-7 w-7 fill-current" />
          </button>
        )}

        {/* Error Overlay with Retry */}
        {connectionState === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center">
            <AlertTriangle className="h-10 w-10 text-amber-400" />
            <h4 className="mt-3 font-display text-base font-semibold text-white">
              Stream Unavailable
            </h4>
            <p className="mt-1 max-w-md text-xs text-slate-300">
              {errorDetails ||
                'Unable to play this live stream. The broadcast may be temporarily offline or in an unsupported format.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleRestartStream}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry Playback</span>
              </button>
              {hasNext && onNextChannel && (
                <button
                  type="button"
                  onClick={onNextChannel}
                  className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>Next Channel</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Bottom Player Control Bar (Auto-hides when video is playing; shows on mouse movement) */}
        <div
          className={`absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 py-3 transition-all duration-300 ${
            controlsVisible
              ? 'opacity-100 translate-y-0'
              : 'pointer-events-none opacity-0 translate-y-3'
          }`}
        >
          {/* Left Controls: Play/Pause, Prev/Next, Volume */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title={isPlaying ? 'Pause (Space / K)' : 'Play (Space / K)'}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onPreviousChannel}
              disabled={!hasPrevious}
              aria-label="Previous Channel"
              title="Previous Channel (Left Arrow)"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onNextChannel}
              disabled={!hasNext}
              aria-label="Next Channel"
              title="Next Channel (Right Arrow)"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
            >
              <SkipForward className="h-4 w-4" />
            </button>

            {/* Volume */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                title="Mute / Unmute (M)"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                aria-label="Volume"
                className="hidden sm:block h-1.5 w-20 cursor-pointer accent-blue-500"
              />
            </div>
          </div>

          {/* Right Controls: Diagnostics, Restart, Quality, PiP, Fullscreen */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowDiagnostics((s) => !s)}
              aria-label="Toggle playback diagnostics"
              title="Playback Diagnostics (D)"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                showDiagnostics
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              <Activity className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleRestartStream}
              aria-label="Restart stream"
              title="Restart Stream (R)"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            {qualityLevels.length > 1 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowQualityMenu((s) => !s)}
                  aria-label="Video Quality"
                  title="Video Quality"
                  className="flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-mono font-medium text-slate-200 hover:bg-white/10 transition-colors"
                >
                  <Settings2 className="h-4 w-4" />
                  <span>
                    {qualityLevels.find((q) => q.index === selectedQualityIndex)
                      ?.label || 'Auto'}
                  </span>
                </button>
                {showQualityMenu && (
                  <div className="absolute bottom-11 right-0 z-20 min-w-[110px] rounded-lg border border-slate-700 bg-slate-900 p-1 shadow-xl">
                    {qualityLevels.map((q) => (
                      <button
                        key={q.index}
                        type="button"
                        onClick={() => handleSelectQuality(q.index)}
                        className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs font-mono ${
                          selectedQualityIndex === q.index
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <span>{q.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleTogglePiP}
              aria-label="Picture-in-Picture"
              title="Picture-in-Picture"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
            >
              <PictureInPicture2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label="Toggle Fullscreen"
              title="Fullscreen (F)"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" />
              ) : (
                <Maximize className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Channel Info Summary Bar Below Player */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/80 dark:bg-[#151923]">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#090B10]">
            {channel.logo && !logoError ? (
              <img
                src={channel.logo}
                alt={channel.name}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onLoad={() => markLogoAsVerified(channel.logo)}
                onError={() => {
                  markLogoAsBroken(channel.logo);
                  setLogoError(true);
                }}
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <Tv className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="truncate font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {channel.name}
              </h2>
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                LIVE
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{channel.category}</span>
              <span aria-hidden="true">·</span>
              <span>{channel.country}</span>
              <span aria-hidden="true">·</span>
              <span>{channel.language}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(channel)}
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isFavorite
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
              <span>{isFavorite ? 'Favorited' : 'Add to Favorites'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
