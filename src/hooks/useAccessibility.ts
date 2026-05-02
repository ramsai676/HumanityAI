// src/hooks/useAccessibility.ts
// JS/TS bridge to the Android Accessibility Service.
// Listens for text events from the native layer and routes them
// to Sentience (buffer) and Veritas (scan queue).

import { useEffect, useRef } from 'react';
import { NativeModules, NativeEventEmitter, Platform, Alert, Linking } from 'react-native';
import { appendToBuffer } from '../services/sentienceService';
import { scanContent } from '../services/veritasService';

const { HumanityAccessibility } = NativeModules;

// ─── Types exposed by the native module ──────────────────────────────────────
interface AccessibilityBridge {
  isAccessibilityEnabled: () => Promise<boolean>;
  openAccessibilitySettings: () => void;
  canDrawOverlays: () => Promise<boolean>;
  openOverlayPermission: () => void;
  showThreatOverlay: (verdict: string, riskLevel: string) => void;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAccessibility() {
  const bridge: AccessibilityBridge | null =
    Platform.OS === 'android' && HumanityAccessibility
      ? HumanityAccessibility
      : null;

  // Subscribe to native events
  useEffect(() => {
    if (!bridge) return;

    const emitter = new NativeEventEmitter(HumanityAccessibility);

    // Sentience: text collected from typing/reading
    const sentienceSub = emitter.addListener(
      'SentienceTextBuffer',
      async (event: { text: string }) => {
        if (event?.text) {
          await appendToBuffer(event.text);
        }
      }
    );

    // Veritas: visible content from social apps
    const veritasSub = emitter.addListener(
      'VeritasScanContent',
      async (event: { text: string; source: string }) => {
        if (event?.text) {
          const record = await scanContent(event.text, event.source ?? 'Social');
          // If threat found, show native overlay badge
          if (record && record.riskLevel !== 'green' && bridge) {
            bridge.showThreatOverlay(record.verdict, record.riskLevel);
          }
        }
      }
    );

    return () => {
      sentienceSub.remove();
      veritasSub.remove();
    };
  }, []);

  // ── Public API ──────────────────────────────────────────────────────────────
  async function checkAccessibilityEnabled(): Promise<boolean> {
    if (!bridge) return false;
    try { return await bridge.isAccessibilityEnabled(); }
    catch { return false; }
  }

  async function checkOverlayPermission(): Promise<boolean> {
    if (!bridge) return false;
    try { return await bridge.canDrawOverlays(); }
    catch { return false; }
  }

  function requestAccessibilityPermission(): void {
    if (!bridge) {
      Alert.alert('Android only', 'Accessibility Service is only available on Android.');
      return;
    }
    Alert.alert(
      'Enable HumanityAI',
      'To monitor your feeds, enable HumanityAI in Android Accessibility Settings.\n\nLook for "HumanityAI" in the list and toggle it on.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => bridge.openAccessibilitySettings() },
      ]
    );
  }

  function requestOverlayPermission(): void {
    if (!bridge) return;
    Alert.alert(
      'Allow overlay',
      'To show threat warnings over other apps, HumanityAI needs the "Display over other apps" permission.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Allow', onPress: () => bridge.openOverlayPermission() },
      ]
    );
  }

  function showThreatBadge(verdict: string, riskLevel: string): void {
    bridge?.showThreatOverlay(verdict, riskLevel);
  }

  return {
    isAndroid: Platform.OS === 'android',
    nativeAvailable: !!bridge,
    checkAccessibilityEnabled,
    checkOverlayPermission,
    requestAccessibilityPermission,
    requestOverlayPermission,
    showThreatBadge,
  };
}
