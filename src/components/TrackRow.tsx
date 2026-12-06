import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowDownCircle, MoreHorizontal, Trash2 } from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { parseTrackDisplay } from '../lib/format';
import type { SongEntry } from '../types/musixx';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from './TrackCover';

interface TrackRowProps {
  entry: SongEntry;
  index?: number;
  cover?: string | null;
  subtitle?: string;
  showCover?: boolean;
  showDownload?: boolean;
  isActive?: boolean;
  playlistName?: string;
  playlistIndex?: number;
  isOfflineList?: boolean;
  onPress: () => void;
  onRemove?: () => void;
  onArtistPress?: (artist: string) => void;
}

export function TrackRow({
  entry,
  index,
  cover,
  subtitle,
  showCover = true,
  isActive: isActiveProp,
  playlistName,
  playlistIndex,
  isOfflineList,
  onPress,
  onRemove,
  onArtistPress: _onArtistPress,
}: TrackRowProps) {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const currentQuery = useMusiXXStore((s) => s.currentQuery);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const downloadingQueries = useMusiXXStore((s) => s.downloadingQueries);
  const setTrackMenuTarget = useMusiXXStore((s) => s.setTrackMenuTarget);

  const parsed = parseTrackDisplay(entry);
  const qLower = parsed.query.toLowerCase();
  const isCurrent =
    typeof isActiveProp === 'boolean'
      ? isActiveProp
      : Boolean(currentQuery && currentQuery.toLowerCase() === qLower);
  const offlineRec = offlineTracks[qLower];
  const isDownloading = Boolean(downloadingQueries[qLower]);

  const openMenu = () => {
    Haptics.selectionAsync().catch(() => {});
    setTrackMenuTarget({
      entry,
      cover: cover || offlineRec?.coverUrl || parsed.cover,
      playlistName,
      playlistIndex,
      isOfflineList,
    });
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={openMenu}
      delayLongPress={280}
      style={({ pressed }) => [
        styles.row,
        isCurrent && {
          backgroundColor: toColorWithAlpha(accent, 0.14),
          borderColor: toColorWithAlpha(accent, 0.25),
        },
        pressed && styles.rowPressed,
      ]}
    >
      {typeof index === 'number' ? (
        <Text style={[styles.indexText, isCurrent && { color: accent }]}>{index + 1}</Text>
      ) : null}

      {showCover ? (
        <TrackCover
          uri={cover || offlineRec?.coverUrl || parsed.cover}
          query={parsed.query}
          size={46}
          radius={9}
        />
      ) : null}

      <View style={styles.meta}>
        <Text style={[styles.title, isCurrent && { color: accent }]} numberOfLines={1}>
          {parsed.title}
        </Text>
        <View style={styles.subRow}>
          {offlineRec ? (
            <ArrowDownCircle size={12} color="#10b981" style={styles.offlineIcon} />
          ) : null}
          <Text style={styles.artist} numberOfLines={1}>
            {subtitle || parsed.artist}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        {isDownloading ? (
          <View style={styles.actionPill}>
            <ActivityIndicator size="small" color={accent} />
          </View>
        ) : null}

        {onRemove ? (
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onRemove();
            }}
            hitSlop={8}
            accessibilityLabel="Usuń"
            style={({ pressed }) => [
              styles.removeBtn,
              pressed && { backgroundColor: 'rgba(248, 113, 113, 0.25)' },
            ]}
          >
            <Trash2 size={15} color="#f87171" />
          </Pressable>
        ) : null}

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            openMenu();
          }}
          hitSlop={8}
          accessibilityLabel="Więcej opcji"
          style={({ pressed }) => [styles.moreBtn, pressed && { opacity: 0.65 }]}
        >
          <MoreHorizontal size={18} color="#a1a1aa" />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 11,
  },
  rowPressed: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  indexText: {
    width: 22,
    textAlign: 'center',
    color: '#71717a',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  offlineIcon: {
    flexShrink: 0,
  },
  artist: {
    color: '#a1a1aa',
    fontSize: 12.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionPill: {
    padding: 6,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(248, 113, 113, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
