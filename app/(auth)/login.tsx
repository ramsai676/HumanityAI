// app/(auth)/login.tsx
// Login screen — the first thing users see.

import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../../src/hooks/useAuth';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

const { width, height } = Dimensions.get('window');

// Animated background orb
function Orb({ color, size, x, y, delay }: {
  color: string; size: number; x: number; y: number; delay: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, { toValue: 1, duration: 4000, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 4000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -18] });
  const opacity    = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.25, 0.45, 0.25] });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        transform: [{ translateY }],
        opacity,
      }}
    />
  );
}

export default function LoginScreen() {
  const { login, loading, error } = useAuth();

  // Entrance animations
  const logoAnim  = useRef(new Animated.Value(0)).current;
  const cardAnim  = useRef(new Animated.Value(40)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoAnim, { toValue: 1, duration: 900, delay: 200, useNativeDriver: true }),
      Animated.timing(cardAnim,  { toValue: 0, duration: 700, delay: 500, useNativeDriver: true }),
      Animated.timing(cardOpacity, { toValue: 1, duration: 700, delay: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Ambient background orbs */}
      <Orb color={COLORS.sentience} size={280} x={-80}  y={-40}  delay={0}    />
      <Orb color={COLORS.anant}     size={220} x={width - 140} y={80}  delay={1200} />
      <Orb color={COLORS.setu}      size={180} x={60}   y={height - 260} delay={600} />
      <Orb color={COLORS.veritas}   size={150} x={width - 100} y={height - 200} delay={1800} />

      {/* Logo section */}
      <Animated.View style={[styles.logoSection, {
        opacity: logoAnim,
        transform: [{ translateY: logoAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
      }]}>
        <View style={styles.logoMark}>
          <Text style={styles.logoGlyph}>H</Text>
        </View>
        <Text style={styles.logoText}>HumanityAI</Text>
        <Text style={styles.logoTagline}>Technology that cares.</Text>
      </Animated.View>

      {/* Module pills */}
      <Animated.View style={[styles.pillRow, { opacity: cardOpacity }]}>
        {[
          { name: 'Sentience', color: COLORS.sentience },
          { name: 'Veritas',   color: COLORS.veritas   },
          { name: 'Setu',      color: COLORS.setu      },
          { name: 'Anant',     color: COLORS.anant     },
        ].map(m => (
          <View key={m.name} style={[styles.pill, { borderColor: m.color + '55', backgroundColor: m.color + '18' }]}>
            <View style={[styles.pillDot, { backgroundColor: m.color }]} />
            <Text style={[styles.pillText, { color: m.color }]}>{m.name}</Text>
          </View>
        ))}
      </Animated.View>

      {/* Sign-in card */}
      <Animated.View style={[styles.card, {
        transform: [{ translateY: cardAnim }],
        opacity: cardOpacity,
      }]}>
        <Text style={styles.cardTitle}>Get started</Text>
        <Text style={styles.cardSubtitle}>
          Sign in to activate all four AI modules on your device.
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={[styles.googleButton, loading && styles.googleButtonDisabled]}
          onPress={login}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.bg0} />
          ) : (
            <>
              {/* Google "G" logo — inline SVG approximated with text */}
              <View style={styles.googleIcon}>
                <Text style={styles.googleG}>G</Text>
              </View>
              <Text style={styles.googleButtonText}>Continue with Google</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.legal}>
          By continuing, you agree to our Terms of Service and Privacy Policy.
          Your emotional data is processed on-device and never sold.
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    overflow: 'hidden',
  },

  // Logo
  logoSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  logoMark: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.anant + '22',
    borderWidth: 1.5,
    borderColor: COLORS.anant + '66',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  logoGlyph: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 36,
    color: COLORS.anant,
    lineHeight: 40,
  },
  logoText: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 32,
    color: COLORS.text1,
    letterSpacing: -0.5,
  },
  logoTagline: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    color: COLORS.text2,
    marginTop: 6,
    letterSpacing: 0.3,
  },

  // Pills
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: SPACING.xl,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pillText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
  },

  // Card
  card: {
    width: '100%',
    backgroundColor: COLORS.bg1,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 22,
    color: COLORS.text1,
    marginBottom: 6,
  },
  cardSubtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: COLORS.text2,
    lineHeight: 20,
    marginBottom: SPACING.lg,
  },

  // Error
  errorBox: {
    backgroundColor: COLORS.danger + '22',
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.danger + '44',
  },
  errorText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: COLORS.danger,
  },

  // Google button
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    gap: 10,
  },
  googleButtonDisabled: {
    opacity: 0.6,
  },
  googleIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#4285F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleG: {
    color: '#FFFFFF',
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 13,
  },
  googleButtonText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    color: '#111111',
  },

  // Legal
  legal: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: COLORS.text3,
    textAlign: 'center',
    marginTop: SPACING.md,
    lineHeight: 16,
  },
});
