import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Music2 } from 'lucide-react-native';
import { fetchSongCover } from '../services/musicApi';
import { UI_TOKENS } from '../constants/config';

interface TrackCoverProps {
  uri?: string | null;
  query?: string;
  size?: number;
  radius?: number;
}

export function TrackCover({ uri, query, size = 48, radius = 8 }: TrackCoverProps) {
  const [resolved, setResolved] = useState<string | null>(uri || null);

  useEffect(() => {
    setResolved(uri || null);
    if (!uri && query) {
      let alive = true;
      void fetchSongCover(query).then((cov) => {
        if (alive && cov) setResolved(cov);
      });
      return () => {
        alive = false;
      };
    }
  }, [uri, query]);

  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: radius }]}>
      {resolved ? (
        <Image
          source={{ uri: resolved }}
          style={{ width: size, height: size, borderRadius: radius }}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <Music2 size={Math.max(16, Math.round(size * 0.42))} color={UI_TOKENS.textMuted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#1f1f24',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
});
