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
import { Search, X } from 'lucide-react-native';
import { QUICK_GENRES } from '../constants/config';
import { toColorWithAlpha } from '../lib/color';
import { searchCatalog } from '../services/musicApi';
import { searchYouTubeTracks } from '../services/youtubeEngine';
import { useMusiXXStore } from '../store/useMusiXXStore';
import type { SearchResultItem } from '../types/musixx';
import { TrackRow } from '../components/TrackRow';

export function SearchScreen() {
  const accent = useMusiXXStore((s) => s.settings.accent_color || '#E0315B');
  const playTrack = useMusiXXStore((s) => s.playTrack);
  const pushScreen = useMusiXXStore((s) => s.pushScreen);

  const [query, setQuery] = useState('');
  const [sourceMode, setSourceMode] = useState<'catalog' | 'youtube'>('catalog');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searchedOnce, setSearchedOnce] = useState(false);

  const runSearch = async (textOverride?: string, modeOverride?: 'catalog' | 'youtube') => {
    const q = (textOverride ?? query).trim();
    const mode = modeOverride ?? sourceMode;
    if (!q) return;
    if (textOverride !== undefined) setQuery(textOverride);
    setLoading(true);
    setSearchedOnce(true);
    try {
      const items = mode === 'youtube' ? await searchYouTubeTracks(q) : await searchCatalog(q);
      setResults(items);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.pageTitle}>Szukaj</Text>

      <View style={styles.searchBar}>
        <Search size={18} color="#a1a1aa" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void runSearch()}
          placeholder="Utwór, wykonawca lub link Spotify/YT..."
          placeholderTextColor="#71717a"
          returnKeyType="search"
          style={styles.input}
        />
        {query ? (
          <Pressable
            onPress={() => {
              setQuery('');
              setResults([]);
              setSearchedOnce(false);
            }}
            hitSlop={8}
          >
            <X size={18} color="#a1a1aa" />
          </Pressable>
        ) : null}
      </View>

      {/* Source Toggle */}
      <View style={styles.modeRow}>
        <Pressable
          onPress={() => {
            setSourceMode('catalog');
            if (query.trim()) void runSearch(query, 'catalog');
          }}
          style={[styles.modePill, sourceMode === 'catalog' && { backgroundColor: '#ffffff' }]}
        >
          <Text style={[styles.modeText, sourceMode === 'catalog' && { color: '#09090b' }]}>
            Katalog (Deezer / Apple)
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setSourceMode('youtube');
            if (query.trim()) void runSearch(query, 'youtube');
          }}
          style={[styles.modePill, sourceMode === 'youtube' && { backgroundColor: '#ffffff' }]}
        >
          <Text style={[styles.modeText, sourceMode === 'youtube' && { color: '#09090b' }]}>
            YouTube / YT Music
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={accent} />
          <Text style={styles.hintText}>Przeszukiwanie {sourceMode === 'youtube' ? 'YouTube' : 'katalogu'}...</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 155 }}>
          {results.length === 0 && !searchedOnce ? (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.subHeader}>Szybkie gatunki</Text>
              <View style={styles.genreGrid}>
                {QUICK_GENRES.map((g) => (
                  <Pressable
                    key={g.label}
                    onPress={() => void runSearch(g.query)}
                    style={[
                      styles.genreCard,
                      {
                        backgroundColor: toColorWithAlpha(g.color, 0.24),
                        borderColor: toColorWithAlpha(g.color, 0.45),
                      },
                    ]}
                  >
                    <Text style={styles.genreText}>{g.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {results.length === 0 && searchedOnce ? (
            <View style={styles.centerBox}>
              <Text style={styles.hintText}>Brak wyników dla „{query}”. Spróbuj przełączyć na YouTube.</Text>
            </View>
          ) : null}

          {results.map((item, idx) => (
            <TrackRow
              key={`${item.query}_${idx}`}
              entry={item}
              cover={item.cover}
              onPress={() =>
                void playTrack(
                  item,
                  results,
                  `Wyniki: ${query}`,
                )
              }
              onArtistPress={(artist) => pushScreen({ kind: 'artist', name: artist })}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 14,
  },
  pageTitle: {
    color: '#ffffff',
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.6,
    marginTop: 8,
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingHorizontal: 12,
    gap: 9,
  },
  input: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14.5,
    paddingVertical: 11,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    marginBottom: 12,
  },
  modePill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  modeText: {
    color: '#d4d4d8',
    fontSize: 12.5,
    fontWeight: '700',
  },
  subHeader: {
    color: '#e4e4e7',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  genreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  genreCard: {
    width: '48.4%',
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  genreText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 10,
  },
  hintText: {
    color: '#a1a1aa',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
