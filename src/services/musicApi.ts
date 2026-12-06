import type {
  AlbumProfileData,
  ArtistAlbumSummary,
  ArtistProfileData,
  ArtistTrack,
  LyricsState,
  RelatedArtistItem,
  SearchResultItem,
  UpcomingReleaseItem,
} from '../types/musixx';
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

export async function fetchUpcomingReleasesForArtists(artists: string[]): Promise<UpcomingReleaseItem[]> {
  const unique = Array.from(new Set(artists.map((a) => a.trim()).filter(Boolean))).slice(0, 6);
  const nowSec = Math.floor(Date.now() / 1000);
  const items: UpcomingReleaseItem[] = [];

  for (const artist of unique) {
    try {
      const res = await fetch(
        `https://musicbrainz.org/ws/2/release-group?query=artist:${encodeURIComponent(`"${artist}"`)}&fmt=json&limit=8`,
        { headers: { 'User-Agent': 'MusiXX-Mobile/3.9.7 (music@musixx.local)' } },
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        'release-groups'?: {
          id: string;
          title: string;
          'first-release-date'?: string;
          'primary-type'?: string;
        }[];
      };
      for (const rg of json['release-groups'] || []) {
        const dStr = rg['first-release-date'];
        if (!dStr || dStr.length < 10) continue;
        const ts = Math.floor(new Date(dStr).getTime() / 1000);
        if (!Number.isNaN(ts) && ts >= nowSec - 86400 * 7) {
          items.push({
            release_id: rg.id,
            artist,
            title: rg.title,
            release_date: dStr,
            release_ts: ts,
            record_type: (rg['primary-type'] || 'album').toLowerCase(),
          });
        }
      }
    } catch {
      // ignore per artist
    }
  }

  items.sort((a, b) => a.release_ts - b.release_ts);
  return items.slice(0, 10);
}
