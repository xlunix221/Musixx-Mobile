import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { DEV_DISCORD_ID, SUPABASE_ANON_KEY, SUPABASE_URL } from '../constants/config';
import type {
  AppSettings,
  AuthSession as MusiXXAuthSession,
  CommunityPlaylist,
  CommunityProfile,
  FriendItem,
  FriendRequestItem,
  FriendsData,
  ListeningStats,
  PlaylistItem,
  SongEntry,
  UpcomingReleaseItem,
  UserProfileData,
  WrappedYearSummary,
} from '../types/musixx';

WebBrowser.maybeCompleteAuthSession();

function supabaseHeaders(accessToken?: string | null, extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    Authorization: `Bearer ${accessToken || SUPABASE_ANON_KEY}`,
    ...(extra || {}),
  };
}

export function normalizeCoverData(raw: unknown): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith('data:') || s.startsWith('http://') || s.startsWith('https://') || s.startsWith('file://')) {
    return s;
  }
  return `data:image/jpeg;base64,${s}`;
}

function parseJwtExp(token: string): number {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return 0;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const jsonStr = globalThis.atob ? globalThis.atob(pad) : '';
    const parsed = JSON.parse(jsonStr) as { exp?: number };
    return parsed.exp || 0;
  } catch {
    return 0;
  }
}

export function isJwtExpiring(token: string | undefined, bufferSecs = 180): boolean {
  if (!token) return true;
  const exp = parseJwtExp(token);
  if (!exp) return true;
  return exp - Date.now() / 1000 <= bufferSecs;
}

export function parseAuthParamsFromUrl(rawInput: string): {
  access_token?: string;
  refresh_token?: string;
  error?: string;
} {
  const input = rawInput.trim();
  if (!input.includes('://') && !input.includes('?') && !input.includes('#') && input.split('.').length === 3) {
    return { access_token: input };
  }

  const hashIdx = input.indexOf('#');
  const queryIdx = input.indexOf('?');
  const combined = new URLSearchParams();

  if (queryIdx !== -1) {
    const end = hashIdx > queryIdx ? hashIdx : input.length;
    new URLSearchParams(input.slice(queryIdx + 1, end)).forEach((v, k) => combined.set(k, v));
  }
  if (hashIdx !== -1) {
    new URLSearchParams(input.slice(hashIdx + 1)).forEach((v, k) => combined.set(k, v));
  }

  return {
    access_token: combined.get('access_token') || undefined,
    refresh_token: combined.get('refresh_token') || undefined,
    error: combined.get('error_description') || combined.get('error') || undefined,
  };
}

export function getMobileAuthRedirectUri(): string {
  return AuthSession.makeRedirectUri({ scheme: 'musixx', path: 'auth/callback' });
}

export async function loginWithDiscordOAuth(): Promise<{
  ok: boolean;
  session?: MusiXXAuthSession;
  redirectUri?: string;
  error?: string;
}> {
  const redirectUri = getMobileAuthRedirectUri();
  const authUrl = `${SUPABASE_URL}/auth/v1/authorize?provider=discord&redirect_to=${encodeURIComponent(redirectUri)}`;
  try {
    const res = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
    if (res.type !== 'success' || !res.url) {
      return {
        ok: false,
        redirectUri,
        error: res.type === 'cancel' ? 'Anulowano logowanie.' : `Powrót OAuth nie zadziałał (${redirectUri}).`,
      };
    }
    const parsed = parseAuthParamsFromUrl(res.url);
    if (parsed.error || !parsed.access_token) {
      return {
        ok: false,
        redirectUri,
        error: parsed.error || 'Brak access_token w odpowiedzi Discord.',
      };
    }
    const verified = await verifyOrRefreshSession(parsed.access_token, parsed.refresh_token);
    if (!verified) {
      return { ok: false, redirectUri, error: 'Nie udało się zweryfikować sesji Discord.' };
    }
    return { ok: true, session: verified, redirectUri };
  } catch (err) {
    return {
      ok: false,
      redirectUri,
      error: err instanceof Error ? err.message : 'Błąd logowania Discord.',
    };
  }
}

export async function loginWithManualCallbackOrToken(
  rawUrlOrToken: string,
): Promise<{ ok: boolean; session?: MusiXXAuthSession; error?: string }> {
  const { access_token, refresh_token, error } = parseAuthParamsFromUrl(rawUrlOrToken);
  if (error || !access_token) {
    return { ok: false, error: error || 'Nie znaleziono poprawnego tokenu sesji.' };
  }
  const verified = await verifyOrRefreshSession(access_token, refresh_token);
  if (!verified) return { ok: false, error: 'Token jest nieprawidłowy lub wygasł.' };
  return { ok: true, session: verified };
}

export async function verifyOrRefreshSession(
  accessToken?: string | null,
  refreshToken?: string | null,
  forceRefresh = false,
): Promise<MusiXXAuthSession | null> {
  if (!accessToken && !refreshToken) return null;

  const fetchUser = async (tok: string) => {
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: supabaseHeaders(tok),
      });
      if (r.ok) return (await r.json()) as Record<string, unknown>;
    } catch {
      // ignore
    }
    return null;
  };

  let curAccess = accessToken || '';
  let curRefresh = refreshToken || '';
  let userData: Record<string, unknown> | null = null;

  if (!forceRefresh && curAccess && !isJwtExpiring(curAccess, 180)) {
    userData = await fetchUser(curAccess);
  }

  if (!userData && curRefresh) {
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: supabaseHeaders(),
        body: JSON.stringify({ refresh_token: curRefresh }),
      });
      if (r.ok) {
        const tokJson = (await r.json()) as {
          access_token?: string;
          refresh_token?: string;
          user?: Record<string, unknown>;
        };
        curAccess = tokJson.access_token || curAccess;
        curRefresh = tokJson.refresh_token || curRefresh;
        userData = tokJson.user || (curAccess ? await fetchUser(curAccess) : null);
      }
    } catch {
      // ignore
    }
  }

  if (!userData && curAccess) {
    userData = await fetchUser(curAccess);
  }

  if (!userData || !userData.id) return null;

  const meta = (userData.user_metadata || {}) as Record<string, unknown>;
  const identities = (Array.isArray(userData.identities) ? userData.identities : []) as {
    provider?: string;
    id?: string;
    identity_data?: Record<string, unknown>;
  }[];
  const discordIdent = identities.find((i) => i.provider === 'discord') || {};
  const identData = (discordIdent.identity_data || {}) as Record<string, unknown>;
  const customClaims = (meta.custom_claims || identData.custom_claims || {}) as Record<string, unknown>;

  const discordId = String(
    meta.provider_id || meta.sub || discordIdent.id || identData.provider_id || identData.sub || '',
  ).trim();
  const username = String(
    customClaims.global_name ||
      meta.full_name ||
      meta.name ||
      identData.full_name ||
      identData.name ||
      String(userData.email || 'Użytkownik').split('@')[0],
  ).trim();
  const avatarUrl = String(meta.avatar_url || meta.picture || identData.avatar_url || '').trim();

  return {
    access_token: curAccess,
    refresh_token: curRefresh || undefined,
    user_id: String(userData.id),
    discord_id: discordId,
    username,
    avatar_url: avatarUrl,
    is_dev: discordId === DEV_DISCORD_ID,
  };
}

export async function cloudFetchSystemRoles(session: MusiXXAuthSession | null): Promise<Set<string>> {
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.musixx_meta_roles&select=description`,
      { headers: supabaseHeaders(session?.access_token) },
    );
    if (!r.ok) return new Set();
    const rows = (await r.json()) as { description?: string }[];
    if (rows?.[0]?.description) {
      const data = JSON.parse(rows[0].description) as { beta_testers?: string[] };
      return new Set((data.beta_testers || []).map((x) => String(x)));
    }
  } catch {
    // ignore
  }
  return new Set();
}

function generateCloudId(length = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function cloudFetchCommunityPlaylists(session: MusiXXAuthSession | null): Promise<CommunityPlaylist[]> {
  if (!session?.access_token) return [];
  try {
    const [r, likesRes, betaSet] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/cloud_playlists?is_public=eq.true&select=*&order=is_pinned.desc,likes_count.desc,created_at.desc&limit=150`,
        { headers: supabaseHeaders(session.access_token) },
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/playlist_likes?user_id=eq.${encodeURIComponent(session.user_id)}&select=playlist_id`,
        { headers: supabaseHeaders(session.access_token) },
      ),
      cloudFetchSystemRoles(session),
    ]);
    if (!r.ok) return [];
    const raw = (await r.json()) as CommunityPlaylist[];
    const filtered = raw.filter(
      (p) => !String(p.id || '').startsWith('musixx_meta_') && !String(p.id || '').startsWith('u_prof_'),
    );

    const likedSet = new Set<string>();
    if (likesRes.ok) {
      const likeRows = (await likesRes.json()) as { playlist_id?: string }[];
      for (const lr of likeRows) {
        if (lr.playlist_id) likedSet.add(lr.playlist_id);
      }
    }

    return filtered.map((pl) => {
      const dId = String(pl.owner_discord_id || '');
      const isMine =
        String(pl.owner_id || '') === session.user_id ||
        (Boolean(dId) && dId === session.discord_id);
      return {
        ...pl,
        cover_data: normalizeCoverData(pl.cover_data),
        is_mine: isMine,
        liked_by_me: likedSet.has(pl.id) && !isMine,
        owner_is_dev: Boolean(pl.owner_is_dev) || dId === DEV_DISCORD_ID,
        owner_is_beta: betaSet.has(dId),
      };
    });
  } catch {
    return [];
  }
}

export async function cloudFetchCommunityProfiles(session: MusiXXAuthSession | null): Promise<CommunityProfile[]> {
  if (!session?.access_token) return [];
  try {
    const [rProf, rPublic, betaSet] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/cloud_playlists?id=like.u_prof_*&select=owner_discord_id,owner_name,owner_avatar,owner_is_dev&limit=200`,
        { headers: supabaseHeaders(session.access_token) },
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/cloud_playlists?is_public=eq.true&select=owner_discord_id,owner_name,owner_avatar,owner_is_dev,likes_count,id`,
        { headers: supabaseHeaders(session.access_token) },
      ),
      cloudFetchSystemRoles(session),
    ]);

    const map = new Map<string, CommunityProfile>();
    if (rPublic.ok) {
      const rows = (await rPublic.json()) as {
        id?: string;
        owner_discord_id?: string;
        owner_name?: string;
        owner_avatar?: string;
        owner_is_dev?: boolean;
        likes_count?: number;
      }[];
      for (const row of rows) {
        if (!row.owner_discord_id || String(row.id || '').startsWith('u_prof_')) continue;
        const did = String(row.owner_discord_id);
        const cur = map.get(did) || {
          discord_id: did,
          username: row.owner_name || 'Słuchacz',
          avatar_url: row.owner_avatar || '',
          is_dev: Boolean(row.owner_is_dev) || did === DEV_DISCORD_ID,
          is_beta: betaSet.has(did),
          playlists_count: 0,
          total_likes: 0,
        };
        cur.playlists_count = (cur.playlists_count || 0) + 1;
        cur.total_likes = (cur.total_likes || 0) + (row.likes_count || 0);
        map.set(did, cur);
      }
    }

    if (rProf.ok) {
      const pRows = (await rProf.json()) as {
        owner_discord_id?: string;
        owner_name?: string;
        owner_avatar?: string;
        owner_is_dev?: boolean;
      }[];
      for (const row of pRows) {
        if (!row.owner_discord_id) continue;
        const did = String(row.owner_discord_id);
        const existing = map.get(did);
        map.set(did, {
          discord_id: did,
          username: row.owner_name || existing?.username || 'Słuchacz',
          avatar_url: row.owner_avatar || existing?.avatar_url || '',
          is_dev: Boolean(row.owner_is_dev) || did === DEV_DISCORD_ID,
          is_beta: betaSet.has(did),
          playlists_count: existing?.playlists_count || 0,
          total_likes: existing?.total_likes || 0,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (Boolean(a.is_dev) !== Boolean(b.is_dev)) return a.is_dev ? -1 : 1;
      if (Boolean(a.is_beta) !== Boolean(b.is_beta)) return a.is_beta ? -1 : 1;
      if ((b.total_likes || 0) !== (a.total_likes || 0)) return (b.total_likes || 0) - (a.total_likes || 0);
      return (b.playlists_count || 0) - (a.playlists_count || 0);
    });
  } catch {
    return [];
  }
}

export async function cloudToggleLike(
  session: MusiXXAuthSession,
  playlistId: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  try {
    if (currentlyLiked) {
      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/playlist_likes?user_id=eq.${encodeURIComponent(session.user_id)}&playlist_id=eq.${encodeURIComponent(playlistId)}`,
        { method: 'DELETE', headers: supabaseHeaders(session.access_token) },
      );
      return r.ok;
    }
    const r = await fetch(`${SUPABASE_URL}/rest/v1/playlist_likes`, {
      method: 'POST',
      headers: supabaseHeaders(session.access_token, { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({ user_id: session.user_id, playlist_id: playlistId }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

export async function cloudFetchPlaylistById(
  session: MusiXXAuthSession | null,
  rawId: string,
): Promise<{ ok: boolean; playlist?: CommunityPlaylist; error?: string }> {
  const cleanId = rawId.trim().replace(/^musixx:\/\/playlist\//i, '').toUpperCase();
  if (!cleanId) return { ok: false, error: 'Podaj kod playlisty.' };
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.${encodeURIComponent(cleanId)}&select=*`,
      { headers: supabaseHeaders(session?.access_token) },
    );
    if (!r.ok) return { ok: false, error: `Błąd pobierania (${r.status})` };
    const rows = (await r.json()) as CommunityPlaylist[];
    if (!rows.length) return { ok: false, error: 'Nie znaleziono playlisty o podanym kodzie.' };
    const row = rows[0];
    return {
      ok: true,
      playlist: { ...row, cover_data: normalizeCoverData(row.cover_data) },
    };
  } catch {
    return { ok: false, error: 'Błąd połączenia z chmurą.' };
  }
}

export async function cloudUpsertPlaylist(
  session: MusiXXAuthSession,
  playlist: PlaylistItem,
  options: { isPublic: boolean; isCollab: boolean; description?: string },
): Promise<{ ok: boolean; cloudId?: string; error?: string }> {
  const cid = playlist.cloud?.cloud_id || generateCloudId(8);
  const payload = {
    id: cid,
    owner_id: session.user_id,
    owner_discord_id: session.discord_id,
    owner_name: session.username,
    owner_avatar: session.avatar_url || '',
    owner_is_dev: Boolean(session.is_dev),
    name: playlist.name,
    description: (options.description ?? playlist.cloud?.description ?? '').trim().slice(0, 240),
    cover_data: playlist.cover_data || null,
    songs: playlist.songs || [],
    is_public: options.isPublic,
    is_collab: options.isCollab,
    is_pinned: session.is_dev ? Boolean(playlist.cloud?.is_pinned) : false,
  };

  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/cloud_playlists`, {
      method: 'POST',
      headers: supabaseHeaders(session.access_token, {
        Prefer: 'resolution=merge-duplicates,return=representation',
      }),
      body: JSON.stringify(payload),
    });
    if (r.ok) return { ok: true, cloudId: cid };
    return { ok: false, error: `Błąd zapisu w chmurze (${r.status})` };
  } catch {
    return { ok: false, error: 'Błąd sieci podczas zapisu do chmury.' };
  }
}

function summarizeYearBucket(yearNum: number, rawBucket: Record<string, unknown>): WrappedYearSummary {
  const secs = Number(rawBucket.total_seconds || 0);
  const mins = Number(rawBucket.total_minutes ?? Math.floor(secs / 60));
  const songsPlayed = Number(rawBucket.songs_played || 0);
  const aMap = (rawBucket.artists_count || {}) as Record<string, number>;
  const sMap = (rawBucket.songs_count || {}) as Record<string, number>;
  const hourly = (rawBucket.hourly_activity || {}) as Record<string, number>;

  let topArtists = Array.isArray(rawBucket.top_artists)
    ? (rawBucket.top_artists as { artist: string; count: number }[])
    : Object.entries(aMap)
        .sort((a, b) => Number(b[1]) - Number(a[1]))
        .slice(0, 10)
        .map(([artist, count]) => ({ artist, count: Number(count) }));

  let topSongs = Array.isArray(rawBucket.top_songs)
    ? (rawBucket.top_songs as { query: string; count: number }[])
    : Object.entries(sMap)
        .sort((a, b) => Number(b[1]) - Number(a[1]))
        .slice(0, 10)
        .map(([query, count]) => ({ query, count: Number(count) }));

  topArtists = topArtists.filter((a) => a.artist);
  topSongs = topSongs.filter((s) => s.query);

  const gMap = (rawBucket.genres || {}) as Record<string, number>;
  const gEntries = Object.entries(gMap).sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, 5);
  const gSum = gEntries.reduce((acc, [, v]) => acc + Number(v), 0) || 1;
  const topGenres = Array.isArray(rawBucket.top_genres)
    ? (rawBucket.top_genres as { name: string; pct: number }[])
    : gEntries.map(([name, val]) => ({ name, pct: Math.round((Number(val) / gSum) * 100) }));

  return {
    year: yearNum,
    is_archived: yearNum < new Date().getFullYear(),
    total_seconds: secs,
    total_minutes: mins,
    total_hours: Number((mins / 60).toFixed(1)),
    songs_played: songsPlayed,
    favorite_artist: topArtists[0]?.artist || String(rawBucket.favorite_artist || 'Brak'),
    unique_artists_count: Object.keys(aMap).length || topArtists.length,
    top_artists: topArtists,
    top_songs: topSongs,
    top_genres: topGenres,
    hourly_activity: hourly,
  };
}

export function extractStatsFromCloudSettings(settJson: Record<string, unknown>): Partial<ListeningStats> | null {
  const bStats = settJson.stats as Record<string, unknown> | undefined;
  if (!bStats || typeof bStats !== 'object') return null;

  const replayMap = (bStats.replay_stats || {}) as Record<string, unknown>;
  const artistsCount = (replayMap.artists_count || {}) as Record<string, number>;
  const songsCount = (replayMap.songs_count || {}) as Record<string, number>;
  const hourly = ((replayMap.hourly_activity || bStats.hourly_activity || {}) as Record<string, number>);
  const rawYears = ((replayMap.yearly_stats || bStats.yearly_summary || {}) as Record<string, Record<string, unknown>>);

  const yearlySummary: Record<string, WrappedYearSummary> = {};
  for (const [yk, yb] of Object.entries(rawYears)) {
    if (/^\d{4}$/.test(yk) && yb && typeof yb === 'object') {
      yearlySummary[yk] = summarizeYearBucket(Number(yk), yb);
    }
  }

  const topArtists =
    Object.keys(artistsCount).length > 0
      ? Object.entries(artistsCount)
          .sort((a, b) => Number(b[1]) - Number(a[1]))
          .slice(0, 25)
          .map(([artist, count]) => ({ artist, count: Number(count) }))
      : ((bStats.top_artists as ListeningStats['top_artists']) || []);

  const topSongs =
    Object.keys(songsCount).length > 0
      ? Object.entries(songsCount)
          .sort((a, b) => Number(b[1]) - Number(a[1]))
          .slice(0, 40)
          .map(([query, count]) => ({ query, count: Number(count) }))
      : ((bStats.top_songs as ListeningStats['top_songs']) || []);

  const totalSecs = Number(bStats.total_seconds || 0);
  const totalMins = Number(bStats.total_minutes ?? Math.floor(totalSecs / 60));

  return {
    total_seconds: totalSecs,
    total_minutes: totalMins,
    songs_played: Number(bStats.songs_played || 0),
    favorite_artist: topArtists[0]?.artist || String(bStats.favorite_artist || 'Brak'),
    unique_artists_count: Object.keys(artistsCount).length || Number(bStats.unique_artists_count || topArtists.length || 0),
    top_artists: topArtists,
    top_songs: topSongs,
    artists_count: artistsCount,
    songs_count: songsCount,
    hourly_activity: hourly,
    yearly_summary: yearlySummary,
  };
}

export async function cloudLoadUserBackup(session: MusiXXAuthSession): Promise<{
  ok: boolean;
  empty?: boolean;
  playlists?: PlaylistItem[];
  history?: string[];
  stats?: Partial<ListeningStats> | null;
  followedArtists?: string[];
  customCountdowns?: UpcomingReleaseItem[];
  themeSettings?: Partial<AppSettings>;
  rawSettings?: Record<string, unknown>;
  error?: string;
}> {
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/user_backups?user_id=eq.${encodeURIComponent(session.user_id)}&select=*`,
      { headers: supabaseHeaders(session.access_token) },
    );
    if (!r.ok) return { ok: false, error: `Błąd pobierania kopii (${r.status})` };
    const rows = (await r.json()) as {
      playlists_json?: Record<string, unknown>;
      covers_json?: Record<string, string>;
      settings_json?: Record<string, unknown>;
      history_json?: string[];
    }[];
    if (!rows.length) {
      return { ok: false, empty: true, error: 'Brak zapisanej kopii zapasowej na tym koncie.' };
    }

    const row = rows[0];
    const plMap = row.playlists_json || {};
    const coversMap = row.covers_json || {};
    const settMap = (row.settings_json || {}) as Record<string, unknown>;
    const metas = ((plMap.__cloud_metas__ || settMap.cloud_metas || {}) as Record<string, PlaylistItem['cloud']>);

    const imported: PlaylistItem[] = [];
    for (const [name, songsRaw] of Object.entries(plMap)) {
      if (name.startsWith('__') || name === 'cloud_metas' || !Array.isArray(songsRaw)) continue;
      imported.push({
        name,
        songs: songsRaw as SongEntry[],
        count: songsRaw.length,
        cover_data: normalizeCoverData(coversMap[name]),
        cloud: metas[name],
      });
    }

    const followedArtists = Array.isArray(settMap.followed_artists)
      ? settMap.followed_artists.map((x) => String(x)).filter(Boolean)
      : undefined;

    const customCountdowns = Array.isArray(settMap.custom_countdowns)
      ? (settMap.custom_countdowns as UpcomingReleaseItem[])
      : undefined;

    const themeSettings: Partial<AppSettings> = {};
    const visualKeys: (keyof AppSettings)[] = [
      'accent_color',
      'bg_gradient_start',
      'bg_gradient_end',
      'dynamic_bg',
      'bg_intensity',
      'bg_speed',
      'lyrics_style',
      'lyrics_font',
      'lyrics_size',
      'lyrics_align',
    ];
    for (const k of visualKeys) {
      if (settMap[k] !== undefined) {
        (themeSettings as Record<string, unknown>)[k] = settMap[k];
      }
    }

    return {
      ok: true,
      playlists: imported,
      history: Array.isArray(row.history_json) ? row.history_json : [],
      stats: extractStatsFromCloudSettings(settMap),
      followedArtists,
      customCountdowns,
      themeSettings,
      rawSettings: settMap,
    };
  } catch {
    return { ok: false, error: 'Błąd połączenia z Supabase.' };
  }
}

export async function cloudSaveUserBackup(
  session: MusiXXAuthSession,
  params: {
    playlists: PlaylistItem[];
    history: string[];
    stats: ListeningStats;
    settings: AppSettings;
    followedArtists: string[];
    customCountdowns: UpcomingReleaseItem[];
  },
): Promise<{ ok: boolean; error?: string }> {
  // Fetch existing backup settings first so PC-only fields (keybindings, autostart, audio_output_device) aren't wiped
  let existingSett: Record<string, unknown> = {};
  try {
    const prev = await fetch(
      `${SUPABASE_URL}/rest/v1/user_backups?user_id=eq.${encodeURIComponent(session.user_id)}&select=settings_json`,
      { headers: supabaseHeaders(session.access_token) },
    );
    if (prev.ok) {
      const rows = (await prev.json()) as { settings_json?: Record<string, unknown> }[];
      if (rows?.[0]?.settings_json) existingSett = rows[0].settings_json;
    }
  } catch {
    // ignore
  }

  const playlistsJson: Record<string, unknown> = {};
  const coversJson: Record<string, string> = {};
  const metasJson: Record<string, unknown> = {};

  for (const pl of params.playlists) {
    playlistsJson[pl.name] = pl.songs;
    if (pl.cover_data) coversJson[pl.name] = pl.cover_data;
    if (pl.cloud) metasJson[pl.name] = pl.cloud;
  }
  playlistsJson.__cloud_metas__ = metasJson;

  const settBackup: Record<string, unknown> = {
    ...existingSett,
    accent_color: params.settings.accent_color,
    bg_gradient_start: params.settings.bg_gradient_start,
    bg_gradient_end: params.settings.bg_gradient_end,
    dynamic_bg: params.settings.dynamic_bg,
    bg_intensity: params.settings.bg_intensity,
    lyrics_style: params.settings.lyrics_style,
    lyrics_size: params.settings.lyrics_size,
    lyrics_align: params.settings.lyrics_align,
    cloud_metas: metasJson,
    followed_artists: params.followedArtists,
    custom_countdowns: params.customCountdowns,
    stats: {
      total_seconds: params.stats.total_seconds,
      total_minutes: params.stats.total_minutes,
      songs_played: params.stats.songs_played,
      favorite_artist: params.stats.favorite_artist,
      unique_artists_count: params.stats.unique_artists_count,
      top_artists: params.stats.top_artists.slice(0, 10),
      top_songs: params.stats.top_songs.slice(0, 10),
      hourly_activity: params.stats.hourly_activity,
      yearly_summary: params.stats.yearly_summary || {},
      replay_stats: {
        artists_count: params.stats.artists_count || {},
        songs_count: params.stats.songs_count || {},
        hourly_activity: params.stats.hourly_activity,
        yearly_stats: params.stats.yearly_summary || {},
      },
    },
  };

  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/user_backups`, {
      method: 'POST',
      headers: supabaseHeaders(session.access_token, { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({
        user_id: session.user_id,
        playlists_json: playlistsJson,
        covers_json: coversJson,
        settings_json: settBackup,
        history_json: params.history.slice(0, 200),
      }),
    });
    if (r.ok) return { ok: true };
    return { ok: false, error: `Błąd zapisu kopii (${r.status})` };
  } catch {
    return { ok: false, error: 'Błąd połączenia z Supabase.' };
  }
}

export async function cloudUpsertUserProfileStats(
  session: MusiXXAuthSession,
  stats: ListeningStats,
): Promise<boolean> {
  if (!session.discord_id) return false;
  const did = session.discord_id;
  try {
    const prevRes = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.u_prof_${encodeURIComponent(did)}&select=description`,
      { headers: supabaseHeaders(session.access_token) },
    );
    let descObj: Record<string, unknown> = {};
    if (prevRes.ok) {
      const rows = (await prevRes.json()) as { description?: string }[];
      if (rows?.[0]?.description) {
        try {
          descObj = JSON.parse(rows[0].description) as Record<string, unknown>;
        } catch {
          descObj = {};
        }
      }
    }

    const prevStats = (descObj.stats || {}) as Record<string, unknown>;
    const mergedSecs = Math.max(Number(prevStats.total_seconds || 0), stats.total_seconds || 0);
    const mergedSongs = Math.max(Number(prevStats.songs_played || 0), stats.songs_played || 0);

    descObj.stats = {
      ...prevStats,
      total_seconds: mergedSecs,
      total_minutes: Math.floor(mergedSecs / 60),
      songs_played: mergedSongs,
      favorite_artist: stats.favorite_artist || prevStats.favorite_artist || 'Brak',
      unique_artists_count: Math.max(Number(prevStats.unique_artists_count || 0), stats.unique_artists_count || 0),
      top_artists: stats.top_artists.length > 0 ? stats.top_artists.slice(0, 5) : prevStats.top_artists || [],
      top_songs: stats.top_songs.length > 0 ? stats.top_songs.slice(0, 5) : prevStats.top_songs || [],
      hourly_activity: stats.hourly_activity,
      yearly_summary: { ...((prevStats.yearly_summary as object) || {}), ...(stats.yearly_summary || {}) },
    };
    descObj.updated_at = Math.floor(Date.now() / 1000);

    const res = await fetch(`${SUPABASE_URL}/rest/v1/cloud_playlists`, {
      method: 'POST',
      headers: supabaseHeaders(session.access_token, { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({
        id: `u_prof_${did}`,
        name: `PROFILE_${did}`,
        description: JSON.stringify(descObj),
        owner_discord_id: did,
        owner_name: session.username,
        owner_avatar: session.avatar_url || '',
        owner_is_dev: Boolean(session.is_dev),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function cloudUpdateNowPlaying(
  session: MusiXXAuthSession,
  query: string,
  title: string,
  artist: string,
  isPlaying: boolean,
): Promise<void> {
  if (!session.discord_id) return;
  const did = session.discord_id;
  try {
    const prevRes = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.u_prof_${encodeURIComponent(did)}&select=description`,
      { headers: supabaseHeaders(session.access_token) },
    );
    let descObj: Record<string, unknown> = {};
    if (prevRes.ok) {
      const rows = (await prevRes.json()) as { description?: string }[];
      const rawDesc = rows?.[0]?.description;
      if (rawDesc) {
        try {
          descObj = JSON.parse(rawDesc) as Record<string, unknown>;
        } catch {
          descObj = {};
        }
      }
    }
    const now = Math.floor(Date.now() / 1000);
    descObj.now_playing = { query, title, artist, is_playing: isPlaying, timestamp: now };
    descObj.updated_at = now;

    await fetch(`${SUPABASE_URL}/rest/v1/cloud_playlists`, {
      method: 'POST',
      headers: supabaseHeaders(session.access_token, { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({
        id: `u_prof_${did}`,
        name: `PROFILE_${did}`,
        description: JSON.stringify(descObj),
        owner_discord_id: did,
        owner_name: session.username,
        owner_avatar: session.avatar_url || '',
      }),
    });
  } catch {
    // ignore background status update error
  }
}

export async function cloudFetchFriends(session: MusiXXAuthSession): Promise<FriendsData> {
  const empty: FriendsData = { friends: [], incoming: [], outgoing: [] };
  if (!session.discord_id) return empty;
  const myDid = session.discord_id;

  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?name=eq.__FRIENDSHIP__&select=*`,
      { headers: supabaseHeaders(session.access_token) },
    );
    if (!r.ok) return empty;
    const rows = (await r.json()) as { id: string; description?: string }[];

    const friends: FriendItem[] = [];
    const incoming: FriendRequestItem[] = [];
    const outgoing: FriendRequestItem[] = [];
    const friendDids: string[] = [];

    for (const row of rows) {
      let d: Record<string, unknown> = {};
      try {
        d = typeof row.description === 'string' ? (JSON.parse(row.description) as Record<string, unknown>) : {};
      } catch {
        continue;
      }
      const u1 = String(d.user1_id || '');
      const u2 = String(d.user2_id || '');
      if (u1 !== myDid && u2 !== myDid) continue;

      const otherDid = u1 === myDid ? u2 : u1;
      const otherName = String(u1 === myDid ? d.user2_name || otherDid : d.user1_name || otherDid);
      const otherAvatar = String(u1 === myDid ? d.user2_avatar || '' : d.user1_avatar || '');

      if (d.status === 'accepted') {
        friendDids.push(otherDid);
        friends.push({
          friendship_id: row.id,
          discord_id: otherDid,
          username: otherName,
          avatar_url: otherAvatar,
          is_dev: otherDid === DEV_DISCORD_ID,
          live_status: 'offline',
          now_playing: null,
        });
      } else if (d.status === 'pending') {
        if (String(d.receiver_id || '') === myDid) {
          incoming.push({ friendship_id: row.id, discord_id: otherDid, username: otherName, avatar_url: otherAvatar });
        } else {
          outgoing.push({ friendship_id: row.id, discord_id: otherDid, username: otherName, avatar_url: otherAvatar });
        }
      }
    }

    if (friendDids.length > 0) {
      const profIds = friendDids.map((id) => `u_prof_${id}`).join(',');
      const pRes = await fetch(
        `${SUPABASE_URL}/rest/v1/cloud_playlists?id=in.(${encodeURIComponent(profIds)})&select=id,owner_discord_id,owner_name,owner_avatar,description`,
        { headers: supabaseHeaders(session.access_token) },
      );
      if (pRes.ok) {
        const pRows = (await pRes.json()) as {
          owner_discord_id?: string;
          owner_name?: string;
          owner_avatar?: string;
          description?: string;
        }[];
        const byDid = new Map(pRows.map((pr) => [String(pr.owner_discord_id || ''), pr]));
        const now = Math.floor(Date.now() / 1000);
        for (const f of friends) {
          const prof = byDid.get(f.discord_id);
          if (!prof?.description) continue;
          try {
            const pDesc = JSON.parse(prof.description) as {
              now_playing?: FriendItem['now_playing'];
              updated_at?: number;
            };
            if (prof.owner_name) f.username = prof.owner_name;
            if (prof.owner_avatar) f.avatar_url = prof.owner_avatar;
            const np = pDesc.now_playing;
            const age = now - (np?.timestamp || pDesc.updated_at || 0);
            if (np?.title && np.is_playing && age < 600) {
              f.live_status = 'listening';
              f.now_playing = np;
            } else if (age < 900) {
              f.live_status = 'online';
            }
          } catch {
            // ignore
          }
        }
      }
    }

    return { friends, incoming, outgoing };
  } catch {
    return empty;
  }
}

export async function cloudSendFriendRequest(
  session: MusiXXAuthSession,
  targetInput: string,
): Promise<{ ok: boolean; message?: string; error?: string }> {
  const clean = targetInput.trim();
  if (!clean) return { ok: false, error: 'Podaj nazwę użytkownika lub Discord ID.' };
  const myDid = session.discord_id;

  try {
    let targetDid = '';
    let targetName = '';
    let targetAvatar = '';

    const rAll = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=like.u_prof_*&select=owner_discord_id,owner_name,owner_avatar`,
      { headers: supabaseHeaders(session.access_token) },
    );
    if (rAll.ok) {
      const rows = (await rAll.json()) as {
        owner_discord_id?: string;
        owner_name?: string;
        owner_avatar?: string;
      }[];
      const hit = rows.find(
        (row) =>
          String(row.owner_discord_id || '') === clean ||
          String(row.owner_name || '').toLowerCase() === clean.toLowerCase(),
      );
      if (hit) {
        targetDid = String(hit.owner_discord_id || '');
        targetName = hit.owner_name || targetDid;
        targetAvatar = hit.owner_avatar || '';
      }
    }

    if (!targetDid) return { ok: false, error: `Nie znaleziono słuchacza "${clean}" w MusiXX.` };
    if (targetDid === myDid) return { ok: false, error: 'Nie możesz zaprosić samego siebie.' };

    const [d1, d2] = [myDid, targetDid].sort();
    const fid = `friendship_${d1}_${d2}`;
    const now = Math.floor(Date.now() / 1000);
    const fDesc = {
      user1_id: d1,
      user1_name: d1 === myDid ? session.username : targetName,
      user1_avatar: d1 === myDid ? session.avatar_url || '' : targetAvatar,
      user2_id: d2,
      user2_name: d2 === myDid ? session.username : targetName,
      user2_avatar: d2 === myDid ? session.avatar_url || '' : targetAvatar,
      sender_id: myDid,
      receiver_id: targetDid,
      status: 'pending',
      created_at: now,
      updated_at: now,
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/cloud_playlists`, {
      method: 'POST',
      headers: supabaseHeaders(session.access_token, { Prefer: 'resolution=merge-duplicates' }),
      body: JSON.stringify({
        id: fid,
        name: '__FRIENDSHIP__',
        description: JSON.stringify(fDesc),
        songs: [],
        is_public: false,
        is_collab: false,
        is_pinned: false,
        owner_id: session.user_id,
        owner_discord_id: myDid,
        owner_name: session.username,
        owner_avatar: session.avatar_url || '',
      }),
    });
    if (res.ok) return { ok: true, message: `Wysłano zaproszenie do ${targetName}!` };
    return { ok: false, error: `Błąd wysyłania (${res.status})` };
  } catch {
    return { ok: false, error: 'Błąd połączenia z chmurą.' };
  }
}

export async function cloudAcceptFriendRequest(session: MusiXXAuthSession, friendshipId: string): Promise<boolean> {
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.${encodeURIComponent(friendshipId)}&select=*`,
      { headers: supabaseHeaders(session.access_token) },
    );
    if (!r.ok) return false;
    const rows = (await r.json()) as { description?: string }[];
    if (!rows.length) return false;
    const data = JSON.parse(rows[0].description || '{}') as Record<string, unknown>;
    data.status = 'accepted';
    data.updated_at = Math.floor(Date.now() / 1000);
    const patch = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.${encodeURIComponent(friendshipId)}`,
      {
        method: 'PATCH',
        headers: supabaseHeaders(session.access_token),
        body: JSON.stringify({ description: JSON.stringify(data) }),
      },
    );
    return patch.ok;
  } catch {
    return false;
  }
}

export async function cloudRemoveFriendship(session: MusiXXAuthSession, friendshipId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.${encodeURIComponent(friendshipId)}`,
      { method: 'DELETE', headers: supabaseHeaders(session.access_token) },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function cloudFetchUserProfile(session: MusiXXAuthSession | null, discordId: string): Promise<UserProfileData> {
  try {
    const [plRes, profRes, betaSet] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/cloud_playlists?owner_discord_id=eq.${encodeURIComponent(discordId)}&is_public=eq.true&select=*&order=created_at.desc`,
        { headers: supabaseHeaders(session?.access_token) },
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.u_prof_${encodeURIComponent(discordId)}&select=*`,
        { headers: supabaseHeaders(session?.access_token) },
      ),
      cloudFetchSystemRoles(session),
    ]);

    const rawPls = plRes.ok ? ((await plRes.json()) as CommunityPlaylist[]) : [];
    const playlists = rawPls
      .filter((p) => !String(p.id || '').startsWith('u_prof_') && !String(p.id || '').startsWith('musixx_meta_'))
      .map((p) => ({ ...p, cover_data: normalizeCoverData(p.cover_data) }));

    const profRows = profRes.ok
      ? ((await profRes.json()) as {
          owner_name?: string;
          owner_avatar?: string;
          owner_is_dev?: boolean;
          description?: string;
        }[])
      : [];
    const prof = profRows[0];

    let statsData: Partial<ListeningStats> = {};
    if (prof?.description) {
      try {
        const parsed = JSON.parse(prof.description) as { stats?: Partial<ListeningStats> };
        if (parsed.stats && typeof parsed.stats === 'object') {
          statsData = parsed.stats;
        }
      } catch {
        // ignore
      }
    }

    const totalLikes = playlists.reduce((acc, p) => acc + (p.likes_count || 0), 0);
    const username =
      prof?.owner_name || playlists[0]?.owner_name || (discordId === DEV_DISCORD_ID ? 'XluniX' : discordId);

    return {
      ok: true,
      discord_id: discordId,
      username,
      avatar_url: prof?.owner_avatar || playlists[0]?.owner_avatar || '',
      is_dev: Boolean(prof?.owner_is_dev) || discordId === DEV_DISCORD_ID,
      is_beta: betaSet.has(discordId),
      playlists_count: playlists.length,
      total_likes: totalLikes,
      stats: statsData,
      playlists,
    };
  } catch {
    return {
      ok: false,
      discord_id: discordId,
      username: discordId,
      playlists_count: 0,
      total_likes: 0,
      stats: {},
      playlists: [],
    };
  }
}

function parseReleaseTsSec(rawDate?: string, rawTime?: string, rawAt?: string, rawTs?: number): {
  release_date: string;
  release_ts: number;
} {
  const cleanDate = String(rawDate || '').trim().slice(0, 10);
  if (typeof rawTs === 'number' && Number.isFinite(rawTs) && rawTs > 1_000_000_000) {
    return {
      release_date: cleanDate || new Date(rawTs * 1000).toISOString().slice(0, 10),
      release_ts: Math.floor(rawTs),
    };
  }
  if (rawAt) {
    const parsedAt = Math.floor(new Date(rawAt).getTime() / 1000);
    if (!Number.isNaN(parsedAt) && parsedAt > 1_000_000_000) {
      return {
        release_date: cleanDate || rawAt.slice(0, 10),
        release_ts: parsedAt,
      };
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    const tPart = /^\d{2}:\d{2}/.test(String(rawTime || '')) ? String(rawTime).slice(0, 5) : '00:00';
    const localMs = new Date(`${cleanDate}T${tPart}:00`).getTime();
    if (!Number.isNaN(localMs)) {
      return { release_date: cleanDate, release_ts: Math.floor(localMs / 1000) };
    }
  }
  return { release_date: cleanDate, release_ts: 0 };
}

export async function cloudFetchUpcomingReleases(
  session?: MusiXXAuthSession | null,
): Promise<UpcomingReleaseItem[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/cloud_playlists?id=eq.musixx_meta_upcoming&select=description`,
      { headers: supabaseHeaders(session?.access_token) },
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as { description?: string }[];
    const desc = rows?.[0]?.description;
    if (!desc) return [];
    const data = JSON.parse(desc) as { items?: Record<string, unknown>[] };
    const out: UpcomingReleaseItem[] = [];
    for (const raw of data.items || []) {
      const artist = String(raw.artist || '').trim();
      const title = String(raw.title || '').trim();
      if (!artist || !title) continue;
      const { release_date, release_ts } = parseReleaseTsSec(
        raw.release_date as string | undefined,
        raw.release_time as string | undefined,
        raw.release_at as string | undefined,
        Number(raw.release_ts || 0),
      );
      if (!release_date || release_ts <= 0) continue;
      out.push({
        release_id: String(raw.release_id || `global_${artist}_${title}_${release_date}`).replace(/\s+/g, '_'),
        artist,
        title,
        cover: String(raw.cover || raw.artist_avatar || '').trim() || undefined,
        artist_avatar: String(raw.artist_avatar || raw.cover || '').trim() || undefined,
        release_date,
        release_time: String(raw.release_time || '00:00'),
        release_at: String(raw.release_at || ''),
        release_ts,
        record_type: String(raw.record_type || 'album').toLowerCase(),
        source: String(raw.source || 'cloud'),
        presave_url: String(raw.presave_url || '').trim() || undefined,
        note: String(raw.note || '').trim() || undefined,
        is_global: true,
        is_custom: Boolean(raw.is_custom),
        query: String(raw.query || `${artist} - ${title}`),
      });
    }
    out.sort((a, b) => a.release_ts - b.release_ts);
    return out;
  } catch {
    return [];
  }
}
