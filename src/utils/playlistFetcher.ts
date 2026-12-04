import { isValidHttpUrl } from './m3uParser';
import { normalizeLegacyPlaylistUrl } from './storage';

// Track active in-flight requests by requestKey so obsolete duplicate fetches can be cancelled
const activeControllers = new Map<string, AbortController>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeoutAndRetry(
  targetUrl: string,
  options: {
    timeoutMs?: number;
    maxRetries?: number;
    externalSignal?: AbortSignal;
  } = {}
): Promise<Response> {
  const { timeoutMs = 12000, maxRetries = 2, externalSignal } = options;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (externalSignal?.aborted) {
      throw new Error('Request was cancelled.');
    }

    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onExternalAbort);

    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(targetUrl, {
        method: 'GET',
        signal: controller.signal,
      });

      // Retry on 5xx server errors or 429 rate limits
      if ((res.status >= 500 || res.status === 429) && attempt < maxRetries) {
        lastError = new Error(`Remote server returned HTTP ${res.status}.`);
      } else {
        return res;
      }
    } catch (err: unknown) {
      if (externalSignal?.aborted) {
        throw new Error('Request was cancelled.');
      }
      lastError =
        err instanceof Error
          ? err
          : new Error('Network timeout or connection interruption.');
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }

    if (attempt < maxRetries) {
      // Exponential backoff: 600ms, 1400ms
      const backoffMs = 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 200);
      await sleep(backoffMs);
    }
  }

  throw lastError || new Error('Network request failed after retries.');
}

/**
 * Cancels an in-flight playlist fetch associated with the given key.
 */
export function cancelInFlightRequest(requestKey: string): void {
  const existing = activeControllers.get(requestKey);
  if (existing) {
    existing.abort();
    activeControllers.delete(requestKey);
  }
}

/**
 * Fetches an external M3U/M3U8 playlist or XMLTV EPG file with full network resilience:
 * 1. Validates URL protocol (strictly http/https).
 * 2. Cancels any obsolete in-flight request for the same requestKey.
 * 3. Attempts direct browser fetch with timeout and exponential backoff retries.
 * 4. Routes through the SSRF-protected `/api/proxy-playlist` endpoint when CORS or network restrictions occur.
 */
export async function fetchRemoteTextResource(
  rawUrl: string,
  useCorsProxyFallback = true,
  requestKey?: string
): Promise<string> {
  const url = normalizeLegacyPlaylistUrl(rawUrl.trim()) || rawUrl.trim();

  if (url === 'ADMIN_CONFIGURED_PLAYLIST_URL') {
    throw new Error(
      'Default IPTV URL is set to placeholder "ADMIN_CONFIGURED_PLAYLIST_URL". Please configure a valid M3U/M3U8 URL or add a custom playlist.'
    );
  }

  if (!isValidHttpUrl(url)) {
    throw new Error('Invalid URL. Please enter a valid HTTP or HTTPS playlist link.');
  }

  const key = requestKey || url;
  cancelInFlightRequest(key);

  const masterController = new AbortController();
  activeControllers.set(key, masterController);

  try {
    // 1. Try direct browser fetch (1 retry for direct fetch before falling back to proxy)
    try {
      const directRes = await fetchWithTimeoutAndRetry(url, {
        timeoutMs: 10000,
        maxRetries: useCorsProxyFallback ? 0 : 2,
        externalSignal: masterController.signal,
      });

      if (directRes.ok) {
        const text = await directRes.text();
        if (text && text.trim().length > 0) {
          return text;
        }
      }

      if (!useCorsProxyFallback) {
        throw new Error(`Server responded with HTTP ${directRes.status}.`);
      }
    } catch (directErr: unknown) {
      if (masterController.signal.aborted) {
        throw new Error('Playlist download was cancelled.');
      }
      if (!useCorsProxyFallback) {
        const msg =
          directErr instanceof Error
            ? directErr.message
            : 'Network or CORS error while fetching URL.';
        throw new Error(
          `Could not load URL directly (${msg}). Try enabling the Server Proxy Fallback in Settings.`
        );
      }
    }

    // 2. Fallback to SSRF-protected backend proxy with exponential backoff retries
    const proxyUrl = `/api/proxy-playlist?url=${encodeURIComponent(url)}`;
    const proxyRes = await fetchWithTimeoutAndRetry(proxyUrl, {
      timeoutMs: 15000,
      maxRetries: 2,
      externalSignal: masterController.signal,
    });

    if (!proxyRes.ok) {
      let errorMsg = `Failed to load resource (HTTP ${proxyRes.status}).`;
      try {
        const errJson = await proxyRes.json();
        if (errJson && errJson.error) {
          errorMsg = errJson.error;
        }
      } catch {
        // ignore JSON parse error
      }
      throw new Error(errorMsg);
    }

    return await proxyRes.text();
  } finally {
    if (activeControllers.get(key) === masterController) {
      activeControllers.delete(key);
    }
  }
}
