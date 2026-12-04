import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Edit3,
  FileUp,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useIPTV } from '../context/IPTVContext';
import { extractMultipleHttpUrls, maskPlaylistUrl } from '../utils/m3uParser';
import { DEFAULT_PLAYLIST_ID } from '../utils/storage';

export const PlaylistManager: React.FC = () => {
  const {
    allPlaylists,
    activePlaylistId,
    isLoadingPlaylist,
    addRemotePlaylist,
    uploadM3UFile,
    activatePlaylist,
    renamePlaylist,
    deletePlaylist,
    refreshPlaylist,
  } = useIPTV();

  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddRemote = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);

    const urls = extractMultipleHttpUrls(newUrl);
    if (urls.length === 0) {
      setStatusBanner({
        type: 'error',
        text: 'Please provide one or more valid HTTP or HTTPS M3U/M3U8 URLs.',
      });
      return;
    }

    try {
      const title = newName.trim() || 'Remote IPTV Playlist';
      await addRemotePlaylist(title, newUrl, true);
      setNewName('');
      setNewUrl('');
      setStatusBanner({
        type: 'success',
        text:
          urls.length > 1
            ? `Added ${urls.length} playlists ("${title} 1..${urls.length}") and activated the first one.`
            : `Playlist "${title}" added and activated.`,
      });
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load playlist.',
      });
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusBanner(null);

    try {
      const text = await file.text();
      const title = file.name.replace(/\.(m3u8?|txt)$/i, '');
      await uploadM3UFile(title, text, true);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setStatusBanner({
        type: 'success',
        text: `Imported M3U file "${title}" successfully.`,
      });
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Invalid M3U file format.',
      });
    }
  };

  const handleSaveRename = (id: string) => {
    if (editingTitle.trim()) {
      renamePlaylist(id, editingTitle.trim());
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const allSources = allPlaylists;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            My Playlists & IPTV Sources
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Manage remote M3U/M3U8 streams, upload local playlist files, and switch your active TV universe.
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".m3u,.m3u8,.txt"
            onChange={handleUploadFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoadingPlaylist}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#151923] dark:text-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <FileUp className="h-4 w-4 text-blue-500" />
            <span>Upload Local M3U File</span>
          </button>
        </div>
      </div>

      {/* Status Alert */}
      {statusBanner && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border p-4 text-xs ${
            statusBanner.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Add New Remote Playlist Form */}
      <form
        onSubmit={handleAddRemote}
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800/80 dark:bg-[#151923]"
      >
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Add Remote M3U / M3U8 Playlist
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Playlist Name
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Global Live Channels"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
            />
          </div>
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Playlist URL(s) — single link or multiple links separated by commas/spaces
            </label>
            <input
              type="text"
              required
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://example.com/live1.m3u8, https://example.com/live2.m3u8"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-[#090B10] dark:text-white dark:focus:bg-[#090B10]"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={isLoadingPlaylist}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{isLoadingPlaylist ? 'Loading...' : 'Add Playlist'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Playlists Table / Cards */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800/80 dark:bg-[#151923]">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Configured Playlists ({allSources.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {allSources.map((playlist) => {
            const isActive = playlist.id === activePlaylistId;
            const isDefault = playlist.id.startsWith(DEFAULT_PLAYLIST_ID);
            const isEditing = editingId === playlist.id;

            return (
              <div
                key={playlist.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-[#1A2030]/40"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="rounded-lg border border-blue-500 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 dark:bg-[#090B10] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(playlist.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                        {playlist.name}
                      </h3>
                    )}

                    {isActive && (
                      <span className="rounded-md bg-blue-600/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    {!isDefault && playlist.url && (
                      <>
                        <span className="font-mono">{maskPlaylistUrl(playlist.url)}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {playlist.channelCount.toLocaleString()} channels
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        playlist.status === 'connected'
                          ? 'font-medium text-emerald-600 dark:text-emerald-400'
                          : playlist.status === 'unconfigured'
                          ? 'text-amber-500'
                          : 'text-rose-500'
                      }
                    >
                      {playlist.status === 'connected' ? 'Ready' : playlist.status}
                    </span>
                  </div>

                  {playlist.errorMessage && (
                    <p className="text-xs text-rose-500">{playlist.errorMessage}</p>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={async () => {
                        setStatusBanner(null);
                        try {
                          await activatePlaylist(playlist.id);
                          setStatusBanner({
                            type: 'success',
                            text: `Activated "${playlist.name}".`,
                          });
                        } catch (err: unknown) {
                          setStatusBanner({
                            type: 'error',
                            text:
                              err instanceof Error
                                ? err.message
                                : 'Could not activate playlist.',
                          });
                        }
                      }}
                      disabled={isLoadingPlaylist}
                      className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
                    >
                      Activate
                    </button>
                  )}

                  {playlist.type !== 'file' && (
                    <button
                      type="button"
                      onClick={async () => {
                        setStatusBanner(null);
                        try {
                          await refreshPlaylist(playlist.id);
                          setStatusBanner({
                            type: 'success',
                            text: `Refreshed "${playlist.name}".`,
                          });
                        } catch (err: unknown) {
                          setStatusBanner({
                            type: 'error',
                            text:
                              err instanceof Error
                                ? err.message
                                : 'Failed to refresh playlist.',
                          });
                        }
                      }}
                      disabled={isLoadingPlaylist}
                      title="Refresh Playlist"
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>
                  )}

                  {!isDefault && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(playlist.id);
                          setEditingTitle(playlist.name);
                        }}
                        title="Rename Playlist"
                        aria-label={`Rename ${playlist.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => deletePlaylist(playlist.id)}
                        title="Delete Playlist"
                        aria-label={`Delete ${playlist.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
