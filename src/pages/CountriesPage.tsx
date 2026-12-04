import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  Languages,
  Play,
  PlusCircle,
  Radio,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { INDIAN_REGIONAL_LANGUAGES, IPTVChannel } from '../types/iptv';
import { filterAndSortChannels } from '../utils/channelFilter';
import { ChannelCard } from '../components/ChannelCard';
import { SearchBar } from '../components/SearchBar';

interface CountrySummary {
  name: string;
  channelCount: number;
  languages: { name: string; count: number }[];
  sampleChannels: IPTVChannel[];
}

const AUTHORIZED_COUNTRY_PACKS: {
  country: string;
  code: string;
  languages: string;
  url: string;
}[] = [
  {
    country: 'India',
    code: 'IN',
    languages:
      'Hindi, Tamil, Telugu, Malayalam, Kannada, Bengali, Marathi, Punjabi, Gujarati, English',
    url: 'https://iptv-org.github.io/iptv/countries/in.m3u,https://iptv-org.github.io/iptv/languages/hin.m3u',
  },
  {
    country: 'United States',
    code: 'US',
    languages: 'English, Spanish',
    url: 'https://iptv-org.github.io/iptv/countries/us.m3u',
  },
  {
    country: 'United Kingdom',
    code: 'UK',
    languages: 'English',
    url: 'https://iptv-org.github.io/iptv/countries/uk.m3u',
  },
  {
    country: 'Canada',
    code: 'CA',
    languages: 'English, French',
    url: 'https://iptv-org.github.io/iptv/countries/ca.m3u',
  },
  {
    country: 'Australia',
    code: 'AU',
    languages: 'English',
    url: 'https://iptv-org.github.io/iptv/countries/au.m3u',
  },
  {
    country: 'France',
    code: 'FR',
    languages: 'French',
    url: 'https://iptv-org.github.io/iptv/countries/fr.m3u',
  },
  {
    country: 'Germany',
    code: 'DE',
    languages: 'German',
    url: 'https://iptv-org.github.io/iptv/countries/de.m3u',
  },
  {
    country: 'Spain',
    code: 'ES',
    languages: 'Spanish, Catalan',
    url: 'https://iptv-org.github.io/iptv/countries/es.m3u',
  },
  {
    country: 'Brazil',
    code: 'BR',
    languages: 'Portuguese',
    url: 'https://iptv-org.github.io/iptv/countries/br.m3u',
  },
  {
    country: 'Mexico',
    code: 'MX',
    languages: 'Spanish',
    url: 'https://iptv-org.github.io/iptv/countries/mx.m3u',
  },
  {
    country: 'United Arab Emirates',
    code: 'AE',
    languages: 'Arabic, English',
    url: 'https://iptv-org.github.io/iptv/countries/ae.m3u',
  },
  {
    country: 'Japan',
    code: 'JP',
    languages: 'Japanese',
    url: 'https://iptv-org.github.io/iptv/countries/jp.m3u',
  },
  {
    country: 'South Korea',
    code: 'KR',
    languages: 'Korean',
    url: 'https://iptv-org.github.io/iptv/countries/kr.m3u',
  },
  {
    country: 'Italy',
    code: 'IT',
    languages: 'Italian',
    url: 'https://iptv-org.github.io/iptv/countries/it.m3u',
  },
];

const MAJOR_NETWORK_PATTERNS: { label: string; regex: RegExp; priority: number }[] = [
  { label: 'Sony', regex: /\bsony\b/i, priority: 100 },
  { label: 'Zee', regex: /\bzee\b/i, priority: 95 },
  { label: 'Star / Asianet', regex: /\b(star|asianet|suvarna|maa)\b/i, priority: 92 },
  {
    label: 'Sun Network',
    regex: /\b(sun tv|sun music|sun news|ktv|adithya|surya|udaya|gemini)\b/i,
    priority: 90,
  },
  { label: 'Colors / Viacom', regex: /\b(colors|mtv|vh1|nick)\b/i, priority: 88 },
  { label: 'Doordarshan (DD)', regex: /\b(dd\s|doordarshan)\b/i, priority: 86 },
  {
    label: 'Aaj Tak / India Today',
    regex: /\b(aaj tak|india today|good news today|tez)\b/i,
    priority: 85,
  },
  { label: 'NDTV', regex: /\bndtv\b/i, priority: 84 },
  { label: 'ABP Network', regex: /\babp\b/i, priority: 83 },
  { label: 'TV9 Network', regex: /\btv9\b/i, priority: 82 },
  {
    label: 'B4U / Shemaroo',
    regex: /\b(b4u|shemaroo|9xm|9x|yrf|mastiii|dangal|goldmines)\b/i,
    priority: 80,
  },
  { label: 'ETV Network', regex: /\betv\b/i, priority: 78 },
  { label: 'PTC Punjabi', regex: /\b(ptc|jus punjabi|jus hindi)\b/i, priority: 76 },
  {
    label: 'BBC / CNN',
    regex: /\b(bbc|cnn|al jazeera|sky news|euronews|wion|bloomberg|cnbc)\b/i,
    priority: 75,
  },
  {
    label: 'Disney / Kids',
    regex: /\b(disney|cartoon|pogo|pbs kids|nick|hungama|sonic|gubbare)\b/i,
    priority: 74,
  },
  { label: 'Sports', regex: /\b(sports|espn|ten\s|eurosport|fifa|cricket)\b/i, priority: 72 },
];

function getChannelPriorityScore(ch: IPTVChannel): number {
  const name = ch.name;
  for (const net of MAJOR_NETWORK_PATTERNS) {
    if (net.regex.test(name)) {
      if (/sony kal/i.test(name)) return 110;
      return net.priority;
    }
  }
  return 0;
}

const ALPHABET = [
  'All',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
  '#',
];

export const CountriesPage: React.FC = () => {
  const {
    channels,
    allAvailableChannels,
    allPlaylists,
    isFavorite,
    toggleFavorite,
    selectChannelToWatch,
    currentChannel,
    openSourceModal,
    openEditChannelModal,
    addRemotePlaylist,
    isLoadingPlaylist,
  } = useIPTV();

  const navigate = useNavigate();

  const [scope, setScope] = useState<'all_sources' | 'active_only'>('all_sources');
  const [selectedCountry, setSelectedCountry] = useState<string>('All');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [selectedNetwork, setSelectedNetwork] = useState<string>('All');
  const [selectedLetter, setSelectedLetter] = useState<string>('All');
  const [sortMode, setSortMode] = useState<'featured' | 'alphabetical'>('featured');
  const [countrySearch, setCountrySearch] = useState('');
  const [channelSearch, setChannelSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(240);
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [packStatus, setPackStatus] = useState<string | null>(null);

  const sourceChannels = scope === 'all_sources' ? allAvailableChannels : channels;

  // Build rich country directory with channel counts, languages spoken, and preview channels
  const countrySummaries: CountrySummary[] = useMemo(() => {
    const byCountry = new Map<
      string,
      {
        count: number;
        langCounts: Map<string, number>;
        channelsList: IPTVChannel[];
      }
    >();

    for (const ch of sourceChannels) {
      const countryName = ch.country || 'International';
      let entry = byCountry.get(countryName);
      if (!entry) {
        entry = { count: 0, langCounts: new Map(), channelsList: [] };
        byCountry.set(countryName, entry);
      }
      entry.count += 1;

      const rawLang = ch.language || 'Multilingual';
      const splitLangs = rawLang
        .split(/[/,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      for (const l of splitLangs) {
        entry.langCounts.set(l, (entry.langCounts.get(l) || 0) + 1);
      }

      entry.channelsList.push(ch);
    }

    return Array.from(byCountry.entries())
      .map(([name, data]) => {
        const sortedForPreview = [...data.channelsList].sort((a, b) => {
          const scoreDiff = getChannelPriorityScore(b) - getChannelPriorityScore(a);
          if (scoreDiff !== 0) return scoreDiff;
          return a.name.localeCompare(b.name);
        });

        return {
          name,
          channelCount: data.count,
          languages: Array.from(data.langCounts.entries())
            .map(([lName, lCount]) => ({ name: lName, count: lCount }))
            .sort((a, b) => b.count - a.count),
          sampleChannels: sortedForPreview.slice(0, 4),
        };
      })
      .sort(
        (a, b) =>
          b.channelCount - a.channelCount || a.name.localeCompare(b.name)
      );
  }, [sourceChannels]);

  // Dedicated 13 Indian Regional Language Counts (Section 34)
  const indiaLanguageSections = useMemo(() => {
    const indianChannels = sourceChannels.filter(
      (ch) => ch.country.toLowerCase() === 'india'
    );
    return INDIAN_REGIONAL_LANGUAGES.map((lang) => {
      const count = indianChannels.filter((ch) =>
        (ch.language || '').toLowerCase().includes(lang.toLowerCase())
      ).length;
      return { name: lang, count };
    });
  }, [sourceChannels]);

  const totalIndianChannelsCount = useMemo(() => {
    return sourceChannels.filter((ch) => ch.country.toLowerCase() === 'india')
      .length;
  }, [sourceChannels]);

  // Filter countries directory by country/language/channel search
  const filteredCountryDirectory = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countrySummaries;
    return countrySummaries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.languages.some((l) => l.name.toLowerCase().includes(q)) ||
        c.sampleChannels.some((ch) => ch.name.toLowerCase().includes(q))
    );
  }, [countrySummaries, countrySearch]);

  // Languages available in the currently selected country
  const availableLanguagesForSelection = useMemo(() => {
    const langMap = new Map<string, number>();
    for (const ch of sourceChannels) {
      if (
        selectedCountry !== 'All' &&
        ch.country.toLowerCase() !== selectedCountry.toLowerCase()
      ) {
        continue;
      }
      const splitLangs = (ch.language || 'Multilingual')
        .split(/[/,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const l of splitLangs) {
        langMap.set(l, (langMap.get(l) || 0) + 1);
      }
    }
    return Array.from(langMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [sourceChannels, selectedCountry]);

  // Base channels for the selected country & language
  const countryAndLangChannels = useMemo(() => {
    const base = filterAndSortChannels(sourceChannels, {
      country: selectedCountry,
      searchQuery: channelSearch,
    });

    if (selectedLanguage === 'All') return base;

    const targetLang = selectedLanguage.toLowerCase();
    return base.filter((ch) =>
      (ch.language || '').toLowerCase().includes(targetLang)
    );
  }, [sourceChannels, selectedCountry, selectedLanguage, channelSearch]);

  // Available networks in the current country/language selection
  const availableNetworks = useMemo(() => {
    const results: { label: string; count: number }[] = [];
    for (const net of MAJOR_NETWORK_PATTERNS) {
      let count = 0;
      for (const ch of countryAndLangChannels) {
        if (net.regex.test(ch.name)) count++;
      }
      if (count > 0) {
        results.push({ label: net.label, count });
      }
    }
    return results;
  }, [countryAndLangChannels]);

  // Final filtered & sorted channels
  const filteredChannels = useMemo(() => {
    let list = countryAndLangChannels;

    if (selectedNetwork !== 'All') {
      const patternObj = MAJOR_NETWORK_PATTERNS.find(
        (n) => n.label === selectedNetwork
      );
      if (patternObj) {
        list = list.filter((ch) => patternObj.regex.test(ch.name));
      }
    }

    if (selectedLetter !== 'All') {
      list = list.filter((ch) => {
        const firstChar = ch.name.trim().charAt(0).toUpperCase();
        if (selectedLetter === '#') {
          return !/[A-Z]/.test(firstChar);
        }
        return firstChar === selectedLetter;
      });
    }

    if (sortMode === 'featured') {
      return [...list].sort((a, b) => {
        const scoreDiff = getChannelPriorityScore(b) - getChannelPriorityScore(a);
        if (scoreDiff !== 0) return scoreDiff;
        return a.name.localeCompare(b.name);
      });
    }

    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  }, [countryAndLangChannels, selectedNetwork, selectedLetter, sortMode]);

  const handleWatch = (channel: IPTVChannel) => {
    selectChannelToWatch(channel);
    navigate('/live');
  };

  const handleSelectCountry = (countryName: string) => {
    setSelectedCountry(countryName);
    setSelectedLanguage('All');
    setSelectedNetwork('All');
    setSelectedLetter('All');
    setVisibleLimit(240);
  };

  const handleLoadCountryPack = async (
    pack: (typeof AUTHORIZED_COUNTRY_PACKS)[0]
  ) => {
    setPackStatus(null);
    try {
      await addRemotePlaylist(`${pack.country} Live TV`, pack.url, false);
      setScope('all_sources');
      setSelectedCountry(pack.country);
      setSelectedLanguage('All');
      setSelectedNetwork('All');
      setSelectedLetter('All');
      setPackStatus(
        `Loaded ${pack.country} IPTV playlist (${pack.languages}) into your sources and filtered by ${pack.country}.`
      );
    } catch (err: unknown) {
      setPackStatus(
        err instanceof Error
          ? err.message
          : `Could not load ${pack.country} playlist.`
      );
    }
  };

  const [showCountryDirectory, setShowCountryDirectory] = useState(true);

  const displayedCountries =
    showAllCountries || countrySearch.trim().length > 0
      ? filteredCountryDirectory
      : filteredCountryDirectory.slice(0, 11);

  return (
    <div className="space-y-6">
      {/* Page Header & Source Scope Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Countries & Languages
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Browse {countrySummaries.length} countries and{' '}
            {sourceChannels.length.toLocaleString()} live channels by regional
            language and broadcaster.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#151923]">
            <button
              type="button"
              onClick={() => setScope('all_sources')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                scope === 'all_sources'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              All Playlists ({allAvailableChannels.length.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setScope('active_only')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                scope === 'active_only'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Active Playlist ({channels.length.toLocaleString()})
            </button>
          </div>
        </div>
      </div>

      {/* Status Notification when loading a country pack */}
      {packStatus && (
        <div className="flex items-center gap-2.5 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 text-xs text-blue-700 dark:text-blue-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{packStatus}</span>
        </div>
      )}

      {/* Dedicated India Regional Directory */}
      <section className="rounded-2xl border border-blue-500/30 bg-white p-5 space-y-4 dark:bg-gradient-to-r dark:from-blue-950/30 dark:via-[#151923] dark:to-purple-950/30">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-blue-600 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                IN
              </span>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                India Regional Television ({totalIndianChannelsCount.toLocaleString()} Channels)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Filter by Indian regional broadcast language or major network
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleSelectCountry('India')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              selectedCountry.toLowerCase() === 'india' &&
              selectedLanguage === 'All'
                ? 'bg-blue-600 text-white'
                : 'border border-blue-500/40 bg-blue-500/10 text-blue-600 hover:bg-blue-600 hover:text-white dark:text-blue-300'
            }`}
          >
            All India Channels ({totalIndianChannelsCount.toLocaleString()})
          </button>
        </div>

        {/* All 13 Dedicated Indian Language Sections */}
        <div className="flex flex-wrap items-center gap-2">
          {indiaLanguageSections.map((langItem) => {
            const isSelected =
              selectedCountry.toLowerCase() === 'india' &&
              selectedLanguage.toLowerCase() === langItem.name.toLowerCase();
            return (
              <button
                key={langItem.name}
                type="button"
                onClick={() => {
                  setSelectedCountry('India');
                  setSelectedLanguage(langItem.name);
                  setSelectedNetwork('All');
                  setSelectedLetter('All');
                  setVisibleLimit(240);
                }}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                  isSelected
                    ? 'border-purple-500 bg-purple-600 text-white shadow-md'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-purple-500/50 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200'
                }`}
              >
                <span>{langItem.name}</span>
                <span className="font-mono text-[11px] opacity-80">
                  {langItem.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 1: Collapsible Countries Directory */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setShowCountryDirectory((prev) => !prev)}
            className="flex items-center gap-2 text-left group"
          >
            <Globe className="h-5 w-5 text-blue-500" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
                  Browse by Country ({filteredCountryDirectory.length})
                </h2>
                {showCountryDirectory ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Currently viewing:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {selectedCountry}
                </strong>
                {selectedLanguage !== 'All' ? ` (${selectedLanguage})` : ''}
              </p>
            </div>
          </button>

          {showCountryDirectory && (
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="w-full sm:w-64">
                <SearchBar
                  value={countrySearch}
                  onChange={setCountrySearch}
                  placeholder="Filter countries..."
                />
              </div>
              {filteredCountryDirectory.length > 11 && (
                <button
                  type="button"
                  onClick={() => setShowAllCountries((prev) => !prev)}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <span>
                    {showAllCountries
                      ? 'Show Top 12'
                      : `All ${filteredCountryDirectory.length} Countries`}
                  </span>
                  {showAllCountries ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        {showCountryDirectory && filteredCountryDirectory.length > 0 && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {/* All Countries Overview Card */}
            <button
              type="button"
              onClick={() => handleSelectCountry('All')}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                selectedCountry === 'All'
                  ? 'border-blue-500 bg-blue-600/10 dark:bg-[#1A2234]'
                  : 'border-slate-200 bg-white hover:border-blue-500/50 dark:border-slate-800/80 dark:bg-[#151923]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    All Countries
                  </span>
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {sourceChannels.length.toLocaleString()} ch
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Languages: {availableLanguagesForSelection.length} global languages
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                View all international & regional streams →
              </div>
            </button>

            {displayedCountries.map((countryItem) => {
              const isSelected =
                selectedCountry.toLowerCase() === countryItem.name.toLowerCase();
              const topLangs = countryItem.languages
                .slice(0, 4)
                .map((l) => `${l.name} (${l.count})`)
                .join(' · ');

              return (
                <div
                  key={countryItem.name}
                  onClick={() => handleSelectCountry(countryItem.name)}
                  className={`cursor-pointer flex flex-col justify-between rounded-xl border p-4 transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-600/10 dark:bg-[#1A2234]'
                      : 'border-slate-200 bg-white hover:border-blue-500/50 dark:border-slate-800/80 dark:bg-[#151923]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                        {countryItem.name}
                      </h3>
                      <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                        {countryItem.channelCount.toLocaleString()} ch
                      </span>
                    </div>

                    {/* Languages in this Country */}
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <Languages className="h-3.5 w-3.5 text-purple-500 shrink-0" />
                      <span className="truncate" title={topLangs}>
                        {topLangs || 'Multilingual'}
                      </span>
                    </div>

                    {/* Preview Channels inside Country Card */}
                    <div className="mt-3 space-y-1">
                      <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Featured Channels:
                      </p>
                      <div className="space-y-1">
                        {countryItem.sampleChannels.slice(0, 3).map((sample) => (
                          <div
                            key={sample.id}
                            className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Tv className="h-3 w-3 text-slate-400 shrink-0" />
                              <span className="truncate">{sample.name}</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleWatch(sample);
                              }}
                              title={`Watch ${sample.name}`}
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-blue-600/10 text-blue-600 hover:bg-blue-600 hover:text-white dark:text-blue-400 transition-colors"
                            >
                              <Play className="h-2.5 w-2.5 fill-current" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Language Filter Buttons inside Country Card */}
                  {countryItem.languages.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCountry(countryItem.name);
                          setSelectedLanguage('All');
                          setSelectedNetwork('All');
                          setSelectedLetter('All');
                          setVisibleLimit(240);
                        }}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          isSelected && selectedLanguage === 'All'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#090B10] dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        All ({countryItem.channelCount})
                      </button>
                      {countryItem.languages.slice(0, 3).map((lang) => (
                        <button
                          key={lang.name}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCountry(countryItem.name);
                            setSelectedLanguage(lang.name);
                            setSelectedNetwork('All');
                            setSelectedLetter('All');
                            setVisibleLimit(240);
                          }}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            isSelected &&
                            selectedLanguage.toLowerCase() ===
                              lang.name.toLowerCase()
                              ? 'bg-purple-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#090B10] dark:text-slate-300 dark:hover:bg-slate-800'
                          }`}
                        >
                          {lang.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Languages, Networks, A-Z & Channel Filter Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800/80 dark:bg-[#151923]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Languages className="h-5 w-5 text-purple-500" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {selectedCountry === 'All'
                  ? 'All Countries — Languages & Channels'
                  : `${selectedCountry} — All Languages & Channels`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing {Math.min(visibleLimit, filteredChannels.length).toLocaleString()} of{' '}
                {filteredChannels.length.toLocaleString()} matching channels
                {selectedCountry !== 'All' ? ` in ${selectedCountry}` : ''}
                {selectedLanguage !== 'All'
                  ? ` · Language: ${selectedLanguage}`
                  : ' · All Languages'}
                {selectedNetwork !== 'All' ? ` · Network: ${selectedNetwork}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="w-full sm:w-64">
              <SearchBar
                value={channelSearch}
                onChange={(val) => {
                  setChannelSearch(val);
                  setVisibleLimit(240);
                }}
                placeholder="Search channels (e.g. Sony KAL, Zee, Star)..."
              />
            </div>

            {/* Sort Mode Toggle: Featured Networks First vs A-Z */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-[#090B10]">
              <button
                type="button"
                onClick={() => setSortMode('featured')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  sortMode === 'featured'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Popular First</span>
              </button>
              <button
                type="button"
                onClick={() => setSortMode('alphabetical')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  sortMode === 'alphabetical'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                A–Z
              </button>
            </div>

            {visibleLimit < filteredChannels.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredChannels.length)}
                className="rounded-xl bg-blue-600/10 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-600 hover:text-white dark:bg-blue-500/15 dark:text-blue-400 transition-colors whitespace-nowrap"
              >
                Show All ({filteredChannels.length.toLocaleString()})
              </button>
            )}

            {(selectedCountry !== 'All' ||
              selectedLanguage !== 'All' ||
              selectedNetwork !== 'All' ||
              selectedLetter !== 'All' ||
              channelSearch) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCountry('All');
                  setSelectedLanguage('All');
                  setSelectedNetwork('All');
                  setSelectedLetter('All');
                  setChannelSearch('');
                  setVisibleLimit(240);
                }}
                className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 whitespace-nowrap"
              >
                Reset All Filters
              </button>
            )}
          </div>
        </div>

        {/* Language Filter Buttons for the Selected Country */}
        {availableLanguagesForSelection.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Languages in{' '}
              {selectedCountry === 'All' ? 'All Countries' : selectedCountry}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedLanguage('All');
                  setVisibleLimit(240);
                }}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedLanguage === 'All'
                    ? 'border-purple-500 bg-purple-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>All Languages</span>
                <span className="font-mono text-[11px] opacity-80">
                  {
                    filterAndSortChannels(sourceChannels, {
                      country: selectedCountry,
                      searchQuery: channelSearch,
                    }).length
                  }
                </span>
              </button>

              {availableLanguagesForSelection.slice(0, 30).map((lang) => (
                <button
                  key={lang.name}
                  type="button"
                  onClick={() => {
                    setSelectedLanguage(lang.name);
                    setVisibleLimit(240);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selectedLanguage.toLowerCase() === lang.name.toLowerCase()
                      ? 'border-purple-500 bg-purple-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{lang.name}</span>
                  <span className="font-mono text-[11px] opacity-80">
                    {lang.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Popular Networks Quick Filter */}
        {availableNetworks.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Major Networks & Broadcasters
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedNetwork('All');
                  setVisibleLimit(240);
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedNetwork === 'All'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                All Networks
              </button>
              {availableNetworks.map((net) => (
                <button
                  key={net.label}
                  type="button"
                  onClick={() => {
                    setSelectedNetwork(net.label);
                    setVisibleLimit(240);
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedNetwork === net.label
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{net.label}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {net.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* A-Z Alphabetical Quick Filter */}
        <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          {ALPHABET.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => {
                setSelectedLetter(letter);
                setVisibleLimit(240);
              }}
              className={`min-w-7 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                selectedLetter === letter
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#090B10] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
      </section>

      {/* SECTION 3: Channel Cards Grid or Loading Skeletons */}
      {isLoadingPlaylist && sourceChannels.length === 0 ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#151923]"
            >
              <div className="h-12 w-12 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="mt-4 h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-2 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : filteredChannels.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800/80 dark:bg-[#151923]">
          <Globe className="h-10 w-10 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
            No Channels Match Your Country & Language Selection
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {sourceChannels.length === 0
              ? 'Load an IPTV source or click any Country Pack above to view channels organized by country and language.'
              : 'Try selecting All Languages, All Networks, or Reset All Filters to view every available channel.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {sourceChannels.length === 0 ? (
              <button
                type="button"
                onClick={openSourceModal}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Radio className="h-3.5 w-3.5" />
                <span>Connect IPTV Source</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedCountry('All');
                  setSelectedLanguage('All');
                  setSelectedNetwork('All');
                  setSelectedLetter('All');
                  setChannelSearch('');
                }}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Show All Countries & Languages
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
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 240)}
                className="rounded-xl border border-slate-200 bg-white px-6 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Load 240 More Channels ({filteredChannels.length - visibleLimit} remaining)
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredChannels.length)}
                className="rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Show All {filteredChannels.length.toLocaleString()} Channels
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
