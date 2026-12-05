import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { toColorWithAlpha } from '../lib/color';
import { useMusiXXStore } from '../store/useMusiXXStore';

export function AmbientBackground() {
  const settings = useMusiXXStore((s) => s.settings);
  const currentCover = useMusiXXStore((s) => s.currentCover);

  const disabled = settings.dynamic_bg === 'Wyłączone';
  const intensity = Math.max(0.15, Math.min(1, (settings.bg_intensity ?? 72) / 100));
  const accentGlow = toColorWithAlpha(settings.accent_color || '#E0315B', 0.32 * intensity);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[settings.bg_gradient_start || '#18181b', settings.bg_gradient_end || '#09090b', '#000000']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      {!disabled && currentCover ? (
        <Image
          source={{ uri: currentCover }}
          style={[StyleSheet.absoluteFill, { opacity: 0.24 * intensity }]}
          contentFit="cover"
          blurRadius={70}
          transition={450}
        />
      ) : null}

      {!disabled ? (
        <LinearGradient
          colors={[accentGlow, 'rgba(9,9,11,0.1)', 'rgba(0,0,0,0.88)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}
