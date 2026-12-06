import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import {
  Award,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudDownload,
  CloudUpload,
  HardDrive,
  Headphones,
  KeyRound,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Play,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  User,
  Volume2,
} from 'lucide-react-native';
import { APP_VERSION } from '../constants/config';
import { BG_MODES, THEME_PRESETS, toColorWithAlpha } from '../lib/color';
import { formatBytes, formatTimeAgo } from '../lib/format';
import {
  getLyricsFontFamily,
  LYRICS_FONT_OPTIONS,
  LYRICS_STYLE_OPTIONS,
} from '../lib/lyrics';
import {
  clearStreamCache,
  getStreamCacheStats,
  resolveYouTubeAudioStream,
} from '../services/youtubeEngine';
import {
  clearAllScheduledReleaseNotifications,
  getNotificationPermissionStatus,
  initMobileNotifications,
  sendLocalNotification,
  syncReleaseNotifications,
} from '../services/notifications';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { AvatarCircle } from '../components/AvatarCircle';
import { TrackCover } from '../components/TrackCover';

type SettingsSectionTab = 'general' | 'audio' | 'appearance' | 'lyrics' | 'storage';

const QUALITY_OPTIONS = [
  { value: '320 kbps', label: 'Najwyższa (320 kbps)' },
  { value: '192 kbps', label: 'Zrównoważona (192 kbps)' },
  { value: '128 kbps', label: 'Oszczędzanie danych (128 kbps)' },
];

const SPEED_PRESETS = [0.75, 0.85, 1.0, 1.15, 1.25, 1.5];

const SLEEP_OPTIONS: { label: string; value: number | 'track_end' | null }[] = [
  { label: 'Wył.', value: null },
  { label: 'Po utworze', value: 'track_end' },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '45 min', value: 45 },
  { label: '60 min', value: 60 },
];

export function SettingsScreen() {
  const settings = useMusiXXStore((s) => s.settings);
  const auth = useMusiXXStore((s) => s.auth);
  const syncingCloud = useMusiXXStore((s) => s.syncingCloud);
  const lastCloudSyncAt = useMusiXXStore((s) => s.lastCloudSyncAt);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const trash = useMusiXXStore((s) => s.trash);
  const subStack = useMusiXXStore((s) => s.subStack);
  const sleepTimerEndsAt = useMusiXXStore((s) => s.sleepTimerEndsAt);
  const sleepTimerTrackEnd = useMusiXXStore((s) => s.sleepTimerTrackEnd);
  const autoplayEnabled = useMusiXXStore((s) => s.autoplayEnabled);
  const toggleAutoplay = useMusiXXStore((s) => s.toggleAutoplay);

  const popScreen = useMusiXXStore((s) => s.popScreen);
  const updateSettings = useMusiXXStore((s) => s.updateSettings);
  const loginDiscord = useMusiXXStore((s) => s.loginDiscord);
  const setManualAuthModalOpen = useMusiXXStore((s) => s.setManualAuthModalOpen);
  const logoutDiscord = useMusiXXStore((s) => s.logoutDiscord);
  const backupToCloud = useMusiXXStore((s) => s.backupToCloud);
  const restoreFromCloud = useMusiXXStore((s) => s.restoreFromCloud);
  const clearOfflineCache = useMusiXXStore((s) => s.clearOfflineCache);
  const removeOffline = useMusiXXStore((s) => s.removeOffline);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const openWrapped = useMusiXXStore((s) => s.openWrapped);
  const setSleepTimer = useMusiXXStore((s) => s.setSleepTimer);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const showToast = useMusiXXStore((s) => s.showToast);

  const [section, setSection] = useState<SettingsSectionTab>('general');
  const [testingAudio, setTestingAudio] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [cacheStats, setCacheStats] = useState(() => getStreamCacheStats());
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [notifStatus, setNotifStatus] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const upcomingReleases = useMusiXXStore((s) => s.upcomingReleases);

  const accent = settings.accent_color || '#E0315B';
  const showBack = subStack.some((s) => s.kind === 'settings');

  useEffect(() => {
    void getNotificationPermissionStatus().then(setNotifStatus);
  }, [section]);

  useEffect(() => {
    if (section === 'storage') {
      setCacheStats(getStreamCacheStats());
    }
  }, [section, offlineTracks]);

  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    const id = setInterval(() => setNowTick(Date.now()), 5000);
    return () => clearInterval(id);
  }, [sleepTimerEndsAt]);

  const offlineList = Object.values(offlineTracks).sort(
    (a, b) => (b.downloadedAt || 0) - (a.downloadedAt || 0),
  );
  const totalOfflineBytes = offlineList.reduce((acc, r) => acc + (r.sizeBytes || 0), 0);

  const sleepRemainingMin = sleepTimerEndsAt
    ? Math.max(1, Math.ceil((sleepTimerEndsAt - nowTick) / 60000))
    : null;

  const hapticTap = () => {
    Haptics.selectionAsync().catch(() => {});
  };

  const runAudioTest = async () => {
    setTestingAudio(true);
    setTestResult(null);
    const t0 = Date.now();
    try {
      const res = await resolveYouTubeAudioStream('Daft Punk - Get Lucky');
      const ms = Date.now() - t0;
      setTestResult(
        `OK (${ms} ms) • ID: ${res.videoId} • Format: ${res.fileExt === 'm3u8' ? 'HLS m3u8' : res.fileExt.toUpperCase()}`,
      );
    } catch (e) {
      setTestResult(`Błąd: ${String((e as Error)?.message || e)}`);
    } finally {
      setTestingAudio(false);
    }
  };

  const handleClearCache = () => {
    const freed = clearStreamCache();
    setCacheStats(getStreamCacheStats());
    showToast(`Wyczyszczono cache strumieni (${formatBytes(freed)})`, 'accent');
  };

  const confirmClearAllOffline = () => {
    if (offlineList.length === 0) return;
    Alert.alert(
      'Usunąć wszystkie pobrane utwory?',
      `Zwolni to ${formatBytes(totalOfflineBytes)} (${offlineList.length} utw.) z pamięci urządzenia.`,
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń wszystko',
          style: 'destructive',
          onPress: () => {
            void clearOfflineCache();
          },
        },
      ],
    );
  };

  const tabs: { id: SettingsSectionTab; label: string }[] = [
    { id: 'general', label: 'Ogólne' },
    { id: 'audio', label: 'Dźwięk' },
    { id: 'appearance', label: 'Wygląd' },
    { id: 'lyrics', label: 'Tekst' },
    { id: 'storage', label: 'Pamięć' },
  ];

  const previewAlign = settings.lyrics_align === 'center' ? 'center' : 'left';
  const previewFont = getLyricsFontFamily(settings.lyrics_font);
  const previewSize = Math.min(24, Math.max(15, Math.round((settings.lyrics_size || 26) * 0.72)));
  const previewInactiveOpacity = settings.lyrics_blur_inactive ? 0.34 : 0.62;

  return (
    <View style={styles.root}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {showBack ? (
            <Pressable onPress={popScreen} style={styles.backBtn} hitSlop={10}>
              <ChevronLeft size={22} color="#ffffff" />
            </Pressable>
          ) : null}
          <View>
            <Text style={styles.kicker}>MUSIXX</Text>
            <Text style={styles.headerTitle}>Ustawienia</Text>
          </View>
        </View>
        <View style={styles.versionPill}>
          <Text style={styles.versionText}>v{APP_VERSION}</Text>
        </View>
      </View>

      {/* Segmented Category Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabStrip}
        style={styles.tabScroll}
      >
        {tabs.map((t) => {
          const active = section === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                hapticTap();
                setSection(t.id);
              }}
              style={[
                styles.tabChip,
                active && { backgroundColor: accent, borderColor: accent },
              ]}
            >
              <Text style={[styles.tabChipText, active && { color: '#ffffff' }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ======================== TAB: OGÓLNE ======================== */}
        {section === 'general' ? (
          <>
            <Text style={styles.groupLabel}>Konto Discord & Chmura Supabase</Text>
            <View style={styles.groupCard}>
              {auth.authenticated ? (
                <>
                  <Pressable
                    onPress={() => pushScreen({ kind: 'profile' })}
                    style={styles.profileRow}
                  >
                    <AvatarCircle
                      uri={auth.avatar_url}
                      name={auth.username}
                      size={50}
                      ringColor={accent}
                    />
                    <View style={styles.flex1}>
                      <Text style={styles.profileName}>{auth.username || 'Użytkownik'}</Text>
                      <Text style={styles.profileSub}>
                        {lastCloudSyncAt
                          ? `Synchronizacja: ${formatTimeAgo(lastCloudSyncAt)}`
                          : 'Połączono z chmurą MusiXX'}
                      </Text>
                    </View>
                    <ChevronRight size={18} color="#71717a" />
                  </Pressable>

                  <View style={styles.divider} />

                  <View style={styles.actionGrid}>
                    <Pressable
                      onPress={() => void backupToCloud(false)}
                      disabled={syncingCloud}
                      style={[styles.primaryBtn, { backgroundColor: accent }]}
                    >
                      {syncingCloud ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <CloudUpload size={15} color="#ffffff" />
                      )}
                      <Text style={styles.primaryBtnText}>Wyślij backup</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void restoreFromCloud(false)}
                      disabled={syncingCloud}
                      style={styles.secondaryBtn}
                    >
                      <CloudDownload size={15} color="#ffffff" />
                      <Text style={styles.secondaryBtnText}>Przywróć z chmury</Text>
                    </Pressable>
                  </View>

                  <View style={styles.divider} />

                  <Pressable
                    onPress={() => void logoutDiscord()}
                    style={styles.navRow}
                  >
                    <View style={[styles.iconBadge, { backgroundColor: 'rgba(239,68,68,0.16)' }]}>
                      <LogOut size={16} color="#f87171" />
                    </View>
                    <Text style={[styles.navRowTitle, { color: '#f87171' }]}>
                      Wyloguj się z konta Discord
                    </Text>
                  </Pressable>
                </>
              ) : (
                <View style={styles.paddedBlock}>
                  <Text style={styles.cardHeadline}>Synchronizuj z wersją komputerową</Text>
                  <Text style={styles.cardMuted}>
                    Zaloguj się przez Discord, aby współdzielić playlisty, ustawienia wyglądu,
                    historię słuchania i sesje Jam na żywo.
                  </Text>
                  <View style={styles.actionGrid}>
                    <Pressable
                      onPress={() => void loginDiscord()}
                      style={[styles.primaryBtn, { backgroundColor: accent }]}
                    >
                      <LogIn size={15} color="#ffffff" />
                      <Text style={styles.primaryBtnText}>Zaloguj Discord</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setManualAuthModalOpen(true)}
                      style={styles.secondaryBtn}
                    >
                      <KeyRound size={15} color="#ffffff" />
                      <Text style={styles.secondaryBtnText}>Wklej token</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            <Text style={styles.groupLabel}>Narzędzia i statystyki</Text>
            <View style={styles.groupCard}>
              <Pressable onPress={() => pushScreen({ kind: 'profile' })} style={styles.navRow}>
                <View style={[styles.iconBadge, { backgroundColor: toColorWithAlpha(accent, 0.16) }]}>
                  <User size={16} color={accent} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Twój profil</Text>
                  <Text style={styles.navRowSub}>Statystyki, ulubieni wykonawcy i karty</Text>
                </View>
                <ChevronRight size={17} color="#52525b" />
              </Pressable>

              <View style={styles.dividerInset} />

              <Pressable onPress={() => openWrapped(null, null)} style={styles.navRow}>
                <View style={[styles.iconBadge, { backgroundColor: 'rgba(168,85,247,0.18)' }]}>
                  <Sparkles size={16} color="#c084fc" />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>MusiXX Wrapped</Text>
                  <Text style={styles.navRowSub}>Podsumowanie roku i Twoja topka</Text>
                </View>
                <ChevronRight size={17} color="#52525b" />
              </Pressable>

              <View style={styles.dividerInset} />

              <Pressable onPress={() => pushScreen({ kind: 'replay' })} style={styles.navRow}>
                <View style={[styles.iconBadge, { backgroundColor: 'rgba(59,130,246,0.18)' }]}>
                  <Award size={16} color="#60a5fa" />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>MusiXX Replay</Text>
                  <Text style={styles.navRowSub}>Szczegółowa analityka odsłuchów</Text>
                </View>
                <ChevronRight size={17} color="#52525b" />
              </Pressable>

              <View style={styles.dividerInset} />

              <Pressable onPress={() => pushScreen({ kind: 'history' })} style={styles.navRow}>
                <View style={[styles.iconBadge, { backgroundColor: 'rgba(16,185,129,0.18)' }]}>
                  <Clock size={16} color="#34d399" />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Historia odtwarzania</Text>
                  <Text style={styles.navRowSub}>Ostatnio słuchane utwory</Text>
                </View>
                <ChevronRight size={17} color="#52525b" />
              </Pressable>

              <View style={styles.dividerInset} />

              <Pressable onPress={() => pushScreen({ kind: 'trash' })} style={styles.navRow}>
                <View style={[styles.iconBadge, { backgroundColor: 'rgba(248,113,113,0.14)' }]}>
                  <Trash2 size={16} color="#f87171" />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Kosz</Text>
                  <Text style={styles.navRowSub}>Przywracanie usuniętych utworów i playlist</Text>
                </View>
                {trash.length > 0 ? (
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>{trash.length}</Text>
                  </View>
                ) : null}
                <ChevronRight size={17} color="#52525b" />
              </Pressable>
            </View>

            <Text style={styles.groupLabel}>Powiadomienia na telefon</Text>
            <View style={styles.groupCard}>
              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <View style={styles.rowCenterGap}>
                    <Bell size={15} color={accent} />
                    <Text style={styles.navRowTitle}>Powiadomienia systemowe</Text>
                  </View>
                  <Text style={styles.navRowSub}>
                    Status uprawnień:{' '}
                    {notifStatus === 'granted'
                      ? 'Przyznane (aktywne)'
                      : notifStatus === 'denied'
                        ? 'Zablokowane w ustawieniach telefonu'
                        : 'Oczekuje na zgodę'}
                  </Text>
                </View>
                <Switch
                  value={settings.notifications_enabled !== false}
                  onValueChange={async (val) => {
                    await updateSettings({ notifications_enabled: val });
                    if (val) {
                      const ok = await initMobileNotifications(true);
                      setNotifStatus(await getNotificationPermissionStatus());
                      if (ok && settings.notify_releases !== false) {
                        void syncReleaseNotifications(upcomingReleases);
                      }
                    } else {
                      void clearAllScheduledReleaseNotifications();
                    }
                  }}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>

              <View style={styles.dividerInset} />

              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Premiery artystów i odliczania</Text>
                  <Text style={styles.navRowSub}>Przypomnienie w dniu wydania nowej muzyki</Text>
                </View>
                <Switch
                  value={settings.notify_releases !== false}
                  disabled={settings.notifications_enabled === false}
                  onValueChange={(val) => {
                    void updateSettings({ notify_releases: val });
                    if (val) void syncReleaseNotifications(upcomingReleases);
                    else void clearAllScheduledReleaseNotifications();
                  }}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>

              <View style={styles.dividerInset} />

              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Zaproszenia do Jam i znajomi</Text>
                  <Text style={styles.navRowSub}>Alerty o wspólnym słuchaniu oraz zaproszeniach</Text>
                </View>
                <Switch
                  value={settings.notify_social !== false}
                  disabled={settings.notifications_enabled === false}
                  onValueChange={(val) => void updateSettings({ notify_social: val })}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>

              <View style={styles.divider} />

              <View style={styles.paddedBlock}>
                <Pressable
                  onPress={async () => {
                    hapticTap();
                    const ok = await initMobileNotifications(true);
                    setNotifStatus(await getNotificationPermissionStatus());
                    if (!ok) {
                      showToast('Włącz uprawnienia powiadomień w ustawieniach telefonu', 'warning');
                      return;
                    }
                    const sent = await sendLocalNotification({
                      title: 'MusiXX — Powiadomienia działają!',
                      body: 'Będziesz dostawać alerty o premierach, Jam na żywo i pobraniach Offline.',
                      channelId: 'musixx_releases',
                    });
                    if (sent) showToast('Wysłano testowe powiadomienie!', 'accent');
                  }}
                  style={styles.secondaryBtn}
                >
                  <Bell size={15} color="#ffffff" />
                  <Text style={styles.secondaryBtnText}>Wyślij testowe powiadomienie</Text>
                </Pressable>
              </View>
            </View>
          </>
        ) : null}

        {/* ======================== TAB: DŹWIĘK ======================== */}
        {section === 'audio' ? (
          <>
            <Text style={styles.groupLabel}>Wyłącznik czasowy (Sleep Timer)</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <View style={styles.rowBetween}>
                  <View style={styles.rowCenterGap}>
                    <Moon size={16} color={accent} />
                    <Text style={styles.navRowTitle}>Automatyczne zatrzymanie</Text>
                  </View>
                  <Text style={[styles.statusBadgeText, { color: accent }]}>
                    {sleepTimerTrackEnd
                      ? 'Po utworze'
                      : sleepRemainingMin
                        ? `Za ${sleepRemainingMin} min`
                        : 'Wyłączony'}
                  </Text>
                </View>
                <View style={styles.wrapChips}>
                  {SLEEP_OPTIONS.map((opt) => {
                    const isSel =
                      (opt.value === null && !sleepTimerEndsAt && !sleepTimerTrackEnd) ||
                      (opt.value === 'track_end' && sleepTimerTrackEnd);
                    return (
                      <Pressable
                        key={String(opt.value)}
                        onPress={() => {
                          hapticTap();
                          setSleepTimer(opt.value);
                        }}
                        style={[
                          styles.optionChip,
                          isSel && { backgroundColor: toColorWithAlpha(accent, 0.22), borderColor: accent },
                        ]}
                      >
                        <Text style={[styles.optionChipText, isSel && { color: '#ffffff' }]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text style={styles.groupLabel}>Głośność, prędkość i głośność</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <View style={styles.rowBetween}>
                  <View style={styles.rowCenterGap}>
                    <Volume2 size={16} color="#e4e4e7" />
                    <Text style={styles.navRowTitle}>Głośność wyjściowa</Text>
                  </View>
                  <Text style={styles.valueTag}>{Math.round((settings.volume ?? 1) * 100)}%</Text>
                </View>
                <Slider
                  minimumValue={0}
                  maximumValue={1}
                  step={0.02}
                  value={settings.volume ?? 1}
                  minimumTrackTintColor={accent}
                  maximumTrackTintColor="rgba(255,255,255,0.16)"
                  thumbTintColor="#ffffff"
                  onSlidingComplete={(val) => void updateSettings({ volume: Number(val.toFixed(2)) })}
                />
              </View>

              <View style={styles.divider} />

              <View style={styles.paddedBlock}>
                <Text style={styles.navRowTitle}>Prędkość odtwarzania</Text>
                <View style={[styles.wrapChips, { marginTop: 10 }]}>
                  {SPEED_PRESETS.map((spd) => {
                    const active = Math.abs((settings.playback_rate || 1) - spd) < 0.01;
                    return (
                      <Pressable
                        key={spd}
                        onPress={() => {
                          hapticTap();
                          void updateSettings({ playback_rate: spd });
                        }}
                        style={[
                          styles.optionChip,
                          active && { backgroundColor: accent, borderColor: accent },
                        ]}
                      >
                        <Text style={[styles.optionChipText, active && { color: '#ffffff' }]}>
                          {spd}x
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Autoplay (nieskończone radio ∞)</Text>
                  <Text style={styles.navRowSub}>
                    Automatycznie dobiera i gra podobne utwory po zakończeniu kolejki
                  </Text>
                </View>
                <Switch
                  value={autoplayEnabled}
                  onValueChange={() => toggleAutoplay()}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>

              <View style={styles.divider} />

              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Normalizacja głośności</Text>
                  <Text style={styles.navRowSub}>
                    Wyrównuje poziom dźwięku między cichymi i głośnymi utworami
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.normalize_volume)}
                  onValueChange={(val) => void updateSettings({ normalize_volume: val })}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>
            </View>

            <Text style={styles.groupLabel}>Jakość dźwięku i pobierania</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <Text style={styles.navRowTitle}>Streaming online</Text>
                <View style={styles.optionList}>
                  {QUALITY_OPTIONS.map((q) => {
                    const active = (settings.quality || '320 kbps') === q.value;
                    return (
                      <Pressable
                        key={`stream_${q.value}`}
                        onPress={() => {
                          hapticTap();
                          void updateSettings({ quality: q.value });
                        }}
                        style={[
                          styles.radioItem,
                          active && { borderColor: accent, backgroundColor: toColorWithAlpha(accent, 0.12) },
                        ]}
                      >
                        <Text style={styles.radioText}>{q.label}</Text>
                        {active ? <Check size={16} color={accent} /> : null}
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.navRowTitle, { marginTop: 14 }]}>Pobieranie Offline</Text>
                <View style={styles.optionList}>
                  {QUALITY_OPTIONS.map((q) => {
                    const active = (settings.offline_quality || '320 kbps') === q.value;
                    return (
                      <Pressable
                        key={`off_${q.value}`}
                        onPress={() => {
                          hapticTap();
                          void updateSettings({ offline_quality: q.value });
                        }}
                        style={[
                          styles.radioItem,
                          active && { borderColor: accent, backgroundColor: toColorWithAlpha(accent, 0.12) },
                        ]}
                      >
                        <Text style={styles.radioText}>{q.label}</Text>
                        {active ? <Check size={16} color={accent} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text style={styles.groupLabel}>Diagnostyka strumienia</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <Pressable
                  onPress={() => void runAudioTest()}
                  disabled={testingAudio}
                  style={[styles.primaryBtn, { backgroundColor: accent }]}
                >
                  {testingAudio ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Headphones size={16} color="#ffffff" />
                  )}
                  <Text style={styles.primaryBtnText}>Testuj silnik audio (iOS / Android)</Text>
                </Pressable>
                {testResult ? <Text style={styles.diagText}>{testResult}</Text> : null}
              </View>
            </View>
          </>
        ) : null}

        {/* ======================== TAB: WYGLĄD ======================== */}
        {section === 'appearance' ? (
          <>
            <Text style={styles.groupLabel}>Motywy kolorystyczne (1:1 z Desktopem)</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <View style={styles.themeGrid}>
                  {THEME_PRESETS.map((preset) => {
                    const active =
                      (settings.accent_color || '#E0315B').toLowerCase() ===
                      preset.accent.toLowerCase();
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => {
                          hapticTap();
                          void updateSettings({
                            accent_color: preset.accent,
                            bg_gradient_start: preset.bg1,
                            bg_gradient_end: preset.bg2,
                            dynamic_bg: preset.bgMode,
                          });
                        }}
                        style={[
                          styles.themeCard,
                          active && { borderColor: preset.accent, backgroundColor: toColorWithAlpha(preset.accent, 0.14) },
                        ]}
                      >
                        <View style={[styles.swatch, { backgroundColor: preset.accent }]}>
                          {active ? <Check size={13} color="#ffffff" /> : null}
                        </View>
                        <Text style={styles.themeName} numberOfLines={1}>
                          {preset.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text style={styles.groupLabel}>Dynamiczne tło aplikacji</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <View style={styles.optionList}>
                  {BG_MODES.map((m) => {
                    const active = settings.dynamic_bg === m.value;
                    return (
                      <Pressable
                        key={m.value}
                        onPress={() => {
                          hapticTap();
                          void updateSettings({ dynamic_bg: m.value });
                        }}
                        style={[
                          styles.radioItem,
                          active && { borderColor: accent, backgroundColor: toColorWithAlpha(accent, 0.12) },
                        ]}
                      >
                        <View style={styles.flex1}>
                          <Text style={styles.radioText}>{m.title}</Text>
                          <Text style={styles.navRowSub}>{m.desc}</Text>
                        </View>
                        {active ? <Check size={16} color={accent} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.paddedBlock}>
                <View style={styles.rowBetween}>
                  <Text style={styles.navRowTitle}>Intensywność aury tła</Text>
                  <Text style={styles.valueTag}>{settings.bg_intensity ?? 72}%</Text>
                </View>
                <Slider
                  minimumValue={0}
                  maximumValue={100}
                  step={2}
                  value={settings.bg_intensity ?? 72}
                  minimumTrackTintColor={accent}
                  maximumTrackTintColor="rgba(255,255,255,0.16)"
                  thumbTintColor="#ffffff"
                  onSlidingComplete={(val) => void updateSettings({ bg_intensity: Math.round(val) })}
                />

                <View style={[styles.rowBetween, { marginTop: 10 }]}>
                  <Text style={styles.navRowTitle}>Winieta kinowa (głębia czerni)</Text>
                  <Text style={styles.valueTag}>{settings.bg_vignette ?? 42}%</Text>
                </View>
                <Slider
                  minimumValue={0}
                  maximumValue={100}
                  step={2}
                  value={settings.bg_vignette ?? 42}
                  minimumTrackTintColor={accent}
                  maximumTrackTintColor="rgba(255,255,255,0.16)"
                  thumbTintColor="#ffffff"
                  onSlidingComplete={(val) => void updateSettings({ bg_vignette: Math.round(val) })}
                />

                <View style={[styles.rowBetween, { marginTop: 10 }]}>
                  <Text style={styles.navRowTitle}>Krycie paneli i MiniPlayera</Text>
                  <Text style={styles.valueTag}>{settings.panel_opacity ?? 76}%</Text>
                </View>
                <Slider
                  minimumValue={40}
                  maximumValue={100}
                  step={2}
                  value={settings.panel_opacity ?? 76}
                  minimumTrackTintColor={accent}
                  maximumTrackTintColor="rgba(255,255,255,0.16)"
                  thumbTintColor="#ffffff"
                  onSlidingComplete={(val) => void updateSettings({ panel_opacity: Math.round(val) })}
                />
              </View>
            </View>
          </>
        ) : null}

        {/* ======================== TAB: TEKST ======================== */}
        {section === 'lyrics' ? (
          <>
            <Text style={styles.groupLabel}>Podgląd sceny tekstu na żywo</Text>
            <View style={[styles.previewBox, { borderColor: toColorWithAlpha(accent, 0.35) }]}>
              <Text
                style={[
                  styles.previewLine,
                  {
                    textAlign: previewAlign,
                    fontFamily: previewFont,
                    fontSize: Math.max(13, previewSize - 3),
                    color: `rgba(255,255,255,${previewInactiveOpacity})`,
                  },
                ]}
              >
                Poprzedni wers już wybrzmiał w głośnikach
              </Text>
              <Text
                style={[
                  styles.previewLineActive,
                  {
                    textAlign: previewAlign,
                    fontFamily: previewFont,
                    fontSize: previewSize,
                    color:
                      settings.lyrics_style === 'neon_aura' || settings.lyrics_style === 'karaoke_bounce'
                        ? accent
                        : '#ffffff',
                  },
                ]}
              >
                {settings.lyrics_word_sync ? (
                  <>
                    <Text style={{ color: '#ffffff' }}>Aktywny wers </Text>
                    <Text style={{ color: accent }}>świeci słowo po słowie</Text>
                  </>
                ) : (
                  'Aktywny wers wyświetla się idealnie na środku'
                )}
              </Text>
              <Text
                style={[
                  styles.previewLine,
                  {
                    textAlign: previewAlign,
                    fontFamily: previewFont,
                    fontSize: Math.max(13, previewSize - 2),
                    color: `rgba(255,255,255,${previewInactiveOpacity + 0.12})`,
                  },
                ]}
              >
                Następna linijka czeka na wejście bitu
              </Text>
            </View>

            <Text style={styles.groupLabel}>Styl animacji tekstu</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <View style={styles.optionList}>
                  {LYRICS_STYLE_OPTIONS.map((opt) => {
                    const active = (settings.lyrics_style || 'apple_focus') === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => {
                          hapticTap();
                          void updateSettings({ lyrics_style: opt.id });
                        }}
                        style={[
                          styles.radioItem,
                          active && { borderColor: accent, backgroundColor: toColorWithAlpha(accent, 0.14) },
                        ]}
                      >
                        <View style={styles.flex1}>
                          <Text style={styles.radioText}>{opt.name}</Text>
                          <Text style={styles.navRowSub}>{opt.desc}</Text>
                        </View>
                        {active ? <Check size={16} color={accent} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text style={styles.groupLabel}>Typografia i układ</Text>
            <View style={styles.groupCard}>
              <View style={styles.paddedBlock}>
                <View style={styles.rowCenterGap}>
                  <Type size={15} color={accent} />
                  <Text style={styles.navRowTitle}>Krój czcionki</Text>
                </View>
                <View style={[styles.wrapChips, { marginTop: 10 }]}>
                  {LYRICS_FONT_OPTIONS.map((f) => {
                    const active = (settings.lyrics_font || 'modern') === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => {
                          hapticTap();
                          void updateSettings({ lyrics_font: f.id });
                        }}
                        style={[
                          styles.optionChip,
                          active && { backgroundColor: accent, borderColor: accent },
                        ]}
                      >
                        <Text style={[styles.optionChipText, active && { color: '#ffffff' }]}>
                          {f.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={[styles.rowBetween, { marginTop: 14 }]}>
                  <Text style={styles.navRowTitle}>Rozmiar czcionki</Text>
                  <Text style={styles.valueTag}>{settings.lyrics_size || 26} px</Text>
                </View>
                <Slider
                  minimumValue={18}
                  maximumValue={36}
                  step={1}
                  value={settings.lyrics_size || 26}
                  minimumTrackTintColor={accent}
                  maximumTrackTintColor="rgba(255,255,255,0.16)"
                  thumbTintColor="#ffffff"
                  onSlidingComplete={(val) => void updateSettings({ lyrics_size: Math.round(val) })}
                />

                <View style={[styles.rowBetween, { marginTop: 10 }]}>
                  <Text style={styles.navRowTitle}>Wyrównanie tekstu</Text>
                  <View style={styles.segmentedMini}>
                    <Pressable
                      onPress={() => void updateSettings({ lyrics_align: 'left' })}
                      style={[
                        styles.segmentedMiniBtn,
                        settings.lyrics_align !== 'center' && { backgroundColor: accent },
                      ]}
                    >
                      <Text style={styles.segmentedMiniText}>Do lewej</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void updateSettings({ lyrics_align: 'center' })}
                      style={[
                        styles.segmentedMiniBtn,
                        settings.lyrics_align === 'center' && { backgroundColor: accent },
                      ]}
                    >
                      <Text style={styles.segmentedMiniText}>Środek</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Rozmycie nieaktywnych wersów</Text>
                  <Text style={styles.navRowSub}>Głębia ostrości znana z Apple Music</Text>
                </View>
                <Switch
                  value={Boolean(settings.lyrics_blur_inactive)}
                  onValueChange={(val) => void updateSettings({ lyrics_blur_inactive: val })}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>

              <View style={styles.dividerInset} />

              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Synchronizacja słowo po słowie</Text>
                  <Text style={styles.navRowSub}>Podświetlanie kolejnych słów w czasie rzeczywistym</Text>
                </View>
                <Switch
                  value={Boolean(settings.lyrics_word_sync)}
                  onValueChange={(val) => void updateSettings({ lyrics_word_sync: val })}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>

              <View style={styles.dividerInset} />

              <View style={styles.switchRow}>
                <View style={styles.flex1}>
                  <Text style={styles.navRowTitle}>Czysta scena w odtwarzaczu</Text>
                  <Text style={styles.navRowSub}>Więcej przestrzeni dla tekstu podczas śpiewania</Text>
                </View>
                <Switch
                  value={Boolean(settings.lyrics_clean_stage)}
                  onValueChange={(val) => void updateSettings({ lyrics_clean_stage: val })}
                  trackColor={{ false: 'rgba(255,255,255,0.16)', true: accent }}
                  thumbColor="#ffffff"
                />
              </View>
            </View>
          </>
        ) : null}

        {/* ======================== TAB: PAMIĘĆ ======================== */}
        {section === 'storage' ? (
          <>
            <Text style={styles.groupLabel}>Zajęte miejsce na urządzeniu</Text>
            <View style={styles.storageStatsGrid}>
              <View style={styles.statBox}>
                <HardDrive size={18} color={accent} />
                <Text style={styles.statVal}>{formatBytes(totalOfflineBytes)}</Text>
                <Text style={styles.statSub}>{offlineList.length} utworów Offline</Text>
              </View>
              <View style={styles.statBox}>
                <Sliders size={18} color="#34d399" />
                <Text style={styles.statVal}>{formatBytes(cacheStats.totalBytes)}</Text>
                <Text style={styles.statSub}>{cacheStats.fileCount} plików cache</Text>
              </View>
            </View>

            <View style={[styles.actionGrid, { marginTop: 10 }]}>
              <Pressable onPress={handleClearCache} style={styles.secondaryBtn}>
                <Trash2 size={15} color="#ffffff" />
                <Text style={styles.secondaryBtnText}>Wyczyść cache</Text>
              </Pressable>
              <Pressable
                onPress={confirmClearAllOffline}
                disabled={offlineList.length === 0}
                style={[
                  styles.dangerBtn,
                  offlineList.length === 0 && { opacity: 0.45 },
                ]}
              >
                <Trash2 size={15} color="#f87171" />
                <Text style={[styles.secondaryBtnText, { color: '#f87171' }]}>
                  Usuń wszystkie Offline
                </Text>
              </Pressable>
            </View>

            <Text style={[styles.groupLabel, { marginTop: 20 }]}>
              Zarządzaj pobranymi utworami ({offlineList.length})
            </Text>
            {offlineList.length === 0 ? (
              <View style={styles.groupCard}>
                <View style={styles.paddedBlock}>
                  <Text style={styles.cardMuted}>
                    Nie masz jeszcze żadnych pobranych utworów Offline. Dotknij ikony „•••” przy
                    dowolnym utworze i wybierz „Pobierz Offline”.
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.groupCard}>
                {offlineList.map((rec, idx) => (
                  <React.Fragment key={rec.query}>
                    {idx > 0 ? <View style={styles.dividerInset} /> : null}
                    <View style={styles.offlineItemRow}>
                      <Pressable
                        onPress={() =>
                          void playTrack(
                            {
                              query: rec.query,
                              title: rec.title,
                              artist: rec.artist,
                              cover: rec.coverUrl,
                            },
                            offlineList.map((r) => r.query),
                            'Pobrane Offline',
                          )
                        }
                        style={styles.offlineItemMain}
                      >
                        <TrackCover uri={rec.coverUrl} query={rec.query} size={44} radius={9} />
                        <View style={styles.flex1}>
                          <Text style={styles.navRowTitle} numberOfLines={1}>
                            {rec.title}
                          </Text>
                          <Text style={styles.navRowSub} numberOfLines={1}>
                            {rec.artist} • {formatBytes(rec.sizeBytes)}
                          </Text>
                        </View>
                        <Play size={14} color="#a1a1aa" />
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                          void removeOffline(rec.query);
                        }}
                        hitSlop={8}
                        style={styles.offlineDeleteBtn}
                        accessibilityLabel="Usuń utwór offline"
                      >
                        <Trash2 size={15} color="#f87171" />
                      </Pressable>
                    </View>
                  </React.Fragment>
                ))}
              </View>
            )}
          </>
        ) : null}

        <View style={styles.footerPad} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: {
    color: '#a1a1aa',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  versionPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  versionText: {
    color: '#a1a1aa',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tabScroll: {
    maxHeight: 44,
    marginBottom: 10,
  },
  tabStrip: {
    gap: 8,
    alignItems: 'center',
    paddingVertical: 2,
  },
  tabChip: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  tabChipText: {
    color: '#d4d4d8',
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  groupLabel: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginTop: 14,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  paddedBlock: {
    padding: 14,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  profileName: {
    color: '#ffffff',
    fontSize: 16.5,
    fontWeight: '800',
  },
  profileSub: {
    color: '#a1a1aa',
    fontSize: 12,
    marginTop: 2,
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  dividerInset: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginLeft: 56,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '800',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  secondaryBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  dangerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(248,113,113,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.22)',
  },
  cardHeadline: {
    color: '#ffffff',
    fontSize: 15.5,
    fontWeight: '800',
    marginBottom: 4,
  },
  cardMuted: {
    color: '#a1a1aa',
    fontSize: 12.5,
    lineHeight: 18,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRowTitle: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '700',
  },
  navRowSub: {
    color: '#71717a',
    fontSize: 12,
    marginTop: 1,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(248,113,113,0.2)',
  },
  countPillText: {
    color: '#f87171',
    fontSize: 11.5,
    fontWeight: '800',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowCenterGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadgeText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  valueTag: {
    color: '#d4d4d8',
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  wrapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  optionChipText: {
    color: '#d4d4d8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
  },
  optionList: {
    gap: 7,
    marginTop: 10,
  },
  radioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  radioText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  diagText: {
    color: '#d4d4d8',
    fontSize: 12,
    marginTop: 10,
    fontWeight: '600',
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  themeCard: {
    width: '31.5%',
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    gap: 6,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeName: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  previewBox: {
    borderRadius: 18,
    backgroundColor: 'rgba(12,12,16,0.9)',
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 16,
    gap: 10,
  },
  previewLine: {
    fontWeight: '700',
  },
  previewLineActive: {
    fontWeight: '900',
  },
  segmentedMini: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 10,
    padding: 3,
    gap: 3,
  },
  segmentedMiniBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  segmentedMiniText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  storageStatsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(24,24,29,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 5,
  },
  statVal: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  statSub: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '600',
  },
  offlineItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    gap: 8,
  },
  offlineItemMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  offlineDeleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(248,113,113,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerPad: {
    height: 90,
  },
});
