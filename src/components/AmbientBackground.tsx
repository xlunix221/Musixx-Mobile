import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { toColorWithAlpha } from '../lib/color';
import { useMusiXXStore } from '../store/useMusiXXStore';

export function AmbientBackground() {
  const settings = useMusiXXStore((s) => s.settings);
  const currentCover = useMusiXXStore((s) => s.currentCover);

  const pulseAnim = useRef(new Animated.Value(0)).current;

  const mode = settings.dynamic_bg || 'Płynny Mesh Apple Music (Fluid Dynamic Canvas)';
  const isOff = mode === 'Wyłączone';
  const isAnimated = !isOff && (mode.includes('Pulsujące') || mode.includes('Mesh'));
  const speedMs = Math.max(2400, Math.round(5200 * (100 / Math.max(40, settings.bg_speed || 100))));

  useEffect(() => {
    if (!isAnimated || !currentCover) {
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: speedMs,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: speedMs,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isAnimated, currentCover, speedMs, pulseAnim]);

  const bg1 = settings.bg_gradient_start || '#18181b';
  const bg2 = settings.bg_gradient_end || '#09090b';
  const accent = settings.accent_color || '#E0315B';

  const intensity = Math.max(0.05, Math.min(0.95, (settings.bg_intensity ?? 72) / 100));
  const vignette = Math.max(0, Math.min(0.92, (settings.bg_vignette ?? 42) / 100));

  const coverOpacity = isAnimated
    ? pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [intensity * 0.42, intensity * 0.68],
      })
    : intensity * 0.48;

  const coverScale = isAnimated
    ? pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1.08, 1.18],
      })
    : 1.08;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[bg1, bg2, '#050507']} style={StyleSheet.absoluteFill} />

      {!isOff && currentCover ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: coverOpacity,
              transform: [{ scale: coverScale }],
            },
          ]}
        >
          <Image
            source={{ uri: currentCover }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            blurRadius={mode.includes('Dyfuzja') ? 95 : 70}
          />
        </Animated.View>
      ) : null}

      {/* Delikatna górna aura akcentu w trybie Mesh / Pulsującym */}
      {!isOff ? (
        <LinearGradient
          colors={[
            toColorWithAlpha(accent, mode.includes('Mesh') ? intensity * 0.24 : intensity * 0.14),
            'transparent',
          ]}
          style={styles.topGlow}
        />
      ) : null}

      {/* Winieta kinowa gwarantująca kontrast tekstów */}
      <LinearGradient
        colors={[
          `rgba(5, 5, 7, ${0.28 + vignette * 0.32})`,
          `rgba(9, 9, 12, ${0.32 + vignette * 0.25})`,
          `rgba(5, 5, 7, ${0.72 + vignette * 0.26})`,
        ]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
  },
});
