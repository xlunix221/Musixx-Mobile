import React, { useEffect, useRef } from 'react';
import { Animated, BackHandler, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Home, Library, Search, Settings, Users } from 'lucide-react-native';
import { ActionModals } from './src/components/ActionModals';
import { AmbientBackground } from './src/components/AmbientBackground';
import { JamInviteBanner } from './src/components/JamInviteBanner';
import { MiniPlayer } from './src/components/MiniPlayer';
import { TrackActionSheet } from './src/components/TrackActionSheet';
import { AlbumDetailScreen, ArtistDetailScreen } from './src/screens/ArtistAlbumScreens';
import { HomeScreen } from './src/screens/HomeScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { NowPlayingModal } from './src/screens/NowPlayingModal';
import { PlaylistDetailScreen } from './src/screens/PlaylistDetailScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { SocialScreen } from './src/screens/SocialScreen';
import { WrappedModal } from './src/screens/WrappedModal';
import {
  HistoryScreen,
  ProfileScreen,
  ReplayScreen,
  TrashScreen,
} from './src/screens/UtilityScreens';
import { useMusiXXStore } from './src/store/useMusiXXStore';
import type { MobileTabId } from './src/types/musixx';

function MusiXXShell() {
  const activeTab = useMusiXXStore((s) => s.activeTab);
  const subStack = useMusiXXStore((s) => s.subStack);
  const nowPlayingOpen = useMusiXXStore((s) => s.nowPlayingOpen);
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const panelOpacity = useMusiXXStore((s) => s.settings.panel_opacity ?? 76);
  const toast = useMusiXXStore((s) => s.toast);
  const bootApp = useMusiXXStore((s) => s.bootApp);
  const setTab = useMusiXXStore((s) => s.setTab);
  const clearSubStack = useMusiXXStore((s) => s.clearSubStack);
  const popScreen = useMusiXXStore((s) => s.popScreen);

  const routeAnim = useRef(new Animated.Value(1)).current;
  const shellScale = useRef(new Animated.Value(1)).current;
  const topSub = subStack.length > 0 ? subStack[subStack.length - 1] : null;
  const routeKey = topSub
    ? `${topSub.kind}:${'name' in topSub ? topSub.name : 'title' in topSub ? topSub.title : ''}`
    : `tab:${activeTab}`;

  useEffect(() => {
    void bootApp();
  }, [bootApp]);

  useEffect(() => {
    routeAnim.setValue(0);
    Animated.timing(routeAnim, {
      toValue: 1,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [routeKey, routeAnim]);

  useEffect(() => {
    Animated.spring(shellScale, {
      toValue: nowPlayingOpen ? 0.955 : 1,
      damping: 24,
      stiffness: 220,
      useNativeDriver: true,
    }).start();
  }, [nowPlayingOpen, shellScale]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return popScreen();
    });
    return () => sub.remove();
  }, [popScreen]);

  const renderContent = () => {
    if (topSub) {
      if (topSub.kind === 'playlist') return <PlaylistDetailScreen name={topSub.name} />;
      if (topSub.kind === 'artist') return <ArtistDetailScreen name={topSub.name} />;
      if (topSub.kind === 'album') {
        return (
          <AlbumDetailScreen
            id={topSub.id}
            title={topSub.title}
            artist={topSub.artist}
            cover={topSub.cover}
          />
        );
      }
      if (topSub.kind === 'history') return <HistoryScreen />;
      if (topSub.kind === 'replay') return <ReplayScreen discordId={topSub.discordId} />;
      if (topSub.kind === 'trash') return <TrashScreen />;
      if (topSub.kind === 'settings') return <SettingsScreen />;
      if (topSub.kind === 'profile') return <ProfileScreen discordId={topSub.discordId} />;
    }

    if (activeTab === 'search') return <SearchScreen />;
    if (activeTab === 'library') return <LibraryScreen />;
    if (activeTab === 'social') return <SocialScreen />;
    if (activeTab === 'settings') return <SettingsScreen />;
    return <HomeScreen />;
  };

  const tabs: { id: MobileTabId; label: string; Icon: typeof Home }[] = [
    { id: 'home', label: 'Start', Icon: Home },
    { id: 'search', label: 'Szukaj', Icon: Search },
    { id: 'library', label: 'Biblioteka', Icon: Library },
    { id: 'social', label: 'Jam', Icon: Users },
    { id: 'settings', label: 'Ustawienia', Icon: Settings },
  ];

  const dockAlpha = Math.max(0.55, Math.min(0.96, panelOpacity / 100));
  const routeOpacity = routeAnim.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] });
  const routeSlideY = routeAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <AmbientBackground />

      <Animated.View style={{ flex: 1, transform: [{ scale: shellScale }] }}>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <JamInviteBanner />
          <Animated.View
            style={{
              flex: 1,
              opacity: routeOpacity,
              transform: [{ translateY: routeSlideY }],
            }}
          >
            {renderContent()}
          </Animated.View>
        </SafeAreaView>

        <View style={styles.bottomArea}>
          <MiniPlayer />

          <SafeAreaView
            edges={['bottom']}
            style={[
              styles.tabDockWrap,
              { backgroundColor: `rgba(14, 14, 18, ${dockAlpha.toFixed(2)})` },
            ]}
          >
            <BlurView intensity={65} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.tabDock}>
              {tabs.map(({ id, label, Icon }) => {
                const active = !topSub && activeTab === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      if (activeTab === id) clearSubStack();
                      else setTab(id);
                    }}
                    style={styles.tabBtn}
                  >
                    <Icon
                      size={21}
                      color={active ? accent : '#a1a1aa'}
                      strokeWidth={active ? 2.4 : 1.9}
                    />
                    <Text style={[styles.tabLabel, active && { color: accent }]} numberOfLines={1}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SafeAreaView>
        </View>
      </Animated.View>

      <NowPlayingModal />
      <WrappedModal />
      <ActionModals />
      <TrackActionSheet />

      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastPill,
            toast.type === 'error' && { borderColor: '#ef4444' },
            toast.type === 'warning' && { borderColor: '#f59e0b' },
            toast.type === 'accent' && { borderColor: accent },
          ]}
        >
          <Text style={styles.toastText} numberOfLines={2}>
            {toast.text}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MusiXXShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#09090b',
  },
  safe: {
    flex: 1,
  },
  toastPill: {
    position: 'absolute',
    top: 56,
    alignSelf: 'center',
    maxWidth: '88%',
    backgroundColor: 'rgba(18, 18, 22, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    zIndex: 999,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  toastText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomArea: {
    justifyContent: 'flex-end',
  },
  tabDockWrap: {
    overflow: 'hidden',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  tabDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: 4,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  tabLabel: {
    color: '#a1a1aa',
    fontSize: 10.5,
    fontWeight: '700',
  },
});
