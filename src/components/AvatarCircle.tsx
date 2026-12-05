import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { UI_TOKENS } from '../constants/config';

interface AvatarCircleProps {
  uri?: string | null;
  name?: string;
  size?: number;
  ringColor?: string;
}

export function AvatarCircle({ uri, name = 'M', size = 38, ringColor }: AvatarCircleProps) {
  const initials = (name.trim()[0] || 'M').toUpperCase();

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ringColor || UI_TOKENS.borderStrong,
          borderWidth: ringColor ? 2 : 1,
        },
      ]}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />
      ) : (
        <Text style={[styles.initial, { fontSize: Math.max(12, Math.round(size * 0.42)) }]}>{initials}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initial: {
    color: '#ffffff',
    fontWeight: '800',
  },
});
