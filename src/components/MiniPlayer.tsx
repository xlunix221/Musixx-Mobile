import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Heart, Pause, Play, Radio, SkipForward } from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { getSongQueryStr } from '../lib/format';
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
  const panelOpacity = useMusiXXStore((s) => s.settings.panel_opacity ?? 76);
  const playlists = useMusiXXStore((s) => s.playlists);
  const jamSession = useMusiXXStore((s) => s.jamSession);

  const togglePlayPause = useMusiXXStore((s) => s.togglePlayPause);
  const nextTrack = useMusiXXStore((s) => s.nextTrack);
  const toggleFavorite = useMusiXXStore((s) => s.toggleFavorite);
  const setNowPlayingOpen = useMusiXXStore((s) => s.setNowPlayingOpen);

  const trackSwap = useRef(new Animated.Value(1)).current;
  const prevQuery = useRef(currentQuery);

  useEffect(() => {
    if (prevQuery.current && prevQuery.current !== currentQuery && currentQuery) {
      trackSwap.setValue(0);
      Animated.timing(trackSwap, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
    prevQuery.current = currentQuery;
  }, [currentQuery, trackSwap]);

  if (!currentQuery && !currentTitle) return null;

  const qLower = currentQuery.toLowerCase();
  const favPl = playlists.find((p) => p.name.toLowerCase() === 'ulubione');
  const isFav = Boolean(favPl?.songs.some((x) => getSongQueryStr(x).toLowerCase() === qLower));
  const progress = durationSec > 0 ? Math.max(0, Math.min(1, positionSec / durationSec)) : 0;
  const surfaceAlpha = Math.max(0.45, Math.min(0.95, panelOpacity / 100));

  const slideX = trackSwap.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        setNowPlayingOpen(true);
      }}
      style={({ pressed }) => [
        styles.outer,
        {
          borderColor: toColorWithAlpha(accent, 0.28),
          backgroundColor: `rgba(20, 20, 26, ${surfaceAlpha.toFixed(2)})`,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />

      <View style={styles.inner}>
        <Animated.View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            minWidth: 0,
            opacity: trackSwap,
            transform: [{ translateX: slideX }],
          }}
        >
          <TrackCover uri={currentCover} query={currentQuery} size={44} radius={10} />

          <View style={styles.textWrap}>
            <View style={styles.titleRow}>
              {jamSession?.active ? (
                <Radio size={12} color={accent} style={{ marginRight: 5 }} />
              ) : null}
              <Text style={styles.title} numberOfLines={1}>
                {currentTitle || currentQuery}
              </Text>
            </View>
            <Text style={styles.artist} numberOfLines={1}>
              {currentArtist || 'MusiXX'}
            </Text>
          </View>
        </Animated.View>

        <View style={styles.controls}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              Haptics.selectionAsync().catch(() => {});
              void toggleFavorite(currentQuery);
            }}
            hitSlop={10}
            style={styles.ctrlBtn}
          >
            <Heart
              size={18}
              color={isFav ? accent : '#d4d4d8'}
              fill={isFav ? accent : 'transparent'}
            />
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              void togglePlayPause();
            }}
            hitSlop={8}
            style={[styles.playPill, { backgroundColor: accent }]}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : isPaused ? (
              <Play size={16} color="#ffffff" fill="#ffffff" style={{ marginLeft: 2 }} />
            ) : (
              <Pause size={16} color="#ffffff" fill="#ffffff" />
            )}
          </Pressable>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              Haptics.selectionAsync().catch(() => {});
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
