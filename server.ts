import express from 'express';
import dns from 'dns/promises';
import net from 'net';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Checks whether an IPv4 or IPv6 address belongs to a private, loopback,
 * link-local, or reserved range to prevent SSRF attacks.
 */
function isPrivateOrReservedIP(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();

  // Handle IPv4-mapped IPv6 addresses (e.g., ::ffff:127.0.0.1)
  if (normalized.startsWith('::ffff:')) {
    const ipv4Part = normalized.slice(7);
    if (net.isIPv4(ipv4Part)) {
      return isPrivateOrReservedIP(ipv4Part);
    }
  }

  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
      return true;
    }
    const [a, b] = parts;
    // 0.0.0.0/8 (Current network)
    if (a === 0) return true;
    // 10.0.0.0/8 (Private)
    if (a === 10) return true;
    // 100.64.0.0/10 (Shared Address Space / CGNAT)
    if (a === 100 && b >= 64 && b <= 127) return true;
    // 127.0.0.0/8 (Loopback)
    if (a === 127) return true;
    // 169.254.0.0/16 (Link-local / Cloud Metadata 169.254.169.254)
    if (a === 169 && b === 254) return true;
    // 172.16.0.0/12 (Private)
    if (a === 172 && b >= 16 && b <= 31) return true;
    // 192.0.0.0/24, 192.0.2.0/24
    if (a === 192 && b === 0) return true;
    // 192.168.0.0/16 (Private)
    if (a === 192 && b === 168) return true;
    // 198.18.0.0/15 (Benchmarking)
    if (a === 198 && (b === 18 || b === 19)) return true;
    // 224.0.0.0/4 (Multicast) & 240.0.0.0/4 (Reserved)
    if (a >= 224) return true;

    return false;
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::' || normalized === '0:0:0:0:0:0:0:1') {
      return true;
    }
    // Unique local addresses (fc00::/7 -> fc00..fdff)
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }
    // Link-local unicast (fe80::/10)
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }
    // Multicast (ff00::/8)
    if (normalized.startsWith('ff')) {
      return true;
    }
    return false;
  }

  return true;
}

/**
 * Validates a target URL and resolves its DNS records to block SSRF against
 * localhost, internal networks, or cloud metadata services.
 */
async function validateSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS protocols are permitted.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URLs are not permitted.');
  }

  const hostname = parsed.hostname.toLowerCase();

  const blockedHostnames = new Set([
    'localhost',
    'localhost.localdomain',
    'metadata.google.internal',
    'metadata',
    'instance-data',
  ]);

  if (
    blockedHostnames.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw new Error('Access to internal or local hostnames is restricted.');
  }

  // If the hostname is an IP literal, validate directly
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIP(hostname)) {
      throw new Error('Access to private or reserved IP addresses is restricted.');
    }
    return parsed;
  }

  // Resolve DNS records and ensure every resolved address is public
  const addresses = await dns.lookup(hostname, { all: true });
  if (!addresses || addresses.length === 0) {
    throw new Error('Could not resolve hostname.');
  }

  for (const record of addresses) {
    if (isPrivateOrReservedIP(record.address)) {
      throw new Error('Target hostname resolves to a restricted internal network address.');
    }
  }

  return parsed;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '2mb' }));

  // Health & default config endpoint (never exposes secrets)
  app.get('/api/config', (_req, res) => {
    const LEGACY_URL = 'https://game.denver69.fun/Jtv/irXmNO/Playlist.m3u';
    const REPLACEMENT_URL = 'https://iptv-org.github.io/iptv/index.m3u';
    const KIDS_REPLACEMENT_URL = 'https://iptv-org.github.io/iptv/categories/kids.m3u';
    const MOVIES_REPLACEMENT_URL = 'https://iptv-org.github.io/iptv/categories/movies.m3u';

    const rawVars = [
      process.env.DEFAULT_IPTV_URL,
      process.env.VITE_DEFAULT_IPTV_URL,
      process.env.DEFAULT_IPTV_URLS,
      process.env.VITE_DEFAULT_IPTV_URLS,
      process.env.DEFAULT_IPTV_URL_1,
      process.env.VITE_DEFAULT_IPTV_URL_1,
      process.env.DEFAULT_IPTV_URL_2,
      process.env.VITE_DEFAULT_IPTV_URL_2,
      process.env.DEFAULT_IPTV_URL_3,
      process.env.VITE_DEFAULT_IPTV_URL_3,
    ];

    const defaultUrls: string[] = [];
    for (const val of rawVars) {
      if (!val || typeof val !== 'string') continue;
      const parts = val
        .split(/[\r\n,;]+|\s+(?=https?:\/\/)/i)
        .map((s) => s.trim())
        .map((s) => {
          const lower = s.toLowerCase();
          if (lower === LEGACY_URL.toLowerCase()) return REPLACEMENT_URL;
          if (lower.includes('stream-7b694ce7e.nmbs.top')) return KIDS_REPLACEMENT_URL;
          return s;
        })
        .filter(
          (s) =>
            s.length > 0 &&
            s !== 'ADMIN_CONFIGURED_PLAYLIST_URL' &&
            (s.startsWith('http://') || s.startsWith('https://'))
        );
      for (const p of parts) {
        if (!defaultUrls.includes(p)) {
          defaultUrls.push(p);
        }
      }
    }

    if (defaultUrls.length === 0) {
      defaultUrls.push(REPLACEMENT_URL, KIDS_REPLACEMENT_URL, MOVIES_REPLACEMENT_URL);
    }

    const rawDirectoryUrl =
      process.env.PUBLIC_DIRECTORY_URL ||
      process.env.VITE_PUBLIC_DIRECTORY_URL ||
      '';
    const rawEpgUrl =
      process.env.DEFAULT_EPG_URL ||
      process.env.VITE_DEFAULT_EPG_URL ||
      '';

    res.json({
      hasConfiguredDefault: defaultUrls.length > 0,
      defaultUrls,
      hasPublicDirectory: Boolean(rawDirectoryUrl) && rawDirectoryUrl.startsWith('http'),
      hasDefaultEpg: Boolean(rawEpgUrl) && rawEpgUrl.startsWith('http'),
    });
  });

  // SSRF-protected proxy for fetching remote M3U/M3U8 playlists or XMLTV EPG files
  // when direct browser fetch encounters CORS restrictions.
  app.get('/api/proxy-playlist', async (req, res) => {
    let targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';

    if (!targetUrl) {
      res.status(400).json({ error: 'Missing required "url" query parameter.' });
      return;
    }

    // Automatically remap dead nmbs.top / denver69 links to working IPTV-org streams
    if (targetUrl.toLowerCase().includes('stream-7b694ce7e.nmbs.top')) {
      targetUrl = 'https://iptv-org.github.io/iptv/categories/kids.m3u';
    } else if (
      targetUrl.toLowerCase() ===
      'https://game.denver69.fun/jtv/irxmno/playlist.m3u'
    ) {
      targetUrl = 'https://iptv-org.github.io/iptv/index.m3u';
    }

    try {
      let currentUrl = await validateSafeExternalUrl(targetUrl);
      const maxRedirects = 3;
      let response: Response | null = null;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      try {
        for (let i = 0; i <= maxRedirects; i++) {
          const fetchRes = await fetch(currentUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              Accept:
                'application/vnd.apple.mpegurl, application/x-mpegurl, audio/x-mpegurl, application/xml, text/xml, text/plain, */*',
            },
          });

          if (fetchRes.status >= 300 && fetchRes.status < 400) {
            const location = fetchRes.headers.get('location');
            if (!location) {
              throw new Error('Redirect response missing Location header.');
            }
            if (i === maxRedirects) {
              throw new Error('Too many redirects while fetching playlist.');
            }
            const nextUrlStr = new URL(location, currentUrl).toString();
            currentUrl = await validateSafeExternalUrl(nextUrlStr);
            continue;
          }

          response = fetchRes;
          break;
        }
      } finally {
        clearTimeout(timeoutId);
      }

      if (!response || !response.ok) {
        res.status(502).json({
          error: `Remote server (${currentUrl.hostname}) returned HTTP ${
            response ? response.status : 'error'
          }.`,
        });
        return;
      }

      // Limit maximum response body to 15 MB to prevent memory exhaustion
      const maxBytes = 15 * 1024 * 1024;
      const reader = response.body?.getReader();
      if (!reader) {
        res.status(502).json({ error: 'Unable to read response stream from remote source.' });
        return;
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel();
            res.status(413).json({
              error: 'Playlist file exceeds the 15MB safety limit.',
            });
            return;
          }
          chunks.push(value);
        }
      }

      const buffer = Buffer.concat(chunks);
      const textContent = buffer.toString('utf-8');

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(textContent);
    } catch (err: unknown) {
      let message = 'Unable to fetch the requested playlist URL.';
      if (err instanceof Error) {
        if (err.message.toLowerCase() === 'fetch failed') {
          message =
            'Remote IPTV server closed the connection or is offline (empty reply from host). Please verify the URL is active.';
        } else {
          message = err.message;
        }
      }
      res.status(400).json({ error: message });
    }
  });

  // SSRF-protected on-demand stream availability checker (Section 31)
  app.get('/api/check-stream', async (req, res) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!targetUrl) {
      res.status(400).json({ available: false, error: 'Missing url parameter.' });
      return;
    }

    const startTime = Date.now();
    try {
      let currentUrl = await validateSafeExternalUrl(targetUrl);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      try {
        let response: Response | null = null;
        for (let i = 0; i <= 2; i++) {
          const fetchRes = await fetch(currentUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              Accept: 'application/vnd.apple.mpegurl, application/x-mpegurl, video/*, */*',
              Range: 'bytes=0-1023',
            },
          });

          if (fetchRes.status >= 300 && fetchRes.status < 400) {
            const location = fetchRes.headers.get('location');
            if (!location || i === 2) break;
            currentUrl = await validateSafeExternalUrl(new URL(location, currentUrl).toString());
            continue;
          }
          response = fetchRes;
          break;
        }

        if (response && response.body) {
          await response.body.cancel().catch(() => {});
        }

        const isOk = Boolean(response && response.status >= 200 && response.status < 400);
        res.json({
          available: isOk,
          httpCode: response ? response.status : 0,
          latencyMs: Date.now() - startTime,
        });
      } finally {
        clearTimeout(timeoutId);
      }
    } catch {
      res.json({
        available: false,
        httpCode: 0,
        latencyMs: Date.now() - startTime,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StreamX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
