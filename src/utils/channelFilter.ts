import { IPTVChannel, StandardCategory } from '../types/iptv';

export interface ChannelFilterOptions {
  searchQuery?: string;
  category?: StandardCategory | 'Indian' | 'All';
  country?: string;
  language?: string;
  playlistId?: string;
  sortBy?: 'alphabetical' | 'recently_added' | 'default';
}

export function filterAndSortChannels(
  channels: IPTVChannel[],
  options: ChannelFilterOptions
): IPTVChannel[] {
  const {
    searchQuery = '',
    category = 'All',
    country = 'All',
    language = 'All',
    playlistId = 'All',
    sortBy = 'default',
  } = options;

  const query = searchQuery.trim().toLowerCase();

  const filtered = channels.filter((ch) => {
    if (category === 'Indian') {
      if (ch.country.toLowerCase() !== 'india') {
        return false;
      }
    } else if (category && category !== 'All' && ch.category !== category) {
      return false;
    }
    if (country && country !== 'All' && ch.country.toLowerCase() !== country.toLowerCase()) {
      return false;
    }
    if (
      language &&
      language !== 'All' &&
      ch.language.toLowerCase() !== language.toLowerCase()
    ) {
      return false;
    }
    if (playlistId && playlistId !== 'All' && ch.playlistId !== playlistId) {
      return false;
    }
    if (query) {
      const matchesName = ch.name.toLowerCase().includes(query);
      const matchesGroup = ch.groupTitle.toLowerCase().includes(query);
      const matchesCategory = ch.category.toLowerCase().includes(query);
      const matchesCountry = ch.country.toLowerCase().includes(query);
      const matchesLanguage = ch.language.toLowerCase().includes(query);
      return (
        matchesName ||
        matchesGroup ||
        matchesCategory ||
        matchesCountry ||
        matchesLanguage
      );
    }
    return true;
  });

  if (sortBy === 'alphabetical') {
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }

  if (sortBy === 'recently_added') {
    return [...filtered].sort((a, b) => b.addedAt - a.addedAt);
  }

  return filtered;
}

export function extractUniqueCountries(channels: IPTVChannel[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const ch of channels) {
    const c = ch.country || 'Global';
    counts.set(c, (counts.get(c) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function extractUniqueLanguages(channels: IPTVChannel[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const ch of channels) {
    const l = ch.language || 'Multilingual';
    counts.set(l, (counts.get(l) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
