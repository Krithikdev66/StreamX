import React, { useState } from 'react';
import { Search, Tv, X } from 'lucide-react';

export interface SearchSuggestion {
  label: string;
  sublabel?: string;
  onSelect?: () => void;
}

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  suggestions?: SearchSuggestion[];
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search channels, countries, categories, languages...',
  className = '',
  suggestions = [],
}) => {
  const [isFocused, setIsFocused] = useState(false);

  const showSuggestions =
    isFocused && value.trim().length > 0 && suggestions.length > 0;

  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
      <input
        type="text"
        value={value}
        onFocus={() => setIsFocused(true)}
        onBlur={() => window.setTimeout(() => setIsFocused(false), 180)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-xl border border-[#E2D9C3] bg-[#F6F1E3] py-2 pl-10 pr-9 text-xs text-slate-900 placeholder:text-slate-500 focus:border-blue-500 focus:bg-[#FDFBF5] focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:bg-[#090B10] dark:focus:text-white"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 flex h-5 w-5 items-center justify-center rounded-md text-slate-500 hover:bg-[#E5DEC9] hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {showSuggestions && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#E2D9C3] bg-[#FBF8F0] p-1.5 shadow-2xl dark:border-slate-800 dark:bg-[#151923]"
        >
          {suggestions.slice(0, 7).map((item, idx) => (
            <button
              key={`${item.label}_${idx}`}
              type="button"
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault();
                if (item.onSelect) {
                  item.onSelect();
                } else {
                  onChange(item.label);
                }
                setIsFocused(false);
              }}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-[#1C2230]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Tv className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                <span className="truncate font-medium">{item.label}</span>
              </div>
              {item.sublabel && (
                <span className="shrink-0 font-mono text-[10px] text-slate-400">
                  {item.sublabel}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
