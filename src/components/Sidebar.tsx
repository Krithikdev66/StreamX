import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FolderKanban,
  Globe,
  Heart,
  Home,
  ListVideo,
  Settings,
  Tv,
  X,
} from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  count?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { channels, favorites, watchHistory, allPlaylists } = useIPTV();

  const navItems: NavItem[] = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/live', label: 'Live TV', icon: Tv, count: channels.length },
    { to: '/discover', label: 'Discover Channels', icon: Compass },
    { to: '/categories', label: 'Categories', icon: FolderKanban },
    { to: '/countries', label: 'Countries', icon: Globe },
    { to: '/favorites', label: 'Favorites', icon: Heart, count: favorites.length },
    {
      to: '/history',
      label: 'Recently Watched',
      icon: Clock,
      count: watchHistory.length,
    },
    {
      to: '/playlists',
      label: 'My Playlists',
      icon: ListVideo,
      count: allPlaylists.length,
    },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const renderLinks = (collapsed: boolean) => (
    <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onCloseMobile}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 hover:bg-[#EFEAD8] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#151923] dark:hover:text-slate-100'
              }`
            }
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </div>
            {!collapsed && typeof item.count === 'number' && item.count > 0 && (
              <span className="font-mono text-[11px] opacity-80">
                {item.count}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop & Tablet Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-[#E2D9C3] bg-[#FBF8F0] dark:border-slate-800/80 dark:bg-[#090B10] transition-all duration-150 ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E2D9C3] px-4 dark:border-slate-800/80">
          {!isCollapsed ? (
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              StreamX
            </span>
          ) : (
            <span className="mx-auto font-display text-lg font-bold text-blue-600 dark:text-blue-400">
              SX
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-[#EFEAD8] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#151923] dark:hover:text-slate-100"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderLinks(isCollapsed)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-[#FBF8F0] dark:bg-[#090B10] border-r border-[#E2D9C3] dark:border-slate-800">
            <div className="flex h-16 items-center justify-between border-b border-[#E2D9C3] px-4 dark:border-slate-800">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                StreamX
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-[#EFEAD8] dark:text-slate-400 dark:hover:bg-[#151923]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderLinks(false)}
          </aside>
        </div>
      )}
    </>
  );
};
