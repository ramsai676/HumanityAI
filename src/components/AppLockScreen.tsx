// src/components/AppLockScreen.tsx
// Full-screen PIN entry + biometric unlock overlay.
// Mount on top of everything when app is locked.

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Vibration, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  verifyPIN, authenticateWithBiometric,
  getLockSettings, getBiometricInfo,
  clearLockTimer,
} from '../services/appLock';
import { COLORS, SPACING, RADIUS } from '../constants/theme';

interface Props {
  onUnlocked: () => void;
}

const KEYS = [
  ['1','2','3'],
  ['4','5','6'],
  ['7','8','9'],
  ['bio','0','del'],
];
const MAX_ATTEMPTS = 5;

export default function AppLockScreen({ onUnlocked }: Props) {
  const [pin, setPin]             = useState('');
  const [error, setError]         = useState('');
  const [attempts, setAttempts]   = useState(0);
  const [biometricType, setBioType] = useState('');
  const [bioAvailable, setBioAvail] = useState(false);
  const [locked, setLocked]       = useState(false); // too many attempts

  const shakeAnim = useRef(new Animated.Value(0)).current;
  const dotsAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadBioInfo();
    tryBiometric();
    Animated.timing(dotsAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, []);

  const loadBioInfo = async () => {
    const settings = await getLockSettings();
    if (!settings.biometricEnabled) return;
    const { available, type } = await getBiometricInfo();
    setBioAvail(available);
    setBioType(type);
  };

  const tryBiometric = async () => {
    const settings = await getLockSettings();
    if (!settings.biometricEnabled) return;
    const { available } = await getBiometricInfo();
    if (!available) return;
    const ok = await authenticateWithBiometric();
    if (ok) { await clearLockTimer(); onUnlocked(); }
  };

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10,  duration: 50,  useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50,  useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6,   duration: 50,  useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6,  duration: 50,  useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0,   duration: 50,  useNativeDriver: true }),
    ]).start();
    if (Platform.OS === 'android') Vibration.vibrate([0, 80, 60, 80]);
  };

  const handleKey = async (key: string) => {
    if (locked) return;

    if (key === 'del') {
      setPin(p => p.slice(0, -1));
      setError('');
      return;
    }

    if (key === 'bio') {
      tryBiometric();
      return;
    }

    const next = pin + key;
    setPin(next);

    if (next.length === 4) {
      const ok = await verifyPIN(next);
      if (ok) {
        await clearLockTimer();
        onUnlocked();
      } else {
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        shake();
        setPin('');

        if (newAttempts >= MAX_ATTEMPTS) {
          setLocked(true);
          setError(`Too many attempts. Wait 30 seconds.`);
          setTimeout(() => { setLocked(false); setAttempts(0); setError(''); }, 30_000);
        } else {
          setError(`Incorrect PIN · ${MAX_ATTEMPTS - newAttempts} attempt${MAX_ATTEMPTS - newAttempts !== 1 ? 's' : ''} remaining`);
        }
      }
    }
  };

  const bioIcon: keyof typeof Ionicons.glyphMap =
    biometricType === 'Face ID' ? 'scan-outline' : 'finger-print';

  return (
    <View style={styles.overlay}>
      {/* Logo */}
      <View style={styles.logoWrap}>
        <View style={styles.logoMark}>
          <Text style={styles.logoGlyph}>H</Text>
        </View>
        <Text style={styles.logoText}>HumanityAI</Text>
        <Text style={styles.lockedLabel}>App locked</Text>
      </View>

      {/* PIN dots */}
      <Animated.View style={[styles.dotsRow, { transform: [{ translateX: shakeAnim }] }]}>
        {[0,1,2,3].map(i => (
          <View key={i} style={[
            styles.dot,
            pin.length > i && styles.dotFilled,
          ]} />
        ))}
      </Animated.View>

      {/* Error */}
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <Text style={styles.hint}>Enter your PIN</Text>
      )}

      {/* Keypad */}
      <View style={styles.keypad}>
        {KEYS.map((row, ri) => (
          <View key={ri} style={styles.keyRow}>
            {row.map(key => {
              if (key === 'bio' && !bioAvailable) {
                return <View key={key} style={styles.keyEmpty} />;
              }
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.key, (key === 'del' || key === 'bio') && styles.keyAction]}
                  onPress={() => handleKey(key)}
                  activeOpacity={0.7}
                  disabled={locked}
                >
                  {key === 'del' ? (
                    <Ionicons name="backspace-outline" size={22} color={COLORS.text2} />
                  ) : key === 'bio' ? (
                    <Ionicons name={bioIcon} size={24} color={COLORS.anant} />
                  ) : (
                    <Text style={styles.keyText}>{key}</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Bio hint */}
      {bioAvailable && (
        <Text style={styles.bioHint}>
          or use {biometricType}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.bg0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    gap: SPACING.lg,
    paddingBottom: 40,
  },
  logoWrap: { alignItems: 'center', gap: 8, marginBottom: 8 },
  logoMark: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: COLORS.anant + '22', borderWidth: 1.5, borderColor: COLORS.anant + '55',
    alignItems: 'center', justifyContent: 'center',
  },
  logoGlyph: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 32, color: COLORS.anant },
  logoText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: COLORS.text1 },
  lockedLabel: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3 },
  dotsRow: { flexDirection: 'row', gap: 16 },
  dot: {
    width: 14, height: 14, borderRadius: 7,
    borderWidth: 2, borderColor: COLORS.border,
    backgroundColor: 'transparent',
  },
  dotFilled: { backgroundColor: COLORS.anant, borderColor: COLORS.anant },
  error: { fontFamily: 'Inter_500Medium', fontSize: 13, color: COLORS.sentience, textAlign: 'center' },
  hint:  { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3 },
  keypad: { gap: 12, marginTop: 8 },
  keyRow: { flexDirection: 'row', gap: 16 },
  key: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: COLORS.bg2,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: COLORS.border,
  },
  keyAction: { backgroundColor: 'transparent', borderColor: 'transparent' },
  keyEmpty: { width: 72, height: 72 },
  keyText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: COLORS.text1 },
  bioHint: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 4 },
});
