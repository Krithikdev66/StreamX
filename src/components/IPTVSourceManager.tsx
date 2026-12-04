import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Link2,
  Plus,
  Radio,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { maskPlaylistUrl, extractMultipleHttpUrls } from '../utils/m3uParser';
import { DEFAULT_PLAYLIST_ID } from '../utils/storage';

type ActionTab = 'overview' | 'change_link' | 'add_playlist' | 'upload_file';

export const IPTVSourceManager: React.FC = () => {
  const {
    isSourceModalOpen,
    closeSourceModal,
    defaultPlaylist,
    allPlaylists,
    activePlaylist,
    activePlaylistId,
    isLoadingPlaylist,
    useDefaultSource,
    changeQuickIptvLink,
    addRemotePlaylist,
    uploadM3UFile,
    activatePlaylist,
    deletePlaylist,
  } = useIPTV();

  const [activeTab, setActiveTab] = useState<ActionTab>('overview');
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistUrl, setNewPlaylistUrl] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isSourceModalOpen) return null;

  const isUsingDefault = activePlaylistId.startsWith(DEFAULT_PLAYLIST_ID);

  const handleUseDefault = async () => {
    setFeedback(null);
    try {
      await useDefaultSource();
      setFeedback({
        type: 'success',
        message:
          defaultPlaylist.status === 'unconfigured'
            ? 'Switched to Default IPTV Source (awaiting administrator URL configuration).'
            : 'Successfully connected to Default IPTV Source.',
      });
      setActiveTab('overview');
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Failed to connect to Default IPTV Source.',
      });
    }
  };

  const handleConnectChangeLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const urls = extractMultipleHttpUrls(customUrlInput);
    if (urls.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Invalid IPTV URL. Please enter one or more valid HTTP or HTTPS M3U/M3U8 links.',
      });
      return;
    }

    try {
      await changeQuickIptvLink(customUrlInput, 'Custom IPTV Link');
      setCustomUrlInput('');
      setFeedback({
        type: 'success',
        message:
          urls.length > 1
            ? `Connected ${urls.length} IPTV links and added all of them to your available options.`
            : 'Custom IPTV link connected and activated.',
      });
      setActiveTab('overview');
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Playlist could not be loaded.',
      });
    }
  };

  const handleAddPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const urls = extractMultipleHttpUrls(newPlaylistUrl);
    const trimmedName = newPlaylistName.trim() || 'Custom M3U Playlist';

    if (urls.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Invalid playlist URL. Must begin with http:// or https://',
      });
      return;
    }

    try {
      await addRemotePlaylist(trimmedName, newPlaylistUrl, true);
      setNewPlaylistName('');
      setNewPlaylistUrl('');
      setFeedback({
        type: 'success',
        message:
          urls.length > 1
            ? `Added ${urls.length} playlists ("${trimmedName} 1..${urls.length}") to your options.`
            : `Playlist "${trimmedName}" added and activated.`,
      });
      setActiveTab('overview');
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to fetch and parse playlist.',
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);

    try {
      const content = await file.text();
      const name =
        uploadFileName.trim() || file.name.replace(/\.(m3u8?|txt)$/i, '');
      await uploadM3UFile(name, content, true);
      setUploadFileName('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setFeedback({
        type: 'success',
        message: `Uploaded playlist "${name}" and loaded channels.`,
      });
      setActiveTab('overview');
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Invalid M3U file format or no channels found.',
      });
    }
  };

  const handleRemoveActiveCustom = async () => {
    if (isUsingDefault) return;
    setFeedback(null);
    const removedName = activePlaylist.name;
    await deletePlaylist(activePlaylist.id);
    setFeedback({
      type: 'success',
      message: `Removed custom playlist "${removedName}".`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={closeSourceModal}
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#151923]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Radio className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              IPTV Source Management
            </h2>
          </div>
          <button
            type="button"
            onClick={closeSourceModal}
            aria-label="Close source management popup"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-6 space-y-6">
          {/* CURRENT SOURCE TELEMETRY BOX */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090B10]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                CURRENT SOURCE
              </span>
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Status:{' '}
                <span
                  className={
                    activePlaylist.status === 'connected'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : activePlaylist.status === 'loading' || isLoadingPlaylist
                      ? 'text-blue-500'
                      : activePlaylist.status === 'unconfigured'
                      ? 'text-amber-500'
                      : 'text-rose-500'
                  }
                >
                  {isLoadingPlaylist
                    ? 'LOADING...'
                    : activePlaylist.status.toUpperCase()}
                </span>
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active Source Name
                </p>
                <p className="mt-0.5 font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {activePlaylist.name}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Playlist URL (Masked)
                </p>
                <p
                  title="URL masked for privacy"
                  className="mt-0.5 font-mono text-xs text-slate-700 dark:text-slate-300 truncate"
                >
                  {maskPlaylistUrl(activePlaylist.url)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Channels Loaded
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                  {activePlaylist.channelCount.toLocaleString()} channels
                </p>
              </div>
            </div>
          </div>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                feedback.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Action Controls */}
          <div>
            <p className="mb-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Source Actions
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {/* Use Default Link */}
              <button
                type="button"
                onClick={handleUseDefault}
                disabled={isLoadingPlaylist}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isUsingDefault
                    ? 'border-blue-500 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>Use Default Link</span>
              </button>

              {/* Change IPTV Link */}
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setActiveTab('change_link');
                }}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'change_link'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Link2 className="h-4 w-4 shrink-0" />
                <span>Change IPTV Link</span>
              </button>

              {/* Add New Playlist */}
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setActiveTab('add_playlist');
                }}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'add_playlist'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Add New Playlist</span>
              </button>

              {/* Upload M3U File */}
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setActiveTab('upload_file');
                }}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'upload_file'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#090B10] dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <FileUp className="h-4 w-4 shrink-0" />
                <span>Upload M3U File</span>
              </button>

              {/* Remove Custom Playlist */}
              {!isUsingDefault && (
                <button
                  type="button"
                  onClick={handleRemoveActiveCustom}
                  disabled={isLoadingPlaylist}
                  className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 disabled:opacity-40 dark:text-rose-400 transition-colors whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4 shrink-0" />
                  <span>Remove Custom Playlist</span>
                </button>
              )}
            </div>
          </div>

          {/* Dynamic Action Panels */}
          {activeTab === 'change_link' && (
            <form
              onSubmit={handleConnectChangeLink}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-slate-800 dark:bg-[#090B10]"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Change Active IPTV Link
                </h3>
                <span className="text-[11px] text-slate-500">
                  Default link remains preserved
                </span>
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                  Custom M3U / M3U8 URL(s) — paste 1 or multiple links separated by commas or spaces
                </label>
                <input
                  type="text"
                  required
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="https://example.com/playlist1.m3u8, https://example.com/playlist2.m3u8"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#151923] dark:text-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoadingPlaylist}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  {isLoadingPlaylist ? 'Connecting & Parsing...' : 'Connect'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'add_playlist' && (
            <form
              onSubmit={handleAddPlaylist}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-slate-800 dark:bg-[#090B10]"
            >
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Add New Remote Playlist(s)
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                    Playlist Title
                  </label>
                  <input
                    type="text"
                    required
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="My Sports & News"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#151923] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                    M3U / M3U8 URL(s) (1 or multiple links)
                  </label>
                  <input
                    type="text"
                    required
                    value={newPlaylistUrl}
                    onChange={(e) => setNewPlaylistUrl(e.target.value)}
                    placeholder="https://example.com/channels.m3u"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#151923] dark:text-white"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoadingPlaylist}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  {isLoadingPlaylist ? 'Loading Playlist...' : 'Save & Activate'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'upload_file' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-slate-800 dark:bg-[#090B10]">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Upload Local M3U / M3U8 File
              </h3>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                  Optional Custom Name
                </label>
                <input
                  type="text"
                  value={uploadFileName}
                  onChange={(e) => setUploadFileName(e.target.value)}
                  placeholder="Leave blank to use file name"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#151923] dark:text-white"
                />
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".m3u,.m3u8,.txt"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-500 dark:text-slate-300"
                />
              </div>
            </div>
          )}

          {/* Saved Playlists Switcher List */}
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Available Sources ({allPlaylists.length})
            </p>
            <div className="space-y-2">
              {allPlaylists.map((pl) => {
                const isCurrent = pl.id === activePlaylistId;
                return (
                  <div
                    key={pl.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                      isCurrent
                        ? 'border-blue-500 bg-blue-600/5 dark:bg-blue-500/10'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#090B10]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {pl.name}
                        </span>
                        {isCurrent && (
                          <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                        {maskPlaylistUrl(pl.url)} · {pl.channelCount.toLocaleString()} ch
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isCurrent && (
                        <button
                          type="button"
                          onClick={async () => {
                            setFeedback(null);
                            try {
                              await activatePlaylist(pl.id);
                              setFeedback({
                                type: 'success',
                                message: `Switched active source to "${pl.name}".`,
                              });
                            } catch (err: unknown) {
                              setFeedback({
                                type: 'error',
                                message:
                                  err instanceof Error
                                    ? err.message
                                    : 'Could not switch to playlist.',
                              });
                            }
                          }}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 dark:bg-slate-800 dark:hover:bg-blue-600"
                        >
                          Switch
                        </button>
                      )}
                      {pl.type !== 'default' && (
                        <button
                          type="button"
                          onClick={() => deletePlaylist(pl.id)}
                          aria-label={`Remove ${pl.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
