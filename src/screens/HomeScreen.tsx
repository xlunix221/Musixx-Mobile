import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  BarChart3,
  Clock,
  Globe,
  Heart,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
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
  const upcomingLoading = useMusiXXStore((s) => s.upcomingLoading);

  const setTab = useMusiXXStore((s) => s.setTab);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const playPlaylist = useMusiXXStore((s) => s.playPlaylist);
  const openWrapped = useMusiXXStore((s) => s.openWrapped);
  const setAddCountdownOpen = useMusiXXStore((s) => s.setAddCountdownOpen);
  const refreshUpcomingReleases = useMusiXXStore((s) => s.refreshUpcomingReleases);
  const removeCustomCountdown = useMusiXXStore((s) => s.removeCustomCountdown);

  const [filter, setFilter] = useState<'all' | 'mixes' | 'smart' | 'library'>('all');

  const hr = new Date().getHours();
  const greeting =
    hr >= 22 || hr < 5
      ? 'Dobrej nocy'
      : hr >= 18
        ? 'Dobry wieczór'
        : hr >= 12
          ? 'Miłego popołudnia'
          : 'Dzień dobry';

  type QuickTile =
    | { kind: 'playlist'; title: string; sub: string; name: string; cover?: string | null }
    | { kind: 'track'; title: string; sub: string; query: string }
    | { kind: 'mix'; title: string; sub: string; artist: string; coverQuery: string };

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
      sub: `Miks dnia • ${mix.artist}`,
      artist: mix.artist,
      coverQuery: mix.cover_query || mix.artist,
    });
  }

  const topArtists = (stats.top_artists || [])
    .filter((a) => a.artist && a.artist.toLowerCase() !== 'musixx')
    .slice(0, 8);

  const playDailyMix = (mix: (typeof dailyMixes)[number]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const label = mix.title || `Daily Mix: ${mix.artist}`;
    const q = mix.cover_query || `${mix.artist} top hits`;
    void playTrack(q, [q, `${mix.artist} best songs`], label);
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      {/* Top Header */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brandTag}>MusiXX</Text>
          <Text style={styles.greeting}>{greeting}</Text>
        </View>
        <View style={styles.headerIcons}>
          <Pressable
            onPress={() => pushScreen({ kind: 'replay' })}
            style={styles.headerIconBtn}
            accessibilityLabel="Replay i statystyki"
          >
            <BarChart3 size={18} color="#d4d4d8" />
          </Pressable>
          <Pressable
            onPress={() => pushScreen({ kind: 'history' })}
            style={styles.headerIconBtn}
            accessibilityLabel="Historia odtwarzania"
          >
            <Clock size={18} color="#d4d4d8" />
          </Pressable>
          <Pressable
            onPress={() => setTab('settings')}
            style={styles.headerIconBtn}
            accessibilityLabel="Ustawienia"
          >
            <Settings size={18} color="#d4d4d8" />
          </Pressable>
          <Pressable
            onPress={() =>
              auth.authenticated
                ? pushScreen({ kind: 'profile', discordId: auth.discord_id })
                : setTab('settings')
            }
          >
            <AvatarCircle uri={auth.avatar_url} name={auth.username || 'M'} size={36} ringColor={accent} />
          </Pressable>
        </View>
      </View>

      {/* Filtry sekcji */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        style={{ marginBottom: 14 }}
      >
        {[
          { id: 'all' as const, label: 'Wszystko' },
          { id: 'mixes' as const, label: 'Miksy dnia' },
          { id: 'smart' as const, label: 'Inteligentne' },
          { id: 'library' as const, label: 'Twoja biblioteka' },
        ].map((chip) => {
          const active = filter === chip.id;
          return (
            <Pressable
              key={chip.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setFilter(chip.id);
              }}
              style={[
                styles.chip,
                active && { backgroundColor: accent, borderColor: accent },
              ]}
            >
              <Text style={[styles.chipText, active && { color: '#ffffff' }]}>{chip.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Subtelny Baner MusiXX Wrapped */}
      {filter === 'all' ? (
        <Pressable onPress={() => openWrapped(null, null)} style={styles.wrappedWrap}>
          <LinearGradient
            colors={[toColorWithAlpha(accent, 0.24), 'rgba(24,24,29,0.88)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.wrappedBanner, { borderColor: toColorWithAlpha(accent, 0.35) }]}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.wrappedKickerRow}>
                <Sparkles size={13} color={accent} />
                <Text style={[styles.wrappedKicker, { color: accent }]}>TWÓJ RAPORT</Text>
              </View>
              <Text style={styles.wrappedTitle}>MusiXX Wrapped</Text>
              <Text style={styles.wrappedSub}>Zobacz topowych artystów i ulubione utwory</Text>
            </View>
            <View style={[styles.wrappedPill, { backgroundColor: accent }]}>
              <Text style={styles.wrappedPillText}>Otwórz</Text>
            </View>
          </LinearGradient>
        </Pressable>
      ) : null}

      {/* Quick Picks Grid */}
      {(filter === 'all' || filter === 'library') && quickTiles.length > 0 ? (
        <View style={styles.quickGrid}>
          {quickTiles.map((tile, idx) => (
            <Pressable
              key={`${tile.title}_${idx}`}
              onPress={() => {
                if (tile.kind === 'playlist') pushScreen({ kind: 'playlist', name: tile.name });
                else if (tile.kind === 'track') {
                  void playTrack(tile.query, history.slice(0, 20), 'Ostatnio grane');
                } else {
                  void playTrack(tile.coverQuery, [tile.coverQuery], tile.title);
                }
              }}
              style={({ pressed }) => [styles.quickTile, pressed && { opacity: 0.78 }]}
            >
              {tile.kind === 'playlist' && tile.name.toLowerCase() === 'ulubione' && !tile.cover ? (
                <LinearGradient colors={['#FA243C', '#9D174D']} style={styles.quickFavCover}>
                  <Heart size={18} color="#ffffff" fill="#ffffff" />
                </LinearGradient>
              ) : (
                <TrackCover
                  uri={tile.kind === 'playlist' ? tile.cover : undefined}
                  query={
                    tile.kind === 'track'
                      ? tile.query
                      : tile.kind === 'mix'
                        ? tile.coverQuery
                        : undefined
                  }
                  size={52}
                  radius={9}
                />
              )}
              <View style={styles.quickMeta}>
                <Text style={styles.quickTitle} numberOfLines={1}>
                  {tile.title}
                </Text>
                <Text style={styles.quickSub} numberOfLines={1}>
                  {tile.sub}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Przygotowane dla Ciebie — 1:1 Desktop Daily Mixes */}
      {(filter === 'all' || filter === 'mixes') && dailyMixes.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Przygotowane dla Ciebie</Text>
            <Text style={styles.sectionHint}>Mixy Dnia</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
            {dailyMixes.map((mix, i) => {
              const c = DAILY_COLORS[i % DAILY_COLORS.length];
              return (
                <Pressable
                  key={`${mix.artist}_${i}`}
                  onPress={() => playDailyMix(mix)}
                  style={({ pressed }) => [styles.mixCard, pressed && { opacity: 0.85 }]}
                >
                  <LinearGradient
                    colors={[toColorWithAlpha(c, 0.28), 'rgba(20,20,25,0.92)']}
                    style={styles.mixGradient}
                  >
                    <View style={styles.mixTopBar}>
                      <View style={[styles.mixBadge, { backgroundColor: toColorWithAlpha(c, 0.24) }]}>
                        <Text style={[styles.mixBadgeText, { color: c }]}>MIKS #{i + 1}</Text>
                      </View>
                    </View>

                    <View style={styles.mixCoverWrap}>
                      <TrackCover query={mix.cover_query || mix.artist} size={136} radius={12} />
                      <View style={[styles.mixPlayFab, { backgroundColor: c }]}>
                        <Play size={14} color="#ffffff" fill="#ffffff" style={{ marginLeft: 1 }} />
                      </View>
                    </View>

                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {mix.title || `Daily Mix: ${mix.artist}`}
                    </Text>
                    <Text style={styles.cardSub} numberOfLines={2}>
                      {mix.subtitle || `Najlepsze utwory w klimacie ${mix.artist}`}
                    </Text>
                  </LinearGradient>
                  <View style={[styles.mixBottomStrip, { backgroundColor: c }]} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Inteligentne składanki — 1:1 Desktop Smart Playlists */}
      {(filter === 'all' || filter === 'smart') && smartPlaylists.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Inteligentne składanki</Text>
            <Text style={styles.sectionHint}>Auto-mix</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
            {smartPlaylists.map((sp) => (
              <Pressable
                key={sp.id}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  const first = sp.queries[0];
                  if (first) void playTrack(first, sp.queries, sp.title);
                }}
                style={({ pressed }) => [styles.smartCard, pressed && { opacity: 0.85 }]}
              >
                <LinearGradient
                  colors={[toColorWithAlpha(sp.colors[0], 0.42), 'rgba(20,20,25,0.95)']}
                  style={styles.smartInner}
                >
                  <View style={styles.smartHeaderRow}>
                    <TrackCover query={sp.queries[0] || sp.title} size={46} radius={9} />
                    <View style={[styles.smartBadgePill, { backgroundColor: toColorWithAlpha(sp.colors[0], 0.25) }]}>
                      <Text style={styles.smartBadgeText}>{sp.badge}</Text>
                    </View>
                  </View>
                  <View>
                    <Text style={styles.smartTitle} numberOfLines={2}>
                      {sp.title}
                    </Text>
                    <Text style={styles.smartSub} numberOfLines={2}>
                      {sp.subtitle}
                    </Text>
                  </View>
                </LinearGradient>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Nadchodzące premiery */}
      {filter === 'all' ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Radio size={15} color={accent} />
              <Text style={styles.sectionTitle}>Nadchodzące premiery</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  void refreshUpcomingReleases(true);
                }}
                style={styles.miniRefreshBtn}
                accessibilityLabel="Odśwież premiery"
              >
                {upcomingLoading ? (
                  <ActivityIndicator size="small" color={accent} />
                ) : (
                  <RefreshCw size={13} color="#d4d4d8" />
                )}
              </Pressable>
              <Pressable
                onPress={() => setAddCountdownOpen(true)}
                style={[styles.miniAddBtn, { backgroundColor: toColorWithAlpha(accent, 0.16) }]}
              >
                <Plus size={13} color={accent} />
                <Text style={[styles.miniAddText, { color: accent }]}>Dodaj</Text>
              </Pressable>
            </View>
          </View>

          {upcomingReleases.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
              {upcomingReleases.map((rel) => {
                const nowSec = Date.now() / 1000;
                const unlocked = Boolean(rel.unlocked || rel.release_ts <= nowSec);
                const daysDiff = rel.release_ts - nowSec;
                const daysLeft = Math.max(0, Math.ceil(daysDiff / 86400));
                const daysAgo = Math.max(0, Math.floor(-daysDiff / 86400));
                const isTba = Boolean(rel.note === 'TBA' || rel.release_date.includes('TBA'));
                const statusLabel = isTba
                  ? `ZAPOWIEDŹ ${rel.release_date.slice(0, 4)}`
                  : unlocked
                    ? daysAgo <= 3
                      ? 'PREMIERA!'
                      : `NOWOŚĆ • ${daysAgo} DN. TEMU`
                    : daysLeft === 0
                      ? 'DZISIAJ'
                      : `ZA ${daysLeft} DNI`;
                return (
                  <Pressable
                    key={rel.release_id}
                    onPress={() => {
                      if (unlocked) {
                        void playTrack(
                          rel.query || `${rel.artist} - ${rel.title}`,
                          [rel.query || `${rel.artist} - ${rel.title}`],
                          `Premiera: ${rel.title}`,
                        );
                      } else {
                        pushScreen({ kind: 'artist', name: rel.artist });
                      }
                    }}
                    style={styles.releaseCard}
                  >
                    <View style={styles.releaseTopRow}>
                      <TrackCover
                        uri={rel.cover}
                        query={rel.query || `${rel.artist} - ${rel.title}`}
                        size={52}
                        radius={10}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.releasePillsRow}>
                          <Text
                            style={[
                              styles.releaseBadge,
                              { color: unlocked ? '#34d399' : accent },
                            ]}
                            numberOfLines={1}
                          >
                            {statusLabel}
                          </Text>
                          {rel.is_global ? (
                            <Globe size={11} color="#38bdf8" />
                          ) : rel.is_custom ? (
                            <View style={styles.customTag}>
                              <Text style={styles.customTagText}>WŁASNE</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {rel.title}
                        </Text>
                        <Text style={styles.cardSub} numberOfLines={1}>
                          {rel.artist}
                        </Text>
                      </View>
                      {rel.is_custom ? (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            void removeCustomCountdown(rel.release_id);
                          }}
                          hitSlop={8}
                          style={styles.releaseDeleteBtn}
                        >
                          <Trash2 size={13} color="#f87171" />
                        </Pressable>
                      ) : null}
                    </View>
                    <View style={styles.releaseFootRow}>
                      <Text style={styles.releaseTypeText}>{rel.record_type.toUpperCase()}</Text>
                      <Text style={styles.releaseDateText}>{rel.release_date}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : upcomingLoading ? (
            <View style={[styles.emptyNotice, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
              <ActivityIndicator size="small" color={accent} />
              <Text style={styles.cardSub}>Sprawdzam zapowiedzi i premiery artystów...</Text>
            </View>
          ) : (
            <View style={styles.emptyNotice}>
              <Text style={styles.cardSub}>
                Brak zapowiedzianych premier dla Twoich wykonawców. Dodaj własne odliczanie lub odśwież.
              </Text>
            </View>
          )}
        </View>
      ) : null}

      {/* Ulubieni wykonawcy */}
      {filter === 'all' && topArtists.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Twoi ulubieni wykonawcy</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
            {topArtists.map((art) => (
              <Pressable
                key={art.artist}
                onPress={() => pushScreen({ kind: 'artist', name: art.artist })}
                style={styles.artistBubble}
              >
                <TrackCover query={`${art.artist} top`} size={76} radius={38} />
                <Text style={styles.artistName} numberOfLines={1}>
                  {art.artist}
                </Text>
                <Text style={styles.artistPlays}>{art.count} odtw.</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Twoje playlisty */}
      {filter === 'library' && playlists.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Twoje playlisty</Text>
          <View style={styles.libGroupCard}>
            {playlists.map((pl, idx) => (
              <React.Fragment key={pl.name}>
                {idx > 0 ? <View style={styles.libDivider} /> : null}
                <Pressable
                  onPress={() => pushScreen({ kind: 'playlist', name: pl.name })}
                  style={styles.libRowCard}
                >
                  <TrackCover
                    uri={pl.cover_data}
                    query={pl.songs[0] ? parseTrackDisplay(pl.songs[0]).query : undefined}
                    size={46}
                    radius={9}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {pl.name}
                    </Text>
                    <Text style={styles.cardSub}>{pl.count} utw.</Text>
                  </View>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      void playPlaylist(pl.name, false);
                    }}
                    style={[styles.playSmallCircle, { backgroundColor: toColorWithAlpha(accent, 0.16) }]}
                  >
                    <Play size={14} color={accent} fill={accent} />
                  </Pressable>
                </Pressable>
              </React.Fragment>
            ))}
          </View>
        </View>
      ) : null}

      {/* Ostatnio słuchane */}
      {filter === 'all' && history.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Ostatnio słuchane</Text>
            <Pressable onPress={() => pushScreen({ kind: 'history' })}>
              <Text style={[styles.seeAllText, { color: accent }]}>Wszystkie</Text>
            </Pressable>
          </View>
          <View style={styles.recentTrackCard}>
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

      <View style={{ height: 95 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  brandTag: {
    color: '#a1a1aa',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  greeting: {
    color: '#ffffff',
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerIconBtn: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  chipText: {
    color: '#e4e4e7',
    fontSize: 12.5,
    fontWeight: '700',
  },
  wrappedWrap: {
    marginBottom: 16,
  },
  wrappedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
  },
  wrappedKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  wrappedKicker: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  wrappedTitle: {
    color: '#ffffff',
    fontSize: 17.5,
    fontWeight: '900',
  },
  wrappedSub: {
    color: '#d4d4d8',
    fontSize: 12,
    marginTop: 2,
  },
  wrappedPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  wrappedPillText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 22,
  },
  quickTile: {
    width: '48.7%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 7,
    borderRadius: 13,
    backgroundColor: 'rgba(24,24,29,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  quickFavCover: {
    width: 52,
    height: 52,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickMeta: {
    flex: 1,
    minWidth: 0,
  },
  quickTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  quickSub: {
    color: '#a1a1aa',
    fontSize: 11,
    marginTop: 2,
  },
  section: {
    marginBottom: 22,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.35,
    marginBottom: 4,
  },
  sectionHint: {
    color: '#71717a',
    fontSize: 12,
    fontWeight: '700',
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  hScroll: {
    gap: 12,
  },
  mixCard: {
    width: 164,
    borderRadius: 17,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  mixGradient: {
    padding: 12,
    paddingBottom: 10,
  },
  mixTopBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 6,
  },
  mixBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  mixBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  mixCoverWrap: {
    position: 'relative',
    marginBottom: 10,
  },
  mixPlayFab: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  mixBottomStrip: {
    height: 3.5,
    width: '100%',
  },
  cardTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  cardSub: {
    color: '#a1a1aa',
    fontSize: 11.5,
    marginTop: 2,
    lineHeight: 16,
  },
  smartCard: {
    width: 192,
    borderRadius: 17,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  smartInner: {
    height: 152,
    padding: 13,
    justifyContent: 'space-between',
  },
  smartHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  smartBadgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  smartBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  smartTitle: {
    color: '#ffffff',
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  smartSub: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11.5,
    marginTop: 3,
  },
  miniRefreshBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  miniAddText: {
    fontSize: 12,
    fontWeight: '800',
  },
  releaseCard: {
    width: 246,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(24,24,29,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    gap: 9,
  },
  releaseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  releasePillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  releaseBadge: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  customTag: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  customTagText: {
    color: '#d4d4d8',
    fontSize: 9,
    fontWeight: '800',
  },
  releaseDeleteBtn: {
    padding: 4,
    alignSelf: 'flex-start',
  },
  releaseFootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  releaseTypeText: {
    color: '#a1a1aa',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  releaseDateText: {
    color: '#71717a',
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  emptyNotice: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(24,24,29,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  artistBubble: {
    alignItems: 'center',
    width: 90,
    gap: 6,
  },
  artistName: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  artistPlays: {
    color: '#71717a',
    fontSize: 11,
  },
  libGroupCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  libDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginLeft: 68,
  },
  libRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
  },
  playSmallCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentTrackCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 6,
  },
});
