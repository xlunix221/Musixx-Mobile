import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Cloud, CloudDownload, Heart, HardDrive, Play, Plus, Trash2 } from 'lucide-react-native';
import { formatBytes, getSongQueryStr } from '../lib/format';
import { toColorWithAlpha } from '../lib/color';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from '../components/TrackCover';
import { TrackRow } from '../components/TrackRow';

type LibraryFilter = 'all' | 'playlists' | 'offline';

export function LibraryScreen() {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const playlists = useMusiXXStore((s) => s.playlists);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const trashCount = useMusiXXStore((s) => s.trash.length);

  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playPlaylist = useMusiXXStore((s) => s.playPlaylist);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const removeOffline = useMusiXXStore((s) => s.removeOffline);
  const clearOfflineCache = useMusiXXStore((s) => s.clearOfflineCache);
  const setCreatePlaylistOpen = useMusiXXStore((s) => s.setCreatePlaylistOpen);
  const setImportCloudModalOpen = useMusiXXStore((s) => s.setImportCloudModalOpen);

  const [filter, setFilter] = useState<LibraryFilter>('all');

  const offlineList = useMemo(
    () => Object.values(offlineTracks).sort((a, b) => (b.downloadedAt || 0) - (a.downloadedAt || 0)),
    [offlineTracks],
  );
  const totalOfflineBytes = useMemo(
    () => offlineList.reduce((acc, r) => acc + (r.sizeBytes || 0), 0),
    [offlineList],
  );

  const offlineQueueEntries = useMemo(
    () =>
      offlineList.map((o) => ({
        query: o.query,
        title: o.title,
        artist: o.artist,
        duration: o.duration,
        cover: o.coverUrl,
      })),
    [offlineList],
  );

  const confirmClearAllOffline = () => {
    if (offlineList.length === 0) return;
    Alert.alert(
      'Usunąć wszystkie pobrane Offline?',
      `Zwolni to ${formatBytes(totalOfflineBytes)} (${offlineList.length} utw.) z pamięci telefonu.`,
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

  return (
    <View style={styles.container}>
      {/* Apple Music Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>TWOJA KOLEKCJA</Text>
          <Text style={styles.headerTitle}>Biblioteka</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setImportCloudModalOpen(true)}
            style={styles.pillBtn}
            accessibilityLabel="Importuj z chmury"
          >
            <CloudDownload size={15} color="#e4e4e7" />
            <Text style={styles.pillBtnText}>Import</Text>
          </Pressable>
          <Pressable
            onPress={() => pushScreen({ kind: 'trash' })}
            style={styles.pillBtn}
            accessibilityLabel="Kosz"
          >
            <Trash2 size={15} color="#a1a1aa" />
            {trashCount > 0 ? <Text style={styles.badgeNum}>{trashCount}</Text> : null}
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setCreatePlaylistOpen(true);
            }}
            style={[styles.primaryPillBtn, { backgroundColor: accent }]}
          >
            <Plus size={15} color="#ffffff" />
            <Text style={styles.primaryPillText}>Nowa</Text>
          </Pressable>
        </View>
      </View>

      {/* Filter Chips */}
      <View style={styles.filterRow}>
        {[
          { id: 'all' as const, label: 'Wszystko' },
          { id: 'playlists' as const, label: `Playlisty (${playlists.length})` },
          { id: 'offline' as const, label: `Offline (${offlineList.length})` },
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
                styles.filterChip,
                active && { backgroundColor: accent, borderColor: accent },
              ]}
            >
              <Text style={[styles.filterText, active && { color: '#ffffff' }]}>
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Sekcja Playlisty */}
        {filter !== 'offline' ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Playlisty</Text>
            <View style={styles.playlistGroup}>
              {playlists.map((pl, idx) => {
                const offlineCount = pl.songs.filter((s) =>
                  Boolean(offlineTracks[getSongQueryStr(s).toLowerCase()]),
                ).length;
                const isFav = pl.name.toLowerCase() === 'ulubione';

                return (
                  <React.Fragment key={pl.name}>
                    {idx > 0 ? <View style={styles.divider} /> : null}
                    <Pressable
                      onPress={() => pushScreen({ kind: 'playlist', name: pl.name })}
                      style={({ pressed }) => [styles.plRow, pressed && styles.rowPressed]}
                    >
                      {isFav && !pl.cover_data ? (
                        <LinearGradient colors={['#FA243C', '#9D174D']} style={styles.favBox}>
                          <Heart size={20} color="#ffffff" fill="#ffffff" />
                        </LinearGradient>
                      ) : (
                        <TrackCover
                          uri={pl.cover_data}
                          query={pl.songs[0] ? getSongQueryStr(pl.songs[0]) : undefined}
                          size={54}
                          radius={11}
                        />
                      )}

                      <View style={styles.plMeta}>
                        <View style={styles.plTitleRow}>
                          <Text style={styles.plName} numberOfLines={1}>
                            {pl.name}
                          </Text>
                          {pl.cloud?.cloud_id ? <Cloud size={12} color="#38bdf8" /> : null}
                        </View>
                        <Text style={styles.plSub}>
                          {pl.count} {pl.count === 1 ? 'utwór' : 'utw.'}
                          {offlineCount > 0 ? (
                            <Text style={{ color: '#34d399' }}> • {offlineCount} offline</Text>
                          ) : null}
                        </Text>
                      </View>

                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                          void playPlaylist(pl.name, false);
                        }}
                        style={[styles.playPillBtn, { backgroundColor: toColorWithAlpha(accent, 0.16) }]}
                        hitSlop={8}
                      >
                        <Play size={15} color={accent} fill={accent} />
                      </Pressable>
                    </Pressable>
                  </React.Fragment>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Sekcja Offline */}
        {filter !== 'playlists' ? (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionHeaderLeft}>
                <HardDrive size={15} color="#34d399" />
                <Text style={styles.sectionTitle}>Pobrane Offline ({offlineList.length})</Text>
                {totalOfflineBytes > 0 ? (
                  <View style={styles.sizeBadge}>
                    <Text style={styles.sizeBadgeText}>{formatBytes(totalOfflineBytes)}</Text>
                  </View>
                ) : null}
              </View>
              {offlineList.length > 0 ? (
                <Pressable onPress={confirmClearAllOffline} style={styles.clearOfflineBtn}>
                  <Trash2 size={12} color="#f87171" />
                  <Text style={styles.clearOfflineText}>Wyczyść</Text>
                </Pressable>
              ) : null}
            </View>

            {offlineList.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Brak pobranych utworów</Text>
                <Text style={styles.emptySub}>
                  Naciśnij „•••” obok dowolnego utworu i wybierz „Pobierz Offline”, aby słuchać bez
                  internetu. Tutaj możesz też wygodnie je usuwać.
                </Text>
              </View>
            ) : (
              <View style={styles.offlineListCard}>
                {offlineList.map((rec) => (
                  <TrackRow
                    key={rec.query}
                    entry={{
                      query: rec.query,
                      title: rec.title,
                      artist: rec.artist,
                      duration: rec.duration,
                      cover: rec.coverUrl,
                    }}
                    cover={rec.coverUrl}
                    subtitle={`${rec.artist} • ${formatBytes(rec.sizeBytes)}`}
                    isOfflineList
                    onPress={() =>
                      void playTrack(
                        {
                          query: rec.query,
                          title: rec.title,
                          artist: rec.artist,
                          duration: rec.duration,
                          cover: rec.coverUrl,
                        },
                        offlineQueueEntries,
                        'Pobrane Offline',
                      )
                    }
                    onRemove={() => void removeOffline(rec.query)}
                    onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
                  />
                ))}
              </View>
            )}
          </View>
        ) : null}

        <View style={styles.footerSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  pillBtnText: {
    color: '#e4e4e7',
    fontSize: 12,
    fontWeight: '700',
  },
  badgeNum: {
    color: '#f87171',
    fontSize: 11.5,
    fontWeight: '800',
  },
  primaryPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 999,
  },
  primaryPillText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  filterText: {
    color: '#d4d4d8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 32,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  sizeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(16,185,129,0.14)',
    marginBottom: 8,
  },
  sizeBadgeText: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '800',
  },
  clearOfflineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(248,113,113,0.14)',
    marginBottom: 8,
  },
  clearOfflineText: {
    color: '#f87171',
    fontSize: 11.5,
    fontWeight: '800',
  },
  playlistGroup: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginLeft: 78,
  },
  plRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowPressed: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  favBox: {
    width: 54,
    height: 54,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plMeta: {
    flex: 1,
    minWidth: 0,
  },
  plTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  plName: {
    color: '#ffffff',
    fontSize: 15.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  plSub: {
    color: '#a1a1aa',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  playPillBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineListCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 6,
  },
  emptyCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 18,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptySub: {
    color: '#a1a1aa',
    fontSize: 13,
    lineHeight: 19,
  },
  footerSpacer: {
    height: 90,
  },
});
