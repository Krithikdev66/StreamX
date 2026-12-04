import { StreamAvailabilityResult } from '../types/iptv';
import { isValidHttpUrl } from './m3uParser';

// Temporary availability cache (10 minutes TTL)
const AVAILABILITY_CACHE_TTL_MS = 10 * 60 * 1000;
const availabilityCache = new Map<string, StreamAvailabilityResult>();

// Limited concurrency queue (maximum 3 concurrent checks — never checks thousands simultaneously)
const MAX_CONCURRENT_CHECKS = 3;
let activeCheckCount = 0;
const pendingQueue: (() => void)[] = [];

function acquireSlot(): Promise<void> {
  if (activeCheckCount < MAX_CONCURRENT_CHECKS) {
    activeCheckCount++;
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    pendingQueue.push(() => {
      activeCheckCount++;
      resolve();
    });
  });
}

function releaseSlot(): void {
  activeCheckCount = Math.max(0, activeCheckCount - 1);
  const next = pendingQueue.shift();
  if (next) {
    next();
  }
}

export function getCachedStreamAvailability(
  streamUrl: string
): StreamAvailabilityResult | null {
  const cached = availabilityCache.get(streamUrl);
  if (!cached) return null;
  if (Date.now() - cached.checkedAt > AVAILABILITY_CACHE_TTL_MS) {
    availabilityCache.delete(streamUrl);
    return null;
  }
  return cached;
}

export function clearStreamAvailabilityCache(): void {
  availabilityCache.clear();
}

/**
 * Checks whether an individual channel stream URL is reachable.
 * - Never runs bulk automatic checks across thousands of streams.
 * - Uses limited concurrency (max 3 simultaneous checks).
 * - Enforces a strict 7-second request timeout.
 * - Caches results temporarily for 10 minutes unless `forceRefresh = true`.
 */
export async function checkChannelStreamAvailability(
  streamUrl: string,
  forceRefresh = false
): Promise<StreamAvailabilityResult> {
  const cleanUrl = streamUrl.trim();
  if (!isValidHttpUrl(cleanUrl)) {
    const invalidRes: StreamAvailabilityResult = {
      status: 'unavailable',
      checkedAt: Date.now(),
    };
    availabilityCache.set(cleanUrl, invalidRes);
    return invalidRes;
  }

  if (!forceRefresh) {
    const cached = getCachedStreamAvailability(cleanUrl);
    if (cached && cached.status !== 'checking') {
      return cached;
    }
  }

  await acquireSlot();
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    try {
      const res = await fetch(
        `/api/check-stream?url=${encodeURIComponent(cleanUrl)}`,
        {
          method: 'GET',
          signal: controller.signal,
        }
      );

      if (res.ok) {
        const data = await res.json();
        const result: StreamAvailabilityResult = {
          status: data.available ? 'available' : 'unavailable',
          checkedAt: Date.now(),
          latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : Date.now() - startTime,
          httpCode: typeof data.httpCode === 'number' ? data.httpCode : undefined,
        };
        availabilityCache.set(cleanUrl, result);
        return result;
      }
    } catch {
      // Fallback to direct HEAD check if backend endpoint is unreachable
      try {
        const directRes = await fetch(cleanUrl, {
          method: 'HEAD',
          signal: controller.signal,
        });
        const result: StreamAvailabilityResult = {
          status: directRes.ok ? 'available' : 'unavailable',
          checkedAt: Date.now(),
          latencyMs: Date.now() - startTime,
          httpCode: directRes.status,
        };
        availabilityCache.set(cleanUrl, result);
        return result;
      } catch {
        // ignore
      }
    } finally {
      clearTimeout(timer);
    }

    const failedResult: StreamAvailabilityResult = {
      status: 'unavailable',
      checkedAt: Date.now(),
      latencyMs: Date.now() - startTime,
    };
    availabilityCache.set(cleanUrl, failedResult);
    return failedResult;
  } finally {
    releaseSlot();
  }
}
