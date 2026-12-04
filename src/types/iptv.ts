export type StandardCategory =
  | 'Sports'
  | 'News'
  | 'Movies'
  | 'Entertainment'
  | 'Music'
  | 'Kids'
  | 'Documentary'
  | 'Education'
  | 'General'
  | 'Regional';

export const STANDARD_CATEGORIES: StandardCategory[] = [
  'Sports',
  'News',
  'Movies',
  'Entertainment',
  'Music',
  'Kids',
  'Documentary',
  'Education',
  'General',
  'Regional',
];

export const INDIAN_REGIONAL_LANGUAGES = [
  'Hindi',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Bengali',
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Bhojpuri',
  'Odia',
  'Assamese',
  'English',
] as const;

export type StreamAvailabilityStatus =
  | 'unknown'
  | 'checking'
  | 'available'
  | 'unavailable';

export interface StreamAvailabilityResult {
  status: StreamAvailabilityStatus;
  checkedAt: number;
  latencyMs?: number;
  httpCode?: number;
}

export interface ChannelMetadataOverride {
  country?: string;
  language?: string;
  category?: StandardCategory;
  updatedAt: number;
}

export interface IPTVChannel {
  id: string;
  name: string;
  tvgId: string;
  tvgName: string;
  logo: string;
  groupTitle: string;
  category: StandardCategory;
  country: string;
  language: string;
  streamUrl: string;
  playlistId: string;
  playlistName: string;
  addedAt: number;
  originalCountry?: string;
  originalLanguage?: string;
  originalCategory?: StandardCategory;
  hasManualOverride?: boolean;
}

export type PlaylistSourceType = 'default' | 'remote' | 'file' | 'directory';

export interface IPTVPlaylist {
  id: string;
  name: string;
  type: PlaylistSourceType;
  url?: string;
  rawContent?: string;
  channelCount: number;
  lastUpdated: number;
  status: 'connected' | 'loading' | 'error' | 'unconfigured';
  errorMessage?: string;
  fromCache?: boolean;
}

export interface WatchHistoryItem {
  channel: IPTVChannel;
  lastWatchedAt: number;
}

export interface EPGProgram {
  channelId: string;
  title: string;
  description: string;
  startTime: number; // epoch ms
  endTime: number; // epoch ms
  category?: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  autoplay: boolean;
  preferredQuality: 'auto' | '1080p' | '720p' | '480p' | '360p';
  epgUrl: string;
  publicDirectoryUrl: string;
  useCorsProxyFallback: boolean;
  playerVolume: number;
  playerMuted: boolean;
  autoplayNextOnError: boolean;
  arrowKeyChannelZapping: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'error' | 'info' | 'warning';
}
