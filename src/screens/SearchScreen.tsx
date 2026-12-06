import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Clock, Search, X } from 'lucide-react-native';
import { QUICK_GENRES } from '../constants/config';
import { toColorWithAlpha } from '../lib/color';
import { searchCatalog } from '../services/musicApi';
import { searchYouTubeTracks } from '../services/youtubeEngine';
import { useMusiXXStore } from '../store/useMusiXXStore';
import type { SearchResultItem } from '../types/musixx';
import { TrackRow } from '../components/TrackRow';

export function SearchScreen() {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const recentSearches = useMusiXXStore((s) => s.recentSearches);
  const addRecentSearch = useMusiXXStore((s) => s.addRecentSearch);
  const clearRecentSearches = useMusiXXStore((s) => s.clearRecentSearches);
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);

  const [query, setQuery] = useState('');
  const [source, setSource] = useState<'catalog' | 'youtube'>('catalog');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const runSearch = async (rawQ: string, nextSource: 'catalog' | 'youtube' = source) => {
    const clean = rawQ.trim();
    setQuery(rawQ);
    if (!clean) {
      setResults([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    setSearched(true);
    addRecentSearch(clean);
    try {
      const items =
        nextSource === 'youtube' ? await searchYouTubeTracks(clean) : await searchCatalog(clean);
      setResults(items);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.kicker}>ODKRYWAJ MUZYKĘ</Text>
        <Text style={styles.title}>Szukaj</Text>
      </View>

      {/* Pasek wyszukiwania */}
      <View style={styles.searchBar}>
        <Search size={18} color="#a1a1aa" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void runSearch(query)}
          placeholder="Wykonawcy, utwory, albumy lub link Spotify..."
          placeholderTextColor="#71717a"
          returnKeyType="search"
          autoCorrect={false}
          style={styles.input}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => {
              setQuery('');
              setResults([]);
              setSearched(false);
            }}
            hitSlop={8}
            style={styles.clearBtn}
          >
            <X size={16} color="#a1a1aa" />
          </Pressable>
        ) : null}
      </View>

      {/* Przełącznik źródła */}
      <View style={styles.sourceSwitch}>
        {[
          { id: 'catalog' as const, label: 'Katalog Studio' },
          { id: 'youtube' as const, label: 'YouTube Music' },
        ].map((tab) => {
          const active = source === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setSource(tab.id);
                if (query.trim()) void runSearch(query, tab.id);
              }}
              style={[
                styles.sourceBtn,
                active && { backgroundColor: accent, borderColor: accent },
              ]}
            >
              <Text style={[styles.sourceText, active && { color: '#ffffff' }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={accent} />
            <Text style={styles.loadingText}>Szukam utworów...</Text>
          </View>
        ) : results.length > 0 ? (
          <View style={styles.resultsCard}>
            <Text style={styles.resultsCount}>Wyniki ({results.length})</Text>
            {results.map((item, idx) => (
              <TrackRow
                key={`${item.query}_${idx}`}
                entry={item}
                cover={item.cover}
                onPress={() => void playTrack(item, results, `Wyniki: ${query.trim()}`)}
                onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
              />
            ))}
          </View>
        ) : searched ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Brak wyników dla „{query.trim()}”</Text>
            <Text style={styles.emptySub}>
              Spróbuj przełączyć źródło na {source === 'catalog' ? 'YouTube Music' : 'Katalog Studio'}{' '}
              lub wpisz krótszą frazę.
            </Text>
          </View>
        ) : (
          <>
            {/* Ostatnie wyszukiwania */}
            {recentSearches.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <View style={styles.recentLabelRow}>
                    <Clock size={14} color="#a1a1aa" />
                    <Text style={styles.sectionTitle}>Ostatnie wyszukiwania</Text>
                  </View>
                  <Pressable onPress={clearRecentSearches} hitSlop={8}>
                    <Text style={[styles.clearAllText, { color: accent }]}>Wyczyść</Text>
                  </Pressable>
                </View>
                <View style={styles.recentWrap}>
                  {recentSearches.map((q) => (
                    <Pressable
                      key={q}
                      onPress={() => void runSearch(q)}
                      style={styles.recentChip}
                    >
                      <Text style={styles.recentChipText} numberOfLines={1}>
                        {q}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Gatunki i nastroje */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Przeglądaj nastroje i gatunki</Text>
              <View style={styles.genreGrid}>
                {QUICK_GENRES.map((g) => (
                  <Pressable
                    key={g.label}
                    onPress={() => void runSearch(g.query)}
                    style={styles.genreCard}
                  >
                    <LinearGradient
                      colors={[toColorWithAlpha(g.color, 0.56), 'rgba(20,20,26,0.92)']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.genreGradient}
                    >
                      <Text style={styles.genreLabel}>{g.label}</Text>
                      <Text style={styles.genreHint} numberOfLines={1}>
                        Kliknij, aby odkryć
                      </Text>
                    </LinearGradient>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}

        <View style={styles.footerSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    paddingTop: 10,
    paddingBottom: 12,
  },
  kicker: {
    color: '#a1a1aa',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  title: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  input: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14.5,
    fontWeight: '600',
  },
  clearBtn: {
    padding: 4,
  },
  sourceSwitch: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    marginBottom: 12,
  },
  sourceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  sourceText: {
    color: '#d4d4d8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 30,
  },
  centerBox: {
    paddingVertical: 50,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#a1a1aa',
    fontSize: 13.5,
    fontWeight: '600',
  },
  resultsCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 8,
  },
  resultsCount: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 8,
    marginTop: 4,
    marginBottom: 6,
  },
  emptyCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(24,24,29,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 20,
    alignItems: 'center',
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    color: '#a1a1aa',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  section: {
    marginTop: 12,
    marginBottom: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  recentLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 8,
  },
  clearAllText: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 8,
  },
  recentWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    maxWidth: '80%',
  },
  recentChipText: {
    color: '#e4e4e7',
    fontSize: 13,
    fontWeight: '600',
  },
  genreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  genreCard: {
    width: '48.4%',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  genreGradient: {
    height: 82,
    padding: 14,
    justifyContent: 'space-between',
  },
  genreLabel: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  genreHint: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    fontWeight: '600',
  },
  footerSpacer: {
    height: 90,
  },
});
