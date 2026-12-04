import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Radio } from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { SearchBar, SearchSuggestion } from './SearchBar';

interface NavbarProps {
  onOpenMobileMenu: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchSuggestions: SearchSuggestion[];
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
  searchSuggestions,
}) => {
  const { openSourceModal, activePlaylist } = useIPTV();
  const navigate = useNavigate();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E2D9C3] bg-[#FBF8F0] px-4 sm:px-6 dark:border-slate-800/80 dark:bg-[#090B10]">
      {/* Zone 1: Mobile Hamburger & Mobile Brand Title (hidden on desktop where Sidebar shows StreamX) */}
      <div className="flex items-center gap-3 md:hidden shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2D9C3] text-slate-700 hover:bg-[#EFEAD8] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-[#151923]"
        >
          <Menu className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          StreamX
        </button>
      </div>

      {/* Zone 2: Unified Global Search Bar */}
      <div className="flex-1 max-w-xl">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          suggestions={searchSuggestions}
          placeholder="Search channels, countries, categories, languages..."
          className="w-full"
        />
      </div>

      {/* Zone 3: Active Source Badge + Primary IPTV SOURCE Button */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden lg:flex items-center gap-1.5 rounded-lg border border-[#E2D9C3] bg-[#F6F1E3] px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-[#151923]">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {activePlaylist.name}
          </span>
          <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
            ({activePlaylist.channelCount.toLocaleString()})
          </span>
        </div>

        <button
          type="button"
          onClick={openSourceModal}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
        >
          <Radio className="h-3.5 w-3.5" />
          <span>IPTV SOURCE</span>
        </button>
      </div>
    </header>
  );
};
