import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  CheckCircle2,
  ChevronDown,
  Download,
  Heart,
  Languages,
  ListMusic,
  ListPlus,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { formatTime, getSongQueryStr, parseTrackDisplay } from '../lib/format';
import { findActiveLyricIndex } from '../lib/lyrics';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from '../components/TrackCover';

type PlayerViewTab = 'player' | 'lyrics' | 'queue';

const SPEEDS = [1.0, 1.15, 1.25, 1.5, 0.85];

export function NowPlayingModal() {
  const open = useMusiXXStore((s) => s.nowPlayingOpen);
  const setOpen = useMusiXXStore((s) => s.setNowPlayingOpen);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);

  const currentQuery = useMusiXXStore((s) => s.currentQuery);
  const currentTitle = useMusiXXStore((s) => s.currentTitle);
  const currentArtist = useMusiXXStore((s) => s.currentArtist);
  const currentCover = useMusiXXStore((s) => s.currentCover);
  const queueContextName = useMusiXXStore((s) => s.queueContextName);
  const isPaused = useMusiXXStore((s) => s.isPaused);
  const isLoadingTrack = useMusiXXStore((s) => s.isLoadingTrack);
  const positionSec = useMusiXXStore((s) => s.positionSec);
  const durationSec = useMusiXXStore((s) => s.durationSec);
  const shuffle = useMusiXXStore((s) => s.shuffle);
  const repeatMode = useMusiXXStore((s) => s.repeatMode);
  const queue = useMusiXXStore((s) => s.queue);
  const queueIndex = useMusiXXStore((s) => s.queueIndex);
  const playlists = useMusiXXStore((s) => s.playlists);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const downloadingQueries = useMusiXXStore((s) => s.downloadingQueries);
  const settings = useMusiXXStore((s) => s.settings);
  const lyrics = useMusiXXStore((s) => s.lyrics);
  const lyricsTranslated = useMusiXXStore((s) => s.lyricsTranslated);
  const lyricsTranslating = useMusiXXStore((s) => s.lyricsTranslating);
  const jamSession = useMusiXXStore((s) => s.jamSession);

  const togglePlayPause = useMusiXXStore((s) => s.togglePlayPause);
  const nextTrack = useMusiXXStore((s) => s.nextTrack);
  const prevTrack = useMusiXXStore((s) => s.prevTrack);
  const seekTo = useMusiXXStore((s) => s.seekTo);
  const toggleShuffle = useMusiXXStore((s) => s.toggleShuffle);
  const cycleRepeatMode = useMusiXXStore((s) => s.cycleRepeatMode);
  const toggleFavorite = useMusiXXStore((s) => s.toggleFavorite);
  const downloadOffline = useMusiXXStore((s) => s.downloadOffline);
  const setSaveSongModalQuery = useMusiXXStore((s) => s.setSaveSongModalQuery);
  const toggleLyricsTranslation = useMusiXXStore((s) => s.toggleLyricsTranslation);
  const updateSettings = useMusiXXStore((s) => s.updateSettings);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const removeFromQueue = useMusiXXStore((s) => s.removeFromQueue);
  const clearQueue = useMusiXXStore((s) => s.clearQueue);
  const setShareCardOpen = useMusiXXStore((s) => s.setShareCardOpen);

  const [tab, setTab] = useState<PlayerViewTab>('player');
  const [slidingVal, setSlidingVal] = useState<number | null>(null);
  const lyricsScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const accent = settings.accent_color || '#E0315B';
  const qLower = currentQuery.toLowerCase();
  const favPl = playlists.find((p) => p.name.toLowerCase() === 'ulubione');
  const isFav = Boolean(favPl?.songs.some((x) => getSongQueryStr(x).toLowerCase() === qLower));
  const isOffline = Boolean(offlineTracks[qLower]);
  const isDownloading = Boolean(downloadingQueries[qLower]);

  const activeLineIdx = lyrics.synced ? findActiveLyricIndex(lyrics.lines, positionSec, 0) : -1;

  useEffect(() => {
    if (tab === 'lyrics' && activeLineIdx >= 0 && lyricsScrollRef.current) {
      lyricsScrollRef.current.scrollTo({
        y: Math.max(0, activeLineIdx * 52 - 140),
        animated: true,
      });
    }
  }, [tab, activeLineIdx]);

  const displayPos = slidingVal !== null ? slidingVal : positionSec;

  const cycleSpeed = () => {
    const cur = settings.playback_rate || 1.0;
    const idx = SPEEDS.findIndex((x) => Math.abs(x - cur) < 0.05);
    const nextSpeed = SPEEDS[(idx + 1) % SPEEDS.length];
    void updateSettings({ playback_rate: nextSpeed });
  };

  return (
    <Modal visible={open} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
      <View style={styles.root}>
        <LinearGradient colors={['#1d151d', '#09090b', '#000000']} style={StyleSheet.absoluteFill} />
        {currentCover ? (
          <Image
            source={{ uri: currentCover }}
            style={[StyleSheet.absoluteFill, { opacity: 0.36 }]}
            contentFit="cover"
            blurRadius={75}
          />
        ) : null}
        <LinearGradient
          colors={[toColorWithAlpha(accent, 0.25), 'rgba(9,9,11,0.55)', 'rgba(0,0,0,0.92)']}
          style={StyleSheet.absoluteFill}
        />

        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          {/* Top Bar */}
          <View style={styles.header}>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} style={styles.iconBtn}>
              <ChevronDown size={26} color="#ffffff" />
            </Pressable>

            <View style={{ alignItems: 'center', flex: 1 }}>
              <Text style={styles.contextLabel}>ODTWARZASZ Z</Text>
              <Text style={styles.contextName} numberOfLines={1}>
                {jamSession?.active ? 'Wspólne słuchanie (Jam)' : queueContextName || 'Kolejka'}
              </Text>
            </View>

            <Pressable onPress={cycleSpeed} style={styles.speedChip}>
              <Text style={styles.speedText}>{(settings.playback_rate || 1.0).toFixed(2).replace(/\.00$/, '')}x</Text>
            </Pressable>
          </View>

          {/* View Switcher Pill */}
          <View style={styles.switcherRow}>
            {(
              [
                { id: 'player', label: 'Odtwarzacz' },
                { id: 'lyrics', label: 'Tekst' },
                { id: 'queue', label: `Kolejka (${queue.length})` },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setTab(item.id)}
                  style={[styles.switchPill, active && { backgroundColor: '#ffffff' }]}
                >
                  <Text style={[styles.switchPillText, active && { color: '#09090b' }]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {tab === 'player' ? (
            <View style={styles.playerBody}>
              <View style={styles.artWrap}>
                <TrackCover uri={currentCover} query={currentQuery} size={300} radius={22} />
              </View>

              <View style={styles.trackMetaRow}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {jamSession?.active ? <Radio size={15} color={accent} /> : null}
                    <Text style={styles.trackTitle} numberOfLines={1}>
                      {currentTitle || 'Wybierz utwór'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      if (!currentArtist) return;
                      setOpen(false);
                      pushScreen({ kind: 'artist', name: currentArtist });
                    }}
                  >
                    <Text style={styles.trackArtist} numberOfLines={1}>
                      {currentArtist || 'MusiXX'}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    if (currentQuery) void toggleFavorite(currentQuery);
                  }}
                  style={styles.metaIconBtn}
                >
                  <Heart size={24} color={isFav ? accent : '#e4e4e7'} fill={isFav ? accent : 'transparent'} />
                </Pressable>
              </View>

              {/* Progress Slider */}
              <View style={styles.sliderWrap}>
                <Slider
                  minimumValue={0}
                  maximumValue={Math.max(1, durationSec)}
                  value={Math.min(displayPos, Math.max(1, durationSec))}
                  minimumTrackTintColor={accent}
                  maximumTrackTintColor="rgba(255,255,255,0.22)"
                  thumbTintColor="#ffffff"
                  onValueChange={(v) => setSlidingVal(v)}
                  onSlidingComplete={(v) => {
                    setSlidingVal(null);
                    void seekTo(v);
                  }}
                />
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>{formatTime(displayPos)}</Text>
                  <Text style={styles.timeText}>{formatTime(durationSec)}</Text>
                </View>
              </View>

              {/* Primary Transport Controls */}
              <View style={styles.transportRow}>
                <Pressable onPress={toggleShuffle} style={styles.transportSubBtn}>
                  <Shuffle size={22} color={shuffle ? accent : '#a1a1aa'} />
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void prevTrack();
                  }}
                  style={styles.transportSkipBtn}
                >
                  <SkipBack size={32} color="#ffffff" fill="#ffffff" />
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    void togglePlayPause();
                  }}
                  style={styles.bigPlayBtn}
                >
                  {isLoadingTrack ? (
                    <ActivityIndicator size="large" color="#09090b" />
                  ) : isPaused ? (
                    <Play size={34} color="#09090b" fill="#09090b" style={{ marginLeft: 4 }} />
                  ) : (
                    <Pause size={34} color="#09090b" fill="#09090b" />
                  )}
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void nextTrack();
                  }}
                  style={styles.transportSkipBtn}
                >
                  <SkipForward size={32} color="#ffffff" fill="#ffffff" />
                </Pressable>

                <Pressable onPress={cycleRepeatMode} style={styles.transportSubBtn}>
                  {repeatMode === 'one' ? (
                    <Repeat1 size={22} color={accent} />
                  ) : (
                    <Repeat size={22} color={repeatMode === 'all' ? accent : '#a1a1aa'} />
                  )}
                </Pressable>
              </View>

              {/* Quick Actions Footer */}
              <View style={styles.footerActions}>
                <Pressable
                  onPress={() => currentQuery && void downloadOffline(currentQuery)}
                  disabled={isOffline || isDownloading || !currentQuery}
                  style={styles.footerPill}
                >
                  {isDownloading ? (
                    <ActivityIndicator size="small" color={accent} />
                  ) : isOffline ? (
                    <CheckCircle2 size={17} color="#10B981" />
                  ) : (
                    <Download size={17} color="#e4e4e7" />
                  )}
                  <Text style={styles.footerPillText}>
                    {isDownloading ? 'Pobieranie...' : isOffline ? 'Offline gotowe' : 'Pobierz offline'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => currentQuery && setSaveSongModalQuery(currentQuery)}
                  style={styles.footerPill}
                >
                  <ListPlus size={17} color="#e4e4e7" />
                  <Text style={styles.footerPillText}>Do playlisty</Text>
                </Pressable>

                <Pressable
                  onPress={() => currentQuery && setShareCardOpen(true)}
                  style={styles.footerPill}
                >
                  <Share2 size={17} color="#e4e4e7" />
                  <Text style={styles.footerPillText}>Karta</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {tab === 'lyrics' ? (
            <View style={{ flex: 1, paddingHorizontal: 18 }}>
              <View style={styles.lyricsToolbar}>
                <Text style={styles.lyricsSourceText}>
                  {lyrics.loading
                    ? 'Szukanie tekstu...'
                    : lyrics.found
                      ? `${lyrics.synced ? 'Tekst zsynchronizowany' : 'Tekst utworu'} • ${lyrics.source || 'LRCLIB'}`
                      : 'Nie znaleziono tekstu'}
                </Text>

                {lyrics.found ? (
                  <Pressable
                    onPress={() => void toggleLyricsTranslation()}
                    style={[
                      styles.translateBtn,
                      lyricsTranslated && { backgroundColor: toColorWithAlpha(accent, 0.25), borderColor: accent },
                    ]}
                  >
                    {lyricsTranslating ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Languages size={15} color="#ffffff" />
                    )}
                    <Text style={styles.translateBtnText}>{lyricsTranslated ? 'Oryginał' : 'Przetłumacz PL'}</Text>
                  </Pressable>
                ) : null}
              </View>

              <ScrollView ref={lyricsScrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
                {lyrics.synced && lyrics.lines ? (
                  lyrics.lines.map((line, i) => {
                    const isActive = i === activeLineIdx;
                    const trans = lyricsTranslated ? lyrics.translations?.[i] : undefined;
                    return (
                      <Pressable key={`${line.time}_${i}`} onPress={() => void seekTo(line.time)} style={styles.lyricLineBtn}>
                        <Text
                          style={[
                            styles.lyricLineText,
                            isActive ? styles.lyricLineActive : styles.lyricLineInactive,
                          ]}
                        >
                          {line.text}
                        </Text>
                        {trans ? <Text style={[styles.lyricTransText, { color: accent }]}>{trans}</Text> : null}
                      </Pressable>
                    );
                  })
                ) : lyrics.plain ? (
                  (lyricsTranslated && lyrics.translations && lyrics.translations.length > 0
                    ? lyrics.translations.join('\n')
                    : lyrics.plain
                  )
                    .split(/\r?\n/)
                    .map((line, i) => (
                      <Text key={i} style={[styles.lyricLineText, styles.lyricLinePlain]}>
                        {line}
                      </Text>
                    ))
                ) : (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>Brak tekstu dla tego utworu.</Text>
                  </View>
                )}
              </ScrollView>
            </View>
          ) : null}

          {tab === 'queue' ? (
            <View style={{ flex: 1, paddingHorizontal: 16 }}>
              <View style={styles.lyricsToolbar}>
                <Text style={styles.lyricsSourceText}>Następne w kolejce</Text>
                <Pressable onPress={clearQueue} style={styles.translateBtn}>
                  <Trash2 size={14} color="#ef4444" />
                  <Text style={styles.translateBtnText}>Wyczyść</Text>
                </Pressable>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                {queue.map((item, idx) => {
                  const p = parseTrackDisplay(item);
                  const isCurrent = idx === queueIndex;
                  return (
                    <Pressable
                      key={`${p.query}_${idx}`}
                      onPress={() => void playTrack(item, queue, queueContextName)}
                      style={[styles.qRow, isCurrent && { backgroundColor: toColorWithAlpha(accent, 0.16) }]}
                    >
                      <TrackCover uri={p.cover} query={p.query} size={42} radius={8} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.qTitle, isCurrent && { color: accent }]} numberOfLines={1}>
                          {p.title}
                        </Text>
                        <Text style={styles.qArtist} numberOfLines={1}>
                          {p.artist}
                        </Text>
                      </View>
                      {!isCurrent ? (
                        <Pressable onPress={() => removeFromQueue(idx)} hitSlop={8} style={{ padding: 6 }}>
                          <ListMusic size={16} color="#71717a" />
                        </Pressable>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
  },
  iconBtn: {
    padding: 6,
  },
  contextLabel: {
    color: '#a1a1aa',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  contextName: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
    marginTop: 1,
  },
  speedChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  speedText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  switcherRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  switchPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  switchPillText: {
    color: '#d4d4d8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  playerBody: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-evenly',
  },
  artWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
  },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    flexShrink: 1,
  },
  trackArtist: {
    color: '#d4d4d8',
    fontSize: 15.5,
    fontWeight: '600',
    marginTop: 3,
  },
  metaIconBtn: {
    padding: 6,
  },
  sliderWrap: {
    marginTop: 4,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  timeText: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  transportSubBtn: {
    padding: 10,
  },
  transportSkipBtn: {
    padding: 10,
  },
  bigPlayBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  footerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  footerPillText: {
    color: '#f4f4f5',
    fontSize: 12.5,
    fontWeight: '700',
  },
  lyricsToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  lyricsSourceText: {
    color: '#a1a1aa',
    fontSize: 12.5,
    fontWeight: '700',
  },
  translateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  translateBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  lyricLineBtn: {
    paddingVertical: 9,
  },
  lyricLineText: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 30,
  },
  lyricLineActive: {
    color: '#ffffff',
  },
  lyricLineInactive: {
    color: 'rgba(255,255,255,0.34)',
  },
  lyricLinePlain: {
    color: '#f4f4f5',
    fontSize: 17,
    lineHeight: 26,
    marginBottom: 4,
  },
  lyricTransText: {
    fontSize: 14.5,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    color: '#71717a',
    fontSize: 15,
    fontWeight: '600',
  },
  qRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    marginBottom: 4,
  },
  qTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  qArtist: {
    color: '#a1a1aa',
    fontSize: 12,
  },
});
