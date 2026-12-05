import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { DEFAULT_SETTINGS, EMPTY_STATS } from '../constants/config';
import { getSafeFileId } from '../lib/format';
import type {
  AppSettings,
  AuthSession,
  ListeningStats,
  OfflineTrackRecord,
  PlaylistItem,
  TrashItem,
  UpcomingReleaseItem,
} from '../types/musixx';
import { resolveYouTubeAudioStream } from './youtubeEngine';

const KEYS = {
  AUTH: '@musixx/auth_session_v1',
  SETTINGS: '@musixx/settings_v1',
  PLAYLISTS: '@musixx/playlists_v1',
  HISTORY: '@musixx/history_v1',
  STATS: '@musixx/stats_v1',
  TRASH: '@musixx/trash_v1',
  OFFLINE_INDEX: '@musixx/offline_index_v1',
  FOLLOWED_ARTISTS: '@musixx/followed_artists_v1',
  CUSTOM_COUNTDOWNS: '@musixx/custom_countdowns_v1',
};

function getOfflineDir(): Directory {
  const dir = new Directory(Paths.document, 'musixx_offline');
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export async function loadPersistedData(): Promise<{
  authSession: AuthSession | null;
  settings: AppSettings;
  playlists: PlaylistItem[];
  history: string[];
  stats: ListeningStats;
  trash: TrashItem[];
  offlineTracks: Record<string, OfflineTrackRecord>;
  followedArtists: string[];
  customCountdowns: UpcomingReleaseItem[];
}> {
  const entries = await AsyncStorage.multiGet(Object.values(KEYS));
  const byKey = new Map(entries);

  const safeParse = <T,>(k: string, fallback: T): T => {
    const raw = byKey.get(k);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };

  const playlists = safeParse<PlaylistItem[]>(KEYS.PLAYLISTS, [
    { name: 'Ulubione', count: 0, songs: [] },
  ]);
  const offlineRaw = safeParse<Record<string, OfflineTrackRecord>>(KEYS.OFFLINE_INDEX, {});
  const validOffline: Record<string, OfflineTrackRecord> = {};
  for (const [k, rec] of Object.entries(offlineRaw)) {
    try {
      const f = new File(rec.fileUri);
      if (f.exists) validOffline[k] = rec;
    } catch {
      // skip missing
    }
  }

  return {
    authSession: safeParse<AuthSession | null>(KEYS.AUTH, null),
    settings: { ...DEFAULT_SETTINGS, ...safeParse<Partial<AppSettings>>(KEYS.SETTINGS, {}) },
    playlists: playlists.length > 0 ? playlists : [{ name: 'Ulubione', count: 0, songs: [] }],
    history: safeParse<string[]>(KEYS.HISTORY, []),
    stats: { ...EMPTY_STATS, ...safeParse<Partial<ListeningStats>>(KEYS.STATS, {}) },
    trash: safeParse<TrashItem[]>(KEYS.TRASH, []),
    offlineTracks: validOffline,
    followedArtists: safeParse<string[]>(KEYS.FOLLOWED_ARTISTS, []),
    customCountdowns: safeParse<UpcomingReleaseItem[]>(KEYS.CUSTOM_COUNTDOWNS, []),
  };
}

export async function saveAuthSession(session: AuthSession | null): Promise<void> {
  if (!session) await AsyncStorage.removeItem(KEYS.AUTH);
  else await AsyncStorage.setItem(KEYS.AUTH, JSON.stringify(session));
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export async function savePlaylists(playlists: PlaylistItem[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.PLAYLISTS, JSON.stringify(playlists));
}

export async function saveHistory(history: string[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.HISTORY, JSON.stringify(history.slice(0, 200)));
}

export async function saveStats(stats: ListeningStats): Promise<void> {
  await AsyncStorage.setItem(KEYS.STATS, JSON.stringify(stats));
}

export async function saveTrash(trash: TrashItem[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.TRASH, JSON.stringify(trash.slice(0, 150)));
}

export async function saveOfflineIndex(index: Record<string, OfflineTrackRecord>): Promise<void> {
  await AsyncStorage.setItem(KEYS.OFFLINE_INDEX, JSON.stringify(index));
}

export async function saveFollowedArtists(artists: string[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.FOLLOWED_ARTISTS, JSON.stringify(artists));
}

export async function saveCustomCountdowns(list: UpcomingReleaseItem[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.CUSTOM_COUNTDOWNS, JSON.stringify(list));
}

export async function downloadTrackOffline(
  query: string,
  meta: { title: string; artist: string; coverUrl?: string; duration?: number },
): Promise<OfflineTrackRecord> {
  const dir = getOfflineDir();
  const safeId = getSafeFileId(query);
  const resolved = await resolveYouTubeAudioStream(query, undefined, { requireSingleFile: true });
  const ext = resolved.fileExt === 'm4a' ? 'm4a' : 'mp4';
  const destFile = new File(dir, `${safeId}.${ext}`);
  const cleanHeaders =
    resolved.headers && Object.keys(resolved.headers).length > 0 ? resolved.headers : undefined;

  let fileUri = destFile.uri;
  let sizeBytes = 0;
  try {
    const downloaded = await File.downloadFileAsync(resolved.streamUrl, destFile, {
      ...(cleanHeaders ? { headers: cleanHeaders } : {}),
      idempotent: true,
    });
    fileUri = downloaded.uri;
    sizeBytes = downloaded.size || 0;
  } catch {
    const res = await fetch(resolved.streamUrl, {
      ...(cleanHeaders ? { headers: cleanHeaders } : {}),
    });
    if (!res.ok) {
      throw new Error(`Nie udało się pobrać utworu (HTTP ${res.status})`);
    }
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 8192) {
      throw new Error('Pobrany plik audio jest uszkodzony lub pusty');
    }
    destFile.create({ intermediates: true, overwrite: true });
    destFile.write(new Uint8Array(arr));
    fileUri = destFile.uri;
    sizeBytes = destFile.size || arr.byteLength;
  }

  return {
    query,
    fileUri,
    sizeBytes,
    coverUrl: meta.coverUrl || resolved.coverUrl,
    title: meta.title,
    artist: meta.artist,
    duration: meta.duration || resolved.duration || 0,
    downloadedAt: Date.now(),
  };
}

export async function deleteOfflineTrackFile(rec: OfflineTrackRecord | undefined): Promise<void> {
  if (!rec?.fileUri) return;
  try {
    const f = new File(rec.fileUri);
    if (f.exists) f.delete();
  } catch {
    // ignore
  }
}

export async function clearAllOfflineFiles(index: Record<string, OfflineTrackRecord>): Promise<void> {
  for (const rec of Object.values(index)) {
    await deleteOfflineTrackFile(rec);
  }
  await AsyncStorage.setItem(KEYS.OFFLINE_INDEX, JSON.stringify({}));
}
