import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Award, Check, Download, Globe, Heart, KeyRound, LogIn, Play, Radio, UserPlus, Users, X } from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { AvatarCircle } from '../components/AvatarCircle';
import { TrackCover } from '../components/TrackCover';

export function SocialScreen() {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const auth = useMusiXXStore((s) => s.auth);
  const relayConnected = useMusiXXStore((s) => s.relayConnected);
  const friends = useMusiXXStore((s) => s.friends);
  const friendsPresence = useMusiXXStore((s) => s.friendsPresence);
  const communityPlaylists = useMusiXXStore((s) => s.communityPlaylists);
  const communityProfiles = useMusiXXStore((s) => s.communityProfiles);
  const communityLoading = useMusiXXStore((s) => s.communityLoading);
  const jamSession = useMusiXXStore((s) => s.jamSession);

  const loginDiscord = useMusiXXStore((s) => s.loginDiscord);
  const setManualAuthModalOpen = useMusiXXStore((s) => s.setManualAuthModalOpen);
  const refreshSocialData = useMusiXXStore((s) => s.refreshSocialData);
  const sendFriendRequest = useMusiXXStore((s) => s.sendFriendRequest);
  const acceptFriendRequest = useMusiXXStore((s) => s.acceptFriendRequest);
  const removeFriend = useMusiXXStore((s) => s.removeFriend);
  const requestJoinJam = useMusiXXStore((s) => s.requestJoinJam);
  const leaveJam = useMusiXXStore((s) => s.leaveJam);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const toggleLikeCommunity = useMusiXXStore((s) => s.toggleLikeCommunity);
  const importCloudPlaylist = useMusiXXStore((s) => s.importCloudPlaylist);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);

  const [subTab, setSubTab] = useState<'friends' | 'community' | 'profiles'>('friends');
  const [friendQuery, setFriendQuery] = useState('');

  if (!auth.authenticated) {
    return (
      <View style={styles.root}>
        <Text style={styles.pageTitle}>Społeczność & Jam</Text>
        <View style={styles.loginCard}>
          <Users size={38} color={accent} />
          <Text style={styles.loginTitle}>Połącz konto Discord</Text>
          <Text style={styles.loginDesc}>
            Zaloguj się tym samym kontem Discord co na komputerze, aby automatycznie pobrać swój backup playlist, Wrapped, znajomych oraz słuchać razem w Jam!
          </Text>
          <Pressable onPress={() => void loginDiscord()} style={styles.discordBtn}>
            <LogIn size={18} color="#ffffff" />
            <Text style={styles.discordBtnText}>Zaloguj przez Discord</Text>
          </Pressable>
          <Pressable onPress={() => setManualAuthModalOpen(true)} style={styles.manualBtn}>
            <KeyRound size={15} color="#e4e4e7" />
            <Text style={styles.manualBtnText}>Wklej link / token sesji (awaryjnie)</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Społeczność</Text>
        <View style={[styles.relayPill, relayConnected && { borderColor: '#10B981' }]}>
          <View style={[styles.dot, { backgroundColor: relayConnected ? '#10B981' : '#f59e0b' }]} />
          <Text style={styles.relayText}>{relayConnected ? 'Jam Online' : 'Łączenie...'}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow} style={{ flexGrow: 0 }}>
        <Pressable
          onPress={() => setSubTab('friends')}
          style={[styles.subTab, subTab === 'friends' && { backgroundColor: '#ffffff' }]}
        >
          <Users size={15} color={subTab === 'friends' ? '#09090b' : '#e4e4e7'} />
          <Text style={[styles.subTabText, subTab === 'friends' && { color: '#09090b' }]}>
            Znajomi & Jam ({friends.friends.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('community')}
          style={[styles.subTab, subTab === 'community' && { backgroundColor: '#ffffff' }]}
        >
          <Globe size={15} color={subTab === 'community' ? '#09090b' : '#e4e4e7'} />
          <Text style={[styles.subTabText, subTab === 'community' && { color: '#09090b' }]}>
            Playlisty ({communityPlaylists.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSubTab('profiles')}
          style={[styles.subTab, subTab === 'profiles' && { backgroundColor: '#ffffff' }]}
        >
          <Award size={15} color={subTab === 'profiles' ? '#09090b' : '#e4e4e7'} />
          <Text style={[styles.subTabText, subTab === 'profiles' && { color: '#09090b' }]}>
            Słuchacze ({communityProfiles.length})
          </Text>
        </Pressable>
      </ScrollView>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={communityLoading} onRefresh={() => void refreshSocialData()} tintColor={accent} />}
        contentContainerStyle={{ paddingBottom: 155 }}
      >
        {subTab === 'friends' ? (
          <View>
            <View style={styles.addFriendRow}>
              <TextInput
                value={friendQuery}
                onChangeText={setFriendQuery}
                placeholder="Dodaj znajomego (nick lub Discord ID)..."
                placeholderTextColor="#71717a"
                style={styles.friendInput}
              />
              <Pressable
                onPress={() => {
                  const target = friendQuery;
                  setFriendQuery('');
                  void sendFriendRequest(target);
                }}
                style={[styles.addFriendBtn, { backgroundColor: accent }]}
              >
                <UserPlus size={18} color="#ffffff" />
              </Pressable>
            </View>

            {friends.incoming.length > 0 ? (
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.sectionHeading}>Oczekujące zaproszenia</Text>
                {friends.incoming.map((req) => (
                  <View key={req.friendship_id} style={styles.friendCard}>
                    <AvatarCircle uri={req.avatar_url} name={req.username} size={42} />
                    <Text style={[styles.friendName, { flex: 1 }]}>{req.username}</Text>
                    <Pressable onPress={() => void removeFriend(req.friendship_id)} style={styles.smallCircleBtn}>
                      <X size={16} color="#e4e4e7" />
                    </Pressable>
                    <Pressable onPress={() => void acceptFriendRequest(req.friendship_id)} style={[styles.smallCircleBtn, { backgroundColor: accent }]}>
                      <Check size={16} color="#ffffff" />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            {friends.friends.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>Nie masz jeszcze dodanych znajomych.</Text>
              </View>
            ) : (
              friends.friends.map((f) => {
                const live = friendsPresence[f.discord_id] || f.now_playing;
                const isOnline = f.discord_id in friendsPresence || f.live_status !== 'offline';
                const inThisJam = jamSession?.active && jamSession.host_did === f.discord_id;

                return (
                  <View key={f.friendship_id} style={styles.friendCard}>
                    <Pressable onPress={() => pushScreen({ kind: 'profile', discordId: f.discord_id })}>
                      <AvatarCircle uri={f.avatar_url} name={f.username} size={46} ringColor={live?.title ? '#10B981' : isOnline ? accent : undefined} />
                    </Pressable>

                    <Pressable onPress={() => pushScreen({ kind: 'profile', discordId: f.discord_id })} style={{ flex: 1 }}>
                      <Text style={styles.friendName}>{f.username}</Text>
                      <Text style={styles.friendStatus} numberOfLines={1}>
                        {live?.title
                          ? `${live.artist || ''} — ${live.title}`
                          : isOnline
                            ? 'Aktywny(a) w MusiXX'
                            : 'Offline'}
                      </Text>
                    </Pressable>

                    {live?.query ? (
                      <Pressable onPress={() => void playTrack(live.query!, [live.query!], f.username)} style={styles.smallCircleBtn}>
                        <Play size={15} color="#ffffff" fill="#ffffff" />
                      </Pressable>
                    ) : null}

                    {inThisJam ? (
                      <Pressable onPress={leaveJam} style={[styles.jamBtn, { backgroundColor: '#ef4444' }]}>
                        <Text style={styles.jamBtnText}>Wyjdź</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => requestJoinJam(f.discord_id, f.username)}
                        style={[styles.jamBtn, { backgroundColor: toColorWithAlpha(accent, 0.25), borderColor: accent, borderWidth: 1 }]}
                      >
                        <Radio size={14} color={accent} />
                        <Text style={[styles.jamBtnText, { color: '#ffffff' }]}>Jam</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })
            )}
          </View>
        ) : null}

        {subTab === 'community' ? (
          <View>
            {communityLoading && communityPlaylists.length === 0 ? <ActivityIndicator size="large" color={accent} style={{ marginTop: 40 }} /> : null}
            {communityPlaylists.map((pl) => (
              <View key={pl.id} style={styles.communityCard}>
                <TrackCover uri={pl.cover_data} size={56} radius={12} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.friendName} numberOfLines={1}>{pl.name}</Text>
                  <Pressable onPress={() => pl.owner_discord_id && pushScreen({ kind: 'profile', discordId: pl.owner_discord_id })}>
                    <Text style={styles.friendStatus} numberOfLines={1}>
                      {pl.owner_name || 'Twórca'} {pl.owner_is_dev ? '• DEV' : ''} • {pl.songs?.length || 0} utw.
                    </Text>
                  </Pressable>
                </View>

                <Pressable onPress={() => void toggleLikeCommunity(pl.id)} style={styles.likePill}>
                  <Heart size={15} color={pl.liked_by_me ? accent : '#a1a1aa'} fill={pl.liked_by_me ? accent : 'transparent'} />
                  <Text style={styles.likeNum}>{pl.likes_count || 0}</Text>
                </Pressable>

                <Pressable onPress={() => void importCloudPlaylist(pl.id, pl)} style={styles.smallCircleBtn}>
                  <Download size={16} color="#ffffff" />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {subTab === 'profiles' ? (
          <View>
            {communityProfiles.map((p) => (
              <Pressable
                key={p.discord_id}
                onPress={() => pushScreen({ kind: 'profile', discordId: p.discord_id })}
                style={styles.communityCard}
              >
                <AvatarCircle uri={p.avatar_url} name={p.username} size={46} ringColor={p.is_dev ? accent : undefined} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.friendName}>{p.username}</Text>
                    {p.is_dev ? <Text style={[styles.badgeMini, { backgroundColor: accent }]}>DEV</Text> : null}
                    {p.is_beta ? <Text style={[styles.badgeMini, { backgroundColor: '#6366f1' }]}>BETA</Text> : null}
                  </View>
                  <Text style={styles.friendStatus}>
                    {p.playlists_count || 0} playlist • {p.total_likes || 0} polubień
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 10 },
  pageTitle: { color: '#ffffff', fontSize: 27, fontWeight: '900', letterSpacing: -0.6, marginTop: 6, marginBottom: 8 },
  relayPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  relayText: { color: '#e4e4e7', fontSize: 12, fontWeight: '700' },
  tabRow: { gap: 8, marginBottom: 14 },
  subTab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  subTabText: { color: '#e4e4e7', fontSize: 12.5, fontWeight: '700' },
  loginCard: { marginTop: 24, padding: 24, borderRadius: 20, backgroundColor: 'rgba(24,24,29,0.9)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', gap: 12 },
  loginTitle: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  loginDesc: { color: '#a1a1aa', fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
  discordBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 14, backgroundColor: '#5865F2', marginTop: 6 },
  discordBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  manualBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)' },
  manualBtnText: { color: '#e4e4e7', fontSize: 13, fontWeight: '700' },
  addFriendRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  friendInput: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#ffffff', fontSize: 13.5 },
  addFriendBtn: { width: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sectionHeading: { color: '#d4d4d8', fontSize: 13.5, fontWeight: '800', marginBottom: 8 },
  friendCard: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 11, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', marginBottom: 8 },
  friendName: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  friendStatus: { color: '#a1a1aa', fontSize: 12.5, marginTop: 2 },
  smallCircleBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  jamBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 },
  jamBtnText: { color: '#ffffff', fontSize: 12.5, fontWeight: '800' },
  communityCard: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 11, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', marginBottom: 8 },
  likePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  likeNum: { color: '#ffffff', fontSize: 12.5, fontWeight: '700' },
  badgeMini: { color: '#ffffff', fontSize: 9.5, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, overflow: 'hidden' },
  emptyBox: { paddingVertical: 40, alignItems: 'center' },
  emptyText: { color: '#71717a', fontSize: 14 },
});
