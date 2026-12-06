import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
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
  Clock,
  Download,
  Heart,
  Infinity as InfinityIcon,
  Languages,
  ListMusic,
  ListPlus,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  RotateCcw,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
} from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { formatTime, getSongQueryStr, parseTrackDisplay } from '../lib/format';
import {
  findActiveLyricIndex,
  getLyricsFontFamily,
  LYRICS_STYLE_OPTIONS,
  splitLineWords,
} from '../lib/lyrics';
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
  const autoplayEnabled = useMusiXXStore((s) => s.autoplayEnabled);
  const autoplayLoading = useMusiXXStore((s) => s.autoplayLoading);
  const queue = useMusiXXStore((s) => s.queue);
  const queueIndex = useMusiXXStore((s) => s.queueIndex);
  const playlists = useMusiXXStore((s) => s.playlists);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const downloadingQueries = useMusiXXStore((s) => s.downloadingQueries);
  const settings = useMusiXXStore((s) => s.settings);
  const lyrics = useMusiXXStore((s) => s.lyrics);
  const lyricsTranslated = useMusiXXStore((s) => s.lyricsTranslated);
  const lyricsTranslating = useMusiXXStore((s) => s.lyricsTranslating);
  const lyricsOffsetSec = useMusiXXStore((s) => s.lyricsOffsetSec);
  const sleepTimerEndsAt = useMusiXXStore((s) => s.sleepTimerEndsAt);
  const sleepTimerTrackEnd = useMusiXXStore((s) => s.sleepTimerTrackEnd);
  const jamSession = useMusiXXStore((s) => s.jamSession);

  const togglePlayPause = useMusiXXStore((s) => s.togglePlayPause);
  const nextTrack = useMusiXXStore((s) => s.nextTrack);
  const prevTrack = useMusiXXStore((s) => s.prevTrack);
  const seekTo = useMusiXXStore((s) => s.seekTo);
  const toggleShuffle = useMusiXXStore((s) => s.toggleShuffle);
  const cycleRepeatMode = useMusiXXStore((s) => s.cycleRepeatMode);
  const toggleAutoplay = useMusiXXStore((s) => s.toggleAutoplay);
  const fillAutoplayQueue = useMusiXXStore((s) => s.fillAutoplayQueue);
  const toggleFavorite = useMusiXXStore((s) => s.toggleFavorite);
  const downloadOffline = useMusiXXStore((s) => s.downloadOffline);
  const setSaveSongModalQuery = useMusiXXStore((s) => s.setSaveSongModalQuery);
  const toggleLyricsTranslation = useMusiXXStore((s) => s.toggleLyricsTranslation);
  const adjustLyricsOffset = useMusiXXStore((s) => s.adjustLyricsOffset);
  const resetLyricsOffset = useMusiXXStore((s) => s.resetLyricsOffset);
  const setSleepTimer = useMusiXXStore((s) => s.setSleepTimer);
  const updateSettings = useMusiXXStore((s) => s.updateSettings);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const removeFromQueue = useMusiXXStore((s) => s.removeFromQueue);
  const clearQueue = useMusiXXStore((s) => s.clearQueue);
  const setShareCardOpen = useMusiXXStore((s) => s.setShareCardOpen);

  const [tab, setTab] = useState<PlayerViewTab>('player');
  const [slidingVal, setSlidingVal] = useState<number | null>(null);
  const [sleepSheetOpen, setSleepSheetOpen] = useState(false);
  const [manualScrollPaused, setManualScrollPaused] = useState(false);

  const lyricsScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const scrollViewHeightRef = useRef<number>(420);
  const lineLayoutsRef = useRef<Record<number, { y: number; height: number }>>({});
  const manualPauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const accent = settings.accent_color || '#E0315B';
  const qLower = currentQuery.toLowerCase();
  const favPl = playlists.find((p) => p.name.toLowerCase() === 'ulubione');
  const isFav = Boolean(favPl?.songs.some((x) => getSongQueryStr(x).toLowerCase() === qLower));
  const isOffline = Boolean(offlineTracks[qLower]);
  const isDownloading = Boolean(downloadingQueries[qLower]);

  const lyricsLines = lyrics.lines || [];
  const activeLineIdx = lyrics.synced
    ? findActiveLyricIndex(lyricsLines, positionSec, lyricsOffsetSec)
    : -1;

  // Reset measured Y-offsets whenever track changes
  useEffect(() => {
    lineLayoutsRef.current = {};
    setManualScrollPaused(false);
  }, [currentQuery, lyrics.query]);

  // Precompute word timings for karaoke word-by-word emphasis
  const wordsByLine = useMemo(
    () =>
      lyricsLines.map((line, i) =>
        splitLineWords(
          line,
          i + 1 < lyricsLines.length ? lyricsLines[i + 1].time : -1,
          durationSec,
        ),
      ),
    [lyricsLines, durationSec],
  );

  const scrollToActiveLine = (animated = true) => {
    if (tab !== 'lyrics' || activeLineIdx < 0 || !lyricsScrollRef.current) return;
    const rect = lineLayoutsRef.current[activeLineIdx];
    const vh = scrollViewHeightRef.current || 420;
    if (rect) {
      const targetY = Math.max(0, rect.y + rect.height / 2 - vh * 0.36);
      lyricsScrollRef.current.scrollTo({ y: targetY, animated });
    } else {
      lyricsScrollRef.current.scrollTo({
        y: Math.max(0, activeLineIdx * 68 - vh * 0.34),
        animated,
      });
    }
  };

  useEffect(() => {
    if (!open || tab !== 'lyrics' || activeLineIdx < 0 || manualScrollPaused) return;
    const timer = setTimeout(() => scrollToActiveLine(true), 45);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, activeLineIdx, manualScrollPaused]);

  const handleManualScrollDrag = () => {
    setManualScrollPaused(true);
    if (manualPauseTimerRef.current) clearTimeout(manualPauseTimerRef.current);
    manualPauseTimerRef.current = setTimeout(() => {
      setManualScrollPaused(false);
    }, 5000);
  };

  const displayPos = slidingVal !== null ? slidingVal : positionSec;
  const progressRatio = durationSec > 0 ? Math.min(1, Math.max(0, displayPos / durationSec)) : 0;

  const sleepMinsLeft = sleepTimerEndsAt
    ? Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60000))
    : null;
  const sleepActive = Boolean(sleepTimerEndsAt || sleepTimerTrackEnd);

  const cycleSpeed = () => {
    void Haptics.selectionAsync();
    const cur = settings.playback_rate || 1.0;
    const idx = SPEEDS.findIndex((x) => Math.abs(x - cur) < 0.05);
    const nextSpeed = SPEEDS[(idx + 1) % SPEEDS.length];
    void updateSettings({ playback_rate: nextSpeed });
  };

  const cycleLyricsStyle = () => {
    void Haptics.selectionAsync();
    const curId = settings.lyrics_style || 'apple_focus';
    const idx = LYRICS_STYLE_OPTIONS.findIndex((o) => o.id === curId);
    const nextOpt = LYRICS_STYLE_OPTIONS[(idx + 1) % LYRICS_STYLE_OPTIONS.length];
    void updateSettings({ lyrics_style: nextOpt.id });
  };

  const lyricsStyle = settings.lyrics_style || 'apple_focus';
  const baseFontSize = Math.max(17, Math.min(30, Number(settings.lyrics_size || 24)));
  const isCentered =
    settings.lyrics_align === 'center' || lyricsStyle === 'cinematic_center';
  const fontFamily = getLyricsFontFamily(settings.lyrics_font);
  const blurInactive = settings.lyrics_blur_inactive !== false;
  const wordSync = settings.lyrics_word_sync !== false;
  const activeStyleMeta =
    LYRICS_STYLE_OPTIONS.find((o) => o.id === lyricsStyle) || LYRICS_STYLE_OPTIONS[0];

  return (
    <Modal visible={open} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
      <View style={styles.root}>
        <LinearGradient colors={['#19141b', '#09090b', '#000000']} style={StyleSheet.absoluteFill} />
        {currentCover ? (
          <Image
            source={{ uri: currentCover }}
            style={[StyleSheet.absoluteFill, { opacity: 0.34 }]}
            contentFit="cover"
            blurRadius={75}
          />
        ) : null}
        <LinearGradient
          colors={[toColorWithAlpha(accent, 0.24), 'rgba(9,9,11,0.58)', 'rgba(0,0,0,0.94)']}
          style={StyleSheet.absoluteFill}
        />

        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          {/* Top Bar */}
          <View style={styles.header}>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} style={styles.iconBtn}>
              <ChevronDown size={25} color="#ffffff" />
            </Pressable>

            <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 8 }}>
              <Text style={styles.contextLabel}>ODTWARZASZ Z</Text>
              <Text style={styles.contextName} numberOfLines={1}>
                {jamSession?.active ? 'Wspólne słuchanie (Jam)' : queueContextName || 'Kolejka'}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => setSleepSheetOpen(true)}
                style={[
                  styles.speedChip,
                  sleepActive && { backgroundColor: toColorWithAlpha(accent, 0.28), borderColor: accent },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Moon size={13} color={sleepActive ? accent : '#e4e4e7'} />
                  {sleepMinsLeft ? (
                    <Text style={[styles.speedText, { color: accent }]}>{sleepMinsLeft}m</Text>
                  ) : sleepTimerTrackEnd ? (
                    <Text style={[styles.speedText, { color: accent }]}>1 utw.</Text>
                  ) : null}
                </View>
              </Pressable>

              <Pressable onPress={cycleSpeed} style={styles.speedChip}>
                <Text style={styles.speedText}>
                  {(settings.playback_rate || 1.0).toFixed(2).replace(/\.00$/, '')}x
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Segmented View Switcher */}
          <View style={styles.switcherWrap}>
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
                  style={[styles.switchPill, active && styles.switchPillActive]}
                >
                  <Text style={[styles.switchPillText, active && { color: '#09090b' }]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* TAB 1: PLAYER */}
          {tab === 'player' ? (
            <View style={styles.playerBody}>
              <View style={styles.artWrap}>
                <TrackCover uri={currentCover} query={currentQuery} size={295} radius={22} />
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
                  <Heart
                    size={24}
                    color={isFav ? accent : '#e4e4e7'}
                    fill={isFav ? accent : 'transparent'}
                  />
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
                  <SkipBack size={31} color="#ffffff" fill="#ffffff" />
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
                  <SkipForward size={31} color="#ffffff" fill="#ffffff" />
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
                    <CheckCircle2 size={15} color="#10B981" />
                  ) : (
                    <Download size={15} color="#e4e4e7" />
                  )}
                  <Text style={styles.footerPillText} numberOfLines={1}>
                    {isDownloading ? 'Pob...' : isOffline ? 'Offline' : 'Pobierz'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => currentQuery && setSaveSongModalQuery(currentQuery)}
                  style={styles.footerPill}
                >
                  <ListPlus size={15} color="#e4e4e7" />
                  <Text style={styles.footerPillText} numberOfLines={1}>Playlista</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    toggleAutoplay();
                  }}
                  style={[
                    styles.footerPill,
                    autoplayEnabled && {
                      backgroundColor: toColorWithAlpha(accent, 0.2),
                      borderColor: toColorWithAlpha(accent, 0.45),
                    },
                  ]}
                >
                  <InfinityIcon size={16} color={autoplayEnabled ? accent : '#a1a1aa'} />
                  <Text
                    style={[styles.footerPillText, autoplayEnabled && { color: '#ffffff' }]}
                    numberOfLines={1}
                  >
                    Auto
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => currentQuery && setShareCardOpen(true)}
                  style={styles.footerPill}
                >
                  <Share2 size={15} color="#e4e4e7" />
                  <Text style={styles.footerPillText} numberOfLines={1}>Karta</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* TAB 2: LYRICS */}
          {tab === 'lyrics' ? (
            <View style={{ flex: 1 }}>
              <View style={styles.lyricsHeader}>
                <View style={styles.lyricsToolbar}>
                  <Text style={styles.lyricsSourceText} numberOfLines={1}>
                    {lyrics.loading
                      ? 'Szukanie tekstu...'
                      : lyrics.found
                        ? `${lyrics.synced ? 'Zsynchronizowany' : 'Tekst utworu'} • ${lyrics.source || 'LRCLIB'}`
                        : 'Brak tekstu'}
                  </Text>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pressable onPress={cycleLyricsStyle} style={styles.toolPill}>
                      <Text style={styles.toolPillText}>{activeStyleMeta.name}</Text>
                    </Pressable>
                    {lyrics.found ? (
                      <Pressable
                        onPress={() => void toggleLyricsTranslation()}
                        style={[
                          styles.toolPill,
                          lyricsTranslated && {
                            backgroundColor: toColorWithAlpha(accent, 0.25),
                            borderColor: accent,
                          },
                        ]}
                      >
                        {lyricsTranslating ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <Languages size={14} color="#ffffff" />
                        )}
                        <Text style={styles.toolPillText}>{lyricsTranslated ? 'Oryginał' : 'PL'}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                {lyrics.synced ? (
                  <View style={styles.syncRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Clock size={12} color="#a1a1aa" />
                      <Text style={styles.syncLabel}>
                        Synchronizacja: {lyricsOffsetSec > 0 ? `+${lyricsOffsetSec}` : lyricsOffsetSec}s
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Pressable onPress={() => adjustLyricsOffset(-0.5)} style={styles.syncChip}>
                        <Minus size={12} color="#ffffff" />
                        <Text style={styles.syncChipText}>0.5s</Text>
                      </Pressable>
                      {lyricsOffsetSec !== 0 ? (
                        <Pressable onPress={resetLyricsOffset} style={styles.syncChip}>
                          <RotateCcw size={11} color={accent} />
                        </Pressable>
                      ) : null}
                      <Pressable onPress={() => adjustLyricsOffset(0.5)} style={styles.syncChip}>
                        <Plus size={12} color="#ffffff" />
                        <Text style={styles.syncChipText}>0.5s</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>

              <View style={{ flex: 1 }}>
                <ScrollView
                  ref={lyricsScrollRef}
                  onLayout={(e) => {
                    scrollViewHeightRef.current = e.nativeEvent.layout.height;
                  }}
                  onScrollBeginDrag={handleManualScrollDrag}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.lyricsContent}
                >
                  {lyrics.loading ? (
                    <View style={styles.emptyBox}>
                      <ActivityIndicator size="large" color={accent} />
                      <Text style={[styles.emptyText, { marginTop: 12 }]}>Pobieranie tekstu utworu...</Text>
                    </View>
                  ) : lyrics.synced && lyricsLines.length > 0 ? (
                    lyricsLines.map((line, i) => {
                      const isActive = i === activeLineIdx;
                      const dist = activeLineIdx >= 0 ? Math.abs(i - activeLineIdx) : 99;
                      const inactiveOpacity = !blurInactive
                        ? 0.56
                        : dist === 1
                          ? 0.48
                          : dist === 2
                            ? 0.3
                            : 0.18;
                      const trans = lyricsTranslated ? lyrics.translations?.[i] : undefined;
                      const words = wordsByLine[i] || [];
                      const effPos = positionSec + lyricsOffsetSec + 0.08;

                      const isKaraokeStyle = lyricsStyle === 'karaoke_bounce';
                      const isNeonStyle = lyricsStyle === 'neon_aura';
                      const lineSize =
                        isActive && (lyricsStyle === 'cinematic_center' || isKaraokeStyle)
                          ? baseFontSize + 2
                          : baseFontSize;

                      return (
                        <Pressable
                          key={`${line.time}_${i}`}
                          onLayout={(ev) => {
                            const { y, height } = ev.nativeEvent.layout;
                            lineLayoutsRef.current[i] = { y, height };
                          }}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            setManualScrollPaused(false);
                            void seekTo(line.time);
                          }}
                          style={[
                            styles.lyricLineBtn,
                            isActive &&
                              isKaraokeStyle && {
                                backgroundColor: toColorWithAlpha(accent, 0.14),
                                borderLeftWidth: 3,
                                borderLeftColor: accent,
                                paddingLeft: 12,
                                borderRadius: 12,
                              },
                            isActive &&
                              isNeonStyle && {
                                backgroundColor: toColorWithAlpha(accent, 0.1),
                                borderRadius: 14,
                                paddingHorizontal: 12,
                              },
                          ]}
                        >
                          <Text
                            style={[
                              styles.lyricLineText,
                              {
                                fontSize: lineSize,
                                lineHeight: Math.round(lineSize * 1.32),
                                textAlign: isCentered ? 'center' : 'left',
                                fontFamily,
                                color: isActive
                                  ? '#ffffff'
                                  : `rgba(255,255,255,${inactiveOpacity})`,
                              },
                              isActive &&
                                isNeonStyle && {
                                  textShadowColor: toColorWithAlpha(accent, 0.75),
                                  textShadowRadius: 14,
                                },
                            ]}
                          >
                            {isActive && wordSync && words.length > 0
                              ? words.map((w, wi) => {
                                  const sung = effPos >= w.start;
                                  const currentWord = effPos >= w.start && effPos <= w.end + 0.12;
                                  return (
                                    <Text
                                      key={wi}
                                      style={{
                                        color: currentWord
                                          ? lyricsStyle === 'karaoke_bounce' || isNeonStyle
                                            ? accent
                                            : '#ffffff'
                                          : sung
                                            ? '#ffffff'
                                            : 'rgba(255,255,255,0.52)',
                                      }}
                                    >
                                      {w.text}
                                      {wi < words.length - 1 ? ' ' : ''}
                                    </Text>
                                  );
                                })
                              : line.text}
                          </Text>

                          {trans ? (
                            <Text
                              style={[
                                styles.lyricTransText,
                                {
                                  textAlign: isCentered ? 'center' : 'left',
                                  color: isActive ? accent : 'rgba(255,255,255,0.42)',
                                },
                              ]}
                            >
                              {trans}
                            </Text>
                          ) : null}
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
                        <Text
                          key={i}
                          style={[
                            styles.lyricLinePlain,
                            {
                              fontSize: Math.max(16, baseFontSize - 5),
                              textAlign: isCentered ? 'center' : 'left',
                              fontFamily,
                            },
                          ]}
                        >
                          {line}
                        </Text>
                      ))
                  ) : (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyText}>Brak tekstu dla tego utworu.</Text>
                    </View>
                  )}
                </ScrollView>

                {manualScrollPaused && lyrics.synced ? (
                  <Pressable
                    onPress={() => {
                      setManualScrollPaused(false);
                      scrollToActiveLine(true);
                    }}
                    style={[styles.resumeSyncBtn, { borderColor: toColorWithAlpha(accent, 0.5) }]}
                  >
                    <Text style={styles.resumeSyncText}>Wróć do aktualnego wersu</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* TAB 3: QUEUE */}
          {tab === 'queue' ? (
            <View style={{ flex: 1, paddingHorizontal: 16 }}>
              <View style={styles.lyricsToolbar}>
                <Text style={styles.lyricsSourceText}>Następne w kolejce</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      toggleAutoplay();
                    }}
                    style={[
                      styles.toolPill,
                      autoplayEnabled && {
                        backgroundColor: toColorWithAlpha(accent, 0.22),
                        borderColor: accent,
                      },
                    ]}
                  >
                    <InfinityIcon size={14} color={autoplayEnabled ? accent : '#a1a1aa'} />
                    <Text style={styles.toolPillText}>
                      {autoplayEnabled ? 'Autoplay WŁ' : 'Autoplay WYŁ'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      void fillAutoplayQueue(true);
                    }}
                    style={styles.toolPill}
                    disabled={autoplayLoading}
                  >
                    {autoplayLoading ? (
                      <ActivityIndicator size="small" color={accent} />
                    ) : (
                      <Radio size={13} color={accent} />
                    )}
                    <Text style={styles.toolPillText}>Dobierz</Text>
                  </Pressable>
                  <Pressable onPress={clearQueue} style={styles.toolPill}>
                    <Trash2 size={14} color="#ef4444" />
                  </Pressable>
                </View>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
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

                <View style={styles.autoplayHintBox}>
                  {autoplayLoading ? (
                    <ActivityIndicator size="small" color={accent} />
                  ) : (
                    <InfinityIcon size={15} color={autoplayEnabled ? accent : '#71717a'} />
                  )}
                  <Text style={styles.autoplayHintText}>
                    {autoplayLoading
                      ? 'Dobieram podobne utwory w trybie Autoplay ∞...'
                      : autoplayEnabled
                        ? 'Autoplay ∞ aktywny — kolejne pasujące utwory zostaną automatycznie dodane na końcu kolejki.'
                        : 'Autoplay ∞ jest wyłączony — odtwarzanie zatrzyma się po ostatnim utworze.'}
                  </Text>
                </View>
              </ScrollView>
            </View>
          ) : null}

          {/* Sticky Compact Bar in Lyrics / Queue Tabs */}
          {tab !== 'player' && currentQuery ? (
            <View style={styles.stickyDeck}>
              <View style={styles.stickyProgressBg}>
                <View style={[styles.stickyProgressFill, { width: `${progressRatio * 100}%`, backgroundColor: accent }]} />
              </View>
              <View style={styles.stickyRow}>
                <Pressable
                  onPress={() => setTab('player')}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
                >
                  <TrackCover uri={currentCover} query={currentQuery} size={38} radius={8} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stickyTitle} numberOfLines={1}>
                      {currentTitle}
                    </Text>
                    <Text style={styles.stickySub} numberOfLines={1}>
                      {currentArtist} • {formatTime(displayPos)} / {formatTime(durationSec)}
                    </Text>
                  </View>
                </Pressable>

                <Pressable onPress={() => void prevTrack()} hitSlop={8} style={styles.stickyIconBtn}>
                  <SkipBack size={18} color="#ffffff" fill="#ffffff" />
                </Pressable>

                <Pressable
                  onPress={() => void togglePlayPause()}
                  style={[styles.stickyPlayBtn, { backgroundColor: '#ffffff' }]}
                >
                  {isPaused ? (
                    <Play size={16} color="#09090b" fill="#09090b" style={{ marginLeft: 1 }} />
                  ) : (
                    <Pause size={16} color="#09090b" fill="#09090b" />
                  )}
                </Pressable>

                <Pressable onPress={() => void nextTrack()} hitSlop={8} style={styles.stickyIconBtn}>
                  <SkipForward size={18} color="#ffffff" fill="#ffffff" />
                </Pressable>
              </View>
            </View>
          ) : null}
        </SafeAreaView>

        {/* Sleep Timer Modal Sheet */}
        <Modal
          visible={sleepSheetOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setSleepSheetOpen(false)}
        >
          <Pressable style={styles.sleepBackdrop} onPress={() => setSleepSheetOpen(false)}>
            <Pressable style={styles.sleepSheet} onPress={(e) => e.stopPropagation()}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Moon size={18} color={accent} />
                <Text style={styles.sleepTitle}>Wyłącznik czasowy</Text>
              </View>
              {(
                [
                  { label: 'Wyłączony', val: null },
                  { label: 'Po zakończeniu tego utworu', val: 'track_end' },
                  { label: 'Za 15 minut', val: 15 },
                  { label: 'Za 30 minut', val: 30 },
                  { label: 'Za 45 minut', val: 45 },
                  { label: 'Za 60 minut', val: 60 },
                ] as const
              ).map((opt) => (
                <Pressable
                  key={String(opt.val)}
                  onPress={() => {
                    setSleepTimer(opt.val);
                    setSleepSheetOpen(false);
                  }}
                  style={styles.sleepRow}
                >
                  <Text style={styles.sleepRowText}>{opt.label}</Text>
                </Pressable>
              ))}
            </Pressable>
          </Pressable>
        </Modal>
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
    color: 'rgba(255,255,255,0.58)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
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
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  speedText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  switcherWrap: {
    flexDirection: 'row',
    alignSelf: 'center',
    padding: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 4,
    marginBottom: 12,
  },
  switchPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  switchPillActive: {
    backgroundColor: '#ffffff',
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
    paddingBottom: 10,
  },
  artWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 16,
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
    color: 'rgba(255,255,255,0.72)',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 2,
  },
  metaIconBtn: {
    padding: 8,
  },
  sliderWrap: {
    marginTop: -4,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  timeText: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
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
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  footerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  footerPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  footerPillText: {
    color: '#f4f4f5',
    fontSize: 12.5,
    fontWeight: '700',
  },
  lyricsHeader: {
    paddingHorizontal: 18,
    paddingBottom: 6,
  },
  lyricsToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  lyricsSourceText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  toolPillText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '700',
  },
  syncRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    marginBottom: 6,
  },
  syncLabel: {
    color: '#a1a1aa',
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  syncChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  syncChipText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  lyricsContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 140,
  },
  lyricLineBtn: {
    paddingVertical: 10,
    marginVertical: 2,
  },
  lyricLineText: {
    fontWeight: '800',
  },
  lyricLinePlain: {
    color: '#f4f4f5',
    lineHeight: 26,
    marginBottom: 8,
    fontWeight: '600',
  },
  lyricTransText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  resumeSyncBtn: {
    position: 'absolute',
    bottom: 14,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(18,18,22,0.92)',
    borderWidth: 1,
  },
  resumeSyncText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyBox: {
    paddingVertical: 64,
    alignItems: 'center',
  },
  emptyText: {
    color: '#a1a1aa',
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
  stickyDeck: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(12,12,16,0.9)',
  },
  stickyProgressBg: {
    height: 2.5,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  stickyProgressFill: {
    height: 2.5,
  },
  stickyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  stickyTitle: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  stickySub: {
    color: '#a1a1aa',
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  stickyIconBtn: {
    padding: 6,
  },
  stickyPlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sleepBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    padding: 24,
  },
  sleepSheet: {
    backgroundColor: '#16161c',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 16,
  },
  sleepTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
  },
  sleepRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  sleepRowText: {
    color: '#f4f4f5',
    fontSize: 15,
    fontWeight: '600',
  },
  autoplayHintBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  autoplayHintText: {
    flex: 1,
    color: '#a1a1aa',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
});
