import React, { useState } from 'react';
import { Globe, Languages, RotateCcw, Save, X } from 'lucide-react';
import {
  INDIAN_REGIONAL_LANGUAGES,
  IPTVChannel,
  STANDARD_CATEGORIES,
  StandardCategory,
} from '../types/iptv';

interface ChannelEditModalProps {
  channel: IPTVChannel | null;
  onClose: () => void;
  onSaveOverride: (
    channel: IPTVChannel,
    override: { country: string; language: string; category: StandardCategory }
  ) => void;
  onResetOverride: (channel: IPTVChannel) => void;
}

const COMMON_COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'France',
  'Germany',
  'Spain',
  'Italy',
  'Brazil',
  'Mexico',
  'Argentina',
  'United Arab Emirates',
  'Saudi Arabia',
  'Qatar',
  'Japan',
  'South Korea',
  'Singapore',
  'Malaysia',
  'Indonesia',
  'Philippines',
  'South Africa',
  'Nigeria',
  'Pakistan',
  'Bangladesh',
  'Sri Lanka',
  'Nepal',
  'International',
];

const COMMON_LANGUAGES = [
  ...INDIAN_REGIONAL_LANGUAGES,
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Italian',
  'Arabic',
  'Japanese',
  'Korean',
  'Chinese',
  'Russian',
  'Turkish',
  'Dutch',
  'Urdu',
  'Sinhala',
  'Nepali',
  'Multilingual',
];

export const ChannelEditModal: React.FC<ChannelEditModalProps> = ({
  channel,
  onClose,
  onSaveOverride,
  onResetOverride,
}) => {
  const [country, setCountry] = useState(channel?.country || 'India');
  const [language, setLanguage] = useState(channel?.language || 'Hindi');
  const [category, setCategory] = useState<StandardCategory>(
    channel?.category || 'General'
  );

  if (!channel) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveOverride(channel, {
      country: country.trim() || 'International',
      language: language.trim() || 'Multilingual',
      category,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-channel-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#151923]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h3
              id="edit-channel-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Correct Channel Classification
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
              {channel.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Country Input + Quick Select */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Globe className="h-3.5 w-3.5 text-blue-500" />
              <span>Country Classification</span>
            </label>
            <input
              type="text"
              list="streamx-country-list"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
              placeholder="e.g. India, United States, United Kingdom"
            />
            <datalist id="streamx-country-list">
              {COMMON_COUNTRIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          {/* Language Input + Quick Select */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Languages className="h-3.5 w-3.5 text-purple-500" />
              <span>Language Classification</span>
            </label>
            <input
              type="text"
              list="streamx-language-list"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
              placeholder="e.g. Hindi, Tamil, Telugu, Malayalam, English"
            />
            <datalist id="streamx-language-list">
              {COMMON_LANGUAGES.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </div>

          {/* Category Select */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as StandardCategory)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white"
            >
              {STANDARD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {channel.originalCountry && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-400">
              Original Playlist Metadata:{' '}
              <strong>
                {channel.originalCountry} · {channel.originalLanguage} ·{' '}
                {channel.originalCategory}
              </strong>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            {channel.hasManualOverride ? (
              <button
                type="button"
                onClick={() => {
                  onResetOverride(channel);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore Original</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Correction</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
