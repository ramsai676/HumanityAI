// src/services/haptics.ts
// Custom haptic feedback patterns for each HumanityAI module.
// Uses expo-haptics for iOS Taptic Engine patterns.
// Falls back to Vibration API on Android for custom patterns.

import * as ExpoHaptics from 'expo-haptics';
import { Vibration, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const HAPTICS_KEY = 'humanity_haptics_enabled';

// ── Global toggle ─────────────────────────────────────────────────────────────
let _enabled = true;

export async function loadHapticsPreference(): Promise<void> {
  const stored = await AsyncStorage.getItem(HAPTICS_KEY);
  _enabled = stored !== 'false';
}

export async function setHapticsEnabled(enabled: boolean): Promise<void> {
  _enabled = enabled;
  await AsyncStorage.setItem(HAPTICS_KEY, enabled ? 'true' : 'false');
}

export function isHapticsEnabled(): boolean { return _enabled; }

// ── iOS Taptic helpers ────────────────────────────────────────────────────────
async function impact(style: ExpoHaptics.ImpactFeedbackStyle): Promise<void> {
  if (!_enabled) return;
  try { await ExpoHaptics.impactAsync(style); } catch { /* device may not support */ }
}

async function notification(type: ExpoHaptics.NotificationFeedbackType): Promise<void> {
  if (!_enabled) return;
  try { await ExpoHaptics.notificationAsync(type); } catch {}
}

async function selection(): Promise<void> {
  if (!_enabled) return;
  try { await ExpoHaptics.selectionAsync(); } catch {}
}

// ── Android Vibration pattern helper ─────────────────────────────────────────
function vibrate(pattern: number[]): void {
  if (!_enabled || Platform.OS !== 'android') return;
  Vibration.vibrate(pattern);
}

// ── Module-specific patterns ──────────────────────────────────────────────────

/**
 * SENTIENCE patterns
 */
export const Haptics = {
  // Gentle tap — UI button press
  tap: () => impact(ExpoHaptics.ImpactFeedbackStyle.Light),

  // Medium press — cards, toggles
  press: () => impact(ExpoHaptics.ImpactFeedbackStyle.Medium),

  // Heavy — destructive actions
  heavy: () => impact(ExpoHaptics.ImpactFeedbackStyle.Heavy),

  // Success checkmark
  success: () => notification(ExpoHaptics.NotificationFeedbackType.Success),

  // Warning — yellow Veritas result
  warning: () => notification(ExpoHaptics.NotificationFeedbackType.Warning),

  // Error — scan failed, command failed
  error: () => notification(ExpoHaptics.NotificationFeedbackType.Error),

  // Selection change — picker, toggle
  select: () => selection(),

  // ── Sentience ──────────────────────────────────────────────────────────────

  // Blue protocol — distress detected: soft double-pulse (caring)
  sentienceBlueProtocol: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
      await new Promise(r => setTimeout(r, 120));
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
    } else {
      vibrate([0, 80, 120, 80]);
    }
  },

  // Pause protocol — anger detected: firm single buzz (alert)
  sentiencePauseProtocol: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Warning);
    } else {
      vibrate([0, 200]);
    }
  },

  // Breathing exercise step transition — very soft
  breathingStep: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
    } else {
      vibrate([0, 30]);
    }
  },

  // ── Veritas ────────────────────────────────────────────────────────────────

  // Red threat detected — urgent triple buzz
  veritasRedThreat: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Error);
      await new Promise(r => setTimeout(r, 100));
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Heavy);
    } else {
      vibrate([0, 150, 80, 150, 80, 150]);
    }
  },

  // Yellow warning — single medium buzz
  veritasYellowWarning: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Warning);
    } else {
      vibrate([0, 120]);
    }
  },

  // Green safe — quick light tap
  veritasGreen: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success);
    } else {
      vibrate([0, 50]);
    }
  },

  // ── Setu ───────────────────────────────────────────────────────────────────

  // Mic start — rising double tap (recording begins)
  setuMicStart: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Medium);
      await new Promise(r => setTimeout(r, 80));
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Heavy);
    } else {
      vibrate([0, 60, 60, 120]);
    }
  },

  // Mic stop — single firm tap (recording ends)
  setuMicStop: () => impact(ExpoHaptics.ImpactFeedbackStyle.Heavy),

  // Command executed — success pattern
  setuCommandDone: () => notification(ExpoHaptics.NotificationFeedbackType.Success),

  // Command failed
  setuCommandFailed: () => notification(ExpoHaptics.NotificationFeedbackType.Error),

  // ── Anant ──────────────────────────────────────────────────────────────────

  // New hint received — gentle single tap
  anantHintReceived: () => impact(ExpoHaptics.ImpactFeedbackStyle.Light),

  // Problem solved — celebratory triple pulse
  anantSolved: async () => {
    if (!_enabled) return;
    if (Platform.OS === 'ios') {
      await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success);
      await new Promise(r => setTimeout(r, 150));
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
      await new Promise(r => setTimeout(r, 100));
      await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
    } else {
      vibrate([0, 100, 60, 60, 60, 60]);
    }
  },
};
