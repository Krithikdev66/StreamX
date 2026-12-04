import React, { useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { IPTVProvider, useIPTV } from './context/IPTVContext';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { SearchSuggestion } from './components/SearchBar';
import { IPTVSourceManager } from './components/IPTVSourceManager';
import { PlaylistManager } from './components/PlaylistManager';
import { ChannelEditModal } from './components/ChannelEditModal';
import { ToastContainer } from './components/ToastContainer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { LiveTVPage } from './pages/LiveTVPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { CategoryPage } from './pages/CategoryPage';
import { CountriesPage } from './pages/CountriesPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { RecentlyWatchedPage } from './pages/RecentlyWatchedPage';
import { SettingsPage } from './pages/SettingsPage';

const AppWorkspace: React.FC = () => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const {
    globalSearchQuery,
    setGlobalSearchQuery,
    fallbackNotice,
    clearFallbackNotice,
    allAvailableChannels,
    selectChannelToWatch,
    editingChannel,
    closeEditChannelModal,
    saveChannelMetadataOverride,
    resetChannelMetadataOverride,
    toasts,
    dismissToast,
  } = useIPTV();

  const navigate = useNavigate();
  const location = useLocation();

  const handleGlobalSearchChange = (q: string) => {
    setGlobalSearchQuery(q);
    if (q.trim().length > 0 && location.pathname !== '/discover') {
      navigate('/discover');
    }
  };

  const searchSuggestions: SearchSuggestion[] = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return [];
    const matched: SearchSuggestion[] = [];
    for (const ch of allAvailableChannels) {
      if (
        ch.name.toLowerCase().includes(q) ||
        ch.country.toLowerCase().includes(q) ||
        ch.language.toLowerCase().includes(q)
      ) {
        matched.push({
          label: ch.name,
          sublabel: `${ch.country} · ${ch.language}`,
          onSelect: () => {
            selectChannelToWatch(ch);
            navigate('/live');
          },
        });
        if (matched.length >= 6) break;
      }
    }
    return matched;
  }, [allAvailableChannels, globalSearchQuery, navigate, selectChannelToWatch]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F6F1E3] text-slate-900 dark:bg-[#090B10] dark:text-slate-100">
      {/* Collapsible Navigation Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((c) => !c)}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Single Unified Top Bar */}
        <Navbar
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          searchQuery={globalSearchQuery}
          onSearchChange={handleGlobalSearchChange}
          searchSuggestions={searchSuggestions}
        />

        {fallbackNotice && (
          <div className="border-b border-amber-500/30 bg-amber-500/10 px-6 py-2.5 text-xs text-amber-800 dark:text-amber-200">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{fallbackNotice}</span>
              </div>
              <button
                type="button"
                onClick={clearFallbackNotice}
                aria-label="Dismiss notification"
                className="rounded p-1 hover:bg-amber-500/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/live" element={<LiveTVPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/categories" element={<CategoryPage />} />
              <Route path="/countries" element={<CountriesPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/history" element={<RecentlyWatchedPage />} />
              <Route path="/playlists" element={<PlaylistManager />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </div>
        </main>
      </div>

      {/* IPTV Source Popup Modal */}
      <IPTVSourceManager />

      {/* Manual Channel Classification Correction Modal (Section 34) */}
      <ChannelEditModal
        channel={editingChannel}
        onClose={closeEditChannelModal}
        onSaveOverride={saveChannelMetadataOverride}
        onResetOverride={resetChannelMetadataOverride}
      />

      {/* Global Toast Notifications (Section 35) */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <IPTVProvider>
          <AppWorkspace />
        </IPTVProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
