import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Cloud, CloudDownload, Download, Heart, Play, Plus, Trash2 } from 'lucide-react-native';
import { getSongQueryStr } from '../lib/format';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from '../components/TrackCover';
import { TrackRow } from '../components/TrackRow';

export function LibraryScreen() {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const playlists = useMusiXXStore((s) => s.playlists);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const trashCount = useMusiXXStore((s) => s.trash.length);

  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playPlaylist = useMusiXXStore((s) => s.playPlaylist);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const setCreatePlaylistOpen = useMusiXXStore((s) => s.setCreatePlaylistOpen);
  const setImportCloudModalOpen = useMusiXXStore((s) => s.setImportCloudModalOpen);

  const [chip, setChip] = useState<'all' | 'offline' | 'cloud'>('all');

  const visiblePlaylists = playlists.filter((pl) => {
    if (chip === 'cloud') return Boolean(pl.cloud?.cloud_id);
    if (chip === 'offline') {
      return pl.songs.some((s) => Boolean(offlineTracks[getSongQueryStr(s).toLowerCase()]));
    }
    return true;
  });

  const offlineList = Object.values(offlineTracks).sort((a, b) => b.downloadedAt - a.downloadedAt);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Biblioteka</Text>
        <View style={styles.headerBtns}>
          <Pressable onPress={() => setImportCloudModalOpen(true)} style={styles.iconPill}>
            <CloudDownload size={18} color="#ffffff" />
          </Pressable>
          <Pressable onPress={() => pushScreen({ kind: 'trash' })} style={styles.iconPill}>
            <Trash2 size={18} color="#ffffff" />
            {trashCount > 0 ? <Text style={styles.badgeNum}>{trashCount}</Text> : null}
          </Pressable>
          <Pressable onPress={() => setCreatePlaylistOpen(true)} style={[styles.addBtn, { backgroundColor: accent }]}>
            <Plus size={18} color="#ffffff" />
            <Text style={styles.addBtnText}>Nowa</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.chipRow}>
        {(
          [
            { id: 'all', label: 'Wszystkie' },
            { id: 'offline', label: `Offline (${offlineList.length})` },
            { id: 'cloud', label: 'Chmura' },
          ] as const
        ).map((c) => {
          const active = chip === c.id;
          return (
            <Pressable key={c.id} onPress={() => setChip(c.id)} style={[styles.chip, active && { backgroundColor: '#ffffff' }]}>
              <Text style={[styles.chipText, active && { color: '#09090b' }]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
        {visiblePlaylists.map((pl) => {
          const offlineCount = pl.songs.filter((s) => Boolean(offlineTracks[getSongQueryStr(s).toLowerCase()])).length;
          const isFav = pl.name.toLowerCase() === 'ulubione';

          return (
            <Pressable
              key={pl.name}
              onPress={() => pushScreen({ kind: 'playlist', name: pl.name })}
              style={styles.plCard}
            >
              {isFav && !pl.cover_data ? (
                <View style={[styles.favThumb, { backgroundColor: accent }]}>
                  <Heart size={22} color="#ffffff" fill="#ffffff" />
                </View>
              ) : (
                <TrackCover
                  uri={pl.cover_data}
                  query={pl.songs[0] ? getSongQueryStr(pl.songs[0]) : undefined}
                  size={54}
                  radius={12}
                />
              )}

              <View style={{ flex: 1 }}>
                <Text style={styles.plName} numberOfLines={1}>
                  {pl.name}
                </Text>
                <View style={styles.metaRow}>
                  {pl.cloud?.cloud_id ? <Cloud size={12} color="#38bdf8" /> : null}
                  {offlineCount > 0 ? <Download size={12} color="#10B981" /> : null}
                  <Text style={styles.plMeta}>
                    {pl.count} {pl.count === 1 ? 'utwór' : 'utw.'}
                    {offlineCount > 0 ? ` • ${offlineCount} offline` : ''}
                  </Text>
                </View>
              </View>

              <Pressable onPress={() => void playPlaylist(pl.name, false)} style={styles.playSmallBtn}>
                <Play size={16} color="#ffffff" fill="#ffffff" style={{ marginLeft: 1 }} />
              </Pressable>
            </Pressable>
          );
        })}

        {offlineList.length > 0 ? (
          <View style={styles.offlineSection}>
            <Text style={styles.sectionTitle}>Pobrane utwory ({offlineList.length})</Text>
            {offlineList.map((rec) => (
              <TrackRow
                key={rec.query}
                entry={{ query: rec.query, title: rec.title, artist: rec.artist, duration: rec.duration, cover: rec.coverUrl }}
                cover={rec.coverUrl}
                onPress={() =>
                  void playTrack(
                    { query: rec.query, title: rec.title, artist: rec.artist, duration: rec.duration, cover: rec.coverUrl },
                    offlineList.map((o) => ({ query: o.query, title: o.title, artist: o.artist, duration: o.duration, cover: o.coverUrl })),
                    'Pobrane Offline',
                  )
                }
                onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
              />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 12,
  },
  pageTitle: {
    color: '#ffffff',
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  headerBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  badgeNum: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  chipText: {
    color: '#e4e4e7',
    fontSize: 12.5,
    fontWeight: '700',
  },
  plCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    marginBottom: 9,
  },
  favThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plName: {
    color: '#ffffff',
    fontSize: 15.5,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  plMeta: {
    color: '#a1a1aa',
    fontSize: 12.5,
    fontWeight: '500',
  },
  playSmallBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineSection: {
    marginTop: 18,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 17.5,
    fontWeight: '800',
    marginBottom: 8,
  },
});
