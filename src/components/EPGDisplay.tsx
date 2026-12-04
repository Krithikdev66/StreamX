import React from 'react';
import { Calendar, Clock, Radio } from 'lucide-react';
import { EPGProgram, IPTVChannel } from '../types/iptv';
import { getChannelEPG } from '../utils/epgParser';

interface EPGDisplayProps {
  channel: IPTVChannel | null;
  epgData: Record<string, EPGProgram[]>;
  isLoadingEpg: boolean;
  onConfigureEpgClick?: () => void;
}

function formatTime(epochMs: number): string {
  try {
    return new Date(epochMs).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export const EPGDisplay: React.FC<EPGDisplayProps> = ({
  channel,
  epgData,
  isLoadingEpg,
  onConfigureEpgClick,
}) => {
  if (!channel) {
    return null;
  }

  const { current, next } = getChannelEPG(
    epgData,
    channel.tvgId,
    channel.name
  );

  const now = Date.now();
  const progressPercent =
    current && current.endTime > current.startTime
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((now - current.startTime) /
                (current.endTime - current.startTime)) *
                100
            )
          )
        )
      : 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800/80 dark:bg-[#151923]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Program Guide
          </h3>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {channel.category} · {channel.country} · {channel.language}
        </span>
      </div>

      {isLoadingEpg ? (
        <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Synchronizing XMLTV program schedule...
        </div>
      ) : !current && !next ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4">
          <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-400">
            <Radio className="h-4 w-4 text-slate-400 shrink-0" />
            <span>Program information unavailable.</span>
          </div>
          {onConfigureEpgClick && (
            <button
              type="button"
              onClick={onConfigureEpgClick}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Configure XMLTV EPG
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Current Program */}
          <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090B10]">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                ON AIR NOW
              </span>
              {current && (
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTime(current.startTime)} – {formatTime(current.endTime)}
                </span>
              )}
            </div>
            {current ? (
              <>
                <h4 className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {current.title}
                </h4>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                  {current.description}
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No active broadcast listed for current time slot.
              </p>
            )}
          </div>

          {/* Next Program */}
          <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090B10]">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-purple-600 dark:text-purple-400">
                UP NEXT
              </span>
              {next && (
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTime(next.startTime)} – {formatTime(next.endTime)}
                </span>
              )}
            </div>
            {next ? (
              <>
                <h4 className="mt-1.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {next.title}
                </h4>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                  {next.description}
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Next scheduled program information unavailable.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
