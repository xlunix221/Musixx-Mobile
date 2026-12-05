import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Award,
  Check,
  ChevronLeft,
  CloudDownload,
  CloudUpload,
  Headphones,
  KeyRound,
  LogIn,
  LogOut,
  Palette,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  UserX,
} from 'lucide-react-native';
import { THEME_PRESETS, toColorWithAlpha } from '../lib/color';
import { formatBytes, formatTimeAgo, getSongQueryStr } from '../lib/format';
import { LYRICS_STYLE_OPTIONS } from '../lib/lyrics';
import { cloudFetchUserProfile } from '../services/supabaseClient';
import { resolveYouTubeAudioStream } from '../services/youtubeEngine';
import { useMusiXXStore } from '../store/useMusiXXStore';
import type { UserProfileData } from '../types/musixx';
import { AvatarCircle } from '../components/AvatarCircle';
import { TrackCover } from '../components/TrackCover';
import { TrackRow } from '../components/TrackRow';

function BackHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const popScreen = useMusiXXStore((s) => s.popScreen);
  return (
    <View style={styles.header}>
      <Pressable onPress={popScreen} style={styles.backBtn}>
        <ChevronLeft size={24} color="#ffffff" />
        <Text style={styles.headerTitle}>{title}</Text>
      </Pressable>
      {right}
    </View>
  );
}

function computePersona(mins: number, songsPlayed: number) {
  const tiers = [
    { lvl: 1, name: 'Początkujący Słuchacz', minMins: 0, minSongs: 0 },
    { lvl: 2, name: 'Aktywny Meloman', minMins: 120, minSongs: 50 },
    { lvl: 3, name: 'Koneser Brzmień', minMins: 600, minSongs: 200 },
    { lvl: 4, name: 'Weteran Audio', minMins: 1800, minSongs: 600 },
    { lvl: 5, name: 'Legendarny Audiofil', minMins: 5000, minSongs: 1500 },
    { lvl: 6, name: 'Bóg Muzyki', minMins: 15000, minSongs: 5000 },
  ];
  let idx = 0;
  for (let i = tiers.length - 1; i >= 0; i -= 1) {
    if (mins >= tiers[i].minMins || songsPlayed >= tiers[i].minSongs) {
      idx = i;
      break;
    }
  }
  const curr = tiers[idx];
  const next = tiers[idx + 1] || null;
  let pct = 100;
  let nextLabel = 'Osiągnięto maksymalną rangę!';
  if (next) {
    const pM = Math.round((mins / Math.max(1, next.minMins)) * 100);
    const pS = Math.round((songsPlayed / Math.max(1, next.minSongs)) * 100);
    pct = Math.max(6, Math.min(99, Math.max(pM, pS)));
    nextLabel = `Następna: ${next.name} (${pct}% • cel: ${next.minMins} min lub ${next.minSongs} utw.)`;
  }
  return { lvl: curr.lvl, persona: curr.name, progressPct: pct, nextLabel };
}

export function HistoryScreen() {
  const history = useMusiXXStore((s) => s.history);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);

  return (
    <View style={styles.root}>
      <BackHeader title="Historia słuchania" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
        {history.length === 0 ? (
          <Text style={styles.empty}>Brak historii odtwarzania.</Text>
        ) : (
          history.map((q, idx) => (
            <TrackRow
              key={`${q}_${idx}`}
              entry={q}
              onPress={() => void playTrack(q, history.slice(0, 30), 'Historia')}
              onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

export function TrashScreen() {
  const trash = useMusiXXStore((s) => s.trash);
  const restoreFromTrash = useMusiXXStore((s) => s.restoreFromTrash);
  const emptyTrash = useMusiXXStore((s) => s.emptyTrash);

  return (
    <View style={styles.root}>
      <BackHeader
        title="Kosz"
        right={
          trash.length > 0 ? (
            <Pressable onPress={() => void emptyTrash()} style={styles.pillBtn}>
              <Trash2 size={15} color="#ef4444" />
              <Text style={styles.pillBtnText}>Opróżnij</Text>
            </Pressable>
          ) : null
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
        {trash.length === 0 ? (
          <Text style={styles.empty}>Kosz jest pusty.</Text>
        ) : (
          trash.map((item) => (
            <View key={item.id} style={styles.cardRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.type === 'playlist' ? `Playlista: ${item.name}` : String(item.song || 'Utwór')}
                </Text>
                <Text style={styles.rowSub}>{formatTimeAgo(item.deleted_at)}</Text>
              </View>
              <Pressable onPress={() => void restoreFromTrash(item.id)} style={styles.pillBtn}>
                <RotateCcw size={15} color="#10B981" />
                <Text style={styles.pillBtnText}>Przywróć</Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

export function ReplayScreen({ discordId }: { discordId?: string }) {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const myStats = useMusiXXStore((s) => s.stats);
  const myPlaylists = useMusiXXStore((s) => s.playlists);
  const auth = useMusiXXStore((s) => s.auth);
  const authSession = useMusiXXStore((s) => s.authSession);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const openWrapped = useMusiXXStore((s) => s.openWrapped);

  const [remoteProf, setRemoteProf] = useState<UserProfileData | null>(null);
  const [selectedYear, setSelectedYear] = useState<'all' | number>('all');

  const isRemote = Boolean(discordId && discordId !== auth.discord_id);

  useEffect(() => {
    if (!isRemote || !discordId) {
      setRemoteProf(null);
      return;
    }
    let alive = true;
    void cloudFetchUserProfile(authSession, discordId).then((res) => {
      if (alive && res.ok) setRemoteProf(res);
    });
    return () => {
      alive = false;
    };
  }, [isRemote, discordId, authSession]);

  const stats = isRemote ? remoteProf?.stats || {} : myStats;
  const pls = isRemote ? remoteProf?.playlists || [] : myPlaylists;
  const years = Object.keys(stats.yearly_summary || {})
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 2000)
    .sort((a, b) => b - a);
  const yearBucket = selectedYear !== 'all' ? stats.yearly_summary?.[String(selectedYear)] : null;

  const mins = yearBucket ? yearBucket.total_minutes || 0 : stats.total_minutes || 0;
  const songsPlayed = yearBucket ? yearBucket.songs_played || 0 : stats.songs_played || 0;
  const topArtists = (yearBucket ? yearBucket.top_artists : stats.top_artists) || [];
  const topSongs = (yearBucket ? yearBucket.top_songs : stats.top_songs) || [];
  const favArtist = topArtists[0]?.artist || (yearBucket ? yearBucket.favorite_artist : stats.favorite_artist) || 'Brak';
  const uniqueArtists = yearBucket
    ? yearBucket.unique_artists_count || topArtists.length
    : stats.unique_artists_count || topArtists.length;

  let totalSaved = 0;
  pls.forEach((p) => {
    totalSaved += 'count' in p && typeof p.count === 'number' ? p.count : (p.songs || []).length;
  });

  const persona = computePersona(mins, songsPlayed);
  const vinylCount = (mins / 44).toFixed(1);
  const cdCount = (mins / 74).toFixed(1);
  const top5Sum = topArtists.slice(0, 5).reduce((a, b) => a + (b.count || 0), 0);
  const loyaltyPct = songsPlayed > 0 ? Math.min(100, Math.round((top5Sum / songsPlayed) * 100)) : 0;
  const discoveryPct = songsPlayed > 0 ? Math.min(100, Math.round((uniqueArtists / Math.max(1, songsPlayed)) * 100)) : 0;

  const achievements = [
    { id: 'first', name: 'Pierwsze Dźwięki', desc: 'Zagrano minimum 1 utwór', unlocked: songsPlayed >= 1 },
    { id: 'hour', name: 'Godzinna Sesja', desc: 'Ponad 60 min słuchania', unlocked: mins >= 60 },
    { id: 'col', name: 'Kolekcjoner', desc: 'Przynajmniej 25 zapisanych utworów', unlocked: totalSaved >= 25 },
    { id: 'fan', name: 'Wierny Fan', desc: 'Ponad 20 odtworzeń jednego artysty', unlocked: (topArtists[0]?.count || 0) >= 20 },
  ];

  return (
    <View style={styles.root}>
      <BackHeader title={isRemote ? `Replay • ${remoteProf?.username || ''}` : 'MusiXX Replay'} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
        <LinearGradient colors={[toColorWithAlpha(accent, 0.44), '#141418']} style={styles.heroCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[styles.badgeLabel, { color: accent }]}>POZIOM {persona.lvl}</Text>
            <Sparkles size={20} color="#ffffff" />
          </View>
          <Text style={styles.heroHeadline}>{persona.persona}</Text>
          <Text style={styles.rowSub}>{persona.nextLabel}</Text>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${persona.progressPct}%`, backgroundColor: accent }]} />
          </View>

          <Pressable
            onPress={() => openWrapped(isRemote ? remoteProf : null, selectedYear === 'all' ? null : selectedYear)}
            style={[styles.syncBtn, { backgroundColor: accent, marginTop: 10 }]}
          >
            <Sparkles size={16} color="#ffffff" />
            <Text style={styles.syncBtnText}>Otwórz 7-slajdowe MusiXX Wrapped</Text>
          </Pressable>
        </LinearGradient>

        {years.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 14 }}>
            <Pressable
              onPress={() => setSelectedYear('all')}
              style={[styles.pillBtn, selectedYear === 'all' && { backgroundColor: '#ffffff' }]}
            >
              <Text style={[styles.pillBtnText, selectedYear === 'all' && { color: '#09090b' }]}>Wszystkie lata</Text>
            </Pressable>
            {years.map((y) => (
              <Pressable
                key={y}
                onPress={() => setSelectedYear(y)}
                style={[styles.pillBtn, selectedYear === y && { backgroundColor: '#ffffff' }]}
              >
                <Text style={[styles.pillBtnText, selectedYear === y && { color: '#09090b' }]}>{y}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.kpiRow4}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiValue}>{mins}</Text>
            <Text style={styles.kpiLabel}>minut</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiValue}>{songsPlayed}</Text>
            <Text style={styles.kpiLabel}>odtworzeń</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiValue}>{uniqueArtists}</Text>
            <Text style={styles.kpiLabel}>artystów</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiValue}>{vinylCount}</Text>
            <Text style={styles.kpiLabel}>winyli LP</Text>
          </View>
        </View>

        <View style={[styles.settingsBox, { marginBottom: 16 }]}>
          <Text style={styles.secHeading}>DNA Muzyczne</Text>
          <Text style={styles.rowSub}>
            Ulubiony artysta: {favArtist} • Lojalność Top 5: {loyaltyPct}% • Odkrywczość: {discoveryPct}% • {cdCount} CD
          </Text>
        </View>

        <Text style={styles.secHeading}>Osiągnięcia</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {achievements.map((a) => (
            <View
              key={a.id}
              style={[
                styles.achCard,
                a.unlocked && { borderColor: accent, backgroundColor: toColorWithAlpha(accent, 0.14) },
              ]}
            >
              <Award size={18} color={a.unlocked ? accent : '#71717a'} />
              <Text style={styles.rowTitle}>{a.name}</Text>
              <Text style={styles.rowSub}>{a.desc}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.secHeading}>Top Artyści</Text>
        {topArtists.slice(0, 6).map((a, i) => (
          <Pressable
            key={a.artist}
            onPress={() => pushScreen({ kind: 'artist', name: a.artist })}
            style={styles.cardRow}
          >
            <Text style={[styles.rankNum, i === 0 && { color: accent }]}>#{i + 1}</Text>
            <TrackCover query={a.artist} size={42} radius={21} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{a.artist}</Text>
              <Text style={styles.rowSub}>{a.count} odtworzeń</Text>
            </View>
          </Pressable>
        ))}

        <Text style={[styles.secHeading, { marginTop: 14 }]}>Top Utwory</Text>
        {topSongs.slice(0, 8).map((s, i) => (
          <TrackRow
            key={`${s.query}_${i}`}
            entry={s.query}
            index={i}
            onPress={() => void playTrack(s.query, topSongs.map((x) => x.query), 'Top Utwory')}
            onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

export function ProfileScreen({ discordId }: { discordId?: string }) {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const authSession = useMusiXXStore((s) => s.authSession);
  const auth = useMusiXXStore((s) => s.auth);
  const friends = useMusiXXStore((s) => s.friends);
  const friendsPresence = useMusiXXStore((s) => s.friendsPresence);
  const jamSession = useMusiXXStore((s) => s.jamSession);
  const myPlaylists = useMusiXXStore((s) => s.playlists);

  const importCloudPlaylist = useMusiXXStore((s) => s.importCloudPlaylist);
  const sendFriendRequest = useMusiXXStore((s) => s.sendFriendRequest);
  const acceptFriendRequest = useMusiXXStore((s) => s.acceptFriendRequest);
  const removeFriend = useMusiXXStore((s) => s.removeFriend);
  const requestJoinJam = useMusiXXStore((s) => s.requestJoinJam);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const openWrapped = useMusiXXStore((s) => s.openWrapped);

  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const targetDid = discordId || auth.discord_id || '';
  const isOwn = Boolean(auth.authenticated && targetDid === auth.discord_id);

  useEffect(() => {
    let alive = true;
    if (!targetDid) {
      setLoading(false);
      return;
    }
    void cloudFetchUserProfile(authSession, targetDid).then((res) => {
      if (alive) {
        setProfile(res);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [authSession, targetDid]);

  const friendEntry = friends.friends.find((f) => f.discord_id === targetDid);
  const incomingEntry = friends.incoming.find((i) => i.discord_id === targetDid);
  const outgoingEntry = friends.outgoing.find((o) => o.discord_id === targetDid);
  const liveNp = friendsPresence[targetDid] || friendEntry?.now_playing;
  const pStats = profile?.stats || {};
  const mins = pStats.total_minutes || 0;
  const isJamHost = Boolean(jamSession?.active && jamSession.host_did === targetDid);

  return (
    <View style={styles.root}>
      <BackHeader title="Profil słuchacza" />
      {loading ? (
        <ActivityIndicator size="large" color={accent} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
          <View style={styles.profileTop}>
            <AvatarCircle uri={profile?.avatar_url} name={profile?.username || 'M'} size={92} ringColor={accent} />
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
              {profile?.is_dev ? (
                <View style={[styles.roleBadge, { backgroundColor: accent }]}>
                  <Text style={styles.roleBadgeText}>DEV</Text>
                </View>
              ) : null}
              {profile?.is_beta ? (
                <View style={[styles.roleBadge, { backgroundColor: '#6366f1' }]}>
                  <Text style={styles.roleBadgeText}>BETA TESTER</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.profileName}>{profile?.username || 'Słuchacz MusiXX'}</Text>
            <Pressable onPress={() => void Share.share({ message: targetDid })}>
              <Text style={[styles.rowSub, { textDecorationLine: 'underline' }]}>ID: {targetDid}</Text>
            </Pressable>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, justifyContent: 'center' }}>
              <Pressable
                onPress={() => openWrapped(isOwn ? null : profile)}
                style={[styles.pillBtn, { backgroundColor: accent }]}
              >
                <Sparkles size={15} color="#ffffff" />
                <Text style={styles.pillBtnText}>MusiXX Wrapped</Text>
              </Pressable>

              <Pressable
                onPress={() => pushScreen({ kind: 'replay', discordId: targetDid })}
                style={styles.pillBtn}
              >
                <Shield size={15} color="#ffffff" />
                <Text style={styles.pillBtnText}>Pełne Replay</Text>
              </Pressable>

              {!isOwn && auth.authenticated && targetDid ? (
                friendEntry ? (
                  <Pressable onPress={() => void removeFriend(friendEntry.friendship_id)} style={styles.pillBtn}>
                    <UserX size={15} color="#ef4444" />
                    <Text style={styles.pillBtnText}>Usuń znajomego</Text>
                  </Pressable>
                ) : incomingEntry ? (
                  <Pressable
                    onPress={() => void acceptFriendRequest(incomingEntry.friendship_id)}
                    style={[styles.pillBtn, { backgroundColor: '#10B981' }]}
                  >
                    <Check size={15} color="#ffffff" />
                    <Text style={styles.pillBtnText}>Akceptuj</Text>
                  </Pressable>
                ) : outgoingEntry ? (
                  <View style={styles.pillBtn}>
                    <Text style={styles.pillBtnText}>Zaproszono</Text>
                  </View>
                ) : (
                  <Pressable onPress={() => void sendFriendRequest(targetDid)} style={styles.pillBtn}>
                    <UserPlus size={15} color="#ffffff" />
                    <Text style={styles.pillBtnText}>Dodaj znajomego</Text>
                  </Pressable>
                )
              ) : null}
            </View>
          </View>

          {liveNp?.title ? (
            <View style={[styles.liveCard, { backgroundColor: toColorWithAlpha(accent, 0.16), borderColor: accent }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.badgeLabel, { color: accent }]}>SŁUCHA TERAZ NA ŻYWO</Text>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {liveNp.title} — {liveNp.artist}
                </Text>
              </View>
              <Pressable
                onPress={() => void playTrack(liveNp.query || `${liveNp.artist} - ${liveNp.title}`)}
                style={[styles.pillBtn, { backgroundColor: accent }]}
              >
                <Play size={14} color="#ffffff" fill="#ffffff" />
                <Text style={styles.pillBtnText}>Puść</Text>
              </Pressable>
              <Pressable
                disabled={isJamHost}
                onPress={() => requestJoinJam(targetDid, profile?.username || 'Znajomy')}
                style={styles.pillBtn}
              >
                <Headphones size={14} color="#ffffff" />
                <Text style={styles.pillBtnText}>{isJamHost ? 'W Jam ✓' : 'Jam'}</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.kpiRow4}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiValue}>{mins}</Text>
              <Text style={styles.kpiLabel}>minut</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiValue}>{pStats.songs_played || 0}</Text>
              <Text style={styles.kpiLabel}>utworów</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiValue}>{profile?.playlists_count || 0}</Text>
              <Text style={styles.kpiLabel}>playlist</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiValue}>{profile?.total_likes || 0}</Text>
              <Text style={styles.kpiLabel}>polubień</Text>
            </View>
          </View>

          <Text style={styles.secHeading}>Publiczne playlisty ({profile?.playlists?.length || 0})</Text>
          {(profile?.playlists || []).map((pl) => {
            const already = myPlaylists.some((mp) => mp.cloud?.cloud_id === pl.id);
            return (
              <View key={pl.id} style={styles.cardRow}>
                <TrackCover uri={pl.cover_data} query={pl.songs?.[0] ? getSongQueryStr(pl.songs[0]) : undefined} size={48} radius={10} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{pl.name}</Text>
                  <Text style={styles.rowSub}>
                    {pl.songs?.length || 0} utworów • {pl.likes_count || 0} polubień
                  </Text>
                </View>
                <Pressable
                  disabled={already}
                  onPress={() => void importCloudPlaylist(pl.id, pl)}
                  style={[styles.pillBtn, already && { opacity: 0.5 }]}
                >
                  <CloudDownload size={15} color="#ffffff" />
                  <Text style={styles.pillBtnText}>{already ? 'W bibl.' : 'Dodaj'}</Text>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

export function SettingsScreen() {
  const settings = useMusiXXStore((s) => s.settings);
  const auth = useMusiXXStore((s) => s.auth);
  const offlineTracks = useMusiXXStore((s) => s.offlineTracks);
  const syncingCloud = useMusiXXStore((s) => s.syncingCloud);
  const lastCloudSyncAt = useMusiXXStore((s) => s.lastCloudSyncAt);

  const updateSettings = useMusiXXStore((s) => s.updateSettings);
  const loginDiscord = useMusiXXStore((s) => s.loginDiscord);
  const logoutDiscord = useMusiXXStore((s) => s.logoutDiscord);
  const backupToCloud = useMusiXXStore((s) => s.backupToCloud);
  const restoreFromCloud = useMusiXXStore((s) => s.restoreFromCloud);
  const clearOfflineCache = useMusiXXStore((s) => s.clearOfflineCache);
  const setManualAuthModalOpen = useMusiXXStore((s) => s.setManualAuthModalOpen);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const [diagRunning, setDiagRunning] = useState(false);
  const [diagResult, setDiagResult] = useState<string | null>(null);

  const accent = settings.accent_color || '#E0315B';
  const totalBytes = Object.values(offlineTracks).reduce((acc, r) => acc + (r.sizeBytes || 0), 0);

  const runAudioDiagnostic = async () => {
    setDiagRunning(true);
    setDiagResult('Sprawdzanie połączenia z YouTube Music...');
    try {
      const t0 = Date.now();
      const testQuery = 'Mata - Lloret de Mar';
      const resolved = await resolveYouTubeAudioStream(testQuery);
      const ms = Date.now() - t0;
      setDiagResult(
        `OK (${ms} ms) • ID: ${resolved.videoId} • format: .${resolved.fileExt.toUpperCase()} • Uruchamiam...`,
      );
      await playTrack(testQuery, [testQuery], 'Diagnostyka Audio');
    } catch (e) {
      setDiagResult(`BŁĄD: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setDiagRunning(false);
    }
  };

  return (
    <View style={styles.root}>
      <BackHeader title="Ustawienia" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
        {/* Konto & Auto-Backup */}
        <Text style={styles.secHeading}>Konto Discord i synchronizacja z PC</Text>
        <View style={styles.settingsBox}>
          {auth.authenticated ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable onPress={() => pushScreen({ kind: 'profile', discordId: auth.discord_id })}>
                  <AvatarCircle uri={auth.avatar_url} name={auth.username} size={46} ringColor={accent} />
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{auth.username}</Text>
                  <Text style={styles.rowSub}>
                    {syncingCloud
                      ? 'Synchronizowanie...'
                      : lastCloudSyncAt
                        ? `Zsynchronizowano ${formatTimeAgo(lastCloudSyncAt)}`
                        : `ID: ${auth.discord_id}`}
                  </Text>
                </View>
                <Pressable onPress={() => void logoutDiscord()} style={styles.pillBtn}>
                  <LogOut size={15} color="#ef4444" />
                  <Text style={styles.pillBtnText}>Wyloguj</Text>
                </Pressable>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                <Pressable onPress={() => void restoreFromCloud(false)} style={[styles.syncBtn, { backgroundColor: accent }]}>
                  <CloudDownload size={16} color="#ffffff" />
                  <Text style={styles.syncBtnText}>Pobierz backup z PC</Text>
                </Pressable>
                <Pressable onPress={() => void backupToCloud(false)} style={styles.syncBtnSecondary}>
                  <CloudUpload size={16} color="#ffffff" />
                  <Text style={styles.syncBtnText}>Wyślij do chmury</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={{ gap: 8 }}>
              <Pressable onPress={() => void loginDiscord()} style={[styles.syncBtn, { backgroundColor: '#5865F2' }]}>
                <LogIn size={17} color="#ffffff" />
                <Text style={styles.syncBtnText}>Zaloguj przez Discord</Text>
              </Pressable>
              <Pressable onPress={() => setManualAuthModalOpen(true)} style={styles.syncBtnSecondary}>
                <KeyRound size={16} color="#ffffff" />
                <Text style={styles.syncBtnText}>Wklej link / token sesji (awaryjnie)</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Motywy */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18, marginBottom: 8 }}>
          <Palette size={16} color={accent} />
          <Text style={[styles.secHeading, { marginBottom: 0 }]}>Wygląd i motyw MusiXX</Text>
        </View>
        <View style={styles.themeGrid}>
          {THEME_PRESETS.map((preset) => {
            const selected = settings.accent_color.toLowerCase() === preset.accent.toLowerCase();
            return (
              <Pressable
                key={preset.id}
                onPress={() =>
                  void updateSettings({
                    accent_color: preset.accent,
                    bg_gradient_start: preset.bg1,
                    bg_gradient_end: preset.bg2,
                  })
                }
                style={[styles.themeCard, selected && { borderColor: preset.accent }]}
              >
                <View style={[styles.swatch, { backgroundColor: preset.accent }]} />
                <Text style={styles.themeName} numberOfLines={1}>
                  {preset.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Styl tekstów */}
        <Text style={[styles.secHeading, { marginTop: 18 }]}>Styl tekstów piosenek</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
          {LYRICS_STYLE_OPTIONS.map((opt) => {
            const active = settings.lyrics_style === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => void updateSettings({ lyrics_style: opt.id })}
                style={[styles.pillBtn, active && { backgroundColor: accent }]}
              >
                <Text style={styles.pillBtnText}>{opt.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Audio */}
        <Text style={styles.secHeading}>Odtwarzanie audio</Text>
        <View style={styles.settingsBox}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.rowTitle}>Głośność</Text>
            <Text style={styles.rowSub}>{Math.round((settings.volume ?? 1) * 100)}%</Text>
          </View>
          <Slider
            minimumValue={0.05}
            maximumValue={1}
            value={settings.volume ?? 1}
            minimumTrackTintColor={accent}
            maximumTrackTintColor="rgba(255,255,255,0.2)"
            thumbTintColor="#ffffff"
            onSlidingComplete={(val) => void updateSettings({ volume: val })}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
            <Text style={styles.rowTitle}>Intensywność tła</Text>
            <Text style={styles.rowSub}>{settings.bg_intensity ?? 72}%</Text>
          </View>
          <Slider
            minimumValue={15}
            maximumValue={100}
            value={settings.bg_intensity ?? 72}
            minimumTrackTintColor={accent}
            maximumTrackTintColor="rgba(255,255,255,0.2)"
            thumbTintColor="#ffffff"
            onSlidingComplete={(val) => void updateSettings({ bg_intensity: Math.round(val) })}
          />
          <Pressable
            disabled={diagRunning}
            onPress={() => void runAudioDiagnostic()}
            style={[styles.syncBtnSecondary, { marginTop: 12, opacity: diagRunning ? 0.6 : 1 }]}
          >
            <Play size={15} color="#ffffff" fill="#ffffff" />
            <Text style={styles.syncBtnText}>
              {diagRunning ? 'Testowanie silnika audio...' : 'Testuj odtwarzanie audio'}
            </Text>
          </Pressable>
          {diagResult ? (
            <Text style={[styles.rowSub, { marginTop: 8, color: diagResult.startsWith('OK') ? '#4ade80' : '#fca5a5' }]}>
              {diagResult}
            </Text>
          ) : null}
        </View>

        {/* Pamięć Offline */}
        <Text style={[styles.secHeading, { marginTop: 18 }]}>Pamięć Offline</Text>
        <View style={styles.settingsBox}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={styles.rowTitle}>{Object.keys(offlineTracks).length} pobranych utworów</Text>
              <Text style={styles.rowSub}>Zajęte miejsce: {formatBytes(totalBytes)}</Text>
            </View>
            <Pressable onPress={() => void clearOfflineCache()} style={styles.pillBtn}>
              <Trash2 size={15} color="#ef4444" />
              <Text style={styles.pillBtnText}>Wyczyść</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { color: '#ffffff', fontSize: 19, fontWeight: '800' },
  empty: { color: '#71717a', textAlign: 'center', marginTop: 48, fontSize: 14.5 },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 8,
  },
  rowTitle: { color: '#ffffff', fontSize: 14.5, fontWeight: '700' },
  rowSub: { color: '#a1a1aa', fontSize: 12.5, marginTop: 2 },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  pillBtnText: { color: '#ffffff', fontSize: 12.5, fontWeight: '700' },
  heroCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 14,
    gap: 6,
  },
  badgeLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  heroHeadline: { color: '#ffffff', fontSize: 22, fontWeight: '900' },
  xpTrack: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 6, overflow: 'hidden' },
  xpFill: { height: 7 },
  kpiRow4: { flexDirection: 'row', gap: 7, marginBottom: 14 },
  kpiBox: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
  },
  kpiValue: { color: '#ffffff', fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'] },
  kpiLabel: { color: '#a1a1aa', fontSize: 11 },
  achCard: {
    width: '48.7%',
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 4,
  },
  secHeading: { color: '#e4e4e7', fontSize: 15.5, fontWeight: '800', marginBottom: 8 },
  rankNum: { color: '#71717a', width: 28, fontSize: 15, fontWeight: '900' },
  profileTop: { alignItems: 'center', paddingVertical: 14, gap: 4 },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  roleBadgeText: { color: '#ffffff', fontSize: 10.5, fontWeight: '900' },
  profileName: { color: '#ffffff', fontSize: 22, fontWeight: '900', marginTop: 4 },
  liveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
  },
  settingsBox: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  syncBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
  },
  syncBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.11)',
  },
  syncBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeCard: {
    width: '31.6%',
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    gap: 6,
  },
  swatch: { width: 24, height: 24, borderRadius: 12 },
  themeName: { color: '#ffffff', fontSize: 11.5, fontWeight: '700' },
});
