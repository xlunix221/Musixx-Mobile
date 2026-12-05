import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Download, ListPlus, MoreHorizontal, Play, Trash2 } from 'lucide-react-native';
import { formatTime, parseTrackDisplay } from '../lib/format';
import { useMusiXXStore } from '../store/useMusiXXStore';
import type { SongEntry } from '../types/musixx';
import { TrackCover } from './TrackCover';

interface TrackRowProps {
  entry: SongEntry;
  index?: number;
  cover?: string;
  onPress: () => void;
  onRemove?: () => void;
  onArtistPress?: (artist: string) => void;
}

export function TrackRow({ entry, index, cover, onPress, onRemove, onArtistPress }: TrackRowProps) {
  const currentQuery = useMusiXXStore((s) => s.currentQuery);
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const downloadingQueries = useMusiXXStore((s) => s.downloadingQueries);
  const downloadOffline = useMusiXXStore((s) => s.downloadOffline);
  const addToQueue = useMusiXXStore((s) => s.addToQueue);
  const setSaveSongModalQuery = useMusiXXStore((s) => s.setSaveSongModalQuery);

  const parsed = parseTrackDisplay(entry);
  const qLower = parsed.query.toLowerCase();
  const isActive = Boolean(currentQuery) && currentQuery.toLowerCase() === qLower;
  const isOffline = Boolean(offlineTracks[qLower]);
  const isDownloading = Boolean(downloadingQueries[qLower]);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        isActive && { backgroundColor: 'rgba(255,255,255,0.07)' },
        pressed && { backgroundColor: 'rgba(255,255,255,0.1)' },
      ]}
    >
      {typeof index === 'number' ? (
        <Text style={[styles.indexText, isActive && { color: accent }]}>{index + 1}</Text>
      ) : null}

      <TrackCover uri={cover || parsed.cover} query={parsed.query} size={46} radius={8} />

      <View style={styles.meta}>
        <Text style={[styles.title, isActive && { color: accent }]} numberOfLines={1}>
          {parsed.title}
        </Text>
        <View style={styles.subRow}>
          {isOffline ? <CheckCircle2 size={12} color="#10B981" style={{ marginRight: 4 }} /> : null}
          <Pressable
            onPress={() => onArtistPress?.(parsed.artist)}
            hitSlop={6}
            disabled={!onArtistPress}
            style={{ flexShrink: 1 }}
          >
            <Text style={styles.artist} numberOfLines={1}>
              {parsed.artist}
              {parsed.duration > 0 ? ` • ${formatTime(parsed.duration)}` : ''}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => void downloadOffline(entry)}
          hitSlop={8}
          style={styles.iconBtn}
          disabled={isDownloading || isOffline}
        >
          {isDownloading ? (
            <ActivityIndicator size="small" color={accent} />
          ) : isOffline ? (
            <CheckCircle2 size={17} color="#10B981" />
          ) : (
            <Download size={17} color="#9ca3af" />
          )}
        </Pressable>

        <Pressable onPress={() => addToQueue(entry, true)} hitSlop={8} style={styles.iconBtn}>
          <ListPlus size={17} color="#9ca3af" />
        </Pressable>

        <Pressable onPress={() => setSaveSongModalQuery(parsed.query)} hitSlop={8} style={styles.iconBtn}>
          {onRemove ? <Play size={16} color="#9ca3af" /> : <MoreHorizontal size={18} color="#9ca3af" />}
        </Pressable>

        {onRemove ? (
          <Pressable onPress={onRemove} hitSlop={8} style={styles.iconBtn}>
            <Trash2 size={16} color="#ef4444" />
          </Pressable>
        ) : null}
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
    borderRadius: 12,
    gap: 10,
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
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  artist: {
    color: '#a1a1aa',
    fontSize: 12.5,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    padding: 6,
    borderRadius: 8,
  },
});
