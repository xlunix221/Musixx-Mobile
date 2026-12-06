import { create } from 'zustand';
import { DEFAULT_SETTINGS, EMPTY_STATS } from '../constants/config';
import { getSongQueryStr, parseTrackDisplay } from '../lib/format';
import { buildWrappedViewModel } from '../lib/wrapped';
import { mobileAudio } from '../services/audioPlayer';
import { jamRelay } from '../services/jamRelay';
import {
  initMobileNotifications,
  sendLocalNotification,
  syncReleaseNotifications,
} from '../services/notifications';
import {
  collectMonitoredArtists,
  fetchLyricsForTrack,
  fetchSongCover,
  fetchUpcomingReleasesForArtists,
  translateTextsToPolish,
} from '../services/musicApi';
import {
  clearAllOfflineFiles,
  deleteOfflineTrackFile,
  downloadTrackOffline,
  loadPersistedData,
  saveAuthSession,
  saveCustomCountdowns,
  saveFollowedArtists,
  saveHistory,
  saveOfflineIndex,
  savePlaylists,
  saveSettings,
  saveStats,
  saveTrash,
} from '../services/offlineStorage';
import {
  cloudAcceptFriendRequest,
  cloudFetchCommunityPlaylists,
  cloudFetchCommunityProfiles,
  cloudFetchFriends,
  cloudFetchPlaylistById,
  cloudFetchUpcomingReleases,
  cloudFetchUserProfile,
  cloudLoadUserBackup,
  cloudRemoveFriendship,
  cloudSaveUserBackup,
  cloudSendFriendRequest,
  cloudToggleLike,
  cloudUpdateNowPlaying,
  cloudUpsertPlaylist,
  cloudUpsertUserProfileStats,
  loginWithDiscordOAuth,
  loginWithManualCallbackOrToken,
  verifyOrRefreshSession,
} from '../services/supabaseClient';
import { fetchRadioRecommendations, resolveYouTubeAudioStream } from '../services/youtubeEngine';
import type {
  AppSettings,
  AuthSession,
  AuthState,
  CommunityPlaylist,
  CommunityProfile,
  DailyMixItem,
  FriendItem,
  FriendsData,
  JamIncomingInvite,
  JamSessionState,
  ListeningStats,
  LyricsState,
  MobileTabId,
  NotificationItem,
  OfflineTrackRecord,
  PlaylistItem,
  SmartPlaylistItem,
  SongEntry,
  SubScreen,
  ToastNotice,
  TrashItem,
  UpcomingReleaseItem,
  UserProfileData,
} from '../types/musixx';

export type RepeatMode = 'off' | 'all' | 'one';

interface MusiXXMobileState {
  booted: boolean;
  activeTab: MobileTabId;
  subStack: SubScreen[];
  nowPlayingOpen: boolean;

  settings: AppSettings;
  authSession: AuthSession | null;
  auth: AuthState;
  relayConnected: boolean;
  syncingCloud: boolean;
  lastCloudSyncAt: number | null;
  authRedirectHint: string | null;

  currentQuery: string;
  currentTitle: string;
  currentArtist: string;
  currentAlbum: string;
  currentCover: string | null;
  isPlaying: boolean;
  isPaused: boolean;
  isLoadingTrack: boolean;
  positionSec: number;
  durationSec: number;
  shuffle: boolean;
  repeatMode: RepeatMode;

  queue: SongEntry[];
  queueIndex: number;
  queueContextName: string;

  playlists: PlaylistItem[];
  history: string[];
  stats: ListeningStats;
  trash: TrashItem[];
  offlineTracks: Record<string, OfflineTrackRecord>;
  downloadingQueries: Record<string, boolean>;
  followedArtists: string[];
  customCountdowns: UpcomingReleaseItem[];

  lyrics: LyricsState;
  lyricsTranslated: boolean;
  lyricsTranslating: boolean;
  lyricsOffsetSec: number;

  sleepTimerEndsAt: number | null;
  sleepTimerTrackEnd: boolean;
  recentSearches: string[];

  dailyMixes: DailyMixItem[];
  smartPlaylists: SmartPlaylistItem[];
  upcomingReleases: UpcomingReleaseItem[];
  upcomingLoading: boolean;
  cloudUpcomingReleases: UpcomingReleaseItem[];
  autoUpcomingReleases: UpcomingReleaseItem[];
  autoplayEnabled: boolean;
  autoplayLoading: boolean;

  communityPlaylists: CommunityPlaylist[];
  communityProfiles: CommunityProfile[];
  communityLoading: boolean;
  friends: FriendsData;
  friendsPresence: Record<string, FriendItem['now_playing']>;
  jamSession: JamSessionState | null;
  pendingJamInviteHostDid: string | null;
  incomingJamInvites: JamIncomingInvite[];
  notifications: NotificationItem[];

  toast: ToastNotice | null;
  saveSongModalQuery: string | null;
  createPlaylistOpen: boolean;
  importCloudModalOpen: boolean;
  sharePlaylistName: string | null;
  manualAuthModalOpen: boolean;
  shareCardOpen: boolean;
  addCountdownOpen: boolean;
  trackMenuTarget: TrackMenuTarget | null;

  wrappedOpen: boolean;
  wrappedYear: number | null;
  wrappedRemoteProfile: UserProfileData | null;

  bootApp: () => Promise<void>;
  setTab: (tab: MobileTabId) => void;
  pushScreen: (screen: SubScreen) => void;
  popScreen: () => boolean;
  clearSubStack: () => void;
  setNowPlayingOpen: (open: boolean) => void;

  showToast: (text: string, type?: ToastNotice['type']) => void;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;

  playTrack: (entry: SongEntry, contextQueue?: SongEntry[], contextName?: string) => Promise<void>;
  playPlaylist: (playlistName: string, shuffleStart?: boolean) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seekTo: (sec: number) => Promise<void>;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  toggleAutoplay: () => void;
  fillAutoplayQueue: (force?: boolean) => Promise<number>;
  addToQueue: (entry: SongEntry, playNext?: boolean) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;

  toggleLyricsTranslation: () => Promise<void>;
  adjustLyricsOffset: (deltaSec: number) => void;
  resetLyricsOffset: () => void;
  setSleepTimer: (mode: number | 'track_end' | null) => void;
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;

  createPlaylist: (name: string) => Promise<boolean>;
  renamePlaylist: (oldName: string, newName: string) => Promise<boolean>;
  deletePlaylist: (name: string) => Promise<void>;
  addTrackToPlaylist: (playlistName: string, entry: SongEntry) => Promise<void>;
  removeTrackFromPlaylist: (playlistName: string, index: number) => Promise<void>;
  toggleFavorite: (entry: SongEntry) => Promise<boolean>;
  restoreFromTrash: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;

  downloadOffline: (entry: SongEntry) => Promise<void>;
  downloadPlaylistOffline: (playlistName: string) => Promise<void>;
  removeOffline: (query: string) => Promise<void>;
  clearOfflineCache: () => Promise<void>;
  toggleFollowArtist: (artist: string) => Promise<void>;
  addCustomCountdown: (artist: string, title: string, dateStr: string, type?: string) => Promise<void>;
  removeCustomCountdown: (releaseId: string) => Promise<void>;
  refreshUpcomingReleases: (manual?: boolean) => Promise<void>;

  loginDiscord: () => Promise<void>;
  loginDiscordManual: (urlOrToken: string) => Promise<boolean>;
  logoutDiscord: () => Promise<void>;
  refreshSocialData: () => Promise<void>;
  toggleLikeCommunity: (playlistId: string) => Promise<void>;
  importCloudPlaylist: (rawCode: string, customPlaylist?: CommunityPlaylist) => Promise<boolean>;
  sharePlaylistCloud: (name: string, opts: { isPublic: boolean; isCollab: boolean; description?: string }) => Promise<boolean>;
  backupToCloud: (silent?: boolean) => Promise<void>;
  restoreFromCloud: (silent?: boolean) => Promise<void>;

  sendFriendRequest: (target: string) => Promise<void>;
  acceptFriendRequest: (friendshipId: string) => Promise<void>;
  removeFriend: (friendshipId: string) => Promise<void>;
  requestJoinJam: (hostDid: string, hostName: string) => void;
  respondIncomingJamInvite: (requesterDid: string, accept: boolean) => void;
  leaveJam: () => void;

  openWrapped: (remoteProfile?: UserProfileData | null, year?: number | null) => void;
  closeWrapped: () => void;
  setWrappedYear: (year: number) => void;
  saveWrappedPlaylist: () => Promise<void>;
  playWrappedMix: () => Promise<void>;

  setSaveSongModalQuery: (q: string | null) => void;
  setCreatePlaylistOpen: (open: boolean) => void;
  setImportCloudModalOpen: (open: boolean) => void;
  setSharePlaylistName: (name: string | null) => void;
  setManualAuthModalOpen: (open: boolean) => void;
  setShareCardOpen: (open: boolean) => void;
  setAddCountdownOpen: (open: boolean) => void;
  setTrackMenuTarget: (target: TrackMenuTarget | null) => void;
}

function normUpcomingKey(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/\s*-\s*(single|ep|deluxe edition|deluxe)\s*$/i, '')
    .replace(/[^a-z0-9ąćęłńóśźż]/g, '');
}

function mergeUpcomingReleasesList(
  autoDiscovered: UpcomingReleaseItem[],
  customCountdowns: UpcomingReleaseItem[],
  cloudGlobal: UpcomingReleaseItem[],
): UpcomingReleaseItem[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoffPastSec = nowSec - 45 * 86400;
  const merged = new Map<string, UpcomingReleaseItem>();

  const upsert = (raw: UpcomingReleaseItem, asGlobal: boolean, asCustom: boolean) => {
    if (!raw?.artist || !raw?.title || !raw?.release_ts) return;
    if (raw.release_ts < cutoffPastSec && !asCustom) return;
    const key = `${normUpcomingKey(raw.artist)}::${normUpcomingKey(raw.title)}`;
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, {
        ...raw,
        is_global: asGlobal || Boolean(raw.is_global),
        is_custom: asCustom || Boolean(raw.is_custom),
        unlocked: raw.release_ts <= nowSec,
      });
      return;
    }
    merged.set(key, {
      ...prev,
      ...raw,
      is_global: prev.is_global || asGlobal || Boolean(raw.is_global),
      is_custom: prev.is_custom || asCustom || Boolean(raw.is_custom),
      cover: raw.cover || prev.cover,
      presave_url: raw.presave_url || prev.presave_url,
      unlocked: (raw.release_ts || prev.release_ts) <= nowSec,
    });
  };

  for (const item of autoDiscovered || []) upsert(item, false, false);
  for (const item of customCountdowns || []) upsert(item, false, true);
  for (const item of cloudGlobal || []) upsert(item, true, Boolean(item.is_custom));

  const all = Array.from(merged.values());
  const future = all.filter((x) => x.release_ts > nowSec).sort((a, b) => a.release_ts - b.release_ts);
  const unlocked = all.filter((x) => x.release_ts <= nowSec).sort((a, b) => b.release_ts - a.release_ts);
  return [...future, ...unlocked];
}

let playGeneration = 0;
let lastStatCommitMs = 0;
let lastJamBroadcastMs = 0;
let lastPresencePushMs = 0;
let lastStatsCloudPushMs = 0;
let jamSyncLock = false;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let autoBackupTimer: ReturnType<typeof setTimeout> | null = null;
let knownIncomingFriendDids: Set<string> | null = null;

function mergeListeningStats(local: ListeningStats, remote: Partial<ListeningStats> | null | undefined): ListeningStats {
  if (!remote) return local;

  const artistsCount: Record<string, number> = { ...(local.artists_count || {}) };
  if (remote.artists_count) {
    for (const [k, v] of Object.entries(remote.artists_count)) {
      artistsCount[k] = Math.max(artistsCount[k] || 0, Number(v || 0));
    }
  }
  for (const ta of remote.top_artists || []) {
    if (ta.artist) artistsCount[ta.artist] = Math.max(artistsCount[ta.artist] || 0, Number(ta.count || 0));
  }

  const songsCount: Record<string, number> = { ...(local.songs_count || {}) };
  if (remote.songs_count) {
    for (const [k, v] of Object.entries(remote.songs_count)) {
      songsCount[k] = Math.max(songsCount[k] || 0, Number(v || 0));
    }
  }
  for (const ts of remote.top_songs || []) {
    if (ts.query) songsCount[ts.query] = Math.max(songsCount[ts.query] || 0, Number(ts.count || 0));
  }

  const hourly: Record<string, number> = { ...(local.hourly_activity || {}) };
  if (remote.hourly_activity) {
    for (const [hk, hv] of Object.entries(remote.hourly_activity)) {
      hourly[hk] = Math.max(hourly[hk] || 0, Number(hv || 0));
    }
  }

  const topArtists = Object.entries(artistsCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([artist, count]) => ({ artist, count }));

  const topSongs = Object.entries(songsCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([query, count]) => {
      const parsed = parseTrackDisplay(query);
      return { query, title: parsed.title, artist: parsed.artist, count };
    });

  const mergedSecs = Math.max(local.total_seconds || 0, Number(remote.total_seconds || 0));
  const mergedMins = Math.max(local.total_minutes || 0, Number(remote.total_minutes || 0), Math.floor(mergedSecs / 60));
  const mergedSongsPlayed = Math.max(local.songs_played || 0, Number(remote.songs_played || 0));

  const yearlySummary = {
    ...(local.yearly_summary || {}),
    ...(remote.yearly_summary || {}),
  };

  return {
    total_seconds: mergedSecs,
    total_minutes: mergedMins,
    songs_played: mergedSongsPlayed,
    favorite_artist: topArtists[0]?.artist || remote.favorite_artist || local.favorite_artist || 'Brak',
    unique_artists_count: Math.max(Object.keys(artistsCount).length, Number(remote.unique_artists_count || 0)),
    top_artists: topArtists.length > 0 ? topArtists : remote.top_artists || local.top_artists || [],
    top_songs: topSongs.length > 0 ? topSongs : remote.top_songs || local.top_songs || [],
    artists_count: artistsCount,
    songs_count: songsCount,
    hourly_activity: hourly,
    yearly_summary: yearlySummary,
  };
}

function rebuildMixesAndSmartPlaylists(playlists: PlaylistItem[], history: string[], stats: ListeningStats): {
  dailyMixes: DailyMixItem[];
  smartPlaylists: SmartPlaylistItem[];
} {
  const favArtists = (stats.top_artists || [])
    .map((a) => a.artist)
    .filter((a) => a && a.toLowerCase() !== 'musixx');
  const fallbackArtists = ['Pop Hits', 'Rock Classics', 'Lofi Chill', 'Polski Rap'];
  const mixArtists = [...favArtists];
  for (const h of history) {
    if (mixArtists.length >= 4) break;
    const art = parseTrackDisplay(h).artist;
    if (art && art.toLowerCase() !== 'musixx' && !mixArtists.some((x) => x.toLowerCase() === art.toLowerCase())) {
      mixArtists.push(art);
    }
  }
  for (const fb of fallbackArtists) {
    if (mixArtists.length >= 4) break;
    if (!mixArtists.some((x) => x.toLowerCase() === fb.toLowerCase())) mixArtists.push(fb);
  }

  const dailyMixes: DailyMixItem[] = mixArtists.slice(0, 4).map((artist) => ({
    artist,
    title: `Daily Mix: ${artist}`,
    subtitle: `Wyselekcjonowane pod ${artist}`,
    cover_query: artist,
  }));

  const songsCount = stats.songs_count || {};
  const recentTailSet = new Set(history.slice(0, 10).map((x) => x.toLowerCase()));
  const pool = new Map<string, { query: string; plays: number; histPos: number; inPlaylist: boolean }>();

  const ensureCand = (rawQ: string) => {
    const clean = (rawQ || '').trim();
    if (!clean || !clean.includes(' - ')) return null;
    const key = clean.toLowerCase();
    let rec = pool.get(key);
    if (!rec) {
      rec = { query: clean, plays: Number(songsCount[clean] || 0), histPos: -1, inPlaylist: false };
      pool.set(key, rec);
    }
    return rec;
  };

  for (const [q, cnt] of Object.entries(songsCount)) {
    const c = ensureCand(q);
    if (c) c.plays = Math.max(c.plays, Number(cnt || 0));
  }
  history.forEach((hq, idx) => {
    const c = ensureCand(hq);
    if (c) {
      if (c.histPos === -1) c.histPos = idx;
      if (c.plays === 0) c.plays = 1;
    }
  });
  for (const pl of playlists) {
    for (const s of pl.songs || []) {
      const c = ensureCand(getSongQueryStr(s));
      if (c) {
        c.inPlaylist = true;
        if (c.plays === 0) c.plays = 1;
      }
    }
  }

  const allCands = Array.from(pool.values());

  const forgottenTracks = allCands
    .filter((c) => !recentTailSet.has(c.query.toLowerCase()) && (c.plays >= 2 || c.inPlaylist || c.histPos >= 10))
    .sort((a, b) => b.plays * 10 + (b.inPlaylist ? 5 : 0) - (a.plays * 10 + (a.inPlaylist ? 5 : 0)))
    .slice(0, 18)
    .map((c) => c.query);

  const weeklyTracks = allCands
    .sort((a, b) => {
      const recA = a.histPos >= 0 ? Math.max(0, 20 - a.histPos) * 2 : 0;
      const recB = b.histPos >= 0 ? Math.max(0, 20 - b.histPos) * 2 : 0;
      return recB + Math.min(b.plays, 25) * 1.6 - (recA + Math.min(a.plays, 25) * 1.6);
    })
    .slice(0, 18)
    .map((c) => c.query);

  const nightKws = ['night', 'noc', 'chill', 'lofi', 'lo-fi', 'slow', 'moon', 'dream', 'midnight', 'rain', 'acoustic', 'sad', 'vibe', 'late'];
  const nightTracks = allCands
    .map((c) => {
      const kwBonus = nightKws.some((kw) => c.query.toLowerCase().includes(kw)) ? 24 : 0;
      return { q: c.query, score: kwBonus + Math.min(c.plays, 15) * 1.4 + (c.inPlaylist ? 4 : 0) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 18)
    .map((x) => x.q);

  const freshTracks = allCands
    .filter((c) => (c.histPos >= 0 && c.histPos < 20) || c.plays <= 4)
    .sort((a, b) => (a.histPos === -1 ? 99 : a.histPos) - (b.histPos === -1 ? 99 : b.histPos))
    .slice(0, 18)
    .map((c) => c.query);

  const favPl = playlists.find((p) => p.name.toLowerCase() === 'ulubione');
  const fallbackPool = (favPl?.songs || []).map(getSongQueryStr).filter(Boolean);
  const pickTracks = (list: string[], fallbackQuery: string) =>
    list.length > 0 ? list : fallbackPool.length > 0 ? fallbackPool.slice(0, 15) : [fallbackQuery];

  const topArtistSeed = favArtists[0] || 'Top Hits';
  const mkSub = (list: string[], desc: string) =>
    list.length > 0 ? `${list.length} utworów • ${desc}` : `Auto-miks • ${desc}`;

  const smartPlaylists: SmartPlaylistItem[] = [
    {
      id: 'forgotten_hits',
      title: 'Zapomniane hity',
      subtitle: mkSub(forgottenTracks, 'Dawno niegrane perełki'),
      badge: 'POWRÓT',
      queries: pickTracks(forgottenTracks, `${topArtistSeed} greatest hits`),
      colors: ['#E0315B', '#7928CA'],
    },
    {
      id: 'weekly_top',
      title: 'Najczęściej w tym tygodniu',
      subtitle: mkSub(weeklyTracks, 'Twoje hity ostatnich dni'),
      badge: 'TOP TYGODNIA',
      queries: pickTracks(weeklyTracks, history[0] || `${topArtistSeed} top`),
      colors: ['#F59E0B', '#E0315B'],
    },
    {
      id: 'night_vibe',
      title: 'Nocny Vibe',
      subtitle: mkSub(nightTracks, 'Wieczorne i nocne sesje'),
      badge: 'WIECZÓR',
      queries: pickTracks(nightTracks, 'Lofi Chill night vibe'),
      colors: ['#3B82F6', '#6366F1'],
    },
    {
      id: 'fresh_discoveries',
      title: 'Świeże odkrycia',
      subtitle: mkSub(freshTracks, 'Nowości z ostatnich 14 dni'),
      badge: '14 DNI',
      queries: pickTracks(freshTracks, 'Polski Rap nowości 2026'),
      colors: ['#10B981', '#06B6D4'],
    },
  ];

  return { dailyMixes, smartPlaylists };
}

export interface TrackMenuTarget {
  entry: SongEntry;
  cover?: string | null;
  playlistName?: string;
  playlistIndex?: number;
  isOfflineList?: boolean;
}

export const useMusiXXStore = create<MusiXXMobileState>((set, get) => {
  const scheduleAutoCloudBackup = (delayMs = 4000) => {
    if (!get().authSession?.access_token) return;
    if (autoBackupTimer) clearTimeout(autoBackupTimer);
    autoBackupTimer = setTimeout(() => {
      void get().backupToCloud(true);
    }, delayMs);
  };

  return {
    booted: false,
    activeTab: 'home',
    subStack: [],
    nowPlayingOpen: false,
    trackMenuTarget: null,

    settings: DEFAULT_SETTINGS,
    authSession: null,
    auth: { authenticated: false },
    relayConnected: false,
    syncingCloud: false,
    lastCloudSyncAt: null,
    authRedirectHint: null,

    currentQuery: '',
    currentTitle: '',
    currentArtist: '',
    currentAlbum: '',
    currentCover: null,
    isPlaying: false,
    isPaused: false,
    isLoadingTrack: false,
    positionSec: 0,
    durationSec: 0,
    shuffle: false,
    repeatMode: 'off',

    queue: [],
    queueIndex: -1,
    queueContextName: 'Kolejka',

    playlists: [{ name: 'Ulubione', count: 0, songs: [] }],
    history: [],
    stats: EMPTY_STATS,
    trash: [],
    offlineTracks: {},
    downloadingQueries: {},
    followedArtists: [],
    customCountdowns: [],

    lyrics: { found: false, synced: false },
    lyricsTranslated: false,
    lyricsTranslating: false,
    lyricsOffsetSec: 0,

    sleepTimerEndsAt: null,
    sleepTimerTrackEnd: false,
    recentSearches: [],

    dailyMixes: [],
    smartPlaylists: [],
    upcomingReleases: [],
    upcomingLoading: false,
    cloudUpcomingReleases: [],
    autoUpcomingReleases: [],
    autoplayEnabled: true,
    autoplayLoading: false,

    communityPlaylists: [],
    communityProfiles: [],
    communityLoading: false,
    friends: { friends: [], incoming: [], outgoing: [] },
    friendsPresence: {},
    jamSession: null,
    pendingJamInviteHostDid: null,
    incomingJamInvites: [],
    notifications: [],

    toast: null,
    saveSongModalQuery: null,
    createPlaylistOpen: false,
    importCloudModalOpen: false,
    sharePlaylistName: null,
    manualAuthModalOpen: false,
    shareCardOpen: false,
    addCountdownOpen: false,

    wrappedOpen: false,
    wrappedYear: null,
    wrappedRemoteProfile: null,

    showToast: (text, type = 'neutral') => {
      if (toastTimer) clearTimeout(toastTimer);
      set({ toast: { id: `${Date.now()}`, text, type } });
      toastTimer = setTimeout(() => {
        set({ toast: null });
      }, 3600);
    },

    setTab: (tab) => set({ activeTab: tab, subStack: [] }),

    pushScreen: (screen) =>
      set((s) => ({
        subStack: [...s.subStack, screen],
      })),

    popScreen: () => {
      const s = get();
      if (s.wrappedOpen) {
        set({ wrappedOpen: false });
        return true;
      }
      if (s.nowPlayingOpen) {
        set({ nowPlayingOpen: false });
        return true;
      }
      if (s.subStack.length > 0) {
        set({ subStack: s.subStack.slice(0, -1) });
        return true;
      }
      return false;
    },

    clearSubStack: () => set({ subStack: [] }),
    setNowPlayingOpen: (open) => set({ nowPlayingOpen: open }),

    bootApp: async () => {
      if (get().booted) return;
      const loaded = await loadPersistedData();
      const { dailyMixes, smartPlaylists } = rebuildMixesAndSmartPlaylists(
        loaded.playlists,
        loaded.history,
        loaded.stats,
      );

      let session = loaded.authSession;
      if (session?.access_token) {
        const refreshed = await verifyOrRefreshSession(session.access_token, session.refresh_token);
        if (refreshed) {
          session = refreshed;
          await saveAuthSession(refreshed);
        }
      }

      set({
        booted: true,
        settings: loaded.settings,
        authSession: session,
        auth: session
          ? {
              authenticated: true,
              user_id: session.user_id,
              discord_id: session.discord_id,
              username: session.username,
              avatar_url: session.avatar_url,
              is_dev: session.is_dev,
            }
          : { authenticated: false },
        playlists: loaded.playlists,
        history: loaded.history,
        stats: loaded.stats,
        trash: loaded.trash,
        offlineTracks: loaded.offlineTracks,
        followedArtists: loaded.followedArtists,
        customCountdowns: loaded.customCountdowns,
        dailyMixes,
        smartPlaylists,
      });

      await mobileAudio.init();
      if (loaded.settings.notifications_enabled !== false) {
        void initMobileNotifications(true);
      }
      mobileAudio.setStatusListener((st) => {
        const state = get();
        const nowMs = Date.now();

        if (st.error) {
          state.showToast(`Błąd audio: ${st.error}`, 'error');
        }

        if (st.playing && state.currentQuery) {
          if (lastStatCommitMs === 0) lastStatCommitMs = nowMs;
          const elapsed = (nowMs - lastStatCommitMs) / 1000;
          if (elapsed >= 5) {
            lastStatCommitMs = nowMs;
            const curStats = { ...state.stats };
            const secGain = Math.min(15, Math.round(elapsed));
            curStats.total_seconds = (curStats.total_seconds || 0) + secGain;
            curStats.total_minutes = Math.floor(curStats.total_seconds / 60);
            const hrKey = String(new Date().getHours());
            curStats.hourly_activity = {
              ...(curStats.hourly_activity || {}),
              [hrKey]: (curStats.hourly_activity?.[hrKey] || 0) + secGain,
            };
            const yrKey = String(new Date().getFullYear());
            const curYr = curStats.yearly_summary?.[yrKey];
            const yrSecs = (curYr?.total_seconds || 0) + secGain;
            curStats.yearly_summary = {
              ...(curStats.yearly_summary || {}),
              [yrKey]: {
                ...(curYr || { year: Number(yrKey), songs_played: curStats.songs_played }),
                year: Number(yrKey),
                total_seconds: yrSecs,
                total_minutes: Math.floor(yrSecs / 60),
                total_hours: Number((Math.floor(yrSecs / 60) / 60).toFixed(1)),
                top_artists: curStats.top_artists.slice(0, 10),
                top_songs: curStats.top_songs.slice(0, 10),
                hourly_activity: curStats.hourly_activity,
              },
            };
            set({ stats: curStats });
            void saveStats(curStats);

            const curAuth = get().authSession;
            if (curAuth && nowMs - lastStatsCloudPushMs > 28000) {
              lastStatsCloudPushMs = nowMs;
              void cloudUpsertUserProfileStats(curAuth, curStats);
            }
          }
        } else {
          lastStatCommitMs = 0;
        }

        if (state.jamSession?.active && state.jamSession.is_host && nowMs - lastJamBroadcastMs >= 4000) {
          lastJamBroadcastMs = nowMs;
          jamRelay.broadcastJamPlayback({
            query: state.currentQuery,
            title: state.currentTitle,
            artist: state.currentArtist,
            position: st.currentTime,
            is_playing: st.playing,
            queue: state.queue.map(getSongQueryStr).filter(Boolean).slice(0, 50),
          });
        }

        set({
          positionSec: st.currentTime,
          durationSec: st.duration > 0 ? st.duration : state.durationSec,
          isPlaying: st.isLoaded ? st.playing || state.isPlaying : state.isPlaying,
          isPaused: st.isLoaded ? !st.playing : state.isPaused,
        });

        if (state.sleepTimerEndsAt && nowMs >= state.sleepTimerEndsAt) {
          mobileAudio.pause();
          set({
            isPaused: true,
            sleepTimerEndsAt: null,
            sleepTimerTrackEnd: false,
          });
          state.showToast('Wyłącznik czasowy zatrzymał odtwarzanie', 'accent');
          return;
        }

        if (st.didJustFinish) {
          if (state.sleepTimerTrackEnd) {
            mobileAudio.pause();
            set({
              isPaused: true,
              sleepTimerTrackEnd: false,
              sleepTimerEndsAt: null,
            });
            state.showToast('Zatrzymano po zakończeniu utworu', 'accent');
            return;
          }
          void get().nextTrack();
        }
      });

      jamRelay.configure({
        onConnectionChange: (connected) => {
          set({ relayConnected: connected });
          const cur = get();
          if (connected && cur.currentTitle && cur.isPlaying) {
            jamRelay.sendPresenceUpdate({
              query: cur.currentQuery,
              title: cur.currentTitle,
              artist: cur.currentArtist,
              is_playing: !cur.isPaused,
            });
          }
        },
        onPresenceSync: (users) => {
          const myDid = get().auth.discord_id;
          const map: Record<string, FriendItem['now_playing']> = {};
          for (const u of users) {
            if (u.discord_id && u.discord_id !== myDid) {
              map[u.discord_id] = u.now_playing;
            }
          }
          set({ friendsPresence: map });
        },
        onIncomingInvite: (inv) => {
          set((s) => {
            const filtered = s.incomingJamInvites.filter((i) => i.requester_did !== inv.requester_did);
            return {
              incomingJamInvites: [...filtered, inv],
              notifications: [
                {
                  id: `jam_${inv.requester_did}_${Date.now()}`,
                  type: 'jam_request',
                  title: 'Zaproszenie do Jam',
                  message: `${inv.requester_name} chce słuchać z Tobą na żywo!`,
                  avatar: inv.avatar,
                  timestamp: Date.now(),
                },
                ...s.notifications,
              ].slice(0, 40),
            };
          });
          get().showToast(`${inv.requester_name} prosi o dołączenie do Jam!`, 'accent');
          const curSett = get().settings;
          if (curSett.notifications_enabled !== false && curSett.notify_social !== false) {
            void sendLocalNotification({
              title: 'Zaproszenie do Jam 🎧',
              body: `${inv.requester_name} zaprasza Cię do wspólnego słuchania na żywo!`,
              channelId: 'musixx_social',
            });
          }
        },
        onInviteSent: () => get().showToast('Wysłano prośbę o wspólne słuchanie (Jam)', 'accent'),
        onInviteAlreadyPending: () => get().showToast('Prośba o Jam już oczekuje na odpowiedź znajomego', 'neutral'),
        onJamAccepted: async (data) => {
          const expected = get().pendingJamInviteHostDid;
          if (expected && expected !== data.host_did) return;
          set({
            pendingJamInviteHostDid: null,
            jamSession: {
              active: true,
              jam_id: `jam_${data.host_did}`,
              is_host: false,
              host_did: data.host_did,
              members: data.members,
            },
          });
          get().showToast('Dołączono do wspólnego słuchania (Jam)!', 'accent');
          const pb = data.playback;
          if (pb?.query) {
            const age = pb.updated_at ? Math.max(0, Date.now() / 1000 - pb.updated_at) : 0;
            const targetPos = (pb.position || 0) + (pb.is_playing ? age : 0);
            jamSyncLock = true;
            try {
              const qList = Array.isArray(pb.queue) && pb.queue.length > 0 ? pb.queue : [pb.query];
              await get().playTrack(pb.query, qList, 'Wspólne słuchanie (Jam)');
              if (targetPos > 2) await mobileAudio.seekTo(targetPos);
              if (pb.is_playing === false) {
                mobileAudio.pause();
                set({ isPaused: true });
              }
            } finally {
              jamSyncLock = false;
            }
          }
        },
        onJamRejected: () => {
          set({ pendingJamInviteHostDid: null });
          get().showToast('Znajomy odrzucił prośbę o Jam', 'warning');
        },
        onJamStateSync: (data) => {
          set((s) =>
            s.jamSession
              ? {
                  jamSession: {
                    ...s.jamSession,
                    members: data.members,
                  },
                }
              : {},
          );
        },
        onJamSyncPlayback: async ({ host_did, playback }) => {
          const cur = get();
          if (!cur.jamSession?.active || cur.jamSession.is_host || cur.jamSession.host_did !== host_did) return;
          if (jamSyncLock) return;

          const targetQuery = (playback.query || '').trim();
          const age = playback.updated_at ? Math.max(0, Date.now() / 1000 - playback.updated_at) : 0;
          const desiredPos = (playback.position || 0) + (playback.is_playing ? age : 0);

          if (targetQuery && targetQuery.toLowerCase() !== cur.currentQuery.toLowerCase()) {
            jamSyncLock = true;
            try {
              const qList =
                Array.isArray(playback.queue) && playback.queue.length > 0 ? playback.queue : cur.queue;
              await get().playTrack(targetQuery, qList, 'Wspólne słuchanie (Jam)');
              if (desiredPos > 2) await mobileAudio.seekTo(desiredPos);
              if (playback.is_playing === false) {
                mobileAudio.pause();
                set({ isPaused: true });
              }
            } finally {
              jamSyncLock = false;
            }
            return;
          }

          if (playback.is_playing === false && !cur.isPaused) {
            mobileAudio.pause();
            set({ isPaused: true });
          } else if (playback.is_playing === true && cur.isPaused) {
            mobileAudio.play();
            set({ isPaused: false });
          }

          if (Math.abs(desiredPos - cur.positionSec) > 3.2 && desiredPos >= 0) {
            await mobileAudio.seekTo(desiredPos);
          }

          if (Array.isArray(playback.queue) && playback.queue.length > 0) {
            set({ queue: playback.queue });
          }
        },
        onJamQueueAdd: ({ query, sender_name }) => {
          const cur = get();
          if (!cur.jamSession?.is_host || !query) return;
          cur.addToQueue(query, false);
          cur.showToast(`${sender_name} dodał(a) do kolejki Jam: ${query}`, 'accent');
        },
        onJamEnded: (reason) => {
          set({ jamSession: null, pendingJamInviteHostDid: null });
          get().showToast(reason, 'warning');
        },
      });

      if (session?.discord_id) {
        jamRelay.connect(session);
        void get().refreshSocialData();
        void get()
          .restoreFromCloud(true)
          .finally(() => {
            void get().refreshUpcomingReleases(false);
          });
      } else {
        if (loaded.customCountdowns.length > 0) {
          set({
            upcomingReleases: mergeUpcomingReleasesList([], loaded.customCountdowns, []),
          });
        }
        void get().refreshUpcomingReleases(false);
      }
    },

    updateSettings: async (patch) => {
      const next = { ...get().settings, ...patch };
      set({ settings: next });
      if (typeof patch.volume === 'number') mobileAudio.setVolume(patch.volume);
      if (typeof patch.playback_rate === 'number') mobileAudio.setPlaybackRate(patch.playback_rate);
      await saveSettings(next);
      scheduleAutoCloudBackup(4000);
    },

    playTrack: async (entry, contextQueue, contextName) => {
      const parsed = parseTrackDisplay(entry);
      const query = parsed.query.trim();
      if (!query) return;

      const gen = ++playGeneration;
      const state = get();
      const nextQueue =
        contextQueue && contextQueue.length > 0
          ? [...contextQueue]
          : state.queue.length > 0
            ? [...state.queue]
            : [entry];
      let qIdx = nextQueue.findIndex((item) => getSongQueryStr(item).toLowerCase() === query.toLowerCase());
      if (qIdx === -1) {
        nextQueue.unshift(entry);
        qIdx = 0;
      }

      set({
        currentQuery: query,
        currentTitle: parsed.title,
        currentArtist: parsed.artist,
        currentAlbum: '',
        currentCover: parsed.cover || null,
        isLoadingTrack: true,
        isPlaying: true,
        isPaused: false,
        positionSec: 0,
        durationSec: parsed.duration || 0,
        queue: nextQueue,
        queueIndex: qIdx,
        queueContextName: contextName || state.queueContextName || 'Kolejka',
        lyrics: { found: false, synced: false, loading: true, query },
        lyricsTranslated: false,
        lyricsOffsetSec: 0,
      });

      // Local history + stats update
      const newHistory = [query, ...state.history.filter((h) => h.toLowerCase() !== query.toLowerCase())].slice(0, 200);
      const nextStats: ListeningStats = {
        ...state.stats,
        artists_count: { ...(state.stats.artists_count || {}) },
        songs_count: { ...(state.stats.songs_count || {}) },
      };
      nextStats.songs_played = (nextStats.songs_played || 0) + 1;

      if (parsed.artist && parsed.artist.toLowerCase() !== 'musixx') {
        nextStats.artists_count![parsed.artist] = (nextStats.artists_count![parsed.artist] || 0) + 1;
      }
      nextStats.songs_count![query] = (nextStats.songs_count![query] || 0) + 1;

      const topArtists = Object.entries(nextStats.artists_count!)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 25)
        .map(([artist, count]) => ({ artist, count }));

      const topSongs = Object.entries(nextStats.songs_count!)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([q, count]) => {
          const dp = parseTrackDisplay(q);
          return { query: q, title: dp.title, artist: dp.artist, count };
        });

      nextStats.top_artists = topArtists;
      nextStats.top_songs = topSongs;
      nextStats.unique_artists_count = Object.keys(nextStats.artists_count!).length;
      if (topArtists[0]) nextStats.favorite_artist = topArtists[0].artist;

      const yrKey = String(new Date().getFullYear());
      const curYr = nextStats.yearly_summary?.[yrKey];
      nextStats.yearly_summary = {
        ...(nextStats.yearly_summary || {}),
        [yrKey]: {
          ...(curYr || { year: Number(yrKey), total_seconds: nextStats.total_seconds, total_minutes: nextStats.total_minutes }),
          year: Number(yrKey),
          songs_played: (curYr?.songs_played || 0) + 1,
          top_artists: topArtists.slice(0, 10),
          top_songs: topSongs.slice(0, 10),
          hourly_activity: nextStats.hourly_activity,
        },
      };

      const { dailyMixes, smartPlaylists } = rebuildMixesAndSmartPlaylists(state.playlists, newHistory, nextStats);
      set({ history: newHistory, stats: nextStats, dailyMixes, smartPlaylists });
      void saveHistory(newHistory);
      void saveStats(nextStats);
      scheduleAutoCloudBackup(6000);

      if (!parsed.cover) {
        void fetchSongCover(query).then((cov) => {
          if (gen === playGeneration && cov) set({ currentCover: cov });
        });
      }
      void fetchLyricsForTrack(query, parsed.artist, parsed.title, parsed.duration).then((lyr) => {
        if (gen === playGeneration) set({ lyrics: lyr });
      });

      try {
        const offlineRec = state.offlineTracks[query.toLowerCase()];
        let audioUri = offlineRec?.fileUri;
        let headers: Record<string, string> | undefined;
        let fileExt: 'mp4' | 'm4a' | 'm3u8' | undefined;
        let dur = offlineRec?.duration || parsed.duration || 0;
        let artwork = offlineRec?.coverUrl || parsed.cover || undefined;

        if (!audioUri) {
          const videoIdHint =
            typeof entry !== 'string' && 'videoId' in entry
              ? String((entry as { videoId?: string }).videoId || '')
              : undefined;
          const resolved = await resolveYouTubeAudioStream(query, videoIdHint || undefined);
          if (gen !== playGeneration) return;
          audioUri = resolved.streamUrl;
          headers = resolved.headers;
          fileExt = resolved.fileExt;
          dur = dur || resolved.duration;
          artwork = artwork || resolved.coverUrl;
        }

        if (gen !== playGeneration) return;
        const curSett = get().settings;
        const playMeta = {
          query,
          title: parsed.title,
          artist: parsed.artist,
          albumTitle: contextName || 'MusiXX',
          artworkUrl: get().currentCover || artwork,
        };
        try {
          await mobileAudio.loadAndPlay(audioUri, playMeta, {
            headers,
            fileExt,
            volume: curSett.volume,
            playbackRate: curSett.playback_rate,
          });
        } catch (firstPlayErr) {
          // If HLS or primary remote stream fails on device player, retry once using single-file MP4
          if (!offlineRec?.fileUri && fileExt === 'm3u8' && gen === playGeneration) {
            const videoIdHint =
              typeof entry !== 'string' && 'videoId' in entry
                ? String((entry as { videoId?: string }).videoId || '')
                : undefined;
            const fb = await resolveYouTubeAudioStream(query, videoIdHint || undefined, {
              requireSingleFile: true,
            });
            if (gen !== playGeneration) return;
            dur = dur || fb.duration;
            artwork = artwork || fb.coverUrl;
            await mobileAudio.loadAndPlay(fb.streamUrl, playMeta, {
              headers: fb.headers,
              fileExt: fb.fileExt,
              volume: curSett.volume,
              playbackRate: curSett.playback_rate,
            });
          } else {
            throw firstPlayErr;
          }
        }

        if (gen !== playGeneration) return;
        set({
          isLoadingTrack: false,
          durationSec: dur,
          currentCover: get().currentCover || artwork || null,
        });

        jamRelay.sendPresenceUpdate({
          query,
          title: parsed.title,
          artist: parsed.artist,
          is_playing: true,
        });

        const curAuth = get().authSession;
        if (curAuth && Date.now() - lastPresencePushMs > 18000) {
          lastPresencePushMs = Date.now();
          void cloudUpdateNowPlaying(curAuth, query, parsed.title, parsed.artist, true);
        }

        const curJam = get().jamSession;
        if (curJam?.active && curJam.is_host) {
          jamRelay.broadcastJamPlayback({
            query,
            title: parsed.title,
            artist: parsed.artist,
            position: 0,
            is_playing: true,
            queue: nextQueue.map(getSongQueryStr).filter(Boolean).slice(0, 50),
          });
        }

        const latest = get();
        if (
          latest.autoplayEnabled &&
          latest.repeatMode === 'off' &&
          latest.queueIndex >= latest.queue.length - 1 &&
          !(latest.jamSession?.active && !latest.jamSession.is_host)
        ) {
          setTimeout(() => {
            if (gen === playGeneration) {
              void get().fillAutoplayQueue(false);
            }
          }, 700);
        }
      } catch (err) {
        if (gen !== playGeneration) return;
        set({ isLoadingTrack: false, isPlaying: false });
        get().showToast(err instanceof Error ? err.message : 'Błąd ładowania utworu', 'error');
      }
    },

    playPlaylist: async (playlistName, shuffleStart = false) => {
      const pl = get().playlists.find((p) => p.name === playlistName);
      if (!pl || pl.songs.length === 0) {
        get().showToast('Ta playlista jest pusta.', 'warning');
        return;
      }
      const list = [...pl.songs];
      if (shuffleStart) {
        for (let i = list.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [list[i], list[j]] = [list[j], list[i]];
        }
        set({ shuffle: true });
      }
      await get().playTrack(list[0], list, pl.name);
    },

    togglePlayPause: async () => {
      const s = get();
      if (!s.currentQuery) return;
      const nextPaused = !s.isPaused;
      if (nextPaused) mobileAudio.pause();
      else mobileAudio.play();
      set({ isPaused: nextPaused, isPlaying: true });

      jamRelay.sendPresenceUpdate({
        query: s.currentQuery,
        title: s.currentTitle,
        artist: s.currentArtist,
        is_playing: !nextPaused,
      });
      if (s.jamSession?.active && s.jamSession.is_host) {
        jamRelay.broadcastJamPlayback({
          query: s.currentQuery,
          title: s.currentTitle,
          artist: s.currentArtist,
          position: mobileAudio.getCurrentTime(),
          is_playing: !nextPaused,
          queue: s.queue.map(getSongQueryStr).filter(Boolean).slice(0, 50),
        });
      }
    },

    nextTrack: async () => {
      const s = get();
      if (s.repeatMode === 'one' && s.currentQuery) {
        await mobileAudio.seekTo(0);
        mobileAudio.play();
        set({ isPaused: false });
        return;
      }
      if (s.queue.length === 0) return;

      let nextIdx = s.queueIndex + 1;
      if (s.shuffle && s.queue.length > 1) {
        let rand = Math.floor(Math.random() * s.queue.length);
        if (rand === s.queueIndex) rand = (rand + 1) % s.queue.length;
        nextIdx = rand;
      }

      if (nextIdx < s.queue.length) {
        await s.playTrack(s.queue[nextIdx], s.queue, s.queueContextName);
        return;
      }
      if (s.repeatMode === 'all') {
        await s.playTrack(s.queue[0], s.queue, s.queueContextName);
        return;
      }

      if (s.autoplayEnabled && s.currentQuery) {
        set({ autoplayLoading: true });
        try {
          const radioQueries = await fetchRadioRecommendations(s.currentQuery, 6, {
            seedArtist: s.currentArtist,
            excludeQueries: [...s.queue.map(getSongQueryStr), ...s.history.slice(0, 15)],
          });
          if (radioQueries.length > 0) {
            const combined = [...s.queue, ...radioQueries];
            set({ autoplayLoading: false });
            await s.playTrack(radioQueries[0], combined, 'Autoplay ∞');
            return;
          }
        } finally {
          set({ autoplayLoading: false });
        }
      }

      set({ isPaused: true, isPlaying: false });
    },

    prevTrack: async () => {
      const s = get();
      if (s.positionSec > 4) {
        await mobileAudio.seekTo(0);
        return;
      }
      if (s.queue.length === 0) return;
      const prevIdx = s.queueIndex > 0 ? s.queueIndex - 1 : s.queue.length - 1;
      await s.playTrack(s.queue[prevIdx], s.queue, s.queueContextName);
    },

    seekTo: async (sec) => {
      await mobileAudio.seekTo(sec);
      set({ positionSec: sec });
      const s = get();
      if (s.jamSession?.active && s.jamSession.is_host) {
        jamRelay.broadcastJamPlayback({
          query: s.currentQuery,
          title: s.currentTitle,
          artist: s.currentArtist,
          position: sec,
          is_playing: !s.isPaused,
          queue: s.queue.map(getSongQueryStr).filter(Boolean).slice(0, 50),
        });
      }
    },

    toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
    cycleRepeatMode: () =>
      set((s) => ({
        repeatMode: s.repeatMode === 'off' ? 'all' : s.repeatMode === 'all' ? 'one' : 'off',
      })),
    toggleAutoplay: () => {
      const next = !get().autoplayEnabled;
      set({ autoplayEnabled: next });
      get().showToast(next ? 'Autoplay ∞ włączony' : 'Autoplay ∞ wyłączony', next ? 'accent' : 'neutral');
      if (next && get().queueIndex >= get().queue.length - 1 && get().currentQuery) {
        void get().fillAutoplayQueue(true);
      }
    },
    fillAutoplayQueue: async (force = false) => {
      const s = get();
      if (!s.currentQuery || (!s.autoplayEnabled && !force) || s.autoplayLoading) return 0;
      if (s.jamSession?.active && !s.jamSession.is_host) return 0;

      set({ autoplayLoading: true });
      try {
        const recs = await fetchRadioRecommendations(s.currentQuery, 6, {
          seedArtist: s.currentArtist,
          excludeQueries: [...s.queue.map(getSongQueryStr), ...s.history.slice(0, 15)],
        });
        if (recs.length === 0) return 0;
        const cur = get();
        const existing = new Set(cur.queue.map((q) => getSongQueryStr(q).toLowerCase()));
        const fresh = recs.filter((r) => !existing.has(r.toLowerCase()));
        if (fresh.length === 0) return 0;
        set({ queue: [...cur.queue, ...fresh] });
        return fresh.length;
      } finally {
        set({ autoplayLoading: false });
      }
    },

    addToQueue: (entry, playNext = false) => {
      const s = get();
      const qStr = getSongQueryStr(entry);
      if (!qStr) return;

      if (s.jamSession?.active && !s.jamSession.is_host) {
        jamRelay.sendJamQueueAdd(qStr);
        s.showToast('Wysłano propozycję utworu do kolejki Jam!', 'accent');
        return;
      }

      const nextQ = [...s.queue];
      if (playNext && s.queueIndex >= 0) {
        nextQ.splice(s.queueIndex + 1, 0, entry);
        s.showToast('Dodano jako następny w kolejce', 'accent');
      } else {
        nextQ.push(entry);
        s.showToast('Dodano do kolejki', 'neutral');
      }
      set({ queue: nextQ });
    },

    removeFromQueue: (index) =>
      set((s) => {
        const nextQ = s.queue.filter((_, idx) => idx !== index);
        let nextIdx = s.queueIndex;
        if (index < nextIdx) nextIdx = Math.max(0, nextIdx - 1);
        else if (nextIdx >= nextQ.length) nextIdx = nextQ.length - 1;
        return { queue: nextQ, queueIndex: nextIdx };
      }),

    clearQueue: () =>
      set((s) => ({
        queue: s.currentQuery ? [s.currentQuery] : [],
        queueIndex: s.currentQuery ? 0 : -1,
      })),

    adjustLyricsOffset: (deltaSec) =>
      set((s) => ({
        lyricsOffsetSec: Number(Math.max(-15, Math.min(15, (s.lyricsOffsetSec || 0) + deltaSec)).toFixed(2)),
      })),

    resetLyricsOffset: () => set({ lyricsOffsetSec: 0 }),

    setSleepTimer: (mode) => {
      if (mode === null) {
        set({ sleepTimerEndsAt: null, sleepTimerTrackEnd: false });
        get().showToast('Wyłącznik czasowy wyłączony', 'neutral');
      } else if (mode === 'track_end') {
        set({ sleepTimerEndsAt: null, sleepTimerTrackEnd: true });
        get().showToast('Zatrzyma się po tym utworze', 'accent');
      } else {
        const mins = Math.max(1, mode);
        set({ sleepTimerEndsAt: Date.now() + mins * 60_000, sleepTimerTrackEnd: false });
        get().showToast(`Wyłącznik czasowy: za ${mins} min`, 'accent');
      }
    },

    addRecentSearch: (q) =>
      set((s) => {
        const clean = q.trim();
        if (!clean) return s;
        return {
          recentSearches: [clean, ...s.recentSearches.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 12),
        };
      }),

    clearRecentSearches: () => set({ recentSearches: [] }),

    toggleLyricsTranslation: async () => {
      const s = get();
      if (!s.lyrics.found) return;
      if (s.lyricsTranslated) {
        set({ lyricsTranslated: false });
        return;
      }
      if (s.lyrics.translations && s.lyrics.translations.length > 0) {
        set({ lyricsTranslated: true });
        return;
      }
      set({ lyricsTranslating: true });
      const srcLines =
        s.lyrics.lines && s.lyrics.lines.length > 0
          ? s.lyrics.lines.map((l) => l.text)
          : (s.lyrics.plain || '').split(/\r?\n/).filter(Boolean);
      const translations = await translateTextsToPolish(srcLines.slice(0, 80));
      set((cur) => ({
        lyricsTranslating: false,
        lyricsTranslated: translations.length > 0,
        lyrics: { ...cur.lyrics, translations },
      }));
    },

    createPlaylist: async (name) => {
      const clean = name.trim();
      if (!clean) return false;
      if (get().playlists.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
        get().showToast('Playlista o tej nazwie już istnieje.', 'warning');
        return false;
      }
      const next = [...get().playlists, { name: clean, count: 0, songs: [] }];
      set({ playlists: next });
      await savePlaylists(next);
      scheduleAutoCloudBackup(2500);
      get().showToast(`Utworzono playlistę „${clean}”`, 'accent');
      return true;
    },

    renamePlaylist: async (oldName, newName) => {
      const clean = newName.trim();
      if (!clean || oldName.toLowerCase() === 'ulubione') return false;
      const next = get().playlists.map((p) => (p.name === oldName ? { ...p, name: clean } : p));
      set({ playlists: next });
      await savePlaylists(next);
      scheduleAutoCloudBackup(2500);
      return true;
    },

    deletePlaylist: async (name) => {
      if (name.toLowerCase() === 'ulubione') {
        get().showToast('Playlisty Ulubione nie można usunąć.', 'warning');
        return;
      }
      const pl = get().playlists.find((p) => p.name === name);
      if (!pl) return;
      const nextPlaylists = get().playlists.filter((p) => p.name !== name);
      const trashItem: TrashItem = {
        id: `pl_${Date.now()}`,
        type: 'playlist',
        name: pl.name,
        songs: pl.songs,
        deleted_at: Date.now(),
      };
      const nextTrash = [trashItem, ...get().trash].slice(0, 100);
      set({ playlists: nextPlaylists, trash: nextTrash });
      await Promise.all([savePlaylists(nextPlaylists), saveTrash(nextTrash)]);
      scheduleAutoCloudBackup(2500);
      get().showToast(`Przeniesiono „${name}” do kosza`, 'neutral');
    },

    addTrackToPlaylist: async (playlistName, entry) => {
      const qStr = getSongQueryStr(entry);
      if (!qStr) return;
      const next = get().playlists.map((p) => {
        if (p.name !== playlistName) return p;
        const dup = p.songs.some((x) => getSongQueryStr(x).toLowerCase() === qStr.toLowerCase());
        if (dup) return p;
        const songs = [...p.songs, entry];
        return { ...p, songs, count: songs.length };
      });
      set({ playlists: next });
      await savePlaylists(next);
      scheduleAutoCloudBackup(2500);
      get().showToast(`Dodano do „${playlistName}”`, 'accent');
    },

    removeTrackFromPlaylist: async (playlistName, index) => {
      const targetPl = get().playlists.find((p) => p.name === playlistName);
      if (!targetPl) return;
      const removed = targetPl.songs[index];
      const next = get().playlists.map((p) => {
        if (p.name !== playlistName) return p;
        const songs = p.songs.filter((_, i) => i !== index);
        return { ...p, songs, count: songs.length };
      });
      const trashItem: TrashItem | null = removed
        ? { id: `tr_${Date.now()}`, type: 'song', song: removed, playlist: playlistName, deleted_at: Date.now() }
        : null;
      const nextTrash = trashItem ? [trashItem, ...get().trash].slice(0, 100) : get().trash;
      set({ playlists: next, trash: nextTrash });
      await Promise.all([savePlaylists(next), saveTrash(nextTrash)]);
      scheduleAutoCloudBackup(2500);
    },

    toggleFavorite: async (entry) => {
      const qStr = getSongQueryStr(entry);
      if (!qStr) return false;
      let liked = false;
      const next = get().playlists.map((p) => {
        if (p.name.toLowerCase() !== 'ulubione') return p;
        const has = p.songs.some((x) => getSongQueryStr(x).toLowerCase() === qStr.toLowerCase());
        let songs: SongEntry[];
        if (has) {
          songs = p.songs.filter((x) => getSongQueryStr(x).toLowerCase() !== qStr.toLowerCase());
          liked = false;
        } else {
          songs = [entry, ...p.songs];
          liked = true;
        }
        return { ...p, songs, count: songs.length };
      });
      set({ playlists: next });
      await savePlaylists(next);
      scheduleAutoCloudBackup(2500);
      get().showToast(liked ? 'Dodano do Ulubionych' : 'Usunięto z Ulubionych', liked ? 'accent' : 'neutral');
      return liked;
    },

    restoreFromTrash: async (id) => {
      const item = get().trash.find((t) => t.id === id);
      if (!item) return;
      const nextTrash = get().trash.filter((t) => t.id !== id);
      let nextPlaylists = [...get().playlists];

      if (item.type === 'playlist' && item.name) {
        if (!nextPlaylists.some((p) => p.name === item.name)) {
          const songs = item.songs || [];
          nextPlaylists.push({ name: item.name, songs, count: songs.length });
        }
      } else if (item.type === 'song' && item.song) {
        const targetName = item.playlist || 'Ulubione';
        nextPlaylists = nextPlaylists.map((p) => {
          if (p.name !== targetName) return p;
          const songs = [...p.songs, item.song!];
          return { ...p, songs, count: songs.length };
        });
      }

      set({ playlists: nextPlaylists, trash: nextTrash });
      await Promise.all([savePlaylists(nextPlaylists), saveTrash(nextTrash)]);
      scheduleAutoCloudBackup(2500);
      get().showToast('Przywrócono z kosza', 'accent');
    },

    emptyTrash: async () => {
      set({ trash: [] });
      await saveTrash([]);
      get().showToast('Opróżniono kosz', 'neutral');
    },

    downloadOffline: async (entry) => {
      const p = parseTrackDisplay(entry);
      const key = p.query.toLowerCase();
      if (!p.query || get().downloadingQueries[key]) return;

      set((s) => ({ downloadingQueries: { ...s.downloadingQueries, [key]: true } }));
      try {
        const rec = await downloadTrackOffline(p.query, {
          title: p.title,
          artist: p.artist,
          coverUrl: p.cover,
          duration: p.duration,
        });
        const next = { ...get().offlineTracks, [key]: rec };
        set((s) => {
          const dq = { ...s.downloadingQueries };
          delete dq[key];
          return { offlineTracks: next, downloadingQueries: dq };
        });
        await saveOfflineIndex(next);
        get().showToast(`Pobrano offline: ${p.title}`, 'accent');
      } catch (err) {
        set((s) => {
          const dq = { ...s.downloadingQueries };
          delete dq[key];
          return { downloadingQueries: dq };
        });
        get().showToast(err instanceof Error ? err.message : 'Błąd pobierania offline', 'error');
      }
    },

    downloadPlaylistOffline: async (playlistName) => {
      const pl = get().playlists.find((p) => p.name === playlistName);
      if (!pl || pl.songs.length === 0) return;
      get().showToast(`Pobieranie „${playlistName}”...`, 'accent');
      let downloadedCount = 0;
      for (const song of pl.songs) {
        const qKey = getSongQueryStr(song).toLowerCase();
        if (!get().offlineTracks[qKey]) {
          await get().downloadOffline(song);
          if (get().offlineTracks[qKey]) downloadedCount += 1;
        }
      }
      get().showToast(`Gotowe offline: „${playlistName}”`, 'accent');
      if (downloadedCount > 0 && get().settings.notifications_enabled !== false) {
        void sendLocalNotification({
          title: 'Pobrano playlistę Offline',
          body: `„${playlistName}” (${downloadedCount} nowych utw.) jest gotowa bez internetu.`,
          channelId: 'musixx_downloads',
        });
      }
    },

    removeOffline: async (query) => {
      const key = query.toLowerCase();
      const rec = get().offlineTracks[key];
      await deleteOfflineTrackFile(rec);
      const next = { ...get().offlineTracks };
      delete next[key];
      set({ offlineTracks: next });
      await saveOfflineIndex(next);
      get().showToast('Usunięto plik offline', 'neutral');
    },

    clearOfflineCache: async () => {
      await clearAllOfflineFiles(get().offlineTracks);
      set({ offlineTracks: {} });
      get().showToast('Wyczyszczono pliki offline', 'neutral');
    },

    toggleFollowArtist: async (artist) => {
      const clean = artist.trim();
      if (!clean) return;
      const cur = get().followedArtists;
      const exists = cur.some((a) => a.toLowerCase() === clean.toLowerCase());
      const next = exists ? cur.filter((a) => a.toLowerCase() !== clean.toLowerCase()) : [...cur, clean];
      set({ followedArtists: next });
      await saveFollowedArtists(next);
      scheduleAutoCloudBackup(3000);
      get().showToast(exists ? `Przestano obserwować ${clean}` : `Obserwujesz ${clean}`, 'accent');
      if (!exists) {
        void get().refreshUpcomingReleases(false);
      }
    },

    addCustomCountdown: async (artist, title, dateStr, recordType = 'album') => {
      const cleanDate = dateStr.trim();
      const isoInput = /^\d{4}-\d{2}-\d{2}$/.test(cleanDate) ? `${cleanDate}T00:00:00` : cleanDate;
      const ts = Math.floor(new Date(isoInput).getTime() / 1000);
      if (!artist.trim() || !title.trim() || Number.isNaN(ts)) {
        get().showToast('Podaj artystę, tytuł i datę RRRR-MM-DD', 'warning');
        return;
      }
      const item: UpcomingReleaseItem = {
        release_id: `custom_${Date.now()}`,
        artist: artist.trim(),
        title: title.trim(),
        release_date: cleanDate.slice(0, 10),
        release_ts: ts,
        record_type: recordType,
        source: 'custom',
        is_custom: true,
        query: `${artist.trim()} - ${title.trim()}`,
      };
      const nextCustom = [item, ...get().customCountdowns].slice(0, 40);
      set((s) => ({
        customCountdowns: nextCustom,
        upcomingReleases: mergeUpcomingReleasesList(
          s.autoUpcomingReleases,
          nextCustom,
          s.cloudUpcomingReleases,
        ),
      }));
      await saveCustomCountdowns(nextCustom);
      scheduleAutoCloudBackup(2500);
      get().showToast(`Dodano odliczanie: ${artist} — ${title}`, 'accent');
    },

    removeCustomCountdown: async (releaseId) => {
      const nextCustom = get().customCountdowns.filter((c) => c.release_id !== releaseId);
      set((s) => ({
        customCountdowns: nextCustom,
        upcomingReleases: mergeUpcomingReleasesList(
          s.autoUpcomingReleases,
          nextCustom,
          s.cloudUpcomingReleases,
        ),
      }));
      await saveCustomCountdowns(nextCustom);
      scheduleAutoCloudBackup(2500);
      get().showToast('Usunięto własne odliczanie', 'neutral');
    },

    refreshUpcomingReleases: async (manual = false) => {
      if (get().upcomingLoading) return;
      set({ upcomingLoading: true });
      try {
        const s = get();
        const cloudItems = await cloudFetchUpcomingReleases(s.authSession);
        const seedArtists = collectMonitoredArtists(
          s.followedArtists,
          s.stats,
          s.playlists,
          s.history,
        );

        // Natychmiast pokaż chmurę + własne odliczania zanim skończy skan iTunes/Deezer
        set((cur) => ({
          cloudUpcomingReleases: cloudItems,
          upcomingReleases: mergeUpcomingReleasesList(
            cur.autoUpcomingReleases,
            cur.customCountdowns,
            cloudItems,
          ),
        }));

        let discovered: UpcomingReleaseItem[] = [];
        if (seedArtists.length > 0) {
          discovered = await fetchUpcomingReleasesForArtists(seedArtists);
        }

        const latest = get();
        const combined = mergeUpcomingReleasesList(
          discovered,
          latest.customCountdowns,
          cloudItems,
        );
        set({
          autoUpcomingReleases: discovered,
          cloudUpcomingReleases: cloudItems,
          upcomingReleases: combined,
        });
        const settNow = get().settings;
        if (settNow.notifications_enabled !== false && settNow.notify_releases !== false) {
          void syncReleaseNotifications(combined);
        }
        if (manual) {
          get().showToast(
            combined.length > 0
              ? `Odświeżono premiery (${combined.length})`
              : 'Brak nowych zapowiedzi dla obserwowanych artystów',
            combined.length > 0 ? 'accent' : 'neutral',
          );
        }
      } finally {
        set({ upcomingLoading: false });
      }
    },

    loginDiscord: async () => {
      const res = await loginWithDiscordOAuth();
      if (!res.ok || !res.session) {
        set({ authRedirectHint: res.redirectUri || null });
        get().showToast(res.error || 'Logowanie nie powiodło się', 'error');
        return;
      }
      const sess = res.session;
      await saveAuthSession(sess);
      set({
        authSession: sess,
        auth: {
          authenticated: true,
          user_id: sess.user_id,
          discord_id: sess.discord_id,
          username: sess.username,
          avatar_url: sess.avatar_url,
          is_dev: sess.is_dev,
        },
        manualAuthModalOpen: false,
      });
      jamRelay.connect(sess);
      get().showToast(`Zalogowano jako ${sess.username}! Pobieram backup z PC...`, 'accent');
      await Promise.all([get().restoreFromCloud(false), get().refreshSocialData()]);
    },

    loginDiscordManual: async (urlOrToken) => {
      const res = await loginWithManualCallbackOrToken(urlOrToken);
      if (!res.ok || !res.session) {
        get().showToast(res.error || 'Nieprawidłowy token / link', 'error');
        return false;
      }
      const sess = res.session;
      await saveAuthSession(sess);
      set({
        authSession: sess,
        auth: {
          authenticated: true,
          user_id: sess.user_id,
          discord_id: sess.discord_id,
          username: sess.username,
          avatar_url: sess.avatar_url,
          is_dev: sess.is_dev,
        },
        manualAuthModalOpen: false,
      });
      jamRelay.connect(sess);
      get().showToast(`Połączono konto ${sess.username}!`, 'accent');
      await Promise.all([get().restoreFromCloud(false), get().refreshSocialData()]);
      return true;
    },

    logoutDiscord: async () => {
      jamRelay.leaveJam();
      jamRelay.disconnect();
      await saveAuthSession(null);
      set({
        authSession: null,
        auth: { authenticated: false },
        jamSession: null,
        friends: { friends: [], incoming: [], outgoing: [] },
        communityPlaylists: [],
        communityProfiles: [],
      });
      get().showToast('Wylogowano z konta Discord', 'neutral');
    },

    refreshSocialData: async () => {
      const sess = get().authSession;
      if (!sess) return;
      set({ communityLoading: true });
      const [communityPlaylists, communityProfiles, friends] = await Promise.all([
        cloudFetchCommunityPlaylists(sess),
        cloudFetchCommunityProfiles(sess),
        cloudFetchFriends(sess),
      ]);
      const incoming = friends.incoming || [];
      if (knownIncomingFriendDids !== null) {
        const newReqs = incoming.filter((r) => !knownIncomingFriendDids!.has(r.friendship_id));
        const curSett = get().settings;
        if (
          newReqs.length > 0 &&
          curSett.notifications_enabled !== false &&
          curSett.notify_social !== false
        ) {
          const first = newReqs[0];
          void sendLocalNotification({
            title: 'Nowe zaproszenie do znajomych',
            body: `${first.username} chce dodać Cię do znajomych w MusiXX!`,
            channelId: 'musixx_social',
          });
        }
      }
      knownIncomingFriendDids = new Set(incoming.map((r) => r.friendship_id));
      set({ communityPlaylists, communityProfiles, friends, communityLoading: false });
    },

    toggleLikeCommunity: async (playlistId) => {
      const sess = get().authSession;
      if (!sess) {
        get().showToast('Zaloguj się przez Discord, aby polubić', 'warning');
        return;
      }
      const target = get().communityPlaylists.find((p) => p.id === playlistId);
      if (!target || target.is_mine) return;
      const prevLiked = Boolean(target.liked_by_me);
      set((s) => ({
        communityPlaylists: s.communityPlaylists.map((p) =>
          p.id === playlistId
            ? {
                ...p,
                liked_by_me: !prevLiked,
                likes_count: Math.max(0, (p.likes_count || 0) + (prevLiked ? -1 : 1)),
              }
            : p,
        ),
      }));
      await cloudToggleLike(sess, playlistId, prevLiked);
    },

    importCloudPlaylist: async (rawCode, customPlaylist) => {
      const sess = get().authSession;
      let pl = customPlaylist;
      if (!pl) {
        const res = await cloudFetchPlaylistById(sess, rawCode);
        if (!res.ok || !res.playlist) {
          get().showToast(res.error || 'Nie znaleziono playlisty', 'error');
          return false;
        }
        pl = res.playlist;
      }

      const baseName = pl.name || `Chmura ${pl.id}`;
      let finalName = baseName;
      if (get().playlists.some((x) => x.name.toLowerCase() === finalName.toLowerCase())) {
        finalName = `${baseName} (${pl.id})`;
      }

      const item: PlaylistItem = {
        name: finalName,
        songs: pl.songs || [],
        count: (pl.songs || []).length,
        cover_data: pl.cover_data,
        cloud: {
          cloud_id: pl.id,
          owner_id: pl.owner_id,
          owner_discord_id: pl.owner_discord_id,
          owner_name: pl.owner_name,
          owner_avatar: pl.owner_avatar,
          owner_is_dev: pl.owner_is_dev,
          is_public: true,
        },
      };
      const next = [...get().playlists, item];
      set({ playlists: next });
      await savePlaylists(next);
      scheduleAutoCloudBackup(2500);
      get().showToast(`Zaimportowano „${finalName}”`, 'accent');
      return true;
    },

    sharePlaylistCloud: async (name, opts) => {
      const sess = get().authSession;
      if (!sess) {
        get().showToast('Zaloguj się przez Discord, aby udostępnić', 'warning');
        return false;
      }
      const pl = get().playlists.find((p) => p.name === name);
      if (!pl) return false;
      const res = await cloudUpsertPlaylist(sess, pl, opts);
      if (!res.ok) {
        get().showToast(res.error || 'Błąd publikacji w chmurze', 'error');
        return false;
      }
      const next = get().playlists.map((p) =>
        p.name === name
          ? {
              ...p,
              cloud: {
                ...(p.cloud || {}),
                cloud_id: res.cloudId,
                is_public: opts.isPublic,
                is_collab: opts.isCollab,
                description: opts.description,
                owner_id: sess.user_id,
                owner_discord_id: sess.discord_id,
                owner_name: sess.username,
                owner_avatar: sess.avatar_url,
              },
            }
          : p,
      );
      set({ playlists: next });
      await savePlaylists(next);
      scheduleAutoCloudBackup(2500);
      get().showToast(`Zapisano w chmurze! Kod: ${res.cloudId}`, 'accent');
      void get().refreshSocialData();
      return true;
    },

    backupToCloud: async (silent = false) => {
      const cur = get();
      const sess = cur.authSession;
      if (!sess) {
        if (!silent) cur.showToast('Najpierw zaloguj się przez Discord', 'warning');
        return;
      }
      set({ syncingCloud: true });
      const [backupRes] = await Promise.all([
        cloudSaveUserBackup(sess, {
          playlists: cur.playlists,
          history: cur.history,
          stats: cur.stats,
          settings: cur.settings,
          followedArtists: cur.followedArtists,
          customCountdowns: cur.customCountdowns,
        }),
        cloudUpsertUserProfileStats(sess, cur.stats),
      ]);
      set({ syncingCloud: false, lastCloudSyncAt: backupRes.ok ? Date.now() : cur.lastCloudSyncAt });
      if (!silent) {
        if (backupRes.ok) cur.showToast('Zsynchronizowano kopię z chmurą!', 'accent');
        else cur.showToast(backupRes.error || 'Błąd zapisu kopii', 'error');
      }
    },

    restoreFromCloud: async (silent = false) => {
      const sess = get().authSession;
      if (!sess) {
        if (!silent) get().showToast('Najpierw zaloguj się przez Discord', 'warning');
        return;
      }
      set({ syncingCloud: true });

      const [backupRes, profileRes] = await Promise.all([
        cloudLoadUserBackup(sess),
        cloudFetchUserProfile(sess, sess.discord_id),
      ]);

      const state = get();
      if (!backupRes.ok && !profileRes.ok) {
        set({ syncingCloud: false });
        if (!silent) get().showToast(backupRes.error || 'Nie udało się pobrać danych z chmury', 'error');
        return;
      }

      // 1. Merge playlists cleanly (PC + Mobile)
      const mergedPlaylists = [...state.playlists];
      if (backupRes.playlists) {
        for (const remotePl of backupRes.playlists) {
          const idx = mergedPlaylists.findIndex((p) => p.name.toLowerCase() === remotePl.name.toLowerCase());
          if (idx >= 0) {
            const existingQueries = new Set(mergedPlaylists[idx].songs.map((s) => getSongQueryStr(s).toLowerCase()));
            const extraSongs = remotePl.songs.filter((s) => !existingQueries.has(getSongQueryStr(s).toLowerCase()));
            const combined = [...mergedPlaylists[idx].songs, ...extraSongs];
            mergedPlaylists[idx] = {
              ...mergedPlaylists[idx],
              songs: combined,
              count: combined.length,
              cover_data: mergedPlaylists[idx].cover_data || remotePl.cover_data,
              cloud: mergedPlaylists[idx].cloud || remotePl.cloud,
            };
          } else {
            mergedPlaylists.push(remotePl);
          }
        }
      }

      // 2. Merge history, followed artists, countdowns
      const nextHistory = Array.from(new Set([...state.history, ...(backupRes.history || [])])).slice(0, 200);
      const nextFollowed = Array.from(new Set([...state.followedArtists, ...(backupRes.followedArtists || [])]));
      const customSeen = new Set(state.customCountdowns.map((c) => `${c.artist.toLowerCase()}::${c.title.toLowerCase()}`));
      const nextCustomCountdowns = [...state.customCountdowns];
      for (const rc of backupRes.customCountdowns || []) {
        const key = `${rc.artist.toLowerCase()}::${rc.title.toLowerCase()}`;
        if (!customSeen.has(key)) {
          customSeen.add(key);
          nextCustomCountdowns.push(rc);
        }
      }

      // 3. Reconcile full stats + Wrapped yearly_summary from BOTH user_backups and u_prof_!
      let mergedStats = mergeListeningStats(state.stats, backupRes.stats);
      mergedStats = mergeListeningStats(mergedStats, profileRes.ok ? profileRes.stats : null);

      // 4. Apply visual theme settings from PC if mobile still has defaults
      const nextSettings = { ...state.settings, ...(backupRes.themeSettings || {}) };
      const { dailyMixes, smartPlaylists } = rebuildMixesAndSmartPlaylists(mergedPlaylists, nextHistory, mergedStats);

      set({
        syncingCloud: false,
        lastCloudSyncAt: Date.now(),
        playlists: mergedPlaylists,
        history: nextHistory,
        followedArtists: nextFollowed,
        customCountdowns: nextCustomCountdowns,
        stats: mergedStats,
        settings: nextSettings,
        dailyMixes,
        smartPlaylists,
      });

      await Promise.all([
        savePlaylists(mergedPlaylists),
        saveHistory(nextHistory),
        saveFollowedArtists(nextFollowed),
        saveCustomCountdowns(nextCustomCountdowns),
        saveStats(mergedStats),
        saveSettings(nextSettings),
      ]);

      void get().refreshUpcomingReleases(false);

      if (backupRes.empty) {
        scheduleAutoCloudBackup(1500);
      }

      if (!silent) {
        get().showToast(`Zsynchronizowano wszystko z PC (${mergedPlaylists.length} playlist)!`, 'accent');
      }
    },

    sendFriendRequest: async (target) => {
      const sess = get().authSession;
      if (!sess) {
        get().showToast('Zaloguj się przez Discord', 'warning');
        return;
      }
      const res = await cloudSendFriendRequest(sess, target);
      get().showToast(res.ok ? res.message || 'Wysłano!' : res.error || 'Błąd', res.ok ? 'accent' : 'error');
      if (res.ok) await get().refreshSocialData();
    },

    acceptFriendRequest: async (friendshipId) => {
      const sess = get().authSession;
      if (!sess) return;
      const ok = await cloudAcceptFriendRequest(sess, friendshipId);
      if (ok) {
        get().showToast('Dodano znajomego!', 'accent');
        await get().refreshSocialData();
      }
    },

    removeFriend: async (friendshipId) => {
      const sess = get().authSession;
      if (!sess) return;
      const ok = await cloudRemoveFriendship(sess, friendshipId);
      if (ok) {
        get().showToast('Usunięto znajomość', 'neutral');
        await get().refreshSocialData();
      }
    },

    requestJoinJam: (hostDid, hostName) => {
      const s = get();
      if (!s.relayConnected) {
        s.showToast('Łączenie z serwerem Jam... Spróbuj za sekundę.', 'warning');
        return;
      }
      set({ pendingJamInviteHostDid: hostDid });
      jamRelay.sendJamInvite(hostDid);
      s.showToast(`Wysłano prośbę o Jam do ${hostName}`, 'accent');
    },

    respondIncomingJamInvite: (requesterDid, accept) => {
      const inv = get().incomingJamInvites.find((i) => i.requester_did === requesterDid);
      set((s) => ({
        incomingJamInvites: s.incomingJamInvites.filter((i) => i.requester_did !== requesterDid),
      }));
      jamRelay.respondJamInvite(requesterDid, accept, inv?.requester_name, inv?.avatar);

      if (accept) {
        const cur = get();
        const myMember = {
          discord_id: cur.auth.discord_id,
          name: cur.auth.username || 'Gospodarz',
          avatar: cur.auth.avatar_url || '',
          role: 'host',
          is_ready: true,
        };
        set({
          jamSession: {
            active: true,
            jam_id: `jam_${cur.auth.discord_id}`,
            is_host: true,
            host_did: cur.auth.discord_id,
            members: cur.jamSession?.members || [myMember],
          },
        });
        if (cur.currentQuery) {
          jamRelay.broadcastJamPlayback({
            query: cur.currentQuery,
            title: cur.currentTitle,
            artist: cur.currentArtist,
            position: mobileAudio.getCurrentTime(),
            is_playing: !cur.isPaused,
            queue: cur.queue.map(getSongQueryStr).filter(Boolean).slice(0, 50),
          });
        }
        cur.showToast(`Zaakceptowano ${inv?.requester_name || 'znajomego'} w Jam!`, 'accent');
      }
    },

    leaveJam: () => {
      jamRelay.leaveJam();
      set({ jamSession: null, pendingJamInviteHostDid: null });
      get().showToast('Opuszczono sesję wspólnego słuchania', 'neutral');
    },

    openWrapped: (remoteProfile = null, year = null) =>
      set({
        wrappedOpen: true,
        wrappedRemoteProfile: remoteProfile,
        wrappedYear: year,
      }),

    closeWrapped: () => set({ wrappedOpen: false }),
    setWrappedYear: (year) => set({ wrappedYear: year }),

    saveWrappedPlaylist: async () => {
      const s = get();
      const vm = buildWrappedViewModel({
        stats: s.stats,
        playlists: s.playlists,
        history: s.history,
        auth: s.auth,
        remoteProfile: s.wrappedRemoteProfile,
        accent: s.settings.accent_color,
        year: s.wrappedYear,
      });
      if (vm.topTrackQueries.length === 0) {
        s.showToast('Posłuchaj kilku utworów, aby zapisać playlistę Wrapped', 'warning');
        return;
      }
      const pName = `MusiXX Wrapped ${vm.year}`;
      const existing = s.playlists.find((p) => p.name === pName);
      let nextPls: PlaylistItem[];
      if (existing) {
        nextPls = s.playlists.map((p) =>
          p.name === pName ? { ...p, songs: vm.topTrackQueries, count: vm.topTrackQueries.length } : p,
        );
      } else {
        nextPls = [
          ...s.playlists,
          { name: pName, songs: vm.topTrackQueries, count: vm.topTrackQueries.length },
        ];
      }
      set({ playlists: nextPls });
      await savePlaylists(nextPls);
      scheduleAutoCloudBackup(2500);
      s.showToast(`Zapisano playlistę „${pName}” (${vm.topTrackQueries.length} utw.)!`, 'accent');
    },

    playWrappedMix: async () => {
      const s = get();
      const vm = buildWrappedViewModel({
        stats: s.stats,
        playlists: s.playlists,
        history: s.history,
        auth: s.auth,
        remoteProfile: s.wrappedRemoteProfile,
        accent: s.settings.accent_color,
        year: s.wrappedYear,
      });
      if (vm.topTrackQueries.length === 0) {
        s.showToast('Brak zapisanych utworów w Wrapped', 'warning');
        return;
      }
      set({ wrappedOpen: false });
      await s.playTrack(vm.topTrackQueries[0], vm.topTrackQueries, `MusiXX Wrapped ${vm.year}`);
    },

    setSaveSongModalQuery: (q) => set({ saveSongModalQuery: q }),
    setCreatePlaylistOpen: (open) => set({ createPlaylistOpen: open }),
    setImportCloudModalOpen: (open) => set({ importCloudModalOpen: open }),
    setSharePlaylistName: (name) => set({ sharePlaylistName: name }),
    setManualAuthModalOpen: (open) => set({ manualAuthModalOpen: open }),
    setShareCardOpen: (open) => set({ shareCardOpen: open }),
    setAddCountdownOpen: (open) => set({ addCountdownOpen: open }),
    setTrackMenuTarget: (target) => set({ trackMenuTarget: target }),
  };
});
