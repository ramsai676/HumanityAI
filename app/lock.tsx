// app/lock.tsx — Phase 17: App Lock settings

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  TextInput, Switch, Alert, Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  getLockSettings, setPIN, clearPIN,
  setBiometricEnabled, getBiometricInfo,
  type LockSettings,
} from '../src/services/appLock';
import { Haptics } from '../src/services/haptics';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

type Step = 'overview' | 'set_pin' | 'confirm_pin';

export default function LockScreen() {
  const router = useRouter();
  const [settings, setSettings]     = useState<LockSettings | null>(null);
  const [bioInfo, setBioInfo]        = useState({ available: false, type: '' });
  const [step, setStep]              = useState<Step>('overview');
  const [pin1, setPin1]              = useState('');
  const [pin2, setPin2]              = useState('');
  const [pinError, setPinError]      = useState('');
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    const [s, b] = await Promise.all([getLockSettings(), getBiometricInfo()]);
    setSettings(s); setBioInfo(b);
  };

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10,  duration: 50,  useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50,  useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0,   duration: 100, useNativeDriver: true }),
    ]).start();
    Haptics.error();
  };

  const handleSetPIN = async () => {
    if (pin1.length < 4) { setPinError('PIN must be at least 4 digits.'); shake(); return; }
    if (!pin2) { setStep('confirm_pin'); setPinError(''); return; }
    if (pin1 !== pin2) { setPinError('PINs do not match. Try again.'); shake(); setPin2(''); return; }
    await setPIN(pin1);
    await Haptics.success();
    await loadAll();
    setStep('overview');
    setPin1(''); setPin2('');
    Alert.alert('PIN set', 'Your app is now protected.');
  };

  const handleDisable = () => {
    Alert.alert('Disable app lock?', 'Your PIN and biometric settings will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disable', style: 'destructive', onPress: async () => {
        await clearPIN(); await loadAll();
      }},
    ]);
  };

  const handleBiometricToggle = async (val: boolean) => {
    await setBiometricEnabled(val);
    await loadAll();
  };

  const Row = ({ icon, iconColor = COLORS.text2, label, right, onPress, last = false }: {
    icon: keyof typeof Ionicons.glyphMap; iconColor?: string; label: string;
    right?: React.ReactNode; onPress?: () => void; last?: boolean;
  }) => (
    <TouchableOpacity
      style={[rowStyle.wrap, !last && rowStyle.border]}
      onPress={onPress} disabled={!onPress} activeOpacity={onPress ? 0.75 : 1}
    >
      <View style={[rowStyle.icon, { backgroundColor: iconColor + '18' }]}>
        <Ionicons name={icon} size={16} color={iconColor} />
      </View>
      <Text style={rowStyle.label}>{label}</Text>
      {right ?? (onPress && <Ionicons name="chevron-forward" size={14} color={COLORS.text3} />)}
    </TouchableOpacity>
  );

  // ── PIN entry step ──────────────────────────────────────────────────────────
  if (step === 'set_pin' || step === 'confirm_pin') {
    const isConfirm = step === 'confirm_pin';
    const value     = isConfirm ? pin2 : pin1;
    const setValue  = isConfirm ? setPin2 : setPin1;

    return (
      <View style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { setStep('overview'); setPin1(''); setPin2(''); setPinError(''); }} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
          </TouchableOpacity>
          <Text style={styles.title}>{isConfirm ? 'Confirm PIN' : 'Set PIN'}</Text>
        </View>
        <View style={styles.pinSection}>
          <Text style={styles.pinHint}>
            {isConfirm ? 'Enter your PIN again to confirm.' : 'Choose a PIN of 4 or more digits.'}
          </Text>
          <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
            <TextInput
              style={styles.pinInput}
              value={value}
              onChangeText={val => { setValue(val.replace(/\D/g, '')); setPinError(''); }}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={8}
              placeholder="••••"
              placeholderTextColor={COLORS.text3}
              autoFocus
            />
          </Animated.View>
          {pinError ? <Text style={styles.pinError}>{pinError}</Text> : null}
          <TouchableOpacity
            style={[styles.pinBtn, value.length < 4 && { opacity: 0.4 }]}
            onPress={handleSetPIN}
            disabled={value.length < 4}
            activeOpacity={0.8}
          >
            <Text style={styles.pinBtnText}>{isConfirm ? 'Confirm' : 'Next'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Overview ────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
        </TouchableOpacity>
        <Text style={styles.title}>App Lock</Text>
      </View>

      <View style={{ paddingHorizontal: SPACING.lg, gap: SPACING.md, paddingTop: SPACING.md }}>
        <Text style={styles.subtitle}>
          Protect HumanityAI with a PIN or biometrics. The app locks after {30} seconds in the background.
        </Text>

        {/* Status */}
        <View style={styles.section}>
          {settings?.hasPIN ? (
            <>
              <Row icon="lock-closed" iconColor={COLORS.setu}
                label="PIN is set" right={<View style={styles.activeBadge}><Text style={styles.activeBadgeText}>Active</Text></View>} />
              <Row icon="refresh-outline" iconColor={COLORS.anant}
                label="Change PIN" onPress={() => { setStep('set_pin'); setPin1(''); setPin2(''); }} />
              <Row icon="lock-open-outline" iconColor={COLORS.sentience}
                label="Disable app lock" onPress={handleDisable} last />
            </>
          ) : (
            <Row icon="lock-closed-outline" iconColor={COLORS.anant}
              label="Set a PIN" onPress={() => setStep('set_pin')} last />
          )}
        </View>

        {/* Biometric */}
        {bioInfo.available && settings?.hasPIN && (
          <View style={styles.section}>
            <Row icon="finger-print" iconColor={COLORS.anant}
              label={`Unlock with ${bioInfo.type}`}
              right={
                <Switch
                  value={settings?.biometricEnabled}
                  onValueChange={handleBiometricToggle}
                  trackColor={{ false: COLORS.bg3, true: COLORS.anant + '88' }}
                  thumbColor={settings?.biometricEnabled ? COLORS.anant : COLORS.text3}
                />
              } last />
          </View>
        )}

        {!bioInfo.available && (
          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={14} color={COLORS.text3} />
            <Text style={styles.infoText}>
              Biometric authentication is not available on this device or has not been enrolled in system settings.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const rowStyle = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SPACING.md, paddingVertical: 13 },
  border: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text1, flex: 1 },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SPACING.lg, paddingTop: 56, paddingBottom: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: COLORS.text1 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2, lineHeight: 20 },
  section: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
  activeBadge: { backgroundColor: COLORS.setu + '20', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: COLORS.setu + '44' },
  activeBadgeText: { fontFamily: 'Inter_500Medium', fontSize: 11, color: COLORS.setu },
  infoBox: { flexDirection: 'row', gap: 8, backgroundColor: COLORS.bg1, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  infoText: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, flex: 1, lineHeight: 18 },
  pinSection: { flex: 1, paddingHorizontal: SPACING.xl, paddingTop: 60, gap: SPACING.lg, alignItems: 'center' },
  pinHint: { fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text2, textAlign: 'center', lineHeight: 21 },
  pinInput: { backgroundColor: COLORS.bg2, borderRadius: RADIUS.md, paddingHorizontal: SPACING.xl, paddingVertical: 16, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 28, color: COLORS.text1, borderWidth: 1, borderColor: COLORS.border, textAlign: 'center', minWidth: 180, letterSpacing: 8 },
  pinError: { fontFamily: 'Inter_500Medium', fontSize: 13, color: COLORS.sentience, textAlign: 'center' },
  pinBtn: { backgroundColor: COLORS.anant, borderRadius: RADIUS.md, paddingHorizontal: SPACING.xl, paddingVertical: 14, marginTop: 8 },
  pinBtnText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: '#fff' },
});
