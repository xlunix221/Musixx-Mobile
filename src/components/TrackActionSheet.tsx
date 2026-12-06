import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  ArrowDownCircle,
  Download,
  FolderPlus,
  Heart,
  ListMusic,
  ListPlus,
  Play,
  Trash2,
  User,
  X,
} from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { formatBytes, formatTime, getSongQueryStr, parseTrackDisplay } from '../lib/format';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { TrackCover } from './TrackCover';

export function TrackActionSheet() {
  const target = useMusiXXStore((s) => s.trackMenuTarget);
  const setTarget = useMusiXXStore((s) => s.setTrackMenuTarget);
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const playlists = useMusiXXStore((s) => s.playlists);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const downloadingQueries = useMusiXXStore((s) => s.downloadingQueries);

  const addToQueue = useMusiXXStore((s) => s.addToQueue);
  const setSaveSongModalQuery = useMusiXXStore((s) => s.setSaveSongModalQuery);
  const toggleFavorite = useMusiXXStore((s) => s.toggleFavorite);
  const downloadOffline = useMusiXXStore((s) => s.downloadOffline);
  const removeOffline = useMusiXXStore((s) => s.removeOffline);
  const removeTrackFromPlaylist = useMusiXXStore((s) => s.removeTrackFromPlaylist);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const setNowPlayingOpen = useMusiXXStore((s) => s.setNowPlayingOpen);

  if (!target) return null;

  const parsed = parseTrackDisplay(target.entry);
  const qLower = parsed.query.toLowerCase();
  const offlineRec = offlineTracks[qLower];
  const isDownloading = Boolean(downloadingQueries[qLower]);
  const favPl = playlists.find((p) => p.name.toLowerCase() === 'ulubione');
  const isFav = Boolean(favPl?.songs.some((x) => getSongQueryStr(x).toLowerCase() === qLower));
  const coverUri = target.cover || offlineRec?.coverUrl || parsed.cover;

  const close = () => setTarget(null);

  const hapticTap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={styles.dismissArea} onPress={close} />
        <View style={styles.sheet}>
          <View style={styles.grabber} />

          {/* Header utworu */}
          <View style={styles.trackHeader}>
            <TrackCover uri={coverUri} query={parsed.query} size={56} radius={12} />
            <View style={styles.trackMeta}>
              <Text style={styles.trackTitle} numberOfLines={1}>
                {parsed.title}
              </Text>
              <Text style={styles.trackArtist} numberOfLines={1}>
                {parsed.artist}
              </Text>
              <View style={styles.badgeRow}>
                {offlineRec ? (
                  <View style={styles.offlineBadge}>
                    <ArrowDownCircle size={11} color="#10b981" />
                    <Text style={styles.offlineBadgeText}>
                      Offline • {formatBytes(offlineRec.sizeBytes)}
                    </Text>
                  </View>
                ) : null}
                {(parsed.duration || offlineRec?.duration) ? (
                  <Text style={styles.durationText}>
                    {formatTime(parsed.duration || offlineRec?.duration)}
                  </Text>
                ) : null}
              </View>
            </View>
            <Pressable onPress={close} hitSlop={10} style={styles.closeBtn}>
              <X size={18} color="#a1a1aa" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {/* Sekcja 1: Kolejka i playlisty */}
            <View style={styles.groupCard}>
              <Pressable
                onPress={() => {
                  hapticTap();
                  addToQueue(target.entry, true);
                  close();
                }}
                style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
              >
                <View style={[styles.iconBox, { backgroundColor: toColorWithAlpha(accent, 0.16) }]}>
                  <Play size={16} color={accent} fill={accent} />
                </View>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Odtwórz jako następny</Text>
                  <Text style={styles.rowSub}>Wstawia zaraz po aktualnym utworze</Text>
                </View>
              </Pressable>

              <View style={styles.separator} />

              <Pressable
                onPress={() => {
                  hapticTap();
                  addToQueue(target.entry, false);
                  close();
                }}
                style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
              >
                <View style={styles.iconBoxMuted}>
                  <ListPlus size={16} color="#e4e4e7" />
                </View>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Dodaj na koniec kolejki</Text>
                  <Text style={styles.rowSub}>Zagra po zakończeniu bieżącej listy</Text>
                </View>
              </Pressable>

              <View style={styles.separator} />

              <Pressable
                onPress={() => {
                  hapticTap();
                  const q = parsed.query;
                  close();
                  setTimeout(() => setSaveSongModalQuery(q), 280);
                }}
                style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
              >
                <View style={styles.iconBoxMuted}>
                  <FolderPlus size={16} color="#e4e4e7" />
                </View>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Dodaj do playlisty...</Text>
                  <Text style={styles.rowSub}>Wybierz lub utwórz własną playlistę</Text>
                </View>
              </Pressable>
            </View>

            {/* Sekcja 2: Biblioteka i pamięć Offline */}
            <View style={styles.groupCard}>
              <Pressable
                onPress={() => {
                  hapticTap();
                  void toggleFavorite(target.entry);
                  close();
                }}
                style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
              >
                <View style={styles.iconBoxMuted}>
                  <Heart
                    size={16}
                    color={isFav ? accent : '#e4e4e7'}
                    fill={isFav ? accent : 'transparent'}
                  />
                </View>
                <Text style={styles.rowTitle}>
                  {isFav ? 'Usuń z Ulubionych' : 'Dodaj do Ulubionych'}
                </Text>
              </Pressable>

              <View style={styles.separator} />

              {offlineRec ? (
                <Pressable
                  onPress={() => {
                    hapticTap();
                    void removeOffline(parsed.query);
                    close();
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
                >
                  <View style={[styles.iconBox, { backgroundColor: 'rgba(239, 68, 68, 0.16)' }]}>
                    <Trash2 size={16} color="#f87171" />
                  </View>
                  <View style={styles.rowTextWrap}>
                    <Text style={[styles.rowTitle, { color: '#f87171' }]}>
                      Usuń z pobranych Offline
                    </Text>
                    <Text style={styles.rowSub}>Zwolni {formatBytes(offlineRec.sizeBytes)} pamięci</Text>
                  </View>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    if (isDownloading) return;
                    hapticTap();
                    void downloadOffline(target.entry);
                    close();
                  }}
                  style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
                >
                  <View style={styles.iconBoxMuted}>
                    {isDownloading ? (
                      <ActivityIndicator size="small" color={accent} />
                    ) : (
                      <Download size={16} color="#e4e4e7" />
                    )}
                  </View>
                  <View style={styles.rowTextWrap}>
                    <Text style={styles.rowTitle}>
                      {isDownloading ? 'Pobieranie do pamięci Offline...' : 'Pobierz Offline'}
                    </Text>
                    <Text style={styles.rowSub}>Zapisz utwór na urządzeniu bez internetu</Text>
                  </View>
                </Pressable>
              )}
            </View>

            {/* Sekcja 3: Wykonawca i kontekst playlisty */}
            <View style={styles.groupCard}>
              <Pressable
                onPress={() => {
                  hapticTap();
                  close();
                  setNowPlayingOpen(false);
                  pushScreen({ kind: 'artist', name: parsed.artist });
                }}
                style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
              >
                <View style={styles.iconBoxMuted}>
                  <User size={16} color="#e4e4e7" />
                </View>
                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>Przejdź do wykonawcy</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {parsed.artist}
                  </Text>
                </View>
              </Pressable>

              {target.playlistName && typeof target.playlistIndex === 'number' ? (
                <>
                  <View style={styles.separator} />
                  <Pressable
                    onPress={() => {
                      hapticTap();
                      void removeTrackFromPlaylist(target.playlistName!, target.playlistIndex!);
                      close();
                    }}
                    style={({ pressed }) => [styles.actionRow, pressed && styles.actionPressed]}
                  >
                    <View style={[styles.iconBox, { backgroundColor: 'rgba(239, 68, 68, 0.16)' }]}>
                      <ListMusic size={16} color="#f87171" />
                    </View>
                    <View style={styles.rowTextWrap}>
                      <Text style={[styles.rowTitle, { color: '#f87171' }]}>
                        Usuń z playlisty „{target.playlistName}”
                      </Text>
                      <Text style={styles.rowSub}>Przeniesie utwór do Kosza (można przywrócić)</Text>
                    </View>
                  </Pressable>
                </>
              ) : null}
            </View>
          </ScrollView>

          <Pressable onPress={close} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Anuluj</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: '#16161b',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
    maxHeight: '82%',
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  trackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
    marginBottom: 12,
  },
  trackMeta: {
    flex: 1,
    minWidth: 0,
  },
  trackTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  trackArtist: {
    color: '#a1a1aa',
    fontSize: 13.5,
    fontWeight: '600',
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  offlineBadgeText: {
    color: '#34d399',
    fontSize: 10.5,
    fontWeight: '700',
  },
  durationText: {
    color: '#71717a',
    fontSize: 11.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: 10,
    paddingBottom: 6,
  },
  groupCard: {
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  actionPressed: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxMuted: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    color: '#71717a',
    fontSize: 11.5,
    marginTop: 1,
  },
  separator: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginLeft: 58,
  },
  cancelBtn: {
    marginTop: 12,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  cancelText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
