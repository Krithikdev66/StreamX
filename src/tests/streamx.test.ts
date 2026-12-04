import assert from 'node:assert/strict';
import {
  extractMultipleHttpUrls,
  inferCountryAndLanguage,
  isValidHttpUrl,
  mapGroupToStandardCategory,
  maskPlaylistUrl,
  parseM3UPlaylist,
} from '../utils/m3uParser';
import {
  extractUniqueCountries,
  extractUniqueLanguages,
  filterAndSortChannels,
} from '../utils/channelFilter';
import { parseXMLTV } from '../utils/epgParser';
import {
  applyOverridesToChannels,
  normalizeLegacyPlaylistUrl,
  sanitizeUrlForExport,
} from '../utils/storage';
import {
  clearAllIndexedDBCache,
  loadPlaylistFromIndexedDB,
  mergeUpdatedChannels,
  savePlaylistToIndexedDB,
} from '../utils/idbCache';
import {
  getChannelInitials,
  isLogoKnownBroken,
  markLogoAsBroken,
  markLogoAsVerified,
} from '../utils/logoCache';

async function runTests() {
  console.log('Running StreamX Automated Test Suite...');

  // 1. M3U Parsing & Duplicate Detection
  const sampleM3U = `#EXTM3U
#EXTINF:-1 tvg-id="SonyKALHindi.us@SD" tvg-logo="https://i.imgur.com/9Qq8DKh.png" group-title="Undefined",Sony KAL Hindi (1080p)
https://wurlsonypicturestv.global.transmit.live/hls/sonykal/playlist.m3u8
#EXTINF:-1 tvg-id="SonyChannel.br@SD" tvg-logo="https://example.com/sonybr.png" group-title="Movies",Sony Channel (Brazil) (720p)
http://170.83.16.50/SONY_CHANNEL/index.m3u8
#EXTINF:-1 tvg-id="SunTV.in@HD" tvg-logo="https://example.com/suntv.png" group-title="Entertainment",Sun TV HD
https://example.com/suntv/master.m3u8
#EXTINF:-1 tvg-id="Asianet.in@HD" tvg-logo="https://example.com/asianet.png" group-title="Entertainment",Asianet HD
https://example.com/asianet/master.m3u8
#EXTINF:-1 tvg-id="DuplicateTest.in@SD" group-title="News",Duplicate Stream
https://example.com/suntv/master.m3u8
#EXTINF:-1 tvg-id="Malicious.us@SD" group-title="News",Blocked Non-HTTP
javascript:alert(1)
`;

  const parsed = parseM3UPlaylist(sampleM3U, 'test_pl', 'Test Playlist');
  // Duplicate streamUrl and javascript: link must be filtered out -> 4 unique valid HTTP/HTTPS channels
  assert.equal(parsed.length, 4, 'Should parse 4 unique valid HTTP/HTTPS channels');

  // 2. Country & Indian Regional Language Detection
  const sonyKal = parsed.find((c) => c.name.includes('Sony KAL Hindi'));
  assert.ok(sonyKal, 'Sony KAL Hindi should be parsed');
  assert.equal(sonyKal.country, 'India', 'Sony KAL Hindi (.us@SD) should be mapped to India');
  assert.equal(sonyKal.language, 'Hindi', 'Sony KAL Hindi should have language Hindi');

  // International broadcaster check: Sony Channel (Brazil) must remain Brazil, NOT India
  const sonyBrazil = parsed.find((c) => c.name.includes('Sony Channel (Brazil)'));
  assert.ok(sonyBrazil, 'Sony Channel (Brazil) should be parsed');
  assert.equal(
    sonyBrazil.country,
    'Brazil',
    'International Sony Channel (Brazil) must keep country Brazil'
  );
  assert.equal(sonyBrazil.language, 'Portuguese', 'Sony Channel (Brazil) language should be Portuguese');

  // Regional Indian language checks across all 13 languages
  const languageTests: { name: string; tvgId: string; expectedLang: string }[] = [
    { name: 'Aaj Tak HD', tvgId: 'AajTak.in@HD', expectedLang: 'Hindi' },
    { name: 'Sun TV HD', tvgId: 'SunTV.in@HD', expectedLang: 'Tamil' },
    { name: 'ETV Telugu', tvgId: 'ETVTelugu.in@SD', expectedLang: 'Telugu' },
    { name: 'Asianet HD', tvgId: 'Asianet.in@HD', expectedLang: 'Malayalam' },
    { name: 'Udaya TV', tvgId: 'UdayaTV.in@SD', expectedLang: 'Kannada' },
    { name: 'Sony Aath', tvgId: 'SonyAath.in@SD', expectedLang: 'Bengali' },
    { name: 'Zee 24 Taas', tvgId: 'Zee24Taas.in@SD', expectedLang: 'Marathi' },
    { name: 'Zee 24 Kalak', tvgId: 'Zee24Kalak.in@SD', expectedLang: 'Gujarati' },
    { name: 'PTC Punjabi', tvgId: 'PTCPunjabi.in@SD', expectedLang: 'Punjabi' },
    { name: 'B4U Bhojpuri', tvgId: 'B4UBhojpuri.in@SD', expectedLang: 'Bhojpuri' },
    { name: 'Odisha TV (OTV)', tvgId: 'OTV.in@SD', expectedLang: 'Odia' },
    { name: 'DY 365 News', tvgId: 'DY365.in@SD', expectedLang: 'Assamese' },
    { name: 'NDTV 24x7', tvgId: 'NDTV24x7.in@SD', expectedLang: 'English' },
  ];

  for (const lt of languageTests) {
    const res = inferCountryAndLanguage('', '', lt.tvgId, lt.name, 'General');
    assert.equal(res.country, 'India', `${lt.name} should be classified as India`);
    assert.equal(
      res.language,
      lt.expectedLang,
      `${lt.name} should be classified as ${lt.expectedLang}`
    );
  }

  // 3. URL Validation, Multi-URL Extraction & Credential Redaction
  assert.equal(isValidHttpUrl('https://iptv-org.github.io/iptv/index.m3u'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(isValidHttpUrl('file:///etc/passwd'), false);

  const multi = extractMultipleHttpUrls(
    'https://iptv-org.github.io/iptv/index.m3u, https://iptv-org.github.io/iptv/categories/kids.m3u\nhttps://iptv-org.github.io/iptv/categories/movies.m3u'
  );
  assert.equal(multi.length, 3, 'Should extract 3 distinct HTTP/HTTPS URLs');

  const masked = maskPlaylistUrl('https://provider.example.com/live/user/pass/playlist.m3u?token=secret123');
  assert.ok(!masked.includes('secret123'), 'maskPlaylistUrl must hide query token');

  const redactedExport = sanitizeUrlForExport(
    'https://provider.example.com/playlist.m3u?token=my_private_secret'
  );
  assert.ok(
    redactedExport && !redactedExport.includes('my_private_secret'),
    'sanitizeUrlForExport must redact private credentials'
  );

  // Legacy dead-link normalization
  assert.equal(
    normalizeLegacyPlaylistUrl('http://stream-7b694ce7e.nmbs.top/m3u/Kids.m3u'),
    'https://iptv-org.github.io/iptv/categories/kids.m3u'
  );

  // 4. Category Mapping
  assert.equal(mapGroupToStandardCategory('Live Cricket & Football', 'ESPN'), 'Sports');
  assert.equal(mapGroupToStandardCategory('Kids;Animation', 'Disney Channel'), 'Kids');

  // 5. Manual Channel Metadata Corrections
  const overrides = {
    [sonyBrazil.streamUrl]: {
      country: 'Portugal',
      language: 'Portuguese',
      category: 'Entertainment' as const,
      updatedAt: Date.now(),
    },
  };
  const withOverrides = applyOverridesToChannels(parsed, overrides);
  const updatedSonyBr = withOverrides.find((c) => c.streamUrl === sonyBrazil.streamUrl);
  assert.equal(updatedSonyBr?.country, 'Portugal', 'Manual override should update country');
  assert.equal(updatedSonyBr?.originalCountry, 'Brazil', 'Original country metadata must be preserved');
  assert.equal(updatedSonyBr?.hasManualOverride, true);

  // 6. IndexedDB / Memory Cache & Incremental Channel Merge
  await clearAllIndexedDBCache();
  await savePlaylistToIndexedDB('test_idb_pl', parsed);
  const loadedCache = await loadPlaylistFromIndexedDB('test_idb_pl');
  assert.ok(loadedCache, 'Playlist should load from IndexedDB/memory cache');
  assert.equal(loadedCache.channels.length, 4);
  assert.equal(loadedCache.isExpired, false);

  const modifiedIncoming = parsed.map((c, idx) =>
    idx === 0 ? { ...c, name: 'Sony KAL Hindi HD' } : c
  );
  const mergeResult = mergeUpdatedChannels(parsed, modifiedIncoming);
  assert.equal(mergeResult.changedCount, 1, 'Only 1 modified channel should be flagged changed');
  assert.equal(
    mergeResult.merged[1],
    parsed[1],
    'Unchanged channel record reference should be preserved'
  );

  // 7. Search & Multi-Faceted Filtering
  const indiaFiltered = filterAndSortChannels(parsed, { country: 'India' });
  assert.equal(indiaFiltered.length, 3, 'Should find 3 Indian channels in sample playlist');

  const tamilFiltered = filterAndSortChannels(parsed, {
    country: 'India',
    language: 'Tamil',
  });
  assert.equal(tamilFiltered.length, 1);
  assert.equal(tamilFiltered[0].name, 'Sun TV HD');

  const countriesList = extractUniqueCountries(parsed);
  assert.equal(countriesList[0].name, 'India');
  const languagesList = extractUniqueLanguages(parsed);
  assert.ok(languagesList.some((l) => l.name === 'Hindi'));

  // 8. Logo Cache Management
  markLogoAsBroken('https://broken.example.com/logo.png');
  assert.equal(isLogoKnownBroken('https://broken.example.com/logo.png'), true);
  markLogoAsVerified('https://valid.example.com/logo.png');
  assert.equal(isLogoKnownBroken('https://valid.example.com/logo.png'), false);
  assert.equal(getChannelInitials('Sony KAL Hindi'), 'SK');

  // 9. EPG XMLTV Parser
  const sampleXmltv = `<?xml version="1.0" encoding="UTF-8"?>
<tv>
  <programme start="20261203120000 +0000" stop="20261203130000 +0000" channel="SonyKALHindi.us@SD">
    <title>CID Special Episode</title>
    <desc> Crime investigation drama series.</desc>
    <category>Drama</category>
  </programme>
</tv>`;
  const parsedEpg = parseXMLTV(sampleXmltv);
  const epgKey = 'sonykalhindi.us@sd';
  assert.ok(parsedEpg[epgKey], 'EPG should index program by normalized channel id');
  assert.equal(parsedEpg[epgKey][0].title, 'CID Special Episode');

  console.log('All StreamX automated unit & integration tests passed!');
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
