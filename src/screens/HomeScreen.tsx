import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BarChart3, Clock, Heart, Play, Plus, Radio, Settings, Sparkles } from 'lucide-react-native';
import { parseTrackDisplay } from '../lib/format';
import { toColorWithAlpha } from '../lib/color';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { AvatarCircle } from '../components/AvatarCircle';
import { TrackCover } from '../components/TrackCover';
import { TrackRow } from '../components/TrackRow';

const DAILY_COLORS = ['#E0315B', '#3B82F6', '#10B981', '#A855F7'];

export function HomeScreen() {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const auth = useMusiXXStore((s) => s.auth);
  const playlists = useMusiXXStore((s) => s.playlists);
  const dailyMixes = useMusiXXStore((s) => s.dailyMixes);
  const smartPlaylists = useMusiXXStore((s) => s.smartPlaylists);
  const history = useMusiXXStore((s) => s.history);
  const stats = useMusiXXStore((s) => s.stats);
  const upcomingReleases = useMusiXXStore((s) => s.upcomingReleases);

  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const playPlaylist = useMusiXXStore((s) => s.playPlaylist);
  const openWrapped = useMusiXXStore((s) => s.openWrapped);
  const setAddCountdownOpen = useMusiXXStore((s) => s.setAddCountdownOpen);

  const [filter, setFilter] = useState<'all' | 'mixes' | 'smart' | 'library'>('all');

  const hr = new Date().getHours();
  const greeting =
    hr >= 22 || hr < 5 ? 'Dobrej nocy' : hr >= 18 ? 'Dobry wieczór' : hr >= 12 ? 'Miłego popołudnia' : 'Dzień dobry';

  type QuickTile =
    | { kind: 'playlist'; title: string; sub: string; name: string; cover?: string | null }
    | { kind: 'track'; title: string; sub: string; query: string }
    | { kind: 'mix'; title: string; sub: string; artist: string };

  const quickTiles: QuickTile[] = [];
  const fav = playlists.find((p) => p.name.toLowerCase() === 'ulubione');
  if (fav) {
    quickTiles.push({
      kind: 'playlist',
      name: fav.name,
      title: fav.name,
      sub: `${fav.count} utw.`,
      cover: fav.cover_data,
    });
  }
  for (const pl of playlists.filter((p) => p !== fav).slice(0, 3)) {
    quickTiles.push({
      kind: 'playlist',
      name: pl.name,
      title: pl.name,
      sub: `${pl.count} utw.`,
      cover: pl.cover_data,
    });
  }
  for (const q of history.slice(0, 6)) {
    if (quickTiles.length >= 6) break;
    const p = parseTrackDisplay(q);
    quickTiles.push({ kind: 'track', title: p.title, sub: p.artist, query: p.query });
  }
  for (const mix of dailyMixes) {
    if (quickTiles.length >= 6) break;
    quickTiles.push({
      kind: 'mix',
      title: mix.title || `Daily Mix: ${mix.artist}`,
      sub: mix.artist,
      artist: mix.artist,
    });
  }

  const topArtists = (stats.top_artists || [])
    .filter((a) => a.artist && a.artist.toLowerCase() !== 'musixx')
    .slice(0, 8);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brandTag}>MUSIXX STUDIO</Text>
          <Text style={styles.greeting}>{greeting}</Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable onPress={() => pushScreen({ kind: 'replay' })} style={styles.headerIconBtn}>
            <BarChart3 size={20} color="#ffffff" />
          </Pressable>
          <Pressable onPress={() => pushScreen({ kind: 'history' })} style={styles.headerIconBtn}>
            <Clock size={20} color="#ffffff" />
          </Pressable>
          <Pressable onPress={() => pushScreen({ kind: 'settings' })} style={styles.headerIconBtn}>
            <Settings size={20} color="#ffffff" />
          </Pressable>
          <Pressable
            onPress={() =>
              auth.authenticated && auth.discord_id
                ? pushScreen({ kind: 'profile', discordId: auth.discord_id })
                : pushScreen({ kind: 'settings' })
            }
            style={{ marginLeft: 4 }}
          >
            <AvatarCircle
              uri={auth.avatar_url}
              name={auth.username || 'M'}
              size={34}
              ringColor={auth.authenticated ? accent : undefined}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {(
          [
            { id: 'all', label: 'Wszystko' },
            { id: 'mixes', label: 'Daily Mixy' },
            { id: 'smart', label: 'Wybrane dla Ciebie' },
            { id: 'library', label: 'Twoje Playlisty' },
          ] as const
        ).map((c) => {
          const active = filter === c.id;
          return (
            <Pressable key={c.id} onPress={() => setFilter(c.id)} style={[styles.chip, active && { backgroundColor: '#ffffff' }]}>
              <Text style={[styles.chipText, active && { color: '#09090b' }]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Hero Wrapped Promo */}
      {filter === 'all' ? (
        <Pressable onPress={() => openWrapped(null, null)} style={styles.wrappedBannerWrap}>
          <LinearGradient colors={[toColorWithAlpha(accent, 0.55), '#171720']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.wrappedBanner}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.wrappedTag, { color: '#ffffff' }]}>MUSIXX WRAPPED {new Date().getFullYear()}</Text>
              <Text style={styles.wrappedTitle}>Twoje podsumowanie słuchania</Text>
              <Text style={styles.wrappedSub}>
                {stats.songs_played || 0} odtworzeń • {stats.total_minutes || 0} min • Kliknij, aby otworzyć Story
              </Text>
            </View>
            <View style={[styles.wrappedIconBox, { backgroundColor: accent }]}>
              <Sparkles size={20} color="#ffffff" />
            </View>
          </LinearGradient>
        </Pressable>
      ) : null}

      {/* Quick Picks 2-column Grid */}
      {filter === 'all' || filter === 'library' ? (
        <View style={styles.quickGrid}>
          {quickTiles.map((tile, idx) => (
            <Pressable
              key={`${tile.kind}_${tile.title}_${idx}`}
              onPress={() => {
                if (tile.kind === 'playlist') pushScreen({ kind: 'playlist', name: tile.name });
                else if (tile.kind === 'track') void playTrack(tile.query, history.slice(0, 20), 'Ostatnio grane');
                else pushScreen({ kind: 'artist', name: tile.artist });
              }}
              style={styles.quickCard}
            >
              {tile.kind === 'playlist' && tile.name.toLowerCase() === 'ulubione' && !tile.cover ? (
                <LinearGradient colors={[accent, '#4c1d95']} style={styles.favTileThumb}>
                  <Heart size={20} color="#ffffff" fill="#ffffff" />
                </LinearGradient>
              ) : (
                <TrackCover
                  uri={tile.kind === 'playlist' ? tile.cover : undefined}
                  query={tile.kind === 'track' ? tile.query : tile.kind === 'mix' ? tile.artist : undefined}
                  size={52}
                  radius={10}
                />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.quickTitle} numberOfLines={1}>{tile.title}</Text>
                <Text style={styles.quickSub} numberOfLines={1}>{tile.sub}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {filter === 'all' || filter === 'mixes' ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Radio size={17} color={accent} />
            <Text style={styles.sectionTitle}>Daily Mixy dla Ciebie</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
            {dailyMixes.map((mix, i) => {
              const c = DAILY_COLORS[i % DAILY_COLORS.length];
              return (
                <Pressable key={`${mix.artist}_${i}`} onPress={() => pushScreen({ kind: 'artist', name: mix.artist })} style={styles.mixCard}>
                  <LinearGradient colors={[toColorWithAlpha(c, 0.42), '#16161b']} style={styles.mixGradient}>
                    <TrackCover query={mix.cover_query || mix.artist} size={130} radius={12} />
                    <View style={[styles.mixTag, { backgroundColor: c }]}>
                      <Text style={styles.mixTagText}>MIX {i + 1}</Text>
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={1}>{mix.artist}</Text>
                    <Text style={styles.cardSub} numberOfLines={2}>{mix.subtitle || `Najlepsze kawałki ${mix.artist}`}</Text>
                    <Pressable
                      onPress={() => void playTrack(`${mix.artist} top hits`, [`${mix.artist} top hits`], `Mix: ${mix.artist}`)}
                      style={[styles.miniFab, { backgroundColor: accent }]}
                    >
                      <Play size={16} color="#ffffff" fill="#ffffff" style={{ marginLeft: 2 }} />
                    </Pressable>
                  </LinearGradient>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {filter === 'all' || filter === 'smart' ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Sparkles size={17} color={accent} />
            <Text style={styles.sectionTitle}>Wybrane dla Ciebie</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
            {smartPlaylists.map((sp) => (
              <Pressable
                key={sp.id}
                onPress={() => {
                  const first = sp.queries[0];
                  if (first) void playTrack(first, sp.queries, sp.title);
                }}
                style={styles.smartCard}
              >
                <LinearGradient colors={[toColorWithAlpha(sp.colors[0], 0.48), sp.colors[1]]} style={styles.smartInner}>
                  <Text style={styles.smartBadge}>{sp.badge}</Text>
                  <Text style={styles.smartTitle} numberOfLines={2}>{sp.title}</Text>
                  <Text style={styles.smartSub} numberOfLines={2}>{sp.subtitle}</Text>
                  <View style={styles.smartPlayRow}>
                    <Play size={14} color="#ffffff" fill="#ffffff" />
                    <Text style={styles.smartPlayText}>Odtwórz ({Math.max(1, sp.queries.length)})</Text>
                  </View>
                </LinearGradient>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {filter === 'all' ? (
        <View style={styles.section}>
          <View style={[styles.sectionHeader, { justifyContent: 'space-between' }]}>
            <Text style={styles.sectionTitle}>Nadchodzące premiery</Text>
            <Pressable onPress={() => setAddCountdownOpen(true)} style={styles.addCdBtn}>
              <Plus size={14} color="#ffffff" />
              <Text style={styles.addCdText}>Dodaj</Text>
            </Pressable>
          </View>
          {upcomingReleases.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.hScroll, { marginTop: 10 }]}>
              {upcomingReleases.map((rel) => {
                const daysLeft = Math.max(0, Math.ceil((rel.release_ts - Date.now() / 1000) / 86400));
                return (
                  <Pressable key={rel.release_id} onPress={() => pushScreen({ kind: 'artist', name: rel.artist })} style={styles.releaseCard}>
                    <Text style={[styles.releaseBadge, { color: accent }]}>
                      {daysLeft === 0 ? 'DZISIAJ' : `ZA ${daysLeft} DNI`} • {rel.record_type.toUpperCase()}
                    </Text>
                    <Text style={styles.cardTitle} numberOfLines={1}>{rel.title}</Text>
                    <Text style={styles.cardSub} numberOfLines={1}>{rel.artist} • {rel.release_date}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <Text style={[styles.cardSub, { marginTop: 6 }]}>Dodaj własne odliczanie albo obserwuj ulubionych artystów.</Text>
          )}
        </View>
      ) : null}

      {filter === 'all' && topArtists.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Twoi ulubieni artyści</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.hScroll, { marginTop: 10 }]}>
            {topArtists.map((art) => (
              <Pressable key={art.artist} onPress={() => pushScreen({ kind: 'artist', name: art.artist })} style={styles.artistBubble}>
                <TrackCover query={art.artist} size={86} radius={43} />
                <Text style={styles.artistBubbleName} numberOfLines={1}>{art.artist}</Text>
                <Text style={styles.artistBubbleCount}>{art.count} odtw.</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {filter === 'library' ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Twoje playlisty</Text>
          <View style={{ marginTop: 10, gap: 8 }}>
            {playlists.map((pl) => (
              <Pressable key={pl.name} onPress={() => pushScreen({ kind: 'playlist', name: pl.name })} style={styles.libRowCard}>
                <TrackCover uri={pl.cover_data} size={48} radius={10} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{pl.name}</Text>
                  <Text style={styles.cardSub}>{pl.count} utworów</Text>
                </View>
                <Pressable onPress={() => void playPlaylist(pl.name, false)} style={styles.headerIconBtn}>
                  <Play size={18} color="#ffffff" fill="#ffffff" />
                </Pressable>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {filter === 'all' && history.length > 0 ? (
        <View style={styles.section}>
          <View style={[styles.sectionHeader, { justifyContent: 'space-between' }]}>
            <Text style={styles.sectionTitle}>Ostatnio słuchane</Text>
            <Pressable onPress={() => pushScreen({ kind: 'history' })}>
              <Text style={{ color: accent, fontSize: 13, fontWeight: '700' }}>Zobacz wszystkie</Text>
            </Pressable>
          </View>
          <View style={{ marginTop: 8 }}>
            {history.slice(0, 6).map((q, idx) => (
              <TrackRow
                key={`${q}_${idx}`}
                entry={q}
                onPress={() => void playTrack(q, history.slice(0, 20), 'Ostatnio słuchane')}
                onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
              />
            ))}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: 155 },
  topRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  brandTag: { color: '#a1a1aa', fontSize: 10.5, fontWeight: '800', letterSpacing: 1.4 },
  greeting: { color: '#ffffff', fontSize: 26, fontWeight: '900', letterSpacing: -0.6 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerIconBtn: { padding: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.07)' },
  chipRow: { paddingHorizontal: 16, gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.09)' },
  chipText: { color: '#e4e4e7', fontSize: 13, fontWeight: '700' },
  wrappedBannerWrap: { marginHorizontal: 14, marginBottom: 12, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  wrappedBanner: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  wrappedTag: { fontSize: 10.5, fontWeight: '900', letterSpacing: 1.1 },
  wrappedTitle: { color: '#ffffff', fontSize: 16.5, fontWeight: '900', marginTop: 2 },
  wrappedSub: { color: '#e4e4e7', fontSize: 12, marginTop: 2 },
  wrappedIconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, gap: 8 },
  quickCard: {
    width: '48.7%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    overflow: 'hidden',
    paddingRight: 8,
    gap: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  favTileThumb: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  quickTitle: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  quickSub: { color: '#a1a1aa', fontSize: 11 },
  section: { marginTop: 22, paddingHorizontal: 16 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { color: '#ffffff', fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  hScroll: { gap: 12, paddingTop: 10, paddingRight: 16 },
  mixCard: { width: 156, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  mixGradient: { padding: 12, minHeight: 218 },
  mixTag: { position: 'absolute', top: 18, left: 18, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  mixTagText: { color: '#ffffff', fontSize: 10, fontWeight: '900' },
  cardTitle: { color: '#ffffff', fontSize: 14.5, fontWeight: '800', marginTop: 10 },
  cardSub: { color: '#a1a1aa', fontSize: 12, marginTop: 2 },
  miniFab: { position: 'absolute', right: 14, top: 108, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  smartCard: { width: 215, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)' },
  smartInner: { padding: 14, minHeight: 138, justifyContent: 'space-between' },
  smartBadge: { color: 'rgba(255,255,255,0.8)', fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  smartTitle: { color: '#ffffff', fontSize: 17, fontWeight: '900', marginTop: 4 },
  smartSub: { color: '#d4d4d8', fontSize: 12, marginTop: 2 },
  smartPlayRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  smartPlayText: { color: '#ffffff', fontSize: 12.5, fontWeight: '800' },
  addCdBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.09)' },
  addCdText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  releaseCard: { width: 195, padding: 13, borderRadius: 14, backgroundColor: 'rgba(24,24,29,0.9)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  releaseBadge: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7 },
  artistBubble: { width: 96, alignItems: 'center' },
  artistBubbleName: { color: '#ffffff', fontSize: 12.5, fontWeight: '700', marginTop: 7 },
  artistBubbleCount: { color: '#71717a', fontSize: 11 },
  libRowCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
});
