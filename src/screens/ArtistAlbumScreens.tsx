import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ChevronLeft, Play, UserCheck, UserPlus } from 'lucide-react-native';
import { fetchAlbumProfile, fetchArtistProfile } from '../services/musicApi';
import { useMusiXXStore } from '../store/useMusiXXStore';
import type { AlbumProfileData, ArtistProfileData } from '../types/musixx';
import { TrackCover } from '../components/TrackCover';
import { TrackRow } from '../components/TrackRow';

export function ArtistDetailScreen({ name }: { name: string }) {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const followedArtists = useMusiXXStore((s) => s.followedArtists);
  const toggleFollowArtist = useMusiXXStore((s) => s.toggleFollowArtist);
  const popScreen = useMusiXXStore((s) => s.popScreen);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playTrack = useMusiXXStore((s) => s.playTrack);

  const [data, setData] = useState<ArtistProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  const isFollowed = followedArtists.some((a) => a.toLowerCase() === name.toLowerCase());

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void fetchArtistProfile(name).then((res) => {
      if (alive) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [name]);

  return (
    <View style={styles.root}>
      <Pressable onPress={popScreen} style={styles.backBtn}>
        <ChevronLeft size={24} color="#ffffff" />
        <Text style={styles.backText}>Wróć</Text>
      </Pressable>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
          <View style={styles.hero}>
            <TrackCover uri={data?.avatar_url} query={name} size={120} radius={60} />
            <Text style={styles.title}>{data?.name || name}</Text>
            {data?.fans_count ? (
              <Text style={styles.meta}>{(data.fans_count / 1000).toFixed(0)} tys. słuchaczy</Text>
            ) : null}

            <View style={styles.btnRow}>
              <Pressable
                onPress={() => {
                  const first = data?.top_tracks?.[0];
                  if (first) void playTrack(first, data.top_tracks, data.name);
                }}
                style={[styles.primaryBtn, { backgroundColor: accent }]}
              >
                <Play size={17} color="#ffffff" fill="#ffffff" />
                <Text style={styles.btnText}>Odtwórz</Text>
              </Pressable>

              <Pressable onPress={() => void toggleFollowArtist(data?.name || name)} style={styles.secondaryBtn}>
                {isFollowed ? <UserCheck size={17} color="#10B981" /> : <UserPlus size={17} color="#ffffff" />}
                <Text style={styles.btnText}>{isFollowed ? 'Obserwujesz' : 'Obserwuj'}</Text>
              </Pressable>
            </View>
          </View>

          {data?.top_tracks && data.top_tracks.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Popularne utwory</Text>
              {data.top_tracks.slice(0, 8).map((t, idx) => (
                <TrackRow
                  key={`${t.query}_${idx}`}
                  entry={t}
                  index={idx}
                  cover={t.cover}
                  onPress={() => void playTrack(t, data.top_tracks, data.name)}
                />
              ))}
            </View>
          ) : null}

          {data?.albums && data.albums.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Dyskografia</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingTop: 8 }}>
                {data.albums.slice(0, 12).map((al, i) => (
                  <Pressable
                    key={`${al.title}_${i}`}
                    onPress={() =>
                      pushScreen({
                        kind: 'album',
                        id: al.id,
                        title: al.title,
                        artist: al.artist || data.name,
                        cover: al.cover,
                      })
                    }
                    style={styles.albumCard}
                  >
                    <Image source={{ uri: al.cover }} style={styles.albumCover} contentFit="cover" />
                    <Text style={styles.albumTitle} numberOfLines={1}>
                      {al.title}
                    </Text>
                    <Text style={styles.albumSub} numberOfLines={1}>
                      {(al.release_date || '').slice(0, 4)} • {(al.record_type || 'album').toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {data?.related_artists && data.related_artists.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Podobni wykonawcy</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingTop: 10 }}>
                {data.related_artists.map((rel) => (
                  <Pressable
                    key={rel.name}
                    onPress={() => pushScreen({ kind: 'artist', name: rel.name })}
                    style={{ width: 88, alignItems: 'center' }}
                  >
                    <TrackCover uri={rel.avatar_url} query={rel.name} size={78} radius={39} />
                    <Text style={styles.relName} numberOfLines={1}>
                      {rel.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

export function AlbumDetailScreen({
  id,
  title,
  artist,
  cover,
}: {
  id?: string;
  title: string;
  artist: string;
  cover?: string;
}) {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const popScreen = useMusiXXStore((s) => s.popScreen);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playTrack = useMusiXXStore((s) => s.playTrack);

  const [data, setData] = useState<AlbumProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void fetchAlbumProfile(id, artist, title).then((res) => {
      if (alive) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [id, artist, title]);

  return (
    <View style={styles.root}>
      <Pressable onPress={popScreen} style={styles.backBtn}>
        <ChevronLeft size={24} color="#ffffff" />
        <Text style={styles.backText}>Wróć</Text>
      </Pressable>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={accent} />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
          <View style={styles.hero}>
            <TrackCover uri={data?.cover || cover} query={`${artist} ${title}`} size={160} radius={16} />
            <Text style={styles.title}>{data?.title || title}</Text>
            <Pressable onPress={() => pushScreen({ kind: 'artist', name: data?.artist || artist })}>
              <Text style={[styles.meta, { color: accent }]}>{data?.artist || artist}</Text>
            </Pressable>
            {data?.release_date ? (
              <Text style={styles.meta}>
                {data.release_date} • {data.nb_tracks || data.tracks.length} utw.
              </Text>
            ) : null}

            <Pressable
              onPress={() => {
                const first = data?.tracks?.[0];
                if (first) void playTrack(first, data.tracks, data.title);
              }}
              style={[styles.primaryBtn, { backgroundColor: accent, marginTop: 8 }]}
            >
              <Play size={18} color="#ffffff" fill="#ffffff" />
              <Text style={styles.btnText}>Odtwórz album</Text>
            </Pressable>
          </View>

          {(data?.tracks || []).map((t, idx) => (
            <TrackRow
              key={`${t.query}_${idx}`}
              entry={t}
              index={idx}
              cover={t.cover || data?.cover || cover}
              onPress={() => void playTrack(t, data?.tracks || [t], data?.title || title)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 14 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10 },
  backText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', paddingVertical: 10, gap: 6 },
  title: { color: '#ffffff', fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 6 },
  meta: { color: '#a1a1aa', fontSize: 13, fontWeight: '600' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999 },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  btnText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  section: { marginTop: 22 },
  sectionTitle: { color: '#ffffff', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  albumCard: { width: 136 },
  albumCover: { width: 136, height: 136, borderRadius: 12, backgroundColor: '#18181b' },
  albumTitle: { color: '#ffffff', fontSize: 13.5, fontWeight: '700', marginTop: 6 },
  albumSub: { color: '#71717a', fontSize: 11.5 },
  relName: { color: '#e4e4e7', fontSize: 12.5, fontWeight: '700', marginTop: 6 },
});
