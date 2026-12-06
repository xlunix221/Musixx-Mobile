import type {
  AlbumProfileData,
  ArtistAlbumSummary,
  ArtistProfileData,
  ArtistTrack,
  ListeningStats,
  LyricsState,
  PlaylistItem,
  RelatedArtistItem,
  SearchResultItem,
  UpcomingReleaseItem,
} from '../types/musixx';
import { getSongQueryStr } from '../lib/format';
import { parseLrcLines } from '../lib/lyrics';

const coverCache = new Map<string, string>();
const lyricsCache = new Map<string, LyricsState>();

export async function resolveSpotifyQuery(rawQuery: string): Promise<string> {
  const q = (rawQuery || '').trim();
  if (!q.includes('spotify.com/track') && !q.includes('spotify.link')) return q;
  try {
    const res = await fetch(q, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    });
    const html = await res.text();
    const m1 = html.match(/<title>(.*?) - song and lyrics by (.*?) \| Spotify<\/title>/i);
    if (m1) return `${m1[2].trim()} - ${m1[1].trim()}`;
    const m2 = html.match(/<title>(.*?)\| Spotify<\/title>/i);
    if (m2) return m2[1].replace(/song and lyrics by/i, ' - ').trim();
  } catch {
    // fallback to raw query
  }
  return q;
}

export async function fetchSongCover(query: string): Promise<string | null> {
  const key = (query || '').trim().toLowerCase();
  if (!key) return null;
  const cached = coverCache.get(key);
  if (cached) return cached;

  try {
    const res = await fetch(`https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&limit=3`);
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { album?: { cover_big?: string; cover_medium?: string } }[];
      };
      const cov = json.data?.[0]?.album?.cover_big || json.data?.[0]?.album?.cover_medium;
      if (cov) {
        coverCache.set(key, cov);
        return cov;
      }
    }
  } catch {
    // fallback below
  }

  try {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&limit=2&entity=song`);
    if (res.ok) {
      const json = (await res.json()) as { results?: { artworkUrl100?: string }[] };
      const art = json.results?.[0]?.artworkUrl100?.replace('100x100bb', '600x600bb');
      if (art) {
        coverCache.set(key, art);
        return art;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function searchCatalog(query: string): Promise<SearchResultItem[]> {
  const resolved = await resolveSpotifyQuery(query);
  const clean = resolved.trim();
  if (!clean) return [];

  const results: SearchResultItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: SearchResultItem) => {
    const key = `${item.artist.toLowerCase()}::${item.title.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(item);
  };

  try {
    const dzRes = await fetch(`https://api.deezer.com/search/track?q=${encodeURIComponent(clean)}&limit=18`);
    if (dzRes.ok) {
      const dzJson = (await dzRes.json()) as {
        data?: {
          title?: string;
          duration?: number;
          artist?: { name?: string };
          album?: { title?: string; cover_big?: string; cover_medium?: string };
        }[];
      };
      for (const item of dzJson.data || []) {
        const title = (item.title || '').trim();
        const artist = (item.artist?.name || '').trim();
        if (!title || !artist) continue;
        const cover = item.album?.cover_big || item.album?.cover_medium || '';
        const qStr = `${artist} - ${title}`;
        if (cover) coverCache.set(qStr.toLowerCase(), cover);
        pushUnique({
          title,
          artist,
          query: qStr,
          duration: item.duration || 0,
          source: 'Deezer',
          album: item.album?.title || '',
          cover,
        });
      }
    }
  } catch {
    // fallback to iTunes
  }

  if (results.length < 6) {
    try {
      const itRes = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&entity=song&limit=15&country=PL`,
      );
      if (itRes.ok) {
        const itJson = (await itRes.json()) as {
          results?: {
            trackName?: string;
            artistName?: string;
            collectionName?: string;
            trackTimeMillis?: number;
            artworkUrl100?: string;
          }[];
        };
        for (const item of itJson.results || []) {
          const title = (item.trackName || '').trim();
          const artist = (item.artistName || '').trim();
          if (!title || !artist) continue;
          const cover = item.artworkUrl100 ? item.artworkUrl100.replace('100x100bb', '600x600bb') : '';
          const qStr = `${artist} - ${title}`;
          if (cover) coverCache.set(qStr.toLowerCase(), cover);
          pushUnique({
            title,
            artist,
            query: qStr,
            duration: Math.round((item.trackTimeMillis || 0) / 1000),
            source: 'Apple Music',
            album: item.collectionName || '',
            cover,
          });
        }
      }
    } catch {
      // ignore
    }
  }

  return results;
}

export async function fetchArtistProfile(artistName: string): Promise<ArtistProfileData> {
  const cleanName = (artistName || '').trim();
  const empty: ArtistProfileData = {
    ok: false,
    name: cleanName,
    top_tracks: [],
    albums: [],
    related_artists: [],
  };
  if (!cleanName) return empty;

  try {
    const artRes = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(cleanName)}&limit=6`);
    if (!artRes.ok) return empty;
    const artJson = (await artRes.json()) as {
      data?: { id: number; name: string; picture_xl?: string; picture_big?: string; nb_fan?: number }[];
    };
    const artists = artJson.data || [];
    if (artists.length === 0) return empty;

    const exact = artists.find((a) => a.name.toLowerCase() === cleanName.toLowerCase()) || artists[0];
    const aid = exact.id;

    const [topRes, albRes, relRes] = await Promise.all([
      fetch(`https://api.deezer.com/artist/${aid}/top?limit=15`).then((r) => (r.ok ? r.json() : null)),
      fetch(`https://api.deezer.com/artist/${aid}/albums?limit=20`).then((r) => (r.ok ? r.json() : null)),
      fetch(`https://api.deezer.com/artist/${aid}/related?limit=8`).then((r) => (r.ok ? r.json() : null)),
    ]);

    const topTracks: ArtistTrack[] = ((topRes?.data || []) as {
      title?: string;
      duration?: number;
      artist?: { name?: string };
      album?: { title?: string; cover_big?: string; cover_medium?: string };
    }[]).map((t) => {
      const aName = t.artist?.name || exact.name;
      const tName = t.title || '';
      const cover = t.album?.cover_big || t.album?.cover_medium || '';
      const query = `${aName} - ${tName}`;
      if (cover) coverCache.set(query.toLowerCase(), cover);
      return {
        title: tName,
        artist: aName,
        query,
        duration: t.duration || 0,
        album: t.album?.title || '',
        cover,
      };
    });

    const albums: ArtistAlbumSummary[] = ((albRes?.data || []) as {
      id?: number;
      title?: string;
      cover_big?: string;
      cover_medium?: string;
      release_date?: string;
      record_type?: string;
    }[]).map((al) => ({
      id: al.id ? String(al.id) : undefined,
      title: al.title || 'Album',
      artist: exact.name,
      cover: al.cover_big || al.cover_medium || '',
      release_date: al.release_date || '',
      record_type: al.record_type || 'album',
    }));

    const related: RelatedArtistItem[] = ((relRes?.data || []) as {
      name?: string;
      nb_fan?: number;
      picture_medium?: string;
      picture_big?: string;
    }[]).map((r) => ({
      name: r.name || '',
      nb_fan: r.nb_fan || 0,
      avatar_url: r.picture_big || r.picture_medium || '',
    }));

    return {
      ok: true,
      name: exact.name,
      avatar_url: exact.picture_xl || exact.picture_big || '',
      fans_count: exact.nb_fan || 0,
      top_tracks: topTracks,
      albums,
      related_artists: related,
    };
  } catch {
    return empty;
  }
}

export async function fetchAlbumProfile(
  albumId: string | undefined,
  artistName: string,
  albumTitle: string,
): Promise<AlbumProfileData> {
  const fallback: AlbumProfileData = {
    ok: false,
    id: albumId,
    title: albumTitle,
    artist: artistName,
    tracks: [],
  };

  try {
    let targetId = albumId;
    if (!targetId && (albumTitle || artistName)) {
      const sRes = await fetch(
        `https://api.deezer.com/search/album?q=${encodeURIComponent(`${artistName} ${albumTitle}`.trim())}&limit=5`,
      );
      if (sRes.ok) {
        const sJson = (await sRes.json()) as { data?: { id?: number }[] };
        targetId = sJson.data?.[0]?.id ? String(sJson.data[0].id) : undefined;
      }
    }
    if (!targetId) return fallback;

    const res = await fetch(`https://api.deezer.com/album/${encodeURIComponent(targetId)}`);
    if (!res.ok) return fallback;
    const al = (await res.json()) as {
      id?: number;
      title?: string;
      cover_xl?: string;
      cover_big?: string;
      release_date?: string;
      record_type?: string;
      duration?: number;
      nb_tracks?: number;
      label?: string;
      artist?: { name?: string };
      tracks?: { data?: { title?: string; duration?: number; artist?: { name?: string } }[] };
    };

    const artName = al.artist?.name || artistName;
    const cov = al.cover_xl || al.cover_big || '';
    const tracks: ArtistTrack[] = (al.tracks?.data || []).map((t) => {
      const tArtist = t.artist?.name || artName;
      const tTitle = t.title || '';
      const qStr = `${tArtist} - ${tTitle}`;
      if (cov) coverCache.set(qStr.toLowerCase(), cov);
      return {
        title: tTitle,
        artist: tArtist,
        query: qStr,
        duration: t.duration || 0,
        album: al.title || albumTitle,
        cover: cov,
      };
    });

    return {
      ok: true,
      id: al.id ? String(al.id) : targetId,
      title: al.title || albumTitle,
      artist: artName,
      cover: cov,
      release_date: al.release_date,
      record_type: al.record_type,
      duration: al.duration,
      nb_tracks: al.nb_tracks || tracks.length,
      label: al.label,
      tracks,
    };
  } catch {
    return fallback;
  }
}

export async function fetchLyricsForTrack(
  query: string,
  artist: string,
  title: string,
  durationSec = 0,
): Promise<LyricsState> {
  const cacheKey = `${query.toLowerCase()}::${Math.round(durationSec)}`;
  const cached = lyricsCache.get(cacheKey);
  if (cached) return cached;

  const cleanArtist = artist.replace(/\s*\(feat\..*?\)/gi, '').trim();
  const cleanTitle = title.replace(/\s*\(feat\..*?\)|\s*\[.*?\]/gi, '').trim();

  // 1. LRCLIB synced or plain lyrics
  try {
    const params = new URLSearchParams({
      track_name: cleanTitle || title,
      artist_name: cleanArtist || artist,
    });
    if (durationSec > 10) params.set('duration', String(Math.round(durationSec)));
    const getRes = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (getRes.ok) {
      const data = (await getRes.json()) as { syncedLyrics?: string; plainLyrics?: string };
      if (data.syncedLyrics) {
        const lines = parseLrcLines(data.syncedLyrics);
        if (lines.length > 0) {
          const out: LyricsState = {
            found: true,
            synced: true,
            source: 'LRCLIB',
            query,
            lines,
            plain: data.plainLyrics || lines.map((l) => l.text).join('\n'),
          };
          lyricsCache.set(cacheKey, out);
          return out;
        }
      }
      if (data.plainLyrics) {
        const out: LyricsState = {
          found: true,
          synced: false,
          source: 'LRCLIB',
          query,
          plain: data.plainLyrics,
        };
        lyricsCache.set(cacheKey, out);
        return out;
      }
    }

    const searchRes = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanArtist} ${cleanTitle}`)}`);
    if (searchRes.ok) {
      const list = (await searchRes.json()) as {
        syncedLyrics?: string;
        plainLyrics?: string;
        duration?: number;
        trackName?: string;
        artistName?: string;
      }[];
      const rankCandidate = (item: { duration?: number; trackName?: string; artistName?: string }) => {
        const durDiff =
          durationSec > 10 && typeof item.duration === 'number' && item.duration > 0
            ? Math.abs(item.duration - durationSec)
            : 0;
        const lowT = (item.trackName || '').toLowerCase();
        const remixPenalty =
          (lowT.includes('remix') || lowT.includes('live') || lowT.includes('slowed') || lowT.includes('sped up')) &&
          !cleanTitle.toLowerCase().includes('remix') &&
          !cleanTitle.toLowerCase().includes('live')
            ? 120
            : 0;
        return durDiff + remixPenalty;
      };
      const syncedList = list
        .filter((item) => Boolean(item.syncedLyrics))
        .sort((a, b) => rankCandidate(a) - rankCandidate(b));
      const withSynced = syncedList[0];
      if (withSynced?.syncedLyrics) {
        const lines = parseLrcLines(withSynced.syncedLyrics);
        if (lines.length > 0) {
          const out: LyricsState = {
            found: true,
            synced: true,
            source: 'LRCLIB Search',
            query,
            lines,
            plain: withSynced.plainLyrics || lines.map((l) => l.text).join('\n'),
          };
          lyricsCache.set(cacheKey, out);
          return out;
        }
      }
      const withPlain = list.find((item) => Boolean(item.plainLyrics));
      if (withPlain?.plainLyrics) {
        const out: LyricsState = {
          found: true,
          synced: false,
          source: 'LRCLIB Search',
          query,
          plain: withPlain.plainLyrics,
        };
        lyricsCache.set(cacheKey, out);
        return out;
      }
    }
  } catch {
    // fallback below
  }

  // 2. lyrics.ovh fallback
  try {
    const ovh = await fetch(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`,
    );
    if (ovh.ok) {
      const data = (await ovh.json()) as { lyrics?: string };
      if (data.lyrics?.trim()) {
        const out: LyricsState = {
          found: true,
          synced: false,
          source: 'lyrics.ovh',
          query,
          plain: data.lyrics.trim(),
        };
        lyricsCache.set(cacheKey, out);
        return out;
      }
    }
  } catch {
    // ignore
  }

  return { found: false, synced: false, query };
}

export async function translateTextsToPolish(texts: string[]): Promise<string[]> {
  if (texts.length === 0) return [];
  const joined = texts.join('\n§§§\n');
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pl&dt=t&q=${encodeURIComponent(joined)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as unknown[];
    const segments = Array.isArray(data?.[0]) ? (data[0] as [string][]) : [];
    const translated = segments.map((s) => s?.[0] || '').join('');
    return translated.split(/\s*§§§\s*/);
  } catch {
    return [];
  }
}

function normReleaseKey(raw: string): string {
  return (raw || '').toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, '');
}

function stripReleaseSuffix(title: string): string {
  return (title || '')
    .replace(/\s*-\s*(single|ep|deluxe edition|deluxe)\s*$/i, '')
    .trim();
}

function splitPrimaryArtist(raw: string): string {
  return (raw || '').split(/\s+(?:feat\.?|ft\.?|&|x|,)\s+/i)[0].trim() || (raw || '').trim();
}

function inferRecordType(trackCount: number, rawType: string, title: string): string {
  const tLow = (rawType || '').toLowerCase();
  const titleLow = (title || '').toLowerCase();
  if (tLow === 'single' || titleLow.endsWith('- single')) return 'single';
  if (tLow === 'ep' || titleLow.endsWith('- ep')) return 'ep';
  if (trackCount > 0 && trackCount <= 3) return 'single';
  if (trackCount >= 4 && trackCount <= 6) return 'ep';
  return tLow || 'album';
}

function parseReleaseDateSec(dateStr: string): number {
  const clean = (dateStr || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return 0;
  const ts = Math.floor(new Date(`${clean}T00:00:00`).getTime() / 1000);
  return Number.isNaN(ts) ? 0 : ts;
}

export function collectMonitoredArtists(
  followedArtists: string[],
  stats: Partial<ListeningStats> | undefined,
  playlists: PlaylistItem[],
  history: string[],
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const skip = new Set(['musixx', 'unknown artist', 'brak', 'various artists', '']);

  const add = (rawName: string) => {
    const primary = splitPrimaryArtist(rawName);
    const low = primary.toLowerCase();
    if (!primary || skip.has(low) || seen.has(low)) return;
    seen.add(low);
    out.push(primary);
  };

  for (const fa of followedArtists || []) add(fa);

  for (const ta of stats?.top_artists || []) {
    if (out.length >= 14) break;
    add(ta.artist);
  }

  const freq = new Map<string, number>();
  const countQuery = (q: string) => {
    const idx = q.indexOf(' - ');
    if (idx <= 0) return;
    const p = splitPrimaryArtist(q.slice(0, idx));
    const low = p.toLowerCase();
    if (!p || skip.has(low)) return;
    freq.set(p, (freq.get(p) || 0) + 1);
  };
  for (const pl of playlists || []) {
    for (const s of pl.songs || []) countQuery(getSongQueryStr(s));
  }
  for (const h of (history || []).slice(0, 35)) countQuery(h);

  const rankedExtra = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
  for (const [art] of rankedExtra) {
    if (out.length >= 16) break;
    add(art);
  }

  return out.slice(0, 14);
}

async function fetchUpcomingForSingleArtist(
  artistRaw: string,
  minTs: number,
  maxTs: number,
): Promise<UpcomingReleaseItem[]> {
  const primary = splitPrimaryArtist(artistRaw);
  const normTarget = normReleaseKey(primary);
  if (!primary || !normTarget) return [];

  const found: UpcomingReleaseItem[] = [];

  const itunesTask = async () => {
    let artistId: number | null = null;
    let matchedName = primary;
    try {
      const rArt = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(primary)}&entity=musicArtist&limit=6&country=PL`,
      );
      if (rArt.ok) {
        const jArt = (await rArt.json()) as { results?: { artistId?: number; artistName?: string }[] };
        for (const a of jArt.results || []) {
          const aname = (a.artistName || '').trim();
          if (normReleaseKey(aname) === normTarget && a.artistId) {
            artistId = a.artistId;
            matchedName = aname;
            break;
          }
        }
      }

      let cols: {
        collectionId?: number;
        collectionName?: string;
        artistName?: string;
        releaseDate?: string;
        artworkUrl100?: string;
        trackCount?: number;
        collectionType?: string;
        collectionViewUrl?: string;
      }[] = [];

      if (artistId) {
        const rLk = await fetch(
          `https://itunes.apple.com/lookup?id=${artistId}&entity=album&limit=80&country=PL`,
        );
        if (rLk.ok) {
          const jLk = (await rLk.json()) as { results?: (typeof cols)[number][] };
          cols = (jLk.results || []).filter(
            (c) => (c.collectionType || '').toLowerCase() !== 'compilation' && c.collectionName,
          );
        }
      } else {
        const rFb = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(primary)}&entity=album&limit=15&country=PL`,
        );
        if (rFb.ok) {
          const jFb = (await rFb.json()) as { results?: (typeof cols)[number][] };
          cols = (jFb.results || []).filter((c) => {
            const cArtist = splitPrimaryArtist(c.artistName || '');
            return normReleaseKey(cArtist) === normTarget;
          });
        }
      }

      for (const col of cols) {
        const dStr = String(col.releaseDate || '').trim().slice(0, 10);
        const ts = parseReleaseDateSec(dStr);
        if (!ts || ts < minTs || ts > maxTs) continue;
        const rawTitle = String(col.collectionName || '').trim();
        const cleanTitle = stripReleaseSuffix(rawTitle);
        if (!cleanTitle) continue;
        const cov = String(col.artworkUrl100 || '').replace('100x100bb', '600x600bb') || undefined;
        found.push({
          release_id: `up_it_${col.collectionId || normReleaseKey(cleanTitle)}`,
          artist: matchedName,
          title: cleanTitle,
          cover: cov,
          release_date: dStr,
          release_ts: ts,
          record_type: inferRecordType(col.trackCount || 0, '', rawTitle),
          source: 'itunes',
          presave_url: col.collectionViewUrl || undefined,
          query: `${matchedName} - ${cleanTitle}`,
        });
      }
    } catch {
      // ignore itunes error
    }
  };

  const deezerTask = async () => {
    try {
      const rArt = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(primary)}&limit=6`);
      if (!rArt.ok) return;
      const jArt = (await rArt.json()) as {
        data?: { id?: number; name?: string; picture_big?: string; picture_medium?: string }[];
      };
      const match = (jArt.data || []).find((a) => normReleaseKey(a.name || '') === normTarget);
      if (!match?.id) return;

      const artistName = (match.name || primary).trim();
      const artistAvatar = match.picture_big || match.picture_medium;
      const rAl = await fetch(`https://api.deezer.com/artist/${match.id}/albums?limit=40`);
      if (!rAl.ok) return;
      const jAl = (await rAl.json()) as {
        data?: {
          id?: number;
          title?: string;
          release_date?: string;
          record_type?: string;
          nb_tracks?: number;
          cover_big?: string;
          cover_medium?: string;
          link?: string;
        }[];
      };
      for (const al of jAl.data || []) {
        const dStr = String(al.release_date || '').trim().slice(0, 10);
        const ts = parseReleaseDateSec(dStr);
        if (!ts || ts < minTs || ts > maxTs) continue;
        const cleanTitle = stripReleaseSuffix(String(al.title || ''));
        if (!cleanTitle) continue;
        found.push({
          release_id: `up_dz_${al.id || normReleaseKey(cleanTitle)}`,
          artist: artistName,
          title: cleanTitle,
          cover: al.cover_big || al.cover_medium || artistAvatar,
          artist_avatar: artistAvatar,
          release_date: dStr,
          release_ts: ts,
          record_type: inferRecordType(al.nb_tracks || 0, al.record_type || '', cleanTitle),
          source: 'deezer',
          presave_url: al.link || undefined,
          query: `${artistName} - ${cleanTitle}`,
        });
      }
    } catch {
      // ignore deezer error
    }
  };

  const mbTask = async () => {
    try {
      const res = await fetch(
        `https://musicbrainz.org/ws/2/release-group?query=artist:${encodeURIComponent(`"${primary}"`)}&fmt=json&limit=10`,
        { headers: { 'User-Agent': 'MusiXX-Mobile/3.9.7 (music@musixx.local)' } },
      );
      if (!res.ok) return;
      const json = (await res.json()) as {
        'release-groups'?: {
          id: string;
          title: string;
          'first-release-date'?: string;
          'primary-type'?: string;
          'artist-credit'?: { name?: string; artist?: { name?: string } }[];
        }[];
      };
      for (const rg of json['release-groups'] || []) {
        const dStr = String(rg['first-release-date'] || '').trim().slice(0, 10);
        const ts = parseReleaseDateSec(dStr);
        if (!ts || ts < minTs || ts > maxTs) continue;
        const creditName =
          rg['artist-credit']?.[0]?.name || rg['artist-credit']?.[0]?.artist?.name || '';
        if (creditName && normReleaseKey(splitPrimaryArtist(creditName)) !== normTarget) continue;
        const cleanTitle = stripReleaseSuffix(rg.title || '');
        if (!cleanTitle) continue;
        found.push({
          release_id: `up_mb_${rg.id}`,
          artist: primary,
          title: cleanTitle,
          release_date: dStr,
          release_ts: ts,
          record_type: inferRecordType(0, rg['primary-type'] || '', cleanTitle),
          source: 'musicbrainz',
          query: `${primary} - ${cleanTitle}`,
        });
      }
    } catch {
      // ignore musicbrainz error
    }
  };

  const wikiTask = async () => {
    const wikiHdrs = { 'User-Agent': 'MusiXX-Mobile/3.9.7 (music@musixx.local)' };
    const plMonths: Record<string, number> = {
      stycznia: 1, styczeń: 1, lutego: 2, luty: 2, marca: 3, marzec: 3,
      kwietnia: 4, kwiecień: 4, maja: 5, maj: 5, czerwca: 6, czerwiec: 6,
      lipca: 7, lipiec: 7, sierpnia: 8, sierpień: 8, września: 9, wrzesień: 9,
      października: 10, październik: 10, listopada: 11, listopad: 11, grudnia: 12, grudzień: 12,
    };
    const enMonths: Record<string, number> = {
      january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
      july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
    };
    const nowYear = new Date().getFullYear();

    const cleanWiki = (raw: string) =>
      raw
        .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
        .replace(/<ref[^/>]*\/>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
        .replace(/\[\[|\]\]/g, '')
        .replace(/'{2,}/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    for (const lang of ['pl', 'en'] as const) {
      try {
        const srRes = await fetch(
          `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(primary)}&format=json&utf8=1`,
          { headers: wikiHdrs },
        );
        if (!srRes.ok) continue;
        const srJson = (await srRes.json()) as { query?: { search?: { title?: string }[] } };
        const picked = (srJson.query?.search || [])
          .slice(0, 5)
          .map((x) => x.title || '')
          .find((ttl) => {
            const base = ttl.replace(/\s*\([^)]+\)\s*$/, '').trim();
            return (
              normReleaseKey(base) === normTarget ||
              ttl.toLowerCase().startsWith(`dyskografia ${primary.toLowerCase()}`) ||
              ttl.toLowerCase() === `${primary.toLowerCase()} discography`
            );
          });
        if (!picked) continue;

        const prRes = await fetch(
          `https://${lang}.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(picked)}&prop=wikitext&format=json&utf8=1`,
          { headers: wikiHdrs },
        );
        if (!prRes.ok) continue;
        const prJson = (await prRes.json()) as { parse?: { wikitext?: { '*'?: string } } };
        const wt = prJson.parse?.wikitext?.['*'] || '';
        if (!/(album|dyskografia|discography|minialbum|mixtape)/i.test(wt)) continue;

        const blocks = wt.split(/(==+[^=\n]+==+)/);
        let curSec = '';
        let curType = 'album';
        for (const blk of blocks) {
          const hm = blk.trim().match(/^==+\s*([^=\n]+?)\s*==+$/);
          if (hm) {
            curSec = hm[1].trim().toLowerCase();
            if (curSec.includes('mixtape')) curType = 'mixtape';
            else if (/\bep\b|minialbum|extended play/.test(curSec)) curType = 'ep';
            else curType = 'album';
            continue;
          }
          if (/(singl|singiel|single|videograf|trasy|filmograf|nagrod|występ|gościnn)/.test(curSec)) {
            continue;
          }
          if (!/(album|ep|mixtape|dyskografia|discography|minialbum|wydawnic|wkrótce|upcoming)/.test(curSec)) {
            continue;
          }

          for (const row of blk.split('|-')) {
            const cleaned = cleanWiki(row);
            let matchedDateStr = '';
            let isTbaYear = false;

            const isoM = cleaned.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
            if (isoM) {
              matchedDateStr = `${isoM[1]}-${isoM[2].padStart(2, '0')}-${isoM[3].padStart(2, '0')}`;
            } else {
              const dotM = cleaned.match(/\b(\d{1,2})\.(\d{1,2})\.(20\d{2})\b/);
              if (dotM) {
                matchedDateStr = `${dotM[3]}-${dotM[2].padStart(2, '0')}-${dotM[1].padStart(2, '0')}`;
              } else {
                const textDateM = cleaned.toLowerCase().match(/\b(\d{1,2})\s+([a-ząćęłńóśźż]+)\s+(20\d{2})\b/);
                if (textDateM) {
                  const mNum = plMonths[textDateM[2]] || enMonths[textDateM[2]];
                  if (mNum) {
                    matchedDateStr = `${textDateM[3]}-${String(mNum).padStart(2, '0')}-${textDateM[1].padStart(2, '0')}`;
                  }
                }
              }
            }

            if (!matchedDateStr) {
              const tbaM = row.match(/\|\s*(20\d{2})\b/);
              const yr = tbaM ? Number(tbaM[1]) : 0;
              if (yr > nowYear && yr <= nowYear + 2 && /(TBA|Data:|zapowiad|wkrótce)/i.test(cleaned)) {
                matchedDateStr = `${yr}-06-30`;
                isTbaYear = true;
              }
            }

            if (!matchedDateStr) continue;
            const ts = parseReleaseDateSec(matchedDateStr);
            if (!ts || ts < Math.floor(Date.now() / 1000) || ts > maxTs) continue;

            // Title can be italic ''Title'' or after pipe following year | Title
            const titMatch =
              row.match(/''+\s*((?:\[\[[^\]]+\]\])|[^'\n|]+?)\s*''+/) ||
              row.match(/\|\s*(?:align\s*=\s*"[^"]*"\s*\|\s*)?([A-ZĄĆĘŁŃÓŚŹŻ][^|\n<*]{1,70})/);
            if (!titMatch) continue;
            const rawTitle = cleanWiki(titMatch[1]).replace(/\s*\(oraz.*$/i, '').trim();
            if (!rawTitle || rawTitle.length > 85 || /^(data|wydawca|format|tytuł|rok|\d{4})$/i.test(rawTitle)) {
              continue;
            }
            found.push({
              release_id: `up_wiki_${lang}_${normReleaseKey(primary)}_${normReleaseKey(rawTitle)}`,
              artist: primary,
              title: rawTitle,
              release_date: isTbaYear ? `${matchedDateStr.slice(0, 4)} (TBA)` : matchedDateStr,
              release_ts: ts,
              record_type: curType,
              source: `wikipedia_${lang}`,
              note: isTbaYear ? 'TBA' : undefined,
              query: `${primary} - ${rawTitle}`,
            });
          }
        }
      } catch {
        // ignore wikipedia error
      }
    }
  };

  await Promise.all([itunesTask(), deezerTask(), mbTask(), wikiTask()]);
  return found;
}

export async function fetchUpcomingReleasesForArtists(artists: string[]): Promise<UpcomingReleaseItem[]> {
  const unique = Array.from(new Set(artists.map((a) => splitPrimaryArtist(a)).filter(Boolean))).slice(0, 14);
  if (unique.length === 0) return [];

  const nowSec = Math.floor(Date.now() / 1000);
  // Zapowiedzi na 365 dni + świeże wydania z ostatnich 45 dni (gdy brak zapowiedzi pre-order)
  const minTs = nowSec - 45 * 86400;
  const maxTs = nowSec + 365 * 86400;

  const allRaw: UpcomingReleaseItem[] = [];
  for (let i = 0; i < unique.length; i += 3) {
    const chunk = unique.slice(i, i + 3);
    const chunkRes = await Promise.all(
      chunk.map((art) => fetchUpcomingForSingleArtist(art, minTs, maxTs)),
    );
    for (const arr of chunkRes) {
      allRaw.push(...arr);
    }
  }

  const dedup = new Map<string, UpcomingReleaseItem>();
  for (const item of allRaw) {
    const key = `${normReleaseKey(item.artist)}::${normReleaseKey(stripReleaseSuffix(item.title))}`;
    const prev = dedup.get(key);
    if (!prev || (!prev.cover && item.cover)) {
      dedup.set(key, item);
    }
  }

  const out = Array.from(dedup.values());
  out.sort((a, b) => a.release_ts - b.release_ts);
  return out.slice(0, 24);
}
