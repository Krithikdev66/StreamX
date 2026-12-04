import { EPGProgram } from '../types/iptv';
import { sanitizeMetadataText } from './m3uParser';

/**
 * Parses an XMLTV timestamp format: YYYYMMDDHHMMSS +0000
 */
function parseXmltvDate(raw: string): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  const match = trimmed.match(
    /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{4}))?/
  );
  if (!match) {
    const fallback = Date.parse(trimmed);
    return Number.isNaN(fallback) ? 0 : fallback;
  }

  const [, year, month, day, hour, minute, second, tz] = match;
  const isoTz = tz ? `${tz.slice(0, 3)}:${tz.slice(3)}` : 'Z';
  const isoString = `${year}-${month}-${day}T${hour}:${minute}:${second}${isoTz}`;
  const parsed = Date.parse(isoString);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Parses an XMLTV string into a map of channelId (normalized lower-case) -> EPGProgram[]
 */
export function parseXMLTV(xmlString: string): Record<string, EPGProgram[]> {
  if (!xmlString || typeof xmlString !== 'string') {
    throw new Error('Empty EPG XML response.');
  }

  const epgMap: Record<string, EPGProgram[]> = {};

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlString, 'text/xml');
    const parseError = xmlDoc.querySelector('parsererror');
    if (parseError) {
      throw new Error('Invalid XMLTV format.');
    }

    const programNodes = xmlDoc.getElementsByTagName('programme');
    const maxProgrammes = Math.min(programNodes.length, 15000);

    for (let i = 0; i < maxProgrammes; i++) {
      const node = programNodes[i];
      const rawChannelId = node.getAttribute('channel') || '';
      const channelId = sanitizeMetadataText(rawChannelId, 120).toLowerCase();
      if (!channelId) continue;

      const startTime = parseXmltvDate(node.getAttribute('start') || '');
      const endTime = parseXmltvDate(node.getAttribute('stop') || '');
      if (!startTime || !endTime) continue;

      const titleNode = node.getElementsByTagName('title')[0];
      const descNode = node.getElementsByTagName('desc')[0];
      const catNode = node.getElementsByTagName('category')[0];

      const title = sanitizeMetadataText(titleNode?.textContent || 'Scheduled Broadcast', 150);
      const description = sanitizeMetadataText(
        descNode?.textContent || 'No detailed program synopsis provided.',
        500
      );
      const category = sanitizeMetadataText(catNode?.textContent || '', 60);

      if (!epgMap[channelId]) {
        epgMap[channelId] = [];
      }

      epgMap[channelId].push({
        channelId,
        title,
        description,
        startTime,
        endTime,
        category,
      });
    }
  } else {
    // Node.js / test environment fallback without DOMParser
    const programmeRegex = /<programme\s+([^>]+)>([\s\S]*?)<\/programme>/gi;
    let match: RegExpExecArray | null;
    let count = 0;
    while ((match = programmeRegex.exec(xmlString)) !== null && count < 15000) {
      count++;
      const attrs = match[1];
      const body = match[2];

      const chMatch = attrs.match(/channel="([^"]+)"/i);
      const startMatch = attrs.match(/start="([^"]+)"/i);
      const stopMatch = attrs.match(/stop="([^"]+)"/i);

      const channelId = sanitizeMetadataText(chMatch?.[1] || '', 120).toLowerCase();
      const startTime = parseXmltvDate(startMatch?.[1] || '');
      const endTime = parseXmltvDate(stopMatch?.[1] || '');
      if (!channelId || !startTime || !endTime) continue;

      const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const descMatch = body.match(/<desc[^>]*>([\s\S]*?)<\/desc>/i);
      const catMatch = body.match(/<category[^>]*>([\s\S]*?)<\/category>/i);

      const title = sanitizeMetadataText(titleMatch?.[1] || 'Scheduled Broadcast', 150);
      const description = sanitizeMetadataText(
        descMatch?.[1] || 'No detailed program synopsis provided.',
        500
      );
      const category = sanitizeMetadataText(catMatch?.[1] || '', 60);

      if (!epgMap[channelId]) {
        epgMap[channelId] = [];
      }

      epgMap[channelId].push({
        channelId,
        title,
        description,
        startTime,
        endTime,
        category,
      });
    }
  }

  // Sort each channel's schedule chronologically
  for (const key of Object.keys(epgMap)) {
    epgMap[key].sort((a, b) => a.startTime - b.startTime);
  }

  return epgMap;
}

/**
 * Matches a channel's tvg-id or name against loaded EPG programs and returns
 * the current and next programs.
 */
export function getChannelEPG(
  epgMap: Record<string, EPGProgram[]>,
  tvgId: string,
  channelName: string,
  now = Date.now()
): { current: EPGProgram | null; next: EPGProgram | null } {
  if (!epgMap || Object.keys(epgMap).length === 0) {
    return { current: null, next: null };
  }

  const candidates = [
    tvgId.toLowerCase().trim(),
    channelName.toLowerCase().trim(),
    channelName.toLowerCase().replace(/[^a-z0-9]/g, ''),
  ].filter(Boolean);

  let programs: EPGProgram[] | undefined;
  for (const key of candidates) {
    if (epgMap[key] && epgMap[key].length > 0) {
      programs = epgMap[key];
      break;
    }
  }

  if (!programs || programs.length === 0) {
    return { current: null, next: null };
  }

  let current: EPGProgram | null = null;
  let next: EPGProgram | null = null;

  for (let i = 0; i < programs.length; i++) {
    const prog = programs[i];
    if (prog.startTime <= now && prog.endTime > now) {
      current = prog;
      if (i + 1 < programs.length) {
        next = programs[i + 1];
      }
      break;
    }
    if (prog.startTime > now) {
      next = prog;
      break;
    }
  }

  return { current, next };
}
