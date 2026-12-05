import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, CloudUpload, Download, Play, Shuffle, Trash2 } from 'lucide-react-native';
import { getSongQueryStr } from '../lib/format';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from '../components/TrackCover';
import { TrackRow } from '../components/TrackRow';

export function PlaylistDetailScreen({ name }: { name: string }) {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const playlists = useMusiXXStore((s) => s.playlists);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);

  const popScreen = useMusiXXStore((s) => s.popScreen);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const playPlaylist = useMusiXXStore((s) => s.playPlaylist);
  const downloadPlaylistOffline = useMusiXXStore((s) => s.downloadPlaylistOffline);
  const removeTrackFromPlaylist = useMusiXXStore((s) => s.removeTrackFromPlaylist);
  const deletePlaylist = useMusiXXStore((s) => s.deletePlaylist);
  const setSharePlaylistName = useMusiXXStore((s) => s.setSharePlaylistName);

  const pl = playlists.find((p) => p.name === name);
  if (!pl) {
    return (
      <View style={styles.root}>
        <Pressable onPress={popScreen} style={styles.backBtn}>
          <ChevronLeft size={24} color="#ffffff" />
          <Text style={styles.backText}>Wróć</Text>
        </Pressable>
        <Text style={styles.empty}>Nie znaleziono playlisty.</Text>
      </View>
    );
  }

  const offlineCount = pl.songs.filter((s) => Boolean(offlineTracks[getSongQueryStr(s).toLowerCase()])).length;
  const isFav = pl.name.toLowerCase() === 'ulubione';

  return (
    <View style={styles.root}>
      <View style={styles.topNav}>
        <Pressable onPress={popScreen} style={styles.backBtn}>
          <ChevronLeft size={24} color="#ffffff" />
          <Text style={styles.backText}>Wróć</Text>
        </Pressable>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => void downloadPlaylistOffline(pl.name)} style={styles.iconPill}>
            <Download size={18} color="#ffffff" />
          </Pressable>
          <Pressable onPress={() => setSharePlaylistName(pl.name)} style={styles.iconPill}>
            <CloudUpload size={18} color="#ffffff" />
          </Pressable>
          {!isFav ? (
            <Pressable
              onPress={() => {
                void deletePlaylist(pl.name);
                popScreen();
              }}
              style={styles.iconPill}
            >
              <Trash2 size={18} color="#ef4444" />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
        <View style={styles.hero}>
          <TrackCover
            uri={pl.cover_data}
            query={pl.songs[0] ? getSongQueryStr(pl.songs[0]) : undefined}
            size={136}
            radius={18}
          />
          <Text style={styles.title}>{pl.name}</Text>
          <Text style={styles.meta}>
            {pl.count} utworów
            {offlineCount > 0 ? ` • ${offlineCount} offline` : ''}
            {pl.cloud?.cloud_id ? ` • Kod: ${pl.cloud.cloud_id}` : ''}
          </Text>

          <View style={styles.btnRow}>
            <Pressable onPress={() => void playPlaylist(pl.name, false)} style={[styles.primaryBtn, { backgroundColor: accent }]}>
              <Play size={18} color="#ffffff" fill="#ffffff" />
              <Text style={styles.primaryBtnText}>Odtwórz</Text>
            </Pressable>

            <Pressable onPress={() => void playPlaylist(pl.name, true)} style={styles.secondaryBtn}>
              <Shuffle size={17} color="#ffffff" />
              <Text style={styles.primaryBtnText}>Losowo</Text>
            </Pressable>
          </View>
        </View>

        {pl.songs.length === 0 ? (
          <Text style={styles.empty}>Brak utworów na tej playliście.</Text>
        ) : (
          pl.songs.map((song, idx) => (
            <TrackRow
              key={`${getSongQueryStr(song)}_${idx}`}
              entry={song}
              index={idx}
              onPress={() => void playTrack(song, pl.songs, pl.name)}
              onRemove={() => void removeTrackFromPlaylist(pl.name, idx)}
              onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 14 },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  backText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  iconPill: {
    padding: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  hero: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  title: {
    color: '#ffffff',
    fontSize: 23,
    fontWeight: '900',
    textAlign: 'center',
    marginTop: 6,
  },
  meta: {
    color: '#a1a1aa',
    fontSize: 13,
    fontWeight: '600',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  empty: {
    color: '#71717a',
    fontSize: 14.5,
    textAlign: 'center',
    marginTop: 40,
  },
});
