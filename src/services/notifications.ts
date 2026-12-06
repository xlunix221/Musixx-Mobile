import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { UpcomingReleaseItem } from '../types/musixx';

const SCHEDULED_IDS_KEY = '@musixx/scheduled_release_notif_ids_v1';
const SEEN_UNLOCKED_KEY = '@musixx/notified_release_unlocks_v1';

let handlerConfigured = false;
let channelsReady = false;

function ensureHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // ignore in unsupported environment
  }
}

async function ensureChannels(): Promise<void> {
  if (channelsReady || Platform.OS !== 'android') return;
  channelsReady = true;
  try {
    await Promise.all([
      Notifications.setNotificationChannelAsync('musixx_releases', {
        name: 'Premiery i odliczania',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 200, 120, 200],
        lightColor: '#E0315B',
      }),
      Notifications.setNotificationChannelAsync('musixx_social', {
        name: 'Jam i znajomi',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        lightColor: '#E0315B',
      }),
      Notifications.setNotificationChannelAsync('musixx_downloads', {
        name: 'Pobieranie Offline',
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#10B981',
      }),
    ]);
  } catch {
    // ignore
  }
}

export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  try {
    const res = await Notifications.getPermissionsAsync();
    if (res.granted || res.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
      return 'granted';
    }
    return res.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'undetermined';
  }
}

export async function initMobileNotifications(askIfNeeded = true): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  ensureHandler();
  await ensureChannels();
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted || cur.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
      return true;
    }
    if (!askIfNeeded || !cur.canAskAgain) return false;
    const req = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    return Boolean(req.granted || req.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL);
  } catch {
    return false;
  }
}

export async function sendLocalNotification(opts: {
  title: string;
  body: string;
  channelId?: 'musixx_releases' | 'musixx_social' | 'musixx_downloads';
  data?: Record<string, unknown>;
}): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    ensureHandler();
    await ensureChannels();
    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: opts.title,
        body: opts.body,
        sound: 'default',
        data: opts.data || {},
        ...(Platform.OS === 'android' ? { channelId: opts.channelId || 'musixx_social' } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncReleaseNotifications(releases: UpcomingReleaseItem[]): Promise<void> {
  if (Platform.OS === 'web' || !Array.isArray(releases)) return;
  try {
    ensureHandler();
    await ensureChannels();
    const status = await getNotificationPermissionStatus();
    if (status !== 'granted') return;

    // 1. Wyczyść poprzednio zaplanowane lokalne przypomnienia premier
    const prevRaw = await AsyncStorage.getItem(SCHEDULED_IDS_KEY);
    if (prevRaw) {
      try {
        const prevIds = JSON.parse(prevRaw) as string[];
        for (const id of prevIds) {
          await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
        }
      } catch {
        // ignore
      }
    }

    const nowMs = Date.now();
    const nowSec = Math.floor(nowMs / 1000);
    const maxScheduleMs = nowMs + 30 * 86400 * 1000;
    const nextIds: string[] = [];

    // 2. Sprawdź świeże odblokowania (dziś w ostatnich 24h)
    const seenRaw = await AsyncStorage.getItem(SEEN_UNLOCKED_KEY);
    const seenSet = new Set<string>(seenRaw ? (JSON.parse(seenRaw) as string[]) : []);
    let seenChanged = false;

    for (const rel of releases) {
      if (!rel?.release_id || !rel.artist || !rel.title || !rel.release_ts) continue;
      if (rel.note === 'TBA' || rel.release_date?.includes('TBA')) continue;

      const relMs = rel.release_ts * 1000;
      const isFreshDrop =
        rel.release_ts <= nowSec &&
        rel.release_ts >= nowSec - 86400 &&
        (rel.is_global || rel.is_custom);

      if (isFreshDrop && !seenSet.has(rel.release_id)) {
        seenSet.add(rel.release_id);
        seenChanged = true;
        await sendLocalNotification({
          title: `Premiera: ${rel.title}`,
          body: `${rel.artist} właśnie wydał(a) nowy materiał — posłuchaj teraz w MusiXX!`,
          channelId: 'musixx_releases',
          data: { releaseId: rel.release_id, artist: rel.artist },
        });
        continue;
      }

      // Zaplanuj przypomnienie na godzinę 09:00 w dniu premiery (jeśli w ciągu 30 dni)
      if (relMs > nowMs + 60_000 && relMs <= maxScheduleMs && nextIds.length < 15) {
        const fireAt = new Date(relMs);
        fireAt.setHours(9, 0, 0, 0);
        const triggerMs = fireAt.getTime() > nowMs + 60_000 ? fireAt.getTime() : relMs;
        if (triggerMs > nowMs + 60_000) {
          const id = await Notifications.scheduleNotificationAsync({
            content: {
              title: `Dzisiaj premiera! 🎵`,
              body: `${rel.artist} — ${rel.title} jest już dostępny w MusiXX!`,
              sound: 'default',
              data: { releaseId: rel.release_id, artist: rel.artist },
              ...(Platform.OS === 'android' ? { channelId: 'musixx_releases' } : {}),
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(triggerMs),
            },
          });
          nextIds.push(id);
        }
      }
    }

    await AsyncStorage.setItem(SCHEDULED_IDS_KEY, JSON.stringify(nextIds));
    if (seenChanged) {
      await AsyncStorage.setItem(SEEN_UNLOCKED_KEY, JSON.stringify(Array.from(seenSet).slice(-120)));
    }
  } catch {
    // ignore scheduling error
  }
}

export async function clearAllScheduledReleaseNotifications(): Promise<void> {
  try {
    const prevRaw = await AsyncStorage.getItem(SCHEDULED_IDS_KEY);
    if (prevRaw) {
      const prevIds = JSON.parse(prevRaw) as string[];
      for (const id of prevIds) {
        await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
      }
    }
    await AsyncStorage.removeItem(SCHEDULED_IDS_KEY);
  } catch {
    // ignore
  }
}
