import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Moon,
  Radio,
  RotateCcw,
  Sliders,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { sanitizeUrlForExport } from '../utils/storage';

export const SettingsPage: React.FC = () => {
  const {
    activePlaylist,
    customPlaylists,
    channelOverrides,
    openSourceModal,
    settings,
    updateSettings,
    loadEpgFromUrl,
    isLoadingEpg,
    epgError,
    clearWatchHistory,
    clearFavorites,
    clearCachedPlaylistData,
    importSettingsAndOverrides,
    resetApplication,
    watchHistory,
    favorites,
  } = useIPTV();

  const [epgInput, setEpgInput] = useState(settings.epgUrl || '');
  const [directoryInput, setDirectoryInput] = useState(
    settings.publicDirectoryUrl || ''
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveEpg = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    updateSettings({ epgUrl: epgInput.trim() });
    await loadEpgFromUrl(epgInput.trim());
    setNotice('Program Guide (EPG) configuration updated.');
  };

  const handleSaveDirectory = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ publicDirectoryUrl: directoryInput.trim() });
    setNotice('Channel directory URL saved.');
  };

  const handleExportSettings = () => {
    const safeSettings = {
      ...settings,
      epgUrl: sanitizeUrlForExport(settings.epgUrl) || '',
      publicDirectoryUrl: sanitizeUrlForExport(settings.publicDirectoryUrl) || '',
    };
    const payload = {
      app: 'StreamX',
      exportedAt: new Date().toISOString(),
      settings: safeSettings,
      channelOverrides,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'streamx-settings-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported settings backup.');
  };

  const handleExportCustomPlaylists = () => {
    const safePlaylists = customPlaylists.map((pl) => ({
      id: pl.id,
      name: pl.name,
      type: pl.type,
      url: sanitizeUrlForExport(pl.url),
      channelCount: pl.channelCount,
      lastUpdated: pl.lastUpdated,
    }));
    const payload = {
      app: 'StreamX',
      exportedAt: new Date().toISOString(),
      customPlaylists: safePlaylists,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'streamx-custom-playlists.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported custom playlists.');
  };

  const handleImportSettingsFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        importSettingsAndOverrides({
          settings: parsed.settings,
          channelOverrides: parsed.channelOverrides,
        });
        setNotice('Imported settings backup successfully.');
      } catch {
        setNotice('Invalid settings backup JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Customize appearance, playback preferences, IPTV sources, and viewing history.
        </p>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. Appearance & Playback Preferences */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800/80 dark:bg-[#151923]">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Appearance & Playback
        </h2>

        {/* Theme Selection */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-1">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Theme
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose between Dark Cinema and Warm Cream Light
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#090B10]">
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                settings.theme === 'dark'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'light' })}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                settings.theme === 'light'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Warm Cream</span>
            </button>
          </div>
        </div>

        {/* Preferred Video Quality */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Video Quality
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preferred resolution for live streams
            </p>
          </div>
          <select
            value={settings.preferredQuality}
            onChange={(e) =>
              updateSettings({
                preferredQuality: e.target.value as
                  | 'auto'
                  | '1080p'
                  | '720p'
                  | '480p'
                  | '360p',
              })
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:border-slate-800 dark:bg-[#090B10] dark:text-white"
          >
            <option value="auto">Auto (Recommended)</option>
            <option value="1080p">1080p Full HD</option>
            <option value="720p">720p HD</option>
            <option value="480p">480p SD</option>
            <option value="360p">360p Data Saver</option>
          </select>
        </div>

        {/* Autoplay Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Autoplay Live Streams
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically start playback when selecting a channel
            </p>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ autoplay: !settings.autoplay })}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              settings.autoplay
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300'
            }`}
          >
            {settings.autoplay ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        {/* Keyboard Arrow Channel Zapping */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Arrow Key Channel Switching
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use Left / Right arrow keys in Live TV to switch channels
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings({
                arrowKeyChannelZapping: !settings.arrowKeyChannelZapping,
              })
            }
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              settings.arrowKeyChannelZapping
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300'
            }`}
          >
            {settings.arrowKeyChannelZapping ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </section>

      {/* 2. Active IPTV Source & Quick History/Favorites Cleanup */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800/80 dark:bg-[#151923]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Active Playlist: {activePlaylist.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activePlaylist.channelCount.toLocaleString()} live channels loaded
            </p>
          </div>
          <button
            type="button"
            onClick={openSourceModal}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Change IPTV Source</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              clearWatchHistory();
              setNotice('Cleared recently watched history.');
            }}
            disabled={watchHistory.length === 0}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Watch History ({watchHistory.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearFavorites();
              setNotice('Cleared all favorite channels.');
            }}
            disabled={favorites.length === 0}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Favorites ({favorites.length})</span>
          </button>
        </div>
      </section>

      {/* 3. Collapsible Advanced & Technical Options (Hidden by default to avoid clutter) */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800/80 dark:bg-[#151923]">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-slate-50 dark:hover:bg-[#1A2030]"
        >
          <div className="flex items-center gap-2.5">
            <Sliders className="h-4 w-4 text-slate-500" />
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Advanced Options (Program Guide, Backups & Reset)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Optional XMLTV EPG URL, stream fallback, data export/import, and factory reset
              </p>
            </div>
          </div>
          {showAdvanced ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showAdvanced && (
          <div className="border-t border-slate-200 p-6 space-y-6 dark:border-slate-800">
            {/* XMLTV EPG URL */}
            <form onSubmit={handleSaveEpg} className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                XMLTV Program Guide (EPG) URL
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="url"
                  value={epgInput}
                  onChange={(e) => setEpgInput(e.target.value)}
                  placeholder="https://example.com/epg.xml"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
                />
                <button
                  type="submit"
                  disabled={isLoadingEpg}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap"
                >
                  {isLoadingEpg ? 'Syncing...' : 'Save EPG'}
                </button>
              </div>
              {epgError && <p className="text-xs text-rose-500">{epgError}</p>}
            </form>

            {/* Public Directory URL */}
            <form
              onSubmit={handleSaveDirectory}
              className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800"
            >
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Custom Public Channel Directory M3U URL (Optional)
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="url"
                  value={directoryInput}
                  onChange={(e) => setDirectoryInput(e.target.value)}
                  placeholder="https://example.com/directory.m3u"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
                />
                <button
                  type="submit"
                  className="rounded-xl border border-slate-200 bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-blue-600 whitespace-nowrap"
                >
                  Save URL
                </button>
              </div>
            </form>

            {/* Auto-Advance on Stream Error & Proxy Fallback */}
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Auto-Advance on Stream Error
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Automatically switch to the next channel if a stream is offline
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      autoplayNextOnError: !settings.autoplayNextOnError,
                    })
                  }
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                    settings.autoplayNextOnError
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300'
                  }`}
                >
                  {settings.autoplayNextOnError ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Server Proxy Fallback
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Route playlist requests through the server proxy when blocked by CORS
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      useCorsProxyFallback: !settings.useCorsProxyFallback,
                    })
                  }
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                    settings.useCorsProxyFallback
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-300'
                  }`}
                >
                  {settings.useCorsProxyFallback ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>

            {/* Data Export, Import, Cache & Reset */}
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportSettings}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5 text-blue-500" />
                  <span>Export Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5 text-purple-500" />
                  <span>Import Settings</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportSettingsFile}
                  className="hidden"
                />

                {customPlaylists.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportCustomPlaylists}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Export Custom Playlists</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    clearCachedPlaylistData().then(() => {
                      setNotice('Cleared cached playlist data.');
                    });
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Database className="h-3.5 w-3.5 text-blue-500" />
                  <span>Clear Playlist Cache</span>
                </button>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Factory Reset</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetApplication();
                        setConfirmReset(false);
                        setNotice('Application reset to defaults.');
                      }}
                      className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
