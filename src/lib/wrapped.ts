import { getSongQueryStr } from './format';
import type {
  AuthState,
  CommunityPlaylist,
  ListeningStats,
  PlaylistItem,
  TopArtistStat,
  TopSongStat,
  UserProfileData,
  WrappedYearSummary,
} from '../types/musixx';

export interface WrappedArchetype {
  title: string;
  badge: string;
  desc: string;
  traits: string[];
}

export interface WrappedChronotype {
  title: string;
  badge: string;
  desc: string;
  peakLabel: string;
}

export interface WrappedViewModel {
  year: number;
  availableYears: number[];
  isArchived: boolean;
  releaseDate: string;
  isWrappedSeason: boolean;
  isRemote: boolean;
  username: string;
  avatarUrl?: string;
  accent: string;
  hasData: boolean;
  totalMinutes: number;
  totalHours: number;
  songsPlayed: number;
  uniqueArtists: number;
  savedSongsCount: number;
  vinylCount: string;
  cdCount: string;
  topArtists: TopArtistStat[];
  topSongs: TopSongStat[];
  topTrackQueries: string[];
  topGenres: { name: string; pct: number }[];
  hourly24: number[];
  peakHour: number | null;
  nightPct: number;
  dayPct: number;
  chronotype: WrappedChronotype;
  archetype: WrappedArchetype;
  vinylFact: string;
}

function buildChronotype(peakHour: number | null, nightPct: number, dayPct: number): WrappedChronotype {
  if (peakHour === null) {
    return {
      title: 'Rytm w Drodze',
      badge: 'DOBOWY PROFIL',
      desc: 'Każdy kolejny odsłuch uzupełnia Twoją dobową mapę dźwięku.',
      peakLabel: 'Brak szczytu',
    };
  }
  const hh = String(peakHour).padStart(2, '0');
  const peakLabel = `${hh}:00–${String((peakHour + 1) % 24).padStart(2, '0')}:00`;
  if (peakHour >= 22 || peakHour < 5 || nightPct >= 42) {
    return {
      title: 'Nocny Marek',
      badge: 'NOCNE SESJE',
      desc: `Twoja muzyka naprawdę ożywa po zmroku — aż ${nightPct}% aktywności przypada na późne godziny.`,
      peakLabel,
    };
  }
  if (peakHour >= 5 && peakHour < 12) {
    return {
      title: 'Poranny Rozruch',
      badge: 'ENERGIA RANO',
      desc: 'Najchętniej włączasz dźwięk jeszcze przed południem — dzień bez bitu to dzień stracony.',
      peakLabel,
    };
  }
  if (peakHour >= 12 && peakHour < 18) {
    return {
      title: 'Dzienny Rytm',
      badge: `${dayPct}% W DZIEŃ`,
      desc: 'Muzyka towarzyszy Ci przez całe popołudnie, trzymając równe tempo przez cały dzień.',
      peakLabel,
    };
  }
  return {
    title: 'Wieczorny Klimat',
    badge: 'ZŁOTA GODZINA',
    desc: 'Wieczorne godziny to Twój ulubiony czas na nadrabianie premier i sprawdzonych klasyków.',
    peakLabel,
  };
}

function buildArchetype(params: {
  topShare: number;
  uniqueArtists: number;
  songsPlayed: number;
  nightPct: number;
  savedSongsCount: number;
  genresCount: number;
}): WrappedArchetype {
  const { topShare, uniqueArtists, songsPlayed, nightPct, savedSongsCount, genresCount } = params;
  const discoveryRatio = songsPlayed > 0 ? Math.round((uniqueArtists / Math.max(1, songsPlayed)) * 100) : 0;

  if (nightPct >= 45 && songsPlayed >= 50) {
    return {
      title: 'Nocny Maratończyk',
      badge: 'NOCNY KLIMAT',
      desc: 'Twoje najlepsze muzyczne momenty dzieją się po zmroku, kiedy kolejka gra bez przerwy do rana.',
      traits: [`${nightPct}% sesji nocnych`, `${uniqueArtists} wykonawców`, `${savedSongsCount} utw. w bibliotece`],
    };
  }
  if (topShare >= 26 && songsPlayed >= 20) {
    return {
      title: 'Wierny Koneser',
      badge: 'ŻELAZNA ROTACJA',
      desc: 'Kiedy znajdziesz swojego ulubionego wykonawcę, potrafisz katować jego dyskografię na okrągło.',
      traits: [`${topShare}% udziału Top #1`, `${songsPlayed} odsłuchań`, `${uniqueArtists} wykonawców`],
    };
  }
  if (discoveryRatio >= 40 || uniqueArtists >= 80) {
    return {
      title: 'Odkrywca Brzmień',
      badge: 'SZEROKI RADAR',
      desc: 'Nie stoisz w miejscu — ciągle testujesz nowe numery, świeżych twórców i nieoczywiste polecenia.',
      traits: [`${uniqueArtists} unikalnych artystów`, `${discoveryRatio}% eksploracji`, `${Math.max(1, genresCount)} główne brzmienia`],
    };
  }
  if (savedSongsCount >= 40) {
    return {
      title: 'Kolekcjoner Klasyków',
      badge: 'ARCHITEKT BIBLIOTEKI',
      desc: 'Twoje playlisty są starannie posegregowane i zawsze gotowe na każdą okazję.',
      traits: [`${savedSongsCount} zapisanych utworów`, `${songsPlayed} odsłuchań`, `${uniqueArtists} wykonawców`],
    };
  }
  return {
    title: 'Zbalansowany Meloman',
    badge: 'ŚWIEŻA FALA',
    desc: 'Łączysz ulubione sprawdzone numery z codziennymi odkryciami, tworząc własną idealną ścieżkę dnia.',
    traits: [`${songsPlayed} odsłuchań`, `${uniqueArtists} wykonawców`, `${savedSongsCount} utw. w kolekcji`],
  };
}

export function buildWrappedViewModel(opts: {
  stats: Partial<ListeningStats>;
  playlists: (PlaylistItem | CommunityPlaylist)[];
  history: string[];
  auth: AuthState;
  remoteProfile?: UserProfileData | null;
  accent: string;
  year?: number | null;
}): WrappedViewModel {
  const { stats, playlists, history, auth, remoteProfile, accent, year: requestedYear } = opts;
  const now = new Date();
  const currentYear = now.getFullYear();
  const isRemote = Boolean(
    remoteProfile && remoteProfile.discord_id && (!auth.discord_id || String(remoteProfile.discord_id) !== String(auth.discord_id)),
  );

  const activeStats = isRemote ? remoteProfile?.stats || {} : stats;
  const activePls = isRemote ? remoteProfile?.playlists || [] : playlists;

  const yearsSet = new Set<number>();
  if (activeStats.yearly_summary) {
    for (const k of Object.keys(activeStats.yearly_summary)) {
      const y = Number(k);
      if (Number.isFinite(y) && y > 2000) yearsSet.add(y);
    }
  }
  if (yearsSet.size === 0) yearsSet.add(currentYear);
  const availableYears = Array.from(yearsSet).sort((a, b) => b - a);

  const year = requestedYear && availableYears.includes(requestedYear) ? requestedYear : availableYears[0] || currentYear;
  const wb: WrappedYearSummary | null = activeStats.yearly_summary?.[String(year)] || null;

  const isArchived = wb?.is_archived ?? year < currentYear;
  const releaseDate = wb?.release_date || `2 grudnia ${year}`;
  const isWrappedSeason = wb?.is_wrapped_season ?? (isArchived || (now.getMonth() + 1 === 12 && now.getDate() >= 2));

  const username = isRemote
    ? remoteProfile?.username || 'Słuchacz MusiXX'
    : auth.authenticated && auth.username
      ? auth.username
      : 'Słuchacz MusiXX';
  const avatarUrl = isRemote ? remoteProfile?.avatar_url : auth.avatar_url;

  const totalMinutes = wb ? wb.total_minutes ?? Math.floor((wb.total_seconds || 0) / 60) : activeStats.total_minutes || 0;
  const totalHours = wb?.total_hours ?? Number((totalMinutes / 60).toFixed(1));
  const songsPlayed = wb ? wb.songs_played || 0 : activeStats.songs_played || 0;

  let savedSongsCount = wb && typeof wb.saved_songs_count === 'number' ? wb.saved_songs_count : 0;
  if (!wb || typeof wb.saved_songs_count !== 'number') {
    savedSongsCount = 0;
    for (const p of activePls) {
      savedSongsCount += 'count' in p && typeof p.count === 'number' ? p.count : (p.songs || []).length;
    }
  }

  const rawTop = wb ? wb.top_artists || [] : activeStats.top_artists || [];
  const totalA = rawTop.reduce((acc, a) => acc + (a.count || 0), 0) || Math.max(1, songsPlayed);
  const topArtists: TopArtistStat[] = rawTop
    .filter((a) => a.artist && a.artist.toLowerCase() !== 'musixx')
    .slice(0, 5)
    .map((a) => ({
      artist: a.artist,
      count: a.count || 0,
      share_pct: a.share_pct ?? Math.max(1, Math.min(100, Math.round(((a.count || 0) / Math.max(1, totalA)) * 100))),
    }));

  let topSongs: TopSongStat[] = ((wb ? wb.top_songs : activeStats.top_songs) || []).slice(0, 5);
  if (!wb && topSongs.length === 0 && !isRemote && history.length > 0) {
    const m = new Map<string, number>();
    for (const h of history) {
      const s = getSongQueryStr(h);
      if (s) m.set(s, (m.get(s) || 0) + 1);
    }
    topSongs = Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([query, count]) => ({ query, count }));
  }

  const topTrackQueries =
    wb?.top_track_queries ||
    topSongs.map((s) => s.query || `${s.artist || ''} - ${s.title || ''}`).filter((x) => Boolean(x.trim()));

  const uniqueArtists = wb
    ? wb.unique_artists ?? wb.unique_artists_count ?? topArtists.length
    : activeStats.unique_artists_count || topArtists.length;

  let hourly24 = wb?.hourly_24 || [];
  if (hourly24.length !== 24) {
    const hMap = wb?.hourly_activity || activeStats.hourly_activity || {};
    hourly24 = Array.from({ length: 24 }, (_, h) => Number(hMap[String(h)] || 0));
  }
  const hSum = hourly24.reduce((a, b) => a + b, 0);
  const peakHour =
    wb && wb.peak_hour !== undefined
      ? wb.peak_hour
      : hSum > 0
        ? hourly24.reduce((best, val, i) => (val > hourly24[best] ? i : best), 0)
        : null;
  const nightHoursSum = [22, 23, 0, 1, 2, 3, 4].reduce((a, h) => a + (hourly24[h] || 0), 0);
  const nightPct = wb && wb.night_pct !== undefined ? wb.night_pct : hSum > 0 ? Math.round((nightHoursSum / hSum) * 100) : 0;
  const dayPct = wb && wb.day_pct !== undefined ? wb.day_pct : hSum > 0 ? Math.max(0, 100 - nightPct) : 0;

  let topGenres = wb?.top_genres || [];
  if (topGenres.length === 0 && topArtists.length > 0) {
    topGenres = [{ name: 'Twoje Brzmienie #1', pct: 100 }];
  }

  const topShare =
    topArtists[0]?.share_pct || (songsPlayed > 0 && topArtists[0] ? Math.round((topArtists[0].count / songsPlayed) * 100) : 0);
  const vinylCount = (totalMinutes / 44).toFixed(1);
  const cdCount = (totalMinutes / 74).toFixed(1);
  const vinylNum = Number(vinylCount);

  const chronotype = buildChronotype(peakHour, nightPct, dayPct);
  const archetype = buildArchetype({
    topShare,
    uniqueArtists,
    songsPlayed,
    nightPct,
    savedSongsCount,
    genresCount: topGenres.length,
  });

  const hasData = Boolean(
    totalMinutes > 0 || songsPlayed > 0 || topArtists.length > 0 || topSongs.length > 0 || (year === currentYear && savedSongsCount > 0),
  );

  const vinylFact =
    vinylNum >= 1
      ? `To tyle dźwięku, co ${vinylCount} pełnych płyt winylowych LP (${cdCount} CD).`
      : 'Każda kolejna minuta buduje Twój album roku w MusiXX.';

  return {
    year,
    availableYears,
    isArchived,
    releaseDate,
    isWrappedSeason,
    isRemote,
    username,
    avatarUrl,
    accent: accent || '#E0315B',
    hasData,
    totalMinutes,
    totalHours,
    songsPlayed,
    uniqueArtists,
    savedSongsCount,
    vinylCount,
    cdCount,
    topArtists,
    topSongs,
    topTrackQueries,
    topGenres,
    hourly24,
    peakHour,
    nightPct,
    dayPct,
    chronotype,
    archetype,
    vinylFact,
  };
}
