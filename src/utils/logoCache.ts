import { isValidHttpUrl } from './m3uParser';

/**
 * Intelligent Channel Logo Cache (Section 33)
 * Remembers broken image URLs and verified logo URLs across the session
 * so broken logos never trigger repeated failing network requests on re-render or pagination.
 */
const failedLogoUrls = new Set<string>();
const verifiedLogoUrls = new Set<string>();

export function isLogoKnownBroken(url?: string): boolean {
  if (!url) return true;
  const clean = url.trim();
  if (!isValidHttpUrl(clean)) return true;
  return failedLogoUrls.has(clean);
}

export function isLogoVerified(url?: string): boolean {
  if (!url) return false;
  return verifiedLogoUrls.has(url.trim());
}

export function markLogoAsBroken(url?: string): void {
  if (!url) return;
  const clean = url.trim();
  failedLogoUrls.add(clean);
  verifiedLogoUrls.delete(clean);
}

export function markLogoAsVerified(url?: string): void {
  if (!url) return;
  const clean = url.trim();
  if (!failedLogoUrls.has(clean)) {
    verifiedLogoUrls.add(clean);
  }
}

export function getChannelInitials(channelName: string): string {
  if (!channelName) return 'TV';
  return (
    channelName
      .replace(/[^\w\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'TV'
  );
}
