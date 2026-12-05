import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Heart, Pause, Play, Radio, SkipForward } from 'lucide-react-native';
import { getSongQueryStr } from '../lib/format';
import { toColorWithAlpha } from '../lib/color';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from './TrackCover';

export function MiniPlayer() {
  const currentQuery = useMusiXXStore((s) => s.currentQuery);
  const currentTitle = useMusiXXStore((s) => s.currentTitle);
  const currentArtist = useMusiXXStore((s) => s.currentArtist);
  const currentCover = useMusiXXStore((s) => s.currentCover);
  const isPaused = useMusiXXStore((s) => s.isPaused);
  const isLoading = useMusiXXStore((s) => s.isLoadingTrack);
  const positionSec = useMusiXXStore((s) => s.positionSec);
  const durationSec = useMusiXXStore((s) => s.durationSec);
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const playlists = useMusiXXStore((s) => s.playlists);
  const jamSession = useMusiXXStore((s) => s.jamSession);
  const togglePlayPause = useMusiXXStore((s) => s.togglePlayPause);
  const nextTrack = useMusiXXStore((s) => s.nextTrack);
  const toggleFavorite = useMusiXXStore((s) => s.toggleFavorite);
  const setNowPlayingOpen = useMusiXXStore((s) => s.setNowPlayingOpen);

  if (!currentQuery) return null;

  const favPl = playlists.find((p) => p.name.toLowerCase() === 'ulubione');
  const isFav = Boolean(
    favPl?.songs.some((s) => getSongQueryStr(s).toLowerCase() === currentQuery.toLowerCase()),
  );
  const progress = durationSec > 0 ? Math.min(1, Math.max(0, positionSec / durationSec)) : 0;

  return (
    <Pressable
      onPress={() => setNowPlayingOpen(true)}
      style={[
        styles.outer,
        {
          borderColor: jamSession?.active ? toColorWithAlpha(accent, 0.55) : 'rgba(255,255,255,0.12)',
        },
      ]}
    >
      <BlurView intensity={65} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.inner}>
        <TrackCover uri={currentCover} query={currentQuery} size={44} radius={8} />

        <View style={styles.textWrap}>
          <View style={styles.titleRow}>
            {jamSession?.active ? <Radio size={12} color={accent} style={{ marginRight: 5 }} /> : null}
            <Text style={styles.title} numberOfLines={1}>
              {currentTitle || currentQuery}
            </Text>
          </View>
          <Text style={styles.artist} numberOfLines={1}>
            {currentArtist || 'MusiXX'}
            {jamSession?.active ? ` • Jam (${jamSession.members?.length || 1})` : ''}
          </Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              void toggleFavorite(currentQuery);
            }}
            hitSlop={10}
            style={styles.ctrlBtn}
          >
            <Heart
              size={19}
              color={isFav ? accent : '#d4d4d8'}
              fill={isFav ? accent : 'transparent'}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              void togglePlayPause();
            }}
            hitSlop={8}
            style={[styles.playPill, { backgroundColor: '#ffffff' }]}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#09090b" />
            ) : isPaused ? (
              <Play size={18} color="#09090b" fill="#09090b" style={{ marginLeft: 2 }} />
            ) : (
              <Pause size={18} color="#09090b" fill="#09090b" />
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              void nextTrack();
            }}
            hitSlop={10}
            style={styles.ctrlBtn}
          >
            <SkipForward size={19} color="#ffffff" fill="#ffffff" />
          </Pressable>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: accent }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    marginHorizontal: 10,
    marginBottom: 8,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: 'rgba(20, 20, 26, 0.85)',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  artist: {
    color: '#a1a1aa',
    fontSize: 12,
    marginTop: 1,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ctrlBtn: {
    padding: 6,
  },
  playPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2.5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    width: '100%',
  },
  progressFill: {
    height: 2.5,
  },
});
