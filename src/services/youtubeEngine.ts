import { Directory, File, Paths } from 'expo-file-system';
import { getSafeFileId } from '../lib/format';
import type { SearchResultItem } from '../types/musixx';
import { resolveSpotifyQuery } from './musicApi';

const NON_MUSIC_KEYWORDS = [
  'vlog', 'gameplay', "let's play", 'zagrajmy', 'wywiad', 'interview', 'podcast',
  'reaction', 'reakcja', 'review', 'recenzja', 'making of', 'trailer', 'zwiastun',
  'teaser', 'parody', 'parodia', 'prank', 'challenge', 'live stream', 'highlights',
  'audiobook', 'czyta ', 'cała książka', '1 hour', '10 hours', '1 godzina', '10 godzin',
  'tutorial', 'poradnik', 'unboxing', 'shorts',
];

const STREAM_CACHE = new Map<
  string,
  {
    url: string;
    headers?: Record<string, string>;
    videoId: string;
    duration: number;
    coverUrl: string;
    fileExt: 'mp4' | 'm4a' | 'm3u8';
    expiresAt: number;
  }
>();

let goodAndroidVisitorData: { value: string; expiresAt: number } | null = null;
let watchContextCache: { visitorData?: string; sts?: number; expiresAt: number } | null = null;

const VISIONOS_CLIENT = {
  clientName: 'VISIONOS',
  clientVersion: '1.02',
  deviceMake: 'Apple',
  deviceModel: 'RealityDevice17,1',
  osName: 'visionOS',
  osVersion: '26.5.23O471',
  hl: 'en',
  gl: 'US',
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
};

const ANDROID_CLIENT = {
  clientName: 'ANDROID',
  clientVersion: '20.10.38',
  deviceMake: 'Samsung',
  deviceModel: 'SM-S928B',
  osName: 'Android',
  osVersion: '14',
  hl: 'pl',
  gl: 'PL',
  userAgent: 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip',
};

const IOS_CLIENT = {
  clientName: 'IOS',
  clientVersion: '20.10.4',
  deviceMake: 'Apple',
  deviceModel: 'iPhone16,2',
  osName: 'iPhone',
  osVersion: '18.3.2.22D82',
  hl: 'pl',
  gl: 'PL',
  userAgent: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X)',
};

async function fetchFreshVisitorId(): Promise<string | undefined> {
  try {
    const res = await fetch('https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': ANDROID_CLIENT.userAgent,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: ANDROID_CLIENT.clientName,
            clientVersion: ANDROID_CLIENT.clientVersion,
            hl: ANDROID_CLIENT.hl,
            gl: ANDROID_CLIENT.gl,
          },
        },
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { responseContext?: { visitorData?: string } };
      if (json.responseContext?.visitorData) return json.responseContext.visitorData;
    }
  } catch {
    // ignore
  }
  return undefined;
}

async function getWatchContext(
  videoId = 'dQw4w9WgXcQ',
  forceRefresh = false,
): Promise<{ visitorData?: string; sts?: number }> {
  if (!forceRefresh && watchContextCache && watchContextCache.expiresAt > Date.now() && watchContextCache.visitorData) {
    return { visitorData: watchContextCache.visitorData, sts: watchContextCache.sts };
  }
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Cookie: 'CONSENT=YES+',
      },
    });
    if (res.ok) {
      const html = await res.text();
      const vd = html.match(/"visitorData":"([^"]+)"/)?.[1];
      const stsRaw = html.match(/"STS":(\d+)/i)?.[1];
      const sts = stsRaw ? Number(stsRaw) : undefined;
      if (vd) {
        watchContextCache = { visitorData: vd, sts, expiresAt: Date.now() + 20 * 60 * 1000 };
        return { visitorData: vd, sts };
      }
    }
  } catch {
    // fallback below
  }

  try {
    const html = await (
      await fetch(`https://www.youtube.com/embed/${encodeURIComponent(videoId)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
      })
    ).text();
    const vd = html.match(/"visitorData":"([^"]+)"/)?.[1];
    if (vd) {
      watchContextCache = { visitorData: vd, expiresAt: Date.now() + 20 * 60 * 1000 };
      return { visitorData: vd };
    }
  } catch {
    // ignore
  }
  return {};
}

const WEB_REMIX_CLIENT = {
  clientName: 'WEB_REMIX',
  clientVersion: '1.20250101.01.00',
  hl: 'pl',
  gl: 'PL',
};

const WEB_CLIENT = {
  clientName: 'WEB',
  clientVersion: '2.20250101.00.00',
  hl: 'pl',
  gl: 'PL',
};

export function extractYouTubeVideoId(input: string): string | null {
  const s = (input || '').trim();
  const shortM = s.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  if (shortM) return shortM[1];
  const watchM = s.match(/[?&]v=([A-Za-z0-9_-]{11})/);
  if (watchM) return watchM[1];
  const shortsM = s.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/);
  if (shortsM) return shortsM[1];
  return null;
}

function parseDurationText(durText: string): number {
  const parts = (durText || '')
    .trim()
    .split(':')
    .map((p) => Number(p))
    .filter((n) => !Number.isNaN(n));
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function isLikelyMusicVideo(title: string, durationSec: number): boolean {
  const low = (title || '').toLowerCase();
  if (!low) return false;
  if (durationSec > 0 && (durationSec < 38 || durationSec > 900)) return false;
  return !NON_MUSIC_KEYWORDS.some((kw) => low.includes(kw));
}

function walkYTMusicSongs(node: unknown, out: SearchResultItem[], seen: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walkYTMusicSongs(item, out, seen);
    return;
  }
  const obj = node as Record<string, unknown>;
  const m = obj.musicResponsiveListItemRenderer as Record<string, unknown> | undefined;
  if (m) {
    const playlistItemData = m.playlistItemData as { videoId?: string } | undefined;
    const overlay = m.overlay as {
      musicItemThumbnailOverlayRenderer?: {
        content?: {
          musicPlayButtonRenderer?: { playNavigationEndpoint?: { watchEndpoint?: { videoId?: string } } };
        };
      };
    } | undefined;
    const vid =
      playlistItemData?.videoId ||
      overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint
        ?.videoId;
    const flexColumns = m.flexColumns as {
      musicResponsiveListItemFlexColumnRenderer?: { text?: { runs?: { text?: string }[] } };
    }[] | undefined;
    const title = (flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.text || '').trim();
    const runs1 = flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
    const artist = (runs1[0]?.text || 'YouTube Music').trim();
    const lastRun = runs1[runs1.length - 1]?.text || '';
    const duration = lastRun.includes(':') ? parseDurationText(lastRun) : 0;

    if (vid && title && !seen.has(vid)) {
      seen.add(vid);
      out.push({
        title,
        artist,
        query: `${artist} - ${title}`,
        duration,
        source: 'YT Music',
        cover: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        videoId: vid,
      });
    }
  }
  for (const val of Object.values(obj)) {
    walkYTMusicSongs(val, out, seen);
  }
}

function walkYTWebVideos(node: unknown, out: SearchResultItem[], seen: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walkYTWebVideos(item, out, seen);
    return;
  }
  const obj = node as Record<string, unknown>;
  const vr = obj.videoRenderer as {
    videoId?: string;
    title?: { runs?: { text?: string }[]; simpleText?: string };
    ownerText?: { runs?: { text?: string }[] };
    longBylineText?: { runs?: { text?: string }[] };
    lengthText?: { simpleText?: string };
  } | undefined;

  if (vr?.videoId && !seen.has(vr.videoId)) {
    const vid = vr.videoId;
    const title = (vr.title?.runs?.map((r) => r.text || '').join('') || vr.title?.simpleText || '').trim();
    const rawArtist = (
      vr.ownerText?.runs?.[0]?.text ||
      vr.longBylineText?.runs?.[0]?.text ||
      'YouTube'
    ).replace(/\s*-\s*Topic$/i, '').trim();
    const duration = parseDurationText(vr.lengthText?.simpleText || '');

    if (title) {
      seen.add(vid);
      out.push({
        title,
        artist: rawArtist,
        query: `${rawArtist} - ${title}`,
        duration,
        source: 'YouTube',
        cover: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        videoId: vid,
      });
    }
  }

  for (const val of Object.values(obj)) {
    walkYTWebVideos(val, out, seen);
  }
}

export async function searchYouTubeTracks(rawQuery: string): Promise<SearchResultItem[]> {
  const clean = (await resolveSpotifyQuery(rawQuery)).trim();
  if (!clean) return [];

  const out: SearchResultItem[] = [];
  const seen = new Set<string>();

  try {
    const res = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
      body: JSON.stringify({
        context: { client: WEB_REMIX_CLIENT },
        query: clean,
        params: 'EgWKAQIIAWoMEAMQBBAJEAoQBRAV',
      }),
    });
    if (res.ok) {
      const json = await res.json();
      walkYTMusicSongs(json, out, seen);
    }
  } catch {
    // fallback to regular search below
  }

  if (out.length < 5) {
    try {
      const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
        body: JSON.stringify({
          context: { client: WEB_CLIENT },
          query: clean,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const webItems: SearchResultItem[] = [];
        walkYTWebVideos(json, webItems, seen);
        const musicOnly = webItems.filter((item) => isLikelyMusicVideo(item.title, item.duration || 0));
        out.push(...(musicOnly.length > 0 ? musicOnly : webItems).slice(0, 12));
      }
    } catch {
      // ignore
    }
  }

  return out.slice(0, 15);
}

interface InnerTubeFormat {
  itag?: number;
  url?: string;
  mimeType?: string;
  bitrate?: number;
  approxDurationMs?: string | number;
}

async function probeStreamReadable(
  url: string,
  headers?: Record<string, string>,
  rangeHeader = 'bytes=0-1023',
): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: {
        ...(headers || {}),
        Range: rangeHeader,
      },
    });
    const ok = res.status === 200 || res.status === 206;
    try {
      await res.body?.cancel?.();
    } catch {
      // ignore cancel failures on RN fetch
    }
    return ok;
  } catch {
    return false;
  }
}

type ResolvedFormat = {
  url: string;
  headers?: Record<string, string>;
  duration: number;
  fileExt: 'mp4' | 'm4a' | 'm3u8';
  clientLabel: string;
};

async function fetchVisionOSAudioHLS(videoId: string): Promise<ResolvedFormat | null> {
  for (let pass = 0; pass < 2; pass += 1) {
    const ctx = await getWatchContext(videoId, pass > 0);
    if (!ctx.visitorData) continue;

    const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': VISIONOS_CLIENT.userAgent,
        Origin: 'https://www.youtube.com',
        Referer: `https://www.youtube.com/watch?v=${videoId}`,
        'X-Goog-Visitor-Id': ctx.visitorData,
      },
      body: JSON.stringify({
        videoId,
        context: {
          client: {
            clientName: VISIONOS_CLIENT.clientName,
            clientVersion: VISIONOS_CLIENT.clientVersion,
            deviceMake: VISIONOS_CLIENT.deviceMake,
            deviceModel: VISIONOS_CLIENT.deviceModel,
            osName: VISIONOS_CLIENT.osName,
            osVersion: VISIONOS_CLIENT.osVersion,
            hl: VISIONOS_CLIENT.hl,
            gl: VISIONOS_CLIENT.gl,
            visitorData: ctx.visitorData,
          },
        },
        ...(ctx.sts
          ? {
              playbackContext: {
                contentPlaybackContext: {
                  signatureTimestamp: ctx.sts,
                  html5Preference: 'HTML5_PREF_WANTS',
                },
              },
            }
          : {}),
        contentCheckOk: true,
        racyCheckOk: true,
      }),
    });

    if (!res.ok) continue;
    const json = (await res.json()) as {
      playabilityStatus?: { status?: string };
      videoDetails?: { lengthSeconds?: string };
      streamingData?: { hlsManifestUrl?: string };
    };

    if (json.playabilityStatus?.status && json.playabilityStatus.status !== 'OK') {
      continue;
    }

    const masterUrl = json.streamingData?.hlsManifestUrl;
    if (!masterUrl) continue;

    const mRes = await fetch(masterUrl);
    if (!mRes.ok) continue;
    const mText = await mRes.text();
    const lines = mText.split('\n');
    const audioLine =
      lines.find((l) => l.includes('TYPE=AUDIO') && l.includes('GROUP-ID="234"')) ||
      lines.find((l) => l.includes('TYPE=AUDIO') && l.includes('GROUP-ID="233"')) ||
      lines.find((l) => l.includes('TYPE=AUDIO'));
    const audioUri = audioLine?.match(/URI="([^"]+)"/)?.[1];

    const finalUrl = audioUri || masterUrl;
    if (audioUri) {
      const avRes = await fetch(audioUri);
      if (!avRes.ok) continue;
      const avText = await avRes.text();
      if (!avText.includes('#EXTM3U')) continue;
    }

    return {
      url: finalUrl,
      headers: undefined,
      duration: Number(json.videoDetails?.lengthSeconds || 0),
      fileExt: 'm3u8',
      clientLabel: audioUri ? 'VISIONOS_HLS_AUDIO' : 'VISIONOS_HLS',
    };
  }
  return null;
}

async function fetchAndroidOrIOSProgressive(videoId: string): Promise<ResolvedFormat | null> {
  // Build candidate visitorData list: cached known-good token first, then watch HTML, then fresh visitor_id spins.
  // Never reuse a SABR-bucket visitorData that returned zero progressive formats!
  const candidateVds: (string | undefined)[] = [];
  if (goodAndroidVisitorData && goodAndroidVisitorData.expiresAt > Date.now()) {
    candidateVds.push(goodAndroidVisitorData.value);
  }
  const watchCtx = await getWatchContext(videoId);
  if (watchCtx.visitorData && !candidateVds.includes(watchCtx.visitorData)) {
    candidateVds.push(watchCtx.visitorData);
  }
  for (let i = 0; i < 2; i += 1) {
    const fresh = await fetchFreshVisitorId();
    if (fresh && !candidateVds.includes(fresh)) candidateVds.push(fresh);
  }

  for (const vd of candidateVds) {
    const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': ANDROID_CLIENT.userAgent,
        ...(vd ? { 'X-Goog-Visitor-Id': vd } : {}),
      },
      body: JSON.stringify({
        videoId,
        context: {
          client: {
            clientName: ANDROID_CLIENT.clientName,
            clientVersion: ANDROID_CLIENT.clientVersion,
            deviceMake: ANDROID_CLIENT.deviceMake,
            deviceModel: ANDROID_CLIENT.deviceModel,
            osName: ANDROID_CLIENT.osName,
            osVersion: ANDROID_CLIENT.osVersion,
            hl: ANDROID_CLIENT.hl,
            gl: ANDROID_CLIENT.gl,
            ...(vd ? { visitorData: vd } : {}),
          },
        },
        contentCheckOk: true,
        racyCheckOk: true,
      }),
    });

    if (!res.ok) continue;
    const json = (await res.json()) as {
      playabilityStatus?: { status?: string };
      videoDetails?: { lengthSeconds?: string };
      streamingData?: {
        adaptiveFormats?: InnerTubeFormat[];
        formats?: InnerTubeFormat[];
      };
    };

    if (json.playabilityStatus?.status && json.playabilityStatus.status !== 'OK') {
      continue;
    }

    const progFormats = (json.streamingData?.formats || []).filter((f) => Boolean(f.url));
    const progPicked =
      progFormats.find((f) => f.itag === 18) ||
      progFormats.find((f) => String(f.mimeType || '').includes('mp4')) ||
      progFormats[0];

    if (progPicked?.url && (await probeStreamReadable(progPicked.url))) {
      if (vd) {
        goodAndroidVisitorData = { value: vd, expiresAt: Date.now() + 25 * 60 * 1000 };
      }
      const approxMs = Number(progPicked.approxDurationMs || 0);
      const detailsSec = Number(json.videoDetails?.lengthSeconds || 0);
      return {
        url: progPicked.url,
        headers: undefined,
        duration: approxMs > 0 ? Math.round(approxMs / 1000) : detailsSec,
        fileExt: 'mp4',
        clientLabel: 'ANDROID_ITAG18',
      };
    }
  }

  // Last-resort check for progressive/HLS or uncapped (>1MB readable) M4A on IOS_CLIENT
  const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': IOS_CLIENT.userAgent },
    body: JSON.stringify({
      videoId,
      context: { client: IOS_CLIENT },
      contentCheckOk: true,
      racyCheckOk: true,
    }),
  });
  if (res.ok) {
    const json = (await res.json()) as {
      videoDetails?: { lengthSeconds?: string };
      streamingData?: { hlsManifestUrl?: string; adaptiveFormats?: InnerTubeFormat[]; formats?: InnerTubeFormat[] };
    };
    const detailsSec = Number(json.videoDetails?.lengthSeconds || 0);
    if (json.streamingData?.hlsManifestUrl) {
      return {
        url: json.streamingData.hlsManifestUrl,
        headers: undefined,
        duration: detailsSec,
        fileExt: 'm3u8',
        clientLabel: 'IOS_HLS',
      };
    }
    const f140 = (json.streamingData?.adaptiveFormats || []).find((f) => f.itag === 140 && f.url);
    if (f140?.url) {
      const hdrs = { 'User-Agent': IOS_CLIENT.userAgent };
      // Verify past the 1MB PO-token wall before accepting adaptive itag 140
      if (await probeStreamReadable(f140.url, hdrs, 'bytes=1048576-1052671')) {
        const approxMs = Number(f140.approxDurationMs || 0);
        return {
          url: f140.url,
          headers: hdrs,
          duration: approxMs > 0 ? Math.round(approxMs / 1000) : detailsSec,
          fileExt: 'm4a',
          clientLabel: 'IOS_ITAG140',
        };
      }
    }
  }

  return null;
}

export async function resolveYouTubeAudioStream(
  rawQuery: string,
  preferredVideoId?: string,
  options?: { requireSingleFile?: boolean },
): Promise<{
  streamUrl: string;
  headers?: Record<string, string>;
  videoId: string;
  duration: number;
  coverUrl: string;
  fileExt: 'mp4' | 'm4a' | 'm3u8';
}> {
  const query = await resolveSpotifyQuery(rawQuery);
  const cacheKey = `${preferredVideoId || query}::${options?.requireSingleFile ? 'file' : 'stream'}`.trim().toLowerCase();
  const cached = STREAM_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      streamUrl: cached.url,
      headers: cached.headers,
      videoId: cached.videoId,
      duration: cached.duration,
      coverUrl: cached.coverUrl,
      fileExt: cached.fileExt,
    };
  }

  const candidateIds: string[] = [];
  const directVid = preferredVideoId || extractYouTubeVideoId(query);
  if (directVid) {
    candidateIds.push(directVid);
  } else {
    const ymHits = await searchYouTubeTracks(query);
    for (const h of ymHits) {
      if (h.videoId && !candidateIds.includes(h.videoId)) candidateIds.push(h.videoId);
    }
    if (candidateIds.length === 0) {
      try {
        const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
          body: JSON.stringify({
            context: { client: WEB_CLIENT },
            query: `${query} official audio`,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const webHits: SearchResultItem[] = [];
          walkYTWebVideos(json, webHits, new Set<string>());
          const filtered = webHits.filter((w) => isLikelyMusicVideo(w.title, w.duration || 0));
          for (const item of filtered.length > 0 ? filtered : webHits) {
            if (item.videoId && !candidateIds.includes(item.videoId)) candidateIds.push(item.videoId);
          }
        }
      } catch {
        // ignore
      }
    }
  }

  if (candidateIds.length === 0) {
    throw new Error(`Nie znaleziono utworu na YouTube dla: "${query}"`);
  }

  for (const vid of candidateIds.slice(0, 4)) {
    const strategies = options?.requireSingleFile
      ? [() => fetchAndroidOrIOSProgressive(vid)]
      : [() => fetchVisionOSAudioHLS(vid), () => fetchAndroidOrIOSProgressive(vid)];

    for (const attempt of strategies) {
      try {
        const hit = await attempt();
        if (hit?.url) {
          const coverUrl = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
          console.log(`[MusiXX Audio] Resolved ${query} -> ${vid} via ${hit.clientLabel} (${hit.fileExt})`);
          STREAM_CACHE.set(cacheKey, {
            url: hit.url,
            headers: hit.headers,
            videoId: vid,
            duration: hit.duration,
            coverUrl,
            fileExt: hit.fileExt,
            expiresAt: Date.now() + 4 * 60 * 60 * 1000,
          });
          return {
            streamUrl: hit.url,
            headers: hit.headers,
            videoId: vid,
            duration: hit.duration,
            coverUrl,
            fileExt: hit.fileExt,
          };
        }
      } catch (e) {
        console.warn(`[MusiXX Audio] resolver error for ${vid}:`, e);
      }
    }
  }

  throw new Error(`YouTube nie zwrócił odtwarzalnego strumienia dla: "${query}"`);
}

export async function cacheAudioStreamToFile(
  query: string,
  streamUrl: string,
  headers?: Record<string, string>,
  fileExt: 'mp4' | 'm4a' | 'm3u8' = 'mp4',
): Promise<string> {
  const safeExt = fileExt === 'm4a' ? 'm4a' : 'mp4';
  const dir = new Directory(Paths.cache, 'musixx_stream_cache');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  const safeId = getSafeFileId(query);
  const target = new File(dir, `${safeId}.${safeExt}`);
  if (target.exists && (target.size || 0) > 32768) {
    return target.uri;
  }

  try {
    const cleanHeaders = headers && Object.keys(headers).length > 0 ? headers : undefined;
    const downloaded = await File.downloadFileAsync(streamUrl, target, {
      ...(cleanHeaders ? { headers: cleanHeaders } : {}),
      idempotent: true,
    });
    if (downloaded.exists && (downloaded.size || 0) > 16384) {
      return downloaded.uri;
    }
  } catch (nativeErr) {
    console.warn('[MusiXX Audio] File.downloadFileAsync failed, trying fetch buffer write:', nativeErr);
  }

  // Fallback via React Native fetch -> Uint8Array write (avoids NSURLSessionDownloadTask quirks on iOS)
  const res = await fetch(streamUrl, {
    ...(headers && Object.keys(headers).length > 0 ? { headers } : {}),
  });
  if (!res.ok) {
    throw new Error(`Błąd pobierania audio (HTTP ${res.status})`);
  }
  const arr = await res.arrayBuffer();
  if (arr.byteLength < 8192) {
    throw new Error(`Pobrano pusty plik audio (${arr.byteLength} B)`);
  }
  target.create({ intermediates: true, overwrite: true });
  target.write(new Uint8Array(arr));
  return target.uri;
}

export function getStreamCacheStats(): { fileCount: number; totalBytes: number } {
  try {
    const dir = new Directory(Paths.cache, 'musixx_stream_cache');
    if (!dir.exists) return { fileCount: 0, totalBytes: 0 };
    const entries = dir.list();
    let totalBytes = 0;
    let fileCount = 0;
    for (const item of entries) {
      if (item instanceof File && item.exists) {
        fileCount += 1;
        totalBytes += item.size || 0;
      }
    }
    return { fileCount, totalBytes };
  } catch {
    return { fileCount: 0, totalBytes: 0 };
  }
}

export function clearStreamCache(): number {
  try {
    const dir = new Directory(Paths.cache, 'musixx_stream_cache');
    const stats = getStreamCacheStats();
    if (dir.exists) {
      dir.delete();
    }
    STREAM_CACHE.clear();
    return stats.totalBytes;
  } catch {
    return 0;
  }
}

function normalizeQueryKey(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9ąćęłńóśźż]+/g, ' ')
    .trim();
}

export async function fetchRadioRecommendations(
  seedQuery: string,
  limit = 8,
  options?: { seedArtist?: string; excludeQueries?: string[] },
): Promise<string[]> {
  const cleanSeed = (seedQuery || '').trim();
  const parsedArtist =
    (options?.seedArtist || (cleanSeed.includes(' - ') ? cleanSeed.split(' - ')[0] : cleanSeed))
      .split(/\s+(?:feat\.?|ft\.?|&|x|,)\s+/i)[0]
      .trim();

  const excludeKeys = new Set<string>();
  const sKey = normalizeQueryKey(cleanSeed);
  if (sKey) excludeKeys.add(sKey);
  for (const ex of options?.excludeQueries || []) {
    const k = normalizeQueryKey(ex);
    if (k) excludeKeys.add(k);
  }

  const out: string[] = [];
  const seenKeys = new Set<string>(excludeKeys);

  const pushCandidate = (artistRaw: string, titleRaw: string) => {
    if (out.length >= limit) return;
    const artist = (artistRaw || '').replace(/\s*-\s*Topic$/i, '').trim();
    const title = (titleRaw || '').trim();
    if (!artist || !title) return;
    if (/^(youtube|musixx|various artists)$/i.test(artist)) return;
    const combo = `${artist} - ${title}`;
    const k = normalizeQueryKey(combo);
    if (!k || seenKeys.has(k)) return;
    seenKeys.add(k);
    out.push(combo);
  };

  // 1. YouTube Music Radio ("Up Next" RDAMVM / RD)
  try {
    let vid = extractYouTubeVideoId(cleanSeed) || '';
    if (!vid) {
      const ytHits = await searchYouTubeTracks(cleanSeed);
      vid = ytHits[0]?.videoId || '';
    }
    if (vid) {
      for (const plId of [`RDAMVM${vid}`, `RD${vid}`]) {
        if (out.length >= limit) break;
        const res = await fetch('https://music.youtube.com/youtubei/v1/next?prettyPrint=false', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Origin: 'https://music.youtube.com',
            Referer: 'https://music.youtube.com/',
          },
          body: JSON.stringify({
            context: { client: WEB_REMIX_CLIENT },
            videoId: vid,
            playlistId: plId,
          }),
        });
        if (!res.ok) continue;
        const json = await res.json();
        const seenVid = new Set<string>([vid]);

        const walkNext = (node: unknown) => {
          if (!node || typeof node !== 'object' || out.length >= limit) return;
          if (Array.isArray(node)) {
            for (const item of node) walkNext(item);
            return;
          }
          const obj = node as Record<string, unknown>;
          const pv = obj.playlistPanelVideoRenderer as
            | {
                videoId?: string;
                title?: { runs?: { text?: string }[]; simpleText?: string };
                shortBylineText?: { runs?: { text?: string }[] };
                longBylineText?: { runs?: { text?: string }[] };
              }
            | undefined;
          if (pv?.videoId && !seenVid.has(pv.videoId)) {
            seenVid.add(pv.videoId);
            const title = (
              pv.title?.runs?.map((r) => r.text || '').join('') ||
              pv.title?.simpleText ||
              ''
            ).trim();
            const artist = (
              pv.shortBylineText?.runs?.[0]?.text ||
              pv.longBylineText?.runs?.[0]?.text ||
              ''
            ).trim();
            pushCandidate(artist, title);
          }
          for (const v of Object.values(obj)) walkNext(v);
        };
        walkNext(json);
      }
    }
  } catch {
    // fallback below
  }

  // 2. Deezer Artist Top Tracks + Related Artists Top Tracks (always fills if YTM returns sparse)
  if (out.length < limit && parsedArtist) {
    try {
      const rArt = await fetch(
        `https://api.deezer.com/search/artist?q=${encodeURIComponent(parsedArtist)}&limit=3`,
      );
      if (rArt.ok) {
        const jArt = (await rArt.json()) as { data?: { id?: number; name?: string }[] };
        const aid = jArt.data?.[0]?.id;
        if (aid) {
          const [rTop, rRel] = await Promise.all([
            fetch(`https://api.deezer.com/artist/${aid}/top?limit=15`).catch(() => null),
            fetch(`https://api.deezer.com/artist/${aid}/related?limit=6`).catch(() => null),
          ]);
          const relatedTracks: { artist: string; title: string }[] = [];
          if (rRel?.ok) {
            const jRel = (await rRel.json()) as { data?: { id?: number; name?: string }[] };
            const relArtists = (jRel.data || []).slice(0, 4).filter((x) => x.id);
            const relTops = await Promise.all(
              relArtists.map((ra) =>
                fetch(`https://api.deezer.com/artist/${ra.id}/top?limit=4`)
                  .then((r) => (r.ok ? r.json() : null))
                  .catch(() => null),
              ),
            );
            for (const rt of relTops) {
              const items = ((rt as { data?: { title?: string; artist?: { name?: string } }[] } | null)?.data || []);
              for (const tr of items) {
                if (tr.artist?.name && tr.title) {
                  relatedTracks.push({ artist: tr.artist.name, title: tr.title });
                }
              }
            }
          }
          const selfTop: { artist: string; title: string }[] = [];
          if (rTop?.ok) {
            const jTop = (await rTop.json()) as { data?: { title?: string; artist?: { name?: string } }[] };
            for (const tr of jTop.data || []) {
              if (tr.artist?.name && tr.title) {
                selfTop.push({ artist: tr.artist.name, title: tr.title });
              }
            }
          }

          // Interleave related artists with seed artist top hits for natural radio flow
          const maxLen = Math.max(relatedTracks.length, selfTop.length);
          for (let i = 0; i < maxLen && out.length < limit; i += 1) {
            if (i < relatedTracks.length) {
              pushCandidate(relatedTracks[i].artist, relatedTracks[i].title);
            }
            if (i < selfTop.length && out.length < limit) {
              pushCandidate(selfTop[i].artist, selfTop[i].title);
            }
          }
        }
      }
    } catch {
      // ignore deezer fallback errors
    }
  }

  // 3. Final fallback: iTunes PL + YouTube Search
  if (out.length < limit && parsedArtist) {
    try {
      const rIt = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(parsedArtist)}&entity=song&limit=12&country=PL`,
      );
      if (rIt.ok) {
        const jIt = (await rIt.json()) as {
          results?: { artistName?: string; trackName?: string }[];
        };
        for (const r of jIt.results || []) {
          if (out.length >= limit) break;
          if (r.artistName && r.trackName) pushCandidate(r.artistName, r.trackName);
        }
      }
    } catch {
      // ignore
    }
  }

  if (out.length < 3 && cleanSeed) {
    try {
      const ytExtra = await searchYouTubeTracks(`${parsedArtist || cleanSeed} mix`);
      for (const item of ytExtra) {
        if (out.length >= limit) break;
        pushCandidate(item.artist, item.title);
      }
    } catch {
      // ignore
    }
  }

  return out.slice(0, limit);
}
