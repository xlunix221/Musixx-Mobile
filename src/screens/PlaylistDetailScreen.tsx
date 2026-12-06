import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import {
  ChevronLeft,
  CloudUpload,
  Download,
  Heart,
  Play,
  Shuffle,
  Trash2,
} from 'lucide-react-native';
import { getSongQueryStr } from '../lib/format';
import { toColorWithAlpha } from '../lib/color';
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
      <View style={styles.container}>
        <View style={styles.topBar}>
          <Pressable onPress={popScreen} style={styles.backPill}>
            <ChevronLeft size={19} color="#ffffff" />
            <Text style={styles.backText}>Wróć</Text>
          </Pressable>
        </View>
        <Text style={styles.emptyText}>Nie znaleziono tej playlisty.</Text>
      </View>
    );
  }

  const offlineCount = pl.songs.filter((s) =>
    Boolean(offlineTracks[getSongQueryStr(s).toLowerCase()]),
  ).length;
  const isFav = pl.name.toLowerCase() === 'ulubione';

  const handleDeletePlaylist = () => {
    Alert.alert(
      `Usunąć playlistę „${pl.name}”?`,
      'Playlista trafi do Kosza i będzie można ją przywrócić z Ustawień.',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: () => {
            void deletePlaylist(pl.name).then(() => popScreen());
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable onPress={popScreen} style={styles.backPill} hitSlop={8}>
          <ChevronLeft size={19} color="#ffffff" />
          <Text style={styles.backText}>Biblioteka</Text>
        </Pressable>
        {pl.cloud?.cloud_id ? (
          <View style={styles.cloudTag}>
            <Text style={styles.cloudTagText}>Chmura: {pl.cloud.cloud_id}</Text>
          </View>
        ) : null}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Hero */}
        <View style={styles.hero}>
          {isFav && !pl.cover_data ? (
            <LinearGradient colors={['#FA243C', '#9D174D']} style={styles.heroFav}>
              <Heart size={56} color="#ffffff" fill="#ffffff" />
            </LinearGradient>
          ) : (
            <TrackCover
              uri={pl.cover_data}
              query={pl.songs[0] ? getSongQueryStr(pl.songs[0]) : undefined}
              size={172}
              radius={18}
            />
          )}

          <Text style={styles.title}>{pl.name}</Text>
          <Text style={styles.meta}>
            {pl.count} {pl.count === 1 ? 'utwór' : 'utw.'}
            {offlineCount > 0 ? ` • ${offlineCount} offline` : ''}
          </Text>

          {/* Główne przyciski transportowe (Apple Music 2-up pills) */}
          <View style={styles.primaryActions}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                void playPlaylist(pl.name, false);
              }}
              style={[styles.primaryBtn, { backgroundColor: accent }]}
            >
              <Play size={16} color="#ffffff" fill="#ffffff" />
              <Text style={styles.primaryBtnText}>Odtwórz</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                void playPlaylist(pl.name, true);
              }}
              style={styles.secondaryBtn}
            >
              <Shuffle size={16} color={accent} />
              <Text style={[styles.secondaryBtnText, { color: accent }]}>Losowo</Text>
            </Pressable>
          </View>

          {/* Czytelne podpisane akcje zarządzania playlistą */}
          <View style={styles.utilityRow}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                void downloadPlaylistOffline(pl.name);
              }}
              style={styles.utilityChip}
            >
              <Download size={14} color="#34d399" />
              <Text style={styles.utilityChipText}>Pobierz offline</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setSharePlaylistName(pl.name);
              }}
              style={styles.utilityChip}
            >
              <CloudUpload size={14} color={toColorWithAlpha(accent, 0.95)} />
              <Text style={styles.utilityChipText}>Chmura / Udostępnij</Text>
            </Pressable>

            {!isFav ? (
              <Pressable onPress={handleDeletePlaylist} style={styles.utilityDangerChip}>
                <Trash2 size={14} color="#f87171" />
                <Text style={[styles.utilityChipText, { color: '#f87171' }]}>Usuń</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Lista utworów */}
        {pl.songs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Ta playlista jest jeszcze pusta.</Text>
            <Text style={styles.emptyHint}>
              Wyszukaj dowolny utwór i użyj menu „•••” → „Dodaj do playlisty...”.
            </Text>
          </View>
        ) : (
          <View style={styles.trackCard}>
            {pl.songs.map((song, idx) => (
              <TrackRow
                key={`${getSongQueryStr(song)}_${idx}`}
                entry={song}
                index={idx}
                playlistName={pl.name}
                playlistIndex={idx}
                onPress={() => void playTrack(song, pl.songs, pl.name)}
                onRemove={() => void removeTrackFromPlaylist(pl.name, idx)}
                onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
              />
            ))}
          </View>
        )}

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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 6,
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  backText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  cloudTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(56,189,248,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.28)',
  },
  cloudTagText: {
    color: '#7dd3fc',
    fontSize: 11,
    fontWeight: '800',
  },
  scrollContent: {
    paddingBottom: 30,
  },
  hero: {
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 20,
  },
  heroFav: {
    width: 172,
    height: 172,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#ffffff',
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 14,
    textAlign: 'center',
  },
  meta: {
    color: '#a1a1aa',
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 4,
  },
  primaryActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 18,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '800',
  },
  utilityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  utilityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  utilityDangerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(248,113,113,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.22)',
  },
  utilityChipText: {
    color: '#e4e4e7',
    fontSize: 12,
    fontWeight: '700',
  },
  trackCard: {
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
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  emptyHint: {
    color: '#a1a1aa',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  footerSpacer: {
    height: 90,
  },
});
