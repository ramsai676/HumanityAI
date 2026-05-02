// src/components/AnimatedSplash.tsx
// Animated in-app splash shown briefly after the native splash screen hides.
// Mount this in _layout.tsx and unmount after 1.8s.

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { COLORS } from '../constants/theme';

const { width, height } = Dimensions.get('window');

interface Props {
  onDone: () => void;
}

export default function AnimatedSplash({ onDone }: Props) {
  const logoScale   = useRef(new Animated.Value(0.6)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const pillOpacity = useRef(new Animated.Value(0)).current;
  const exitOpacity = useRef(new Animated.Value(1)).current;

  // Orb animations
  const orb1 = useRef(new Animated.Value(0)).current;
  const orb2 = useRef(new Animated.Value(0)).current;
  const orb3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      // 1. Orbs bloom in
      Animated.parallel([
        Animated.timing(orb1, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(orb2, { toValue: 1, duration: 700, delay: 100, useNativeDriver: true }),
        Animated.timing(orb3, { toValue: 1, duration: 650, delay: 200, useNativeDriver: true }),
      ]),
      // 2. Logo pops in
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, useNativeDriver: true, tension: 60, friction: 7 }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      ]),
      // 3. Text fades in
      Animated.timing(textOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      // 4. Pills appear
      Animated.timing(pillOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      // 5. Hold
      Animated.delay(600),
      // 6. Fade out everything
      Animated.timing(exitOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => onDone());
  }, []);

  const PILLS = [
    { label: 'Sentience', color: COLORS.sentience },
    { label: 'Veritas',   color: COLORS.veritas },
    { label: 'Setu',      color: COLORS.setu },
    { label: 'Anant',     color: COLORS.anant },
  ];

  return (
    <Animated.View style={[styles.container, { opacity: exitOpacity }]}>
      {/* Background orbs */}
      <Animated.View style={[styles.orb, styles.orb1, {
        opacity: orb1.interpolate({ inputRange: [0,1], outputRange: [0, 0.4] }),
        transform: [{ scale: orb1.interpolate({ inputRange: [0,1], outputRange: [0.4, 1] }) }],
      }]} />
      <Animated.View style={[styles.orb, styles.orb2, {
        opacity: orb2.interpolate({ inputRange: [0,1], outputRange: [0, 0.3] }),
        transform: [{ scale: orb2.interpolate({ inputRange: [0,1], outputRange: [0.4, 1] }) }],
      }]} />
      <Animated.View style={[styles.orb, styles.orb3, {
        opacity: orb3.interpolate({ inputRange: [0,1], outputRange: [0, 0.3] }),
        transform: [{ scale: orb3.interpolate({ inputRange: [0,1], outputRange: [0.4, 1] }) }],
      }]} />

      {/* Logo */}
      <Animated.View style={[styles.logoWrap, {
        opacity: logoOpacity,
        transform: [{ scale: logoScale }],
      }]}>
        <View style={styles.logoMark}>
          <Text style={styles.logoGlyph}>H</Text>
        </View>
      </Animated.View>

      {/* Name */}
      <Animated.Text style={[styles.name, { opacity: textOpacity }]}>
        HumanityAI
      </Animated.Text>
      <Animated.Text style={[styles.tagline, { opacity: textOpacity }]}>
        Technology that cares.
      </Animated.Text>

      {/* Module pills */}
      <Animated.View style={[styles.pillRow, { opacity: pillOpacity }]}>
        {PILLS.map(p => (
          <View key={p.label} style={[styles.pill, { borderColor: p.color + '55', backgroundColor: p.color + '18' }]}>
            <View style={[styles.pillDot, { backgroundColor: p.color }]} />
            <Text style={[styles.pillText, { color: p.color }]}>{p.label}</Text>
          </View>
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.bg0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    gap: 12,
  },
  orb: { position: 'absolute', borderRadius: 9999 },
  orb1: { width: 300, height: 300, backgroundColor: COLORS.sentience, top: -60, left: -80 },
  orb2: { width: 260, height: 260, backgroundColor: COLORS.anant, top: 80, right: -60 },
  orb3: { width: 200, height: 200, backgroundColor: COLORS.setu, bottom: 60, left: 20 },
  logoWrap: { marginBottom: 8 },
  logoMark: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: COLORS.anant + '22', borderWidth: 2, borderColor: COLORS.anant + '66',
    alignItems: 'center', justifyContent: 'center',
  },
  logoGlyph: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 40, color: COLORS.anant, lineHeight: 44 },
  name: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 34, color: COLORS.text1, letterSpacing: -0.5 },
  tagline: { fontFamily: 'Inter_400Regular', fontSize: 15, color: COLORS.text2, letterSpacing: 0.3 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  pillDot: { width: 5, height: 5, borderRadius: 3 },
  pillText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
});
