import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Clock,
  Disc3,
  Headphones,
  ListMusic,
  Pause,
  Play,
  Share2,
  Sparkles,
  X,
} from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { parseTrackDisplay } from '../lib/format';
import { buildWrappedViewModel } from '../lib/wrapped';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { AvatarCircle } from '../components/AvatarCircle';
import { TrackCover } from '../components/TrackCover';

const SLIDE_COUNT = 7;
const SLIDE_DURATION_MS = 7000;
const SLIDE_ACCENTS = ['#E0315B', '#F59E0B', '#3B82F6', '#10B981', '#E0315B', '#F97316', '#E0315B'];

export function WrappedModal() {
  const open = useMusiXXStore((s) => s.wrappedOpen);
  const closeWrapped = useMusiXXStore((s) => s.closeWrapped);
  const stats = useMusiXXStore((s) => s.stats);
  const playlists = useMusiXXStore((s) => s.playlists);
  const history = useMusiXXStore((s) => s.history);
  const auth = useMusiXXStore((s) => s.auth);
  const remoteProfile = useMusiXXStore((s) => s.wrappedRemoteProfile);
  const targetYear = useMusiXXStore((s) => s.wrappedYear);
  const setWrappedYear = useMusiXXStore((s) => s.setWrappedYear);
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const saveWrappedPlaylist = useMusiXXStore((s) => s.saveWrappedPlaylist);
  const playWrappedMix = useMusiXXStore((s) => s.playWrappedMix);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);

  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  const vm = useMemo(
    () =>
      buildWrappedViewModel({
        stats,
        playlists,
        history,
        auth,
        remoteProfile,
        accent,
        year: targetYear,
      }),
    [stats, playlists, history, auth, remoteProfile, accent, targetYear],
  );

  useEffect(() => {
    if (open) {
      setSlide(0);
      setPaused(false);
    }
  }, [open, vm.year]);

  useEffect(() => {
    if (!open || paused || slide >= SLIDE_COUNT - 1) return;
    const t = setTimeout(() => {
      setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1));
    }, SLIDE_DURATION_MS);
    return () => clearTimeout(t);
  }, [open, paused, slide, vm.year]);

  const slideAccent = slide === 0 || slide === 4 || slide === 6 ? vm.accent : SLIDE_ACCENTS[slide] || vm.accent;
  const maxHourVal = Math.max(1, ...vm.hourly24);
  const topArtist = vm.topArtists[0] || null;
  const topSong = vm.topSongs[0] || null;
  const topSongParsed = topSong ? parseTrackDisplay(topSong.query || `${topSong.artist || ''} - ${topSong.title || ''}`) : null;

  const shareSummary = async () => {
    const text = [
      `MusiXX Wrapped ${vm.year} — ${vm.username}`,
      `Czas: ${vm.totalMinutes} min (${vm.totalHours}h • ${vm.vinylCount} winyli)`,
      `Odtworzeń: ${vm.songsPlayed} • Artystów: ${vm.uniqueArtists}`,
      topArtist ? `Artysta #1: ${topArtist.artist} (${topArtist.count}x)` : '',
      topSongParsed ? `Utwór #1: ${topSongParsed.artist} — ${topSongParsed.title}` : '',
      `Archetyp: ${vm.archetype.title} • Chronotyp: ${vm.chronotype.title}`,
    ]
      .filter(Boolean)
      .join('\n');
    await Share.share({ message: text, title: `MusiXX Wrapped ${vm.year}` });
  };

  return (
    <Modal visible={open} animationType="fade" presentationStyle="fullScreen" onRequestClose={closeWrapped}>
      <View style={styles.root}>
        <LinearGradient
          colors={[toColorWithAlpha(slideAccent, 0.35), '#0e0e14', '#050507']}
          style={StyleSheet.absoluteFill}
        />

        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          {/* Story Progress Track */}
          <View style={styles.progressTrack}>
            {Array.from({ length: SLIDE_COUNT }, (_, i) => (
              <Pressable key={i} onPress={() => setSlide(i)} style={styles.progressSeg}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: i <= slide ? '100%' : '0%',
                      backgroundColor: i <= slide ? slideAccent : 'rgba(255,255,255,0.2)',
                    },
                  ]}
                />
              </Pressable>
            ))}
          </View>

          {/* Header Controls */}
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AvatarCircle uri={vm.avatarUrl} name={vm.username} size={30} ringColor={slideAccent} />
              <Text style={styles.topUser}>{vm.username} • {vm.year}</Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable onPress={() => setPaused((p) => !p)} style={styles.topBtn}>
                {paused ? <Play size={16} color="#ffffff" /> : <Pause size={16} color="#ffffff" />}
              </Pressable>
              <Pressable onPress={closeWrapped} style={styles.topBtn}>
                <X size={18} color="#ffffff" />
              </Pressable>
            </View>
          </View>

          {/* Year Switcher */}
          {vm.availableYears.length > 1 ? (
            <View style={styles.yearRow}>
              {vm.availableYears.map((y) => (
                <Pressable
                  key={y}
                  onPress={() => setWrappedYear(y)}
                  style={[styles.yearPill, vm.year === y && { backgroundColor: slideAccent }]}
                >
                  <Text style={styles.yearText}>{y}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <ScrollView contentContainerStyle={styles.stageBody} showsVerticalScrollIndicator={false}>
            {slide === 0 ? (
              <View style={styles.slideBox}>
                <Sparkles size={42} color={slideAccent} />
                <Text style={[styles.eyebrow, { color: slideAccent }]}>
                  MUSIXX WRAPPED {vm.year} • {vm.isArchived ? 'ARCHIWUM' : vm.releaseDate.toUpperCase()}
                </Text>
                <Text style={styles.bigTitle}>Twoje muzyczne {vm.year}</Text>
                <Text style={styles.lead}>
                  {vm.hasData
                    ? `Przez ten sezon towarzyszyliśmy Twoim ulubionym numerom, nocom i playlistom. Zobacz jak brzmiał Twój ${vm.year}.`
                    : 'Słuchaj dalej na telefonie lub zsynchronizuj backup z PC, aby odblokować pełne statystyki Wrapped.'}
                </Text>
              </View>
            ) : null}

            {slide === 1 ? (
              <View style={styles.slideBox}>
                <Clock size={36} color={slideAccent} />
                <Text style={[styles.eyebrow, { color: slideAccent }]}>CZAS I SKALA</Text>
                <Text style={styles.heroNum}>{vm.totalMinutes.toLocaleString('pl-PL')} min</Text>
                <Text style={styles.lead}>{vm.vinylFact}</Text>
                <View style={styles.bentoGrid}>
                  <View style={styles.bentoCard}>
                    <Text style={styles.bentoVal}>{vm.totalHours}h</Text>
                    <Text style={styles.bentoLbl}>Godzin dźwięku</Text>
                  </View>
                  <View style={styles.bentoCard}>
                    <Text style={styles.bentoVal}>{vm.songsPlayed}</Text>
                    <Text style={styles.bentoLbl}>Odtworzeń</Text>
                  </View>
                  <View style={styles.bentoCard}>
                    <Text style={styles.bentoVal}>{vm.uniqueArtists}</Text>
                    <Text style={styles.bentoLbl}>Artystów</Text>
                  </View>
                  <View style={styles.bentoCard}>
                    <Text style={styles.bentoVal}>{vm.savedSongsCount}</Text>
                    <Text style={styles.bentoLbl}>Zapisanych</Text>
                  </View>
                </View>
              </View>
            ) : null}

            {slide === 2 ? (
              <View style={styles.slideBox}>
                <Text style={[styles.eyebrow, { color: slideAccent }]}>{vm.chronotype.badge}</Text>
                <Text style={styles.bigTitle}>{vm.chronotype.title}</Text>
                <Text style={styles.lead}>{vm.chronotype.desc}</Text>
                <View style={styles.chartCard}>
                  <Text style={styles.chartHint}>Szczyt aktywności: {vm.chronotype.peakLabel} • {vm.nightPct}% w nocy</Text>
                  <View style={styles.barsRow}>
                    {vm.hourly24.map((v, h) => {
                      const hPct = Math.max(8, Math.round((v / maxHourVal) * 100));
                      const isPeak = h === vm.peakHour;
                      return (
                        <View key={h} style={styles.barCol}>
                          <View
                            style={[
                              styles.barStick,
                              { height: `${hPct}%`, backgroundColor: isPeak ? slideAccent : 'rgba(255,255,255,0.28)' },
                            ]}
                          />
                        </View>
                      );
                    })}
                  </View>
                  <View style={styles.axisRow}>
                    <Text style={styles.axisTxt}>00:00</Text>
                    <Text style={styles.axisTxt}>06:00</Text>
                    <Text style={styles.axisTxt}>12:00</Text>
                    <Text style={styles.axisTxt}>18:00</Text>
                    <Text style={styles.axisTxt}>23:00</Text>
                  </View>
                </View>
              </View>
            ) : null}

            {slide === 3 ? (
              <View style={styles.slideBox}>
                <Text style={[styles.eyebrow, { color: slideAccent }]}>UTWÓR ROKU #1</Text>
                {topSongParsed ? (
                  <>
                    <TrackCover query={topSongParsed.query} size={132} radius={18} />
                    <Text style={styles.bigTitle} numberOfLines={2}>{topSongParsed.title}</Text>
                    <Text style={styles.lead}>{topSongParsed.artist} • {topSong?.count || 0} odtw.</Text>
                  </>
                ) : (
                  <Text style={styles.lead}>Brak danych o top utworach.</Text>
                )}

                <View style={styles.rankList}>
                  {vm.topSongs.map((s, i) => {
                    const p = parseTrackDisplay(s.query || `${s.artist || ''} - ${s.title || ''}`);
                    return (
                      <Pressable
                        key={`${p.query}_${i}`}
                        onPress={() => {
                          closeWrapped();
                          void playTrack(p.query, vm.topTrackQueries, `Wrapped ${vm.year}`);
                        }}
                        style={styles.rankRow}
                      >
                        <Text style={[styles.rankPos, i === 0 && { color: slideAccent }]}>#{i + 1}</Text>
                        <TrackCover query={p.query} size={40} radius={8} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rankTitle} numberOfLines={1}>{p.title}</Text>
                          <Text style={styles.rankSub} numberOfLines={1}>{p.artist}</Text>
                        </View>
                        <Text style={styles.rankCount}>{s.count}x</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {slide === 4 ? (
              <View style={styles.slideBox}>
                <Text style={[styles.eyebrow, { color: slideAccent }]}>ARTYSTA ROKU #1</Text>
                {topArtist ? (
                  <>
                    <TrackCover query={topArtist.artist} size={132} radius={66} />
                    <Text style={styles.bigTitle}>{topArtist.artist}</Text>
                    <Text style={styles.lead}>{topArtist.count} odtw. • {topArtist.share_pct}% Twojego roku</Text>
                  </>
                ) : (
                  <Text style={styles.lead}>Brak danych o artystach.</Text>
                )}

                <View style={styles.rankList}>
                  {vm.topArtists.map((a, i) => (
                    <Pressable
                      key={`${a.artist}_${i}`}
                      onPress={() => {
                        closeWrapped();
                        pushScreen({ kind: 'artist', name: a.artist });
                      }}
                      style={styles.rankRow}
                    >
                      <Text style={[styles.rankPos, i === 0 && { color: slideAccent }]}>#{i + 1}</Text>
                      <TrackCover query={a.artist} size={40} radius={20} />
                      <Text style={[styles.rankTitle, { flex: 1 }]}>{a.artist}</Text>
                      <Text style={styles.rankCount}>{a.count}x ({a.share_pct}%)</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {slide === 5 ? (
              <View style={styles.slideBox}>
                <Disc3 size={40} color={slideAccent} />
                <Text style={[styles.eyebrow, { color: slideAccent }]}>{vm.archetype.badge}</Text>
                <Text style={styles.bigTitle}>{vm.archetype.title}</Text>
                <Text style={styles.lead}>{vm.archetype.desc}</Text>
                <View style={styles.traitWrap}>
                  {vm.archetype.traits.map((tr) => (
                    <View key={tr} style={styles.traitPill}>
                      <Text style={styles.traitText}>{tr}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.rankList}>
                  {vm.topGenres.map((g) => (
                    <View key={g.name} style={styles.genreRow}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={styles.rankTitle}>{g.name}</Text>
                        <Text style={styles.rankCount}>{g.pct}%</Text>
                      </View>
                      <View style={styles.genreTrack}>
                        <View style={[styles.genreFill, { width: `${Math.max(8, g.pct)}%`, backgroundColor: slideAccent }]} />
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {slide === 6 ? (
              <View style={styles.slideBox}>
                <Headphones size={38} color={slideAccent} />
                <Text style={[styles.eyebrow, { color: slideAccent }]}>KOLEKCJONERSKIE PODSUMOWANIE {vm.year}</Text>
                <Text style={styles.bigTitle}>Gotowy plakat</Text>

                <View style={styles.posterCard}>
                  <Text style={[styles.eyebrow, { color: slideAccent }]}>MUSIXX WRAPPED {vm.year}</Text>
                  <Text style={styles.posterName}>{vm.username}</Text>
                  <Text style={styles.rankSub}>{vm.archetype.title} • {vm.chronotype.title}</Text>
                  <View style={styles.posterDivider} />
                  <Text style={styles.posterStat}>Czas: {vm.totalMinutes} min ({vm.totalHours}h • {vm.vinylCount} winyli)</Text>
                  <Text style={styles.posterStat}>Artysta #1: {topArtist?.artist || 'Brak'}</Text>
                  <Text style={styles.posterStat}>Utwór #1: {topSongParsed ? `${topSongParsed.artist} — ${topSongParsed.title}` : 'Brak'}</Text>
                </View>

                <View style={styles.posterBtns}>
                  <Pressable onPress={() => void playWrappedMix()} style={[styles.actionBtn, { backgroundColor: slideAccent }]}>
                    <ListMusic size={17} color="#ffffff" />
                    <Text style={styles.actionText}>Zagraj Mix Wrapped</Text>
                  </Pressable>
                  <Pressable onPress={() => void saveWrappedPlaylist()} style={styles.actionBtnSec}>
                    <BookmarkPlus size={17} color="#ffffff" />
                    <Text style={styles.actionText}>Zapisz playlistę „MusiXX Wrapped {vm.year}”</Text>
                  </Pressable>
                  <Pressable onPress={() => void shareSummary()} style={styles.actionBtnSec}>
                    <Share2 size={17} color="#ffffff" />
                    <Text style={styles.actionText}>Udostępnij podsumowanie</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Bottom Nav */}
          <View style={styles.bottomNav}>
            <Pressable
              onPress={() => setSlide((s) => Math.max(0, s - 1))}
              disabled={slide === 0}
              style={[styles.navBtn, slide === 0 && { opacity: 0.3 }]}
            >
              <ArrowLeft size={18} color="#ffffff" />
              <Text style={styles.navTxt}>Wstecz</Text>
            </Pressable>

            <Text style={styles.slideCounter}>
              {slide + 1} / {SLIDE_COUNT}
            </Text>

            <Pressable
              onPress={() => (slide < SLIDE_COUNT - 1 ? setSlide((s) => s + 1) : closeWrapped())}
              style={[styles.navBtn, { backgroundColor: slideAccent }]}
            >
              <Text style={styles.navTxt}>{slide < SLIDE_COUNT - 1 ? 'Dalej' : 'Zamknij'}</Text>
              {slide < SLIDE_COUNT - 1 ? <ArrowRight size={18} color="#ffffff" /> : null}
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#050507' },
  progressTrack: { flexDirection: 'row', gap: 5, paddingHorizontal: 14, paddingTop: 8 },
  progressSeg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  progressFill: { height: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  topUser: { color: '#ffffff', fontSize: 13.5, fontWeight: '800' },
  topBtn: { padding: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' },
  yearRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 },
  yearPill: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  yearText: { color: '#ffffff', fontSize: 12.5, fontWeight: '800' },
  stageBody: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingBottom: 24 },
  slideBox: { alignItems: 'center', gap: 10 },
  eyebrow: { fontSize: 11.5, fontWeight: '900', letterSpacing: 1.2, textAlign: 'center' },
  bigTitle: { color: '#ffffff', fontSize: 28, fontWeight: '900', textAlign: 'center', letterSpacing: -0.6 },
  heroNum: { color: '#ffffff', fontSize: 44, fontWeight: '900', textAlign: 'center', letterSpacing: -1 },
  lead: { color: '#d4d4d8', fontSize: 14.5, textAlign: 'center', lineHeight: 21 },
  bentoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: '100%', marginTop: 12 },
  bentoCard: {
    width: '48.3%',
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
  },
  bentoVal: { color: '#ffffff', fontSize: 24, fontWeight: '900' },
  bentoLbl: { color: '#a1a1aa', fontSize: 12, marginTop: 2 },
  chartCard: {
    width: '100%',
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginTop: 8,
  },
  chartHint: { color: '#d4d4d8', fontSize: 12.5, fontWeight: '700', marginBottom: 12, textAlign: 'center' },
  barsRow: { flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 3 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  barStick: { width: '100%', borderRadius: 3 },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  axisTxt: { color: '#71717a', fontSize: 10 },
  rankList: { width: '100%', gap: 8, marginTop: 10 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  rankPos: { width: 26, fontSize: 14, fontWeight: '900', color: '#a1a1aa', textAlign: 'center' },
  rankTitle: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  rankSub: { color: '#a1a1aa', fontSize: 12 },
  rankCount: { color: '#d4d4d8', fontSize: 12.5, fontWeight: '700' },
  traitWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginVertical: 6 },
  traitPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  traitText: { color: '#ffffff', fontSize: 12.5, fontWeight: '700' },
  genreRow: { padding: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  genreTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  genreFill: { height: 6 },
  posterCard: {
    width: '100%',
    padding: 18,
    borderRadius: 18,
    backgroundColor: 'rgba(20,20,28,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    gap: 6,
  },
  posterName: { color: '#ffffff', fontSize: 22, fontWeight: '900' },
  posterDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 6 },
  posterStat: { color: '#f4f4f5', fontSize: 13.5, fontWeight: '700' },
  posterBtns: { width: '100%', gap: 9, marginTop: 10 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 14 },
  actionBtnSec: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  actionText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  navTxt: { color: '#ffffff', fontSize: 13.5, fontWeight: '800' },
  slideCounter: { color: '#a1a1aa', fontSize: 13, fontWeight: '700' },
});
