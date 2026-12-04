import { IPTVChannel, StandardCategory } from '../types/iptv';

/**
 * Sanitizes text strings extracted from untrusted M3U playlists
 */
export function sanitizeMetadataText(input: string, maxLength = 180): string {
  if (!input) return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates that a URL uses strictly http: or https: (blocks javascript:, data:, file:, etc.)
 */
export function isValidHttpUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Extracts one or multiple HTTP/HTTPS URLs from a string that may contain
 * multiple links separated by spaces, commas, semicolons, or newlines.
 */
export function extractMultipleHttpUrls(input: string): string[] {
  if (!input || typeof input !== 'string') return [];
  const candidates = input
    .split(/[\r\n,;]+|\s+(?=https?:\/\/)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const valid: string[] = [];
  for (const c of candidates) {
    if (isValidHttpUrl(c) && !valid.includes(c)) {
      valid.push(c);
    }
  }
  return valid;
}

/**
 * Masks sensitive segments of a playlist URL for privacy in the UI
 * (e.g., query parameters, tokens, passwords, or long path segments).
 */
export function maskPlaylistUrl(rawUrl?: string): string {
  if (!rawUrl) return 'Local M3U File';
  if (rawUrl === 'ADMIN_CONFIGURED_PLAYLIST_URL') {
    return 'ADMIN_CONFIGURED_PLAYLIST_URL (Unconfigured)';
  }
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.host;
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    let maskedPath = '';
    if (pathParts.length === 0) {
      maskedPath = '/';
    } else if (pathParts.length === 1) {
      const file = pathParts[0];
      maskedPath =
        file.length > 14 ? `/${file.slice(0, 6)}•••${file.slice(-5)}` : `/${file}`;
    } else {
      const last = pathParts[pathParts.length - 1];
      const safeLast =
        last.length > 14 ? `${last.slice(0, 5)}•••${last.slice(-5)}` : last;
      maskedPath = `/${pathParts[0]}/•••/${safeLast}`;
    }
    const hasQuery = parsed.search.length > 1 ? '?token=••••••' : '';
    return `${parsed.protocol}//${host}${maskedPath}${hasQuery}`;
  } catch {
    if (rawUrl.length <= 24) return rawUrl;
    return `${rawUrl.slice(0, 12)}••••••${rawUrl.slice(-8)}`;
  }
}

/**
 * Maps arbitrary M3U group-title strings into one of the 10 standard StreamX categories.
 */
export function mapGroupToStandardCategory(groupTitle: string, channelName = ''): StandardCategory {
  const combined = `${groupTitle} ${channelName}`.toLowerCase();

  if (/\b(sport|football|soccer|cricket|nba|nfl|tennis|golf|racing|espn|arena|motorsport|ufc|fight)\b/.test(combined)) {
    return 'Sports';
  }
  if (/\b(news|weather|business|finance|cnbc|bbc|cnn|al jazeera|bloomberg|press|journal)\b/.test(combined)) {
    return 'News';
  }
  if (/\b(movie|cinema|film|box office|thriller|action|drama|hbo|paramount|amc)\b/.test(combined)) {
    return 'Movies';
  }
  if (/\b(music|mtv|vh1|radio|concert|hits|hip hop|pop|jazz|rock|melody)\b/.test(combined)) {
    return 'Music';
  }
  if (/\b(kid|cartoon|anime|junior|child|disney|nick|pbs kids|toon|baby|family)\b/.test(combined)) {
    return 'Kids';
  }
  if (/\b(docu|history|nature|discovery|nat geo|science|wildlife|planet|animal|space)\b/.test(combined)) {
    return 'Documentary';
  }
  if (/\b(edu|learn|university|school|academic|knowledge|lecture|language|how to)\b/.test(combined)) {
    return 'Education';
  }
  if (/\b(regional|local|latino|arabic|hindi|french|spanish|german|asian|african|international|world)\b/.test(combined)) {
    return 'Regional';
  }
  if (/\b(entertain|comedy|lifestyle|reality|fashion|food|travel|cooking|variety|show|series|tv)\b/.test(combined)) {
    return 'Entertainment';
  }

  if (!groupTitle || groupTitle.trim() === '' || groupTitle.toLowerCase() === 'undefined') {
    return 'General';
  }

  return 'General';
}

const COUNTRY_CODE_MAP: Record<string, { country: string; language: string }> = {
  us: { country: 'United States', language: 'English' },
  uk: { country: 'United Kingdom', language: 'English' },
  gb: { country: 'United Kingdom', language: 'English' },
  ca: { country: 'Canada', language: 'English / French' },
  au: { country: 'Australia', language: 'English' },
  nz: { country: 'New Zealand', language: 'English' },
  ie: { country: 'Ireland', language: 'English' },
  in: { country: 'India', language: 'Hindi / Regional' },
  pk: { country: 'Pakistan', language: 'Urdu' },
  bd: { country: 'Bangladesh', language: 'Bengali' },
  lk: { country: 'Sri Lanka', language: 'Sinhala / Tamil' },
  np: { country: 'Nepal', language: 'Nepali' },
  fr: { country: 'France', language: 'French' },
  de: { country: 'Germany', language: 'German' },
  at: { country: 'Austria', language: 'German' },
  ch: { country: 'Switzerland', language: 'German / French / Italian' },
  es: { country: 'Spain', language: 'Spanish' },
  mx: { country: 'Mexico', language: 'Spanish' },
  ar: { country: 'Argentina', language: 'Spanish' },
  co: { country: 'Colombia', language: 'Spanish' },
  cl: { country: 'Chile', language: 'Spanish' },
  pe: { country: 'Peru', language: 'Spanish' },
  ve: { country: 'Venezuela', language: 'Spanish' },
  ec: { country: 'Ecuador', language: 'Spanish' },
  do: { country: 'Dominican Republic', language: 'Spanish' },
  pr: { country: 'Puerto Rico', language: 'Spanish' },
  uy: { country: 'Uruguay', language: 'Spanish' },
  py: { country: 'Paraguay', language: 'Spanish' },
  bo: { country: 'Bolivia', language: 'Spanish' },
  cr: { country: 'Costa Rica', language: 'Spanish' },
  pa: { country: 'Panama', language: 'Spanish' },
  gt: { country: 'Guatemala', language: 'Spanish' },
  hn: { country: 'Honduras', language: 'Spanish' },
  sv: { country: 'El Salvador', language: 'Spanish' },
  ni: { country: 'Nicaragua', language: 'Spanish' },
  cu: { country: 'Cuba', language: 'Spanish' },
  br: { country: 'Brazil', language: 'Portuguese' },
  pt: { country: 'Portugal', language: 'Portuguese' },
  it: { country: 'Italy', language: 'Italian' },
  nl: { country: 'Netherlands', language: 'Dutch' },
  be: { country: 'Belgium', language: 'Dutch / French' },
  ru: { country: 'Russia', language: 'Russian' },
  ua: { country: 'Ukraine', language: 'Ukrainian' },
  pl: { country: 'Poland', language: 'Polish' },
  cz: { country: 'Czechia', language: 'Czech' },
  sk: { country: 'Slovakia', language: 'Slovak' },
  hu: { country: 'Hungary', language: 'Hungarian' },
  ro: { country: 'Romania', language: 'Romanian' },
  bg: { country: 'Bulgaria', language: 'Bulgarian' },
  gr: { country: 'Greece', language: 'Greek' },
  tr: { country: 'Turkey', language: 'Turkish' },
  az: { country: 'Azerbaijan', language: 'Azerbaijani' },
  ge: { country: 'Georgia', language: 'Georgian' },
  am: { country: 'Armenia', language: 'Armenian' },
  il: { country: 'Israel', language: 'Hebrew' },
  sa: { country: 'Saudi Arabia', language: 'Arabic' },
  ae: { country: 'United Arab Emirates', language: 'Arabic' },
  qa: { country: 'Qatar', language: 'Arabic' },
  kw: { country: 'Kuwait', language: 'Arabic' },
  eg: { country: 'Egypt', language: 'Arabic' },
  ma: { country: 'Morocco', language: 'Arabic' },
  dz: { country: 'Algeria', language: 'Arabic' },
  tn: { country: 'Tunisia', language: 'Arabic' },
  lb: { country: 'Lebanon', language: 'Arabic' },
  jo: { country: 'Jordan', language: 'Arabic' },
  iq: { country: 'Iraq', language: 'Arabic' },
  sy: { country: 'Syria', language: 'Arabic' },
  om: { country: 'Oman', language: 'Arabic' },
  bh: { country: 'Bahrain', language: 'Arabic' },
  ir: { country: 'Iran', language: 'Persian' },
  cn: { country: 'China', language: 'Chinese' },
  hk: { country: 'Hong Kong', language: 'Cantonese / Chinese' },
  tw: { country: 'Taiwan', language: 'Mandarin Chinese' },
  jp: { country: 'Japan', language: 'Japanese' },
  kr: { country: 'South Korea', language: 'Korean' },
  id: { country: 'Indonesia', language: 'Indonesian' },
  my: { country: 'Malaysia', language: 'Malay' },
  sg: { country: 'Singapore', language: 'English / Chinese / Malay' },
  ph: { country: 'Philippines', language: 'Filipino / English' },
  th: { country: 'Thailand', language: 'Thai' },
  vn: { country: 'Vietnam', language: 'Vietnamese' },
  kh: { country: 'Cambodia', language: 'Khmer' },
  mm: { country: 'Myanmar', language: 'Burmese' },
  kz: { country: 'Kazakhstan', language: 'Kazakh / Russian' },
  uz: { country: 'Uzbekistan', language: 'Uzbek' },
  za: { country: 'South Africa', language: 'English / Afrikaans' },
  ng: { country: 'Nigeria', language: 'English' },
  ke: { country: 'Kenya', language: 'English / Swahili' },
  gh: { country: 'Ghana', language: 'English' },
  SN: { country: 'Senegal', language: 'French' },
  sn: { country: 'Senegal', language: 'French' },
  ci: { country: 'Ivory Coast', language: 'French' },
  cm: { country: 'Cameroon', language: 'French / English' },
  cd: { country: 'DR Congo', language: 'French' },
  et: { country: 'Ethiopia', language: 'Amharic' },
  tz: { country: 'Tanzania', language: 'Swahili' },
  ug: { country: 'Uganda', language: 'English' },
  se: { country: 'Sweden', language: 'Swedish' },
  no: { country: 'Norway', language: 'Norwegian' },
  dk: { country: 'Denmark', language: 'Danish' },
  fi: { country: 'Finland', language: 'Finnish' },
  is: { country: 'Iceland', language: 'Icelandic' },
  hr: { country: 'Croatia', language: 'Croatian' },
  rs: { country: 'Serbia', language: 'Serbian' },
  ba: { country: 'Bosnia and Herzegovina', language: 'Bosnian' },
  si: { country: 'Slovenia', language: 'Slovenian' },
  mk: { country: 'North Macedonia', language: 'Macedonian' },
  al: { country: 'Albania', language: 'Albanian' },
  lt: { country: 'Lithuania', language: 'Lithuanian' },
  lv: { country: 'Latvia', language: 'Latvian' },
  ee: { country: 'Estonia', language: 'Estonian' },
  cy: { country: 'Cyprus', language: 'Greek' },
  mt: { country: 'Malta', language: 'Maltese / English' },
  lu: { country: 'Luxembourg', language: 'Luxembourgish / French' },
};

/**
 * Resolves full country name and primary broadcast language from M3U attributes,
 * IPTV-org tvg-id suffixes (e.g. "ABCKids.au@Sydney"), or channel name tags.
 */
export function inferCountryAndLanguage(
  rawCountry: string,
  rawLanguage: string,
  tvgId: string,
  channelName: string,
  groupTitle: string
): { country: string; language: string } {
  let country = rawCountry.trim();
  let language = rawLanguage.trim();

  // Check if rawCountry is a 2-letter ISO code
  if (country && country.length === 2) {
    const mapped = COUNTRY_CODE_MAP[country.toLowerCase()];
    if (mapped) {
      country = mapped.country;
      if (!language) language = mapped.language;
    }
  }

  // Extract 2-letter code from tvg-id like "ChannelName.us@SD" or "ChannelName.uk"
  let idCode = '';
  if (!country || country === 'Global') {
    const idMatch = tvgId.match(/\.([a-z]{2})(?:@|$)/i);
    if (idMatch) {
      idCode = idMatch[1].toLowerCase();
      const mapped = COUNTRY_CODE_MAP[idCode];
      if (mapped) {
        country = mapped.country;
        if (!language || language === 'Multilingual') {
          language = mapped.language;
        }
      }
    }
  }

  // Fallback check on channel name or groupTitle keywords
  if (!country || country === 'Global') {
    const combined = `${channelName} ${groupTitle}`;
    const bracketCode = combined.match(/\[([A-Z]{2})\]|\(([A-Z]{2})\)/);
    if (bracketCode) {
      const code = (bracketCode[1] || bracketCode[2]).toLowerCase();
      const mapped = COUNTRY_CODE_MAP[code];
      if (mapped) {
        country = mapped.country;
        if (!language || language === 'Multilingual') {
          language = mapped.language;
        }
      }
    }
  }

  const lowerCombined = `${channelName} ${groupTitle} ${tvgId}`.toLowerCase();
  const lowerName = channelName.toLowerCase();

  // Detect specific Indian and global languages from channel name, group, or well-known network brands
  if (!language || language === 'Multilingual' || language === 'Hindi / Regional' || language === 'English') {
    if (
      /\b(tamil|sun tv|sun music|sun news|ktv|adithya|kalaignar|jaya tv|jaya max|jaya plus|polimer|puthiya thalaimurai|thanthi|news7 tamil|captain tv|murasu|vasanth|makkal|vendhar|ibc tamil|sooriyan|tamilvision|isaiaruvi|sirippoli|chithiram)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Tamil';
    } else if (
      /\b(telugu|etv telugu|etv plus|etv cinema|etv abhiruchi|etv life|gemini|star maa|tv9 telugu|ntv telugu|tv5 news|sakshi|abn andhra|v6 news|t news|10tv|hmtv|raj news telugu|vanitha|6 tv telugu|chhaya chitram)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Telugu';
    } else if (
      /\b(malayalam|asianet|kairali|mazhavil|manorama|mathrubhumi|reporter tv|twentyfour|mediaone|janam tv|jaihind|kappa tv|surya tv|surya movies|surya music|surya comedy|flowers tv|kaumudy|jeevan tv|amrita tv|safari tv|utv palakkad|big tv 24x7)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Malayalam';
    } else if (
      /\b(kannada|udaya|colors kannada|zee kannada|star suvarna|suvarna news|tv9 kannada|public tv|newsfirst kannada|digvijaya|btv news|kasthuri|raj music kannada|sirikannada)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Kannada';
    } else if (
      /\b(punjabi|ptc punjabi|ptc news|ptc chakde|ptc simran|ptc music|9x tashan|mh one|chardikla|pitaara|balle balle|jus punjabi|wah punjabi|7x music|dd punjabi)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Punjabi';
    } else if (
      /\b(marathi|zee 24 taas|abp majha|tv9 marathi|saam tv|lokshahi|jai maharashtra|9x jhakaas|fakt marathi|shemaroo marathibana|sangeet marathi|dd sahyadri)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Marathi';
    } else if (
      /\b(bengali|bangla|sony aath|abp ananda|zee 24 ghanta|kolkata tv|republic bangla|tv9 bangla|sangeet bangla|akash aath|jalsha|zee bangla|rupashi bangla|dhoom music|dd bangla)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Bengali';
    } else if (
      /\b(gujarati|zee 24 kalak|abp asmita|tv9 gujarati|sandesh news|vtv gujarati|gstv|mantavya|cnbc bajar|dd girnar)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Gujarati';
    } else if (
      /\b(bhojpuri|b4u bhojpuri|filamchi|oscar movies bhojpuri|sangeet bhojpuri|zee biskope|dabangg)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Bhojpuri';
    } else if (
      /\b(odia|oriya|otv|kanak news|kalinga tv|naxatra|prameya news7|argus news|tarang|alankar|prarthana|mbc tv|dd odia)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Odia';
    } else if (
      /\b(assamese|dy 365|prag news|nktv|news live|rengoni|ramdhenu|indradhanu|jonack|spandan|dd assam)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Assamese';
    } else if (
      /\b(hindi|sony kal|sony entertainment|sony max|sony sab|sony pal|sony wah|sony sports ten 3|aaj tak|ndtv india|india tv|republic bharat|abp news|zee news|zee tv|zee cinema|zee anmol|zee bollywood|star plus|star bharat|star gold|star utsav|colors rishtey|colors cineplex|b4u movies|b4u music|b4u kadak|9xm|mastiii|showbox|shemaroo|dangal|goldmines|yrf music|jus hindi|aastha|sanskar|sadhna|dd national|dd news|dd bharati|dd kisan|dd retro|manoranjan|ishara|nazara|chumbak|gubbare)\b/.test(
        lowerCombined
      )
    ) {
      language = 'Hindi';
    } else if (/\b(arabic)\b/.test(lowerCombined)) language = 'Arabic';
    else if (/\b(spanish|espanol|español)\b/.test(lowerCombined)) language = 'Spanish';
    else if (/\b(french|francais|français)\b/.test(lowerCombined)) language = 'French';
    else if (/\b(german|deutsch)\b/.test(lowerCombined)) language = 'German';
    else if (/\b(portuguese|portugues)\b/.test(lowerCombined)) language = 'Portuguese';
    else if (/\b(italian|italiano)\b/.test(lowerCombined)) language = 'Italian';
    else if (/\b(russian)\b/.test(lowerCombined)) language = 'Russian';
    else if (/\b(turkish)\b/.test(lowerCombined)) language = 'Turkish';
    else if (/\b(korean)\b/.test(lowerCombined)) language = 'Korean';
    else if (/\b(japanese)\b/.test(lowerCombined)) language = 'Japanese';
    else if (/\b(chinese|mandarin|cantonese)\b/.test(lowerCombined)) language = 'Chinese';
    else if (/\b(english|wion|india today|ndtv 24x7|times now|republic tv|cnbc tv18|et now|mirror now|dd india)\b/.test(lowerCombined)) {
      language = 'English';
    }
  }

  // Ensure Indian regional language channels and India-specific channels (like Sony KAL Hindi, Shemaroo Bollywood, Jus Hindi, etc.)
  // are categorized under India ONLY when they have an Indian language or explicit Indian channel title, and NEVER classify
  // international channels (like Sony Channel Brazil, Zee Mundo Spain, Star Channel Greece) as Indian based only on a generic broadcaster keyword.
  const isIndianLanguage = [
    'Hindi',
    'Tamil',
    'Telugu',
    'Malayalam',
    'Kannada',
    'Punjabi',
    'Marathi',
    'Bengali',
    'Gujarati',
    'Bhojpuri',
    'Odia',
    'Assamese',
  ].includes(language);

  const hasExplicitIndianChannelIdentity =
    /\b(sony kal|sony aath|shemaroo|jus hindi|jus punjabi|ptc punjabi|c malayalam|tamilvision|sooriyan tv|ibc tamil|b4u movies|b4u music|b4u kadak|b4u bhojpuri|yrf music|doordarshan|aaj tak|ndtv india|ndtv 24x7|india today|republic bharat)\b/.test(
      lowerCombined
    );

  const hasExplicitNonIndianNeighborCode = ['pk', 'bd', 'lk', 'np'].includes(idCode);
  const isDiasporaOrUntaggedCode =
    !idCode || ['in', 'us', 'uk', 'gb', 'ca', 'au', 'sg', 'ae'].includes(idCode);
  const hasExplicitOtherCountryInTitle =
    /\((romania|russia|united kingdom|iran|french|german|sri lanka|pakistan|bangladesh|nepal|brazil|argentina|mexico|spain|france|germany|turkey|thailand)\)/i.test(
      lowerName
    );

  if (
    (idCode === 'in' ||
      ((isIndianLanguage || hasExplicitIndianChannelIdentity) &&
        isDiasporaOrUntaggedCode)) &&
    !hasExplicitNonIndianNeighborCode &&
    !hasExplicitOtherCountryInTitle
  ) {
    country = 'India';
  }

  // If country is still unknown, try matching country names
  if (!country || country === 'Global') {
    if (/\b(india|indian|dd\s|doordarshan)\b/.test(lowerCombined)) country = 'India';
    else if (/\b(usa|united states|america)\b/.test(lowerCombined)) country = 'United States';
    else if (/\b(uk|united kingdom|bbc|britain)\b/.test(lowerCombined)) country = 'United Kingdom';
    else if (/\b(canada|canadian|cbc)\b/.test(lowerCombined)) country = 'Canada';
    else if (/\b(australia|australian)\b/.test(lowerCombined)) country = 'Australia';
    else if (/\b(france|french)\b/.test(lowerCombined)) country = 'France';
    else if (/\b(germany|german)\b/.test(lowerCombined)) country = 'Germany';
    else if (/\b(spain|spanish)\b/.test(lowerCombined)) country = 'Spain';
    else if (/\b(brazil|brazilian)\b/.test(lowerCombined)) country = 'Brazil';
    else if (/\b(mexico|mexican)\b/.test(lowerCombined)) country = 'Mexico';
    else if (/\b(italy|italian)\b/.test(lowerCombined)) country = 'Italy';
    else if (/\b(japan|japanese)\b/.test(lowerCombined)) country = 'Japan';
    else if (/\b(korea|korean)\b/.test(lowerCombined)) country = 'South Korea';
  }

  // If country is India and language is still generic "Hindi / Regional", default to "Hindi" (or "English" for English news/channels)
  if (country === 'India' && (!language || language === 'Hindi / Regional' || language === 'Multilingual')) {
    language = 'Hindi';
  }

  // If country was resolved from COUNTRY_CODE_MAP and language is still empty
  if (country && (!language || language === 'Multilingual')) {
    const entry = Object.values(COUNTRY_CODE_MAP).find(
      (v) => v.country.toLowerCase() === country.toLowerCase()
    );
    if (entry) {
      language = entry.language;
    }
  }

  return {
    country: country || 'International',
    language: language || 'English / Multilingual',
  };
}

/**
 * Extracts an attribute value from an #EXTINF line (e.g. tvg-id="...", group-title="...")
 */
function extractAttribute(line: string, attrName: string): string {
  // Match double-quoted or single-quoted attribute values
  const regex = new RegExp(`${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s,]+))`, 'i');
  const match = line.match(regex);
  if (!match) return '';
  return sanitizeMetadataText(match[1] ?? match[2] ?? match[3] ?? '');
}

/**
 * High-performance M3U / M3U8 playlist parser.
 * Deduplicates channels by streamUrl within the same playlist and ignores non-HTTP(S) links.
 */
export function parseM3UPlaylist(
  content: string,
  playlistId: string,
  playlistName: string
): IPTVChannel[] {
  if (!content || typeof content !== 'string') {
    throw new Error('Playlist content is empty.');
  }

  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error('Playlist file contains no data.');
  }

  // Validate M3U structure: must either contain #EXTM3U, #EXTINF, or valid http(s) stream lines
  const hasM3uHeader = trimmed.includes('#EXTM3U') || trimmed.includes('#EXTINF');
  const lines = trimmed.split(/\r?\n/);

  const channels: IPTVChannel[] = [];
  const seenUrls = new Set<string>();

  let pendingInfo: {
    name: string;
    tvgId: string;
    tvgName: string;
    logo: string;
    groupTitle: string;
    country: string;
    language: string;
  } | null = null;

  let pendingVlcGroup = '';
  const now = Date.now();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const tvgId = extractAttribute(line, 'tvg-id');
      const tvgName = extractAttribute(line, 'tvg-name');
      const rawLogo = extractAttribute(line, 'tvg-logo');
      const logo = isValidHttpUrl(rawLogo) ? rawLogo.trim() : '';
      const groupTitle = extractAttribute(line, 'group-title');
      const rawCountry =
        extractAttribute(line, 'tvg-country') ||
        extractAttribute(line, 'country') ||
        '';
      const rawLanguage =
        extractAttribute(line, 'tvg-language') ||
        extractAttribute(line, 'language') ||
        '';

      // Extract display name after the last comma outside of quotes
      let displayName = '';
      let inQuotes = false;
      let lastCommaIdx = -1;
      for (let c = 0; c < line.length; c++) {
        if (line[c] === '"') inQuotes = !inQuotes;
        else if (line[c] === ',' && !inQuotes) lastCommaIdx = c;
      }

      if (lastCommaIdx !== -1) {
        displayName = sanitizeMetadataText(line.slice(lastCommaIdx + 1));
      }
      if (!displayName) {
        displayName = tvgName || 'Unnamed Channel';
      }

      const inferred = inferCountryAndLanguage(
        rawCountry,
        rawLanguage,
        tvgId,
        displayName,
        groupTitle
      );

      pendingInfo = {
        name: displayName,
        tvgId: tvgId || displayName.toLowerCase().replace(/[^a-z0-9]/g, ''),
        tvgName: tvgName || displayName,
        logo,
        groupTitle,
        country: inferred.country,
        language: inferred.language,
      };
      continue;
    }

    if (line.startsWith('#EXTGRP:')) {
      pendingVlcGroup = sanitizeMetadataText(line.slice(8));
      continue;
    }

    // Ignore other comments or directives
    if (line.startsWith('#')) {
      continue;
    }

    // Stream URL line
    if (isValidHttpUrl(line)) {
      const streamUrl = line.trim();
      if (seenUrls.has(streamUrl)) {
        pendingInfo = null;
        pendingVlcGroup = '';
        continue;
      }

      seenUrls.add(streamUrl);

      const groupTitle = pendingInfo?.groupTitle || pendingVlcGroup || 'General';
      const name =
        pendingInfo?.name ||
        sanitizeMetadataText(
          decodeURIComponent(streamUrl.split('/').pop()?.split('?')[0] || 'Live Stream')
        );
      const category = mapGroupToStandardCategory(groupTitle, name);

      // Deterministic channel ID
      const id = `${playlistId}_${channels.length}_${btoa(encodeURIComponent(streamUrl)).slice(0, 16)}`;

      const fallbackInferred = pendingInfo
        ? { country: pendingInfo.country, language: pendingInfo.language }
        : inferCountryAndLanguage('', '', '', name, groupTitle);

      channels.push({
        id,
        name,
        tvgId: pendingInfo?.tvgId || name.toLowerCase().replace(/[^a-z0-9]/g, ''),
        tvgName: pendingInfo?.tvgName || name,
        logo: pendingInfo?.logo || '',
        groupTitle,
        category,
        country: fallbackInferred.country,
        language: fallbackInferred.language,
        originalCountry: fallbackInferred.country,
        originalLanguage: fallbackInferred.language,
        originalCategory: category,
        streamUrl,
        playlistId,
        playlistName,
        addedAt: now - channels.length * 1000,
      });

      pendingInfo = null;
      pendingVlcGroup = '';
    }
  }

  if (channels.length === 0) {
    if (!hasM3uHeader) {
      throw new Error('Invalid playlist format. File does not appear to be a valid M3U/M3U8 playlist.');
    }
    throw new Error('No playable HTTP/HTTPS channels were found in this playlist.');
  }

  return channels;
}
