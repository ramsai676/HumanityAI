// src/services/appLock.ts
// PIN + biometric app lock.
// Uses expo-local-authentication for Face ID / fingerprint.
// PIN stored as a simple SHA-256-like hash (good enough for local lock).

import * as LocalAuthentication from 'expo-local-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PIN_HASH_KEY    = 'humanity_pin_hash';
const LOCK_ENABLED_KEY = 'humanity_lock_enabled';
const BIOMETRIC_KEY   = 'humanity_biometric_enabled';
const LAST_LOCKED_KEY = 'humanity_last_locked';
const LOCK_TIMEOUT_MS = 30_000;    // lock after 30s in background

// ── Types ─────────────────────────────────────────────────────────────────────
export interface LockSettings {
  lockEnabled:      boolean;
  biometricEnabled: boolean;
  hasPIN:           boolean;
}

// ── Simple PIN hash (djb2 — good enough for local storage) ───────────────────
function hashPIN(pin: string): string {
  let h = 5381;
  for (let i = 0; i < pin.length; i++) {
    h = ((h << 5) + h) ^ pin.charCodeAt(i);
    h = h >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// ── Settings ─────────────────────────────────────────────────────────────────
export async function getLockSettings(): Promise<LockSettings> {
  const [lockEnabled, biometricEnabled, pinHash] = await Promise.all([
    AsyncStorage.getItem(LOCK_ENABLED_KEY),
    AsyncStorage.getItem(BIOMETRIC_KEY),
    AsyncStorage.getItem(PIN_HASH_KEY),
  ]);
  return {
    lockEnabled:      lockEnabled === 'true',
    biometricEnabled: biometricEnabled === 'true',
    hasPIN:           !!pinHash,
  };
}

// ── PIN management ────────────────────────────────────────────────────────────
export async function setPIN(pin: string): Promise<void> {
  if (pin.length < 4) throw new Error('PIN must be at least 4 digits.');
  await AsyncStorage.setItem(PIN_HASH_KEY, hashPIN(pin));
  await AsyncStorage.setItem(LOCK_ENABLED_KEY, 'true');
}

export async function clearPIN(): Promise<void> {
  await AsyncStorage.multiRemove([PIN_HASH_KEY, LOCK_ENABLED_KEY, BIOMETRIC_KEY]);
}

export async function verifyPIN(pin: string): Promise<boolean> {
  const stored = await AsyncStorage.getItem(PIN_HASH_KEY);
  if (!stored) return false;
  return hashPIN(pin) === stored;
}

// ── Biometric availability ────────────────────────────────────────────────────
export async function getBiometricInfo(): Promise<{
  available: boolean;
  type: string;
}> {
  const compatible = await LocalAuthentication.hasHardwareAsync();
  if (!compatible) return { available: false, type: 'none' };

  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!enrolled) return { available: false, type: 'not enrolled' };

  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  const hasFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
  const hasFingerprint = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);

  return {
    available: true,
    type: hasFace ? 'Face ID' : hasFingerprint ? 'Fingerprint' : 'Biometric',
  };
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(BIOMETRIC_KEY, enabled ? 'true' : 'false');
}

// ── Biometric auth ────────────────────────────────────────────────────────────
export async function authenticateWithBiometric(): Promise<boolean> {
  const { available } = await getBiometricInfo();
  if (!available) return false;

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage:  'Unlock HumanityAI',
    fallbackLabel:  'Use PIN',
    cancelLabel:    'Cancel',
    disableDeviceFallback: false,
  });

  return result.success;
}

// ── Lock timeout management ───────────────────────────────────────────────────
export async function recordBackgroundTime(): Promise<void> {
  await AsyncStorage.setItem(LAST_LOCKED_KEY, Date.now().toString());
}

export async function shouldLock(): Promise<boolean> {
  const settings = await getLockSettings();
  if (!settings.lockEnabled || !settings.hasPIN) return false;

  const lastLocked = await AsyncStorage.getItem(LAST_LOCKED_KEY);
  if (!lastLocked) return false;

  const elapsed = Date.now() - parseInt(lastLocked, 10);
  return elapsed > LOCK_TIMEOUT_MS;
}

export async function clearLockTimer(): Promise<void> {
  await AsyncStorage.removeItem(LAST_LOCKED_KEY);
}
