import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Radio, X } from 'lucide-react-native';
import { toColorWithAlpha } from '../lib/color';
import { useMusiXXStore } from '../store/useMusiXXStore';
import { AvatarCircle } from './AvatarCircle';

export function JamInviteBanner() {
  const incomingJamInvites = useMusiXXStore((s) => s.incomingJamInvites);
  const respondIncomingJamInvite = useMusiXXStore((s) => s.respondIncomingJamInvite);
  const jamSession = useMusiXXStore((s) => s.jamSession);
  const leaveJam = useMusiXXStore((s) => s.leaveJam);
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');

  const topInvite = incomingJamInvites[0];

  return (
    <View>
      {topInvite ? (
        <View style={[styles.card, { borderColor: toColorWithAlpha(accent, 0.55) }]}>
          <AvatarCircle uri={topInvite.avatar} name={topInvite.requester_name} size={38} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              Zaproszenie do Jam
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {topInvite.requester_name} chce słuchać razem z Tobą
            </Text>
          </View>
          <Pressable
            onPress={() => respondIncomingJamInvite(topInvite.requester_did, false)}
            style={styles.declineBtn}
          >
            <X size={17} color="#e4e4e7" />
          </Pressable>
          <Pressable
            onPress={() => respondIncomingJamInvite(topInvite.requester_did, true)}
            style={[styles.acceptBtn, { backgroundColor: accent }]}
          >
            <Check size={17} color="#ffffff" />
          </Pressable>
        </View>
      ) : null}

      {jamSession?.active ? (
        <View style={[styles.liveBar, { borderColor: toColorWithAlpha(accent, 0.4), backgroundColor: toColorWithAlpha(accent, 0.14) }]}>
          <Radio size={14} color={accent} />
          <Text style={styles.liveText} numberOfLines={1}>
            {jamSession.is_host
              ? `Prowadzisz Jam • ${jamSession.members?.length || 1} os.`
              : `Słuchasz na żywo w Jam • ${jamSession.members?.length || 2} os.`}
          </Text>
          <Pressable onPress={leaveJam} style={styles.leavePill}>
            <Text style={styles.leaveText}>Wyjdź</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(24,24,29,0.96)',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  sub: {
    color: '#a1a1aa',
    fontSize: 12,
  },
  declineBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveBar: {
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveText: {
    flex: 1,
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },
  leavePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  leaveText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
