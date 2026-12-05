import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { Home, Library, Search, Users } from 'lucide-react-native';
import { ActionModals } from './src/components/ActionModals';
import { AmbientBackground } from './src/components/AmbientBackground';
import { JamInviteBanner } from './src/components/JamInviteBanner';
import { MiniPlayer } from './src/components/MiniPlayer';
import { AlbumDetailScreen, ArtistDetailScreen } from './src/screens/ArtistAlbumScreens';
import { HomeScreen } from './src/screens/HomeScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { NowPlayingModal } from './src/screens/NowPlayingModal';
import { PlaylistDetailScreen } from './src/screens/PlaylistDetailScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { SocialScreen } from './src/screens/SocialScreen';
import { WrappedModal } from './src/screens/WrappedModal';
import {
  HistoryScreen,
  ProfileScreen,
  ReplayScreen,
  SettingsScreen,
  TrashScreen,
} from './src/screens/UtilityScreens';
import { useMusiXXStore } from './src/store/useMusiXXStore';
import type { MobileTabId } from './src/types/musixx';

function MusiXXShell() {
  const activeTab = useMusiXXStore((s) => s.activeTab);
  const subStack = useMusiXXStore((s) => s.subStack);
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const toast = useMusiXXStore((s) => s.toast);
  const bootApp = useMusiXXStore((s) => s.bootApp);
  const setTab = useMusiXXStore((s) => s.setTab);
  const popScreen = useMusiXXStore((s) => s.popScreen);

  useEffect(() => {
    void bootApp();
  }, [bootApp]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return popScreen();
    });
    return () => sub.remove();
  }, [popScreen]);

  const topSub = subStack[subStack.length - 1];

  const renderContent = () => {
    if (topSub) {
      if (topSub.kind === 'playlist') return <PlaylistDetailScreen name={topSub.name} />;
      if (topSub.kind === 'artist') return <ArtistDetailScreen name={topSub.name} />;
      if (topSub.kind === 'album') {
        return <AlbumDetailScreen id={topSub.id} title={topSub.title} artist={topSub.artist} cover={topSub.cover} />;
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
    return <HomeScreen />;
  };

  const tabs: { id: MobileTabId; label: string; Icon: typeof Home }[] = [
    { id: 'home', label: 'Start', Icon: Home },
    { id: 'search', label: 'Szukaj', Icon: Search },
    { id: 'library', label: 'Biblioteka', Icon: Library },
    { id: 'social', label: 'Jam & Ludzie', Icon: Users },
  ];

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <AmbientBackground />

      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <JamInviteBanner />
        <View style={{ flex: 1 }}>{renderContent()}</View>
      </SafeAreaView>

      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            toast.type === 'error' && { borderColor: '#ef4444' },
            toast.type === 'accent' && { borderColor: accent },
          ]}
        >
          <Text style={styles.toastText}>{toast.text}</Text>
        </View>
      ) : null}

      {/* Floating MiniPlayer + Bottom Tab Dock */}
      <View style={styles.bottomDock}>
        <MiniPlayer />
        <SafeAreaView edges={['bottom']} style={styles.tabBarShell}>
          <BlurView intensity={75} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.tabBarRow}>
            {tabs.map(({ id, label, Icon }) => {
              const active = !topSub && activeTab === id;
              return (
                <Pressable key={id} onPress={() => setTab(id)} style={styles.tabItem}>
                  <Icon size={21} color={active ? accent : '#a1a1aa'} />
                  <Text style={[styles.tabLabel, active && { color: accent }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </View>

      <NowPlayingModal />
      <WrappedModal />
      <ActionModals />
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
    backgroundColor: '#000000',
  },
  bottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabBarShell: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(10, 10, 14, 0.85)',
    overflow: 'hidden',
  },
  tabBarRow: {
    flexDirection: 'row',
    paddingVertical: 7,
    paddingHorizontal: 6,
  },
  tabItem: {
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
  toastWrap: {
    position: 'absolute',
    top: 58,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 20, 26, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    maxWidth: '88%',
  },
  toastText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});
