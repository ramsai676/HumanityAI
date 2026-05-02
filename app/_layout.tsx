// app/_layout.tsx
// Root layout: fonts → animated splash → auth guard → onboarding check → tabs.

import React, { useEffect, useState, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { Slot, useRouter, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider, useAuth } from '../src/hooks/useAuth';
import { useAccessibility } from '../src/hooks/useAccessibility';
import { startGlobalMonitor } from '../src/services/sentienceService';
import AnimatedSplash from '../src/components/AnimatedSplash';
import AppLockScreen from '../src/components/AppLockScreen';
import { shouldLock, recordBackgroundTime, clearLockTimer } from '../src/services/appLock';
import { AppState } from 'react-native';
import { I18nProvider } from '../src/i18n/useTranslation';
import { ThemeProvider } from '../src/hooks/useTheme';
import { startNetworkMonitor } from '../src/services/networkMonitor';
import { startQueueDrainer } from '../src/services/cache/offlineQueue';
import { OfflineBanner } from '../src/hooks/useNetwork';
import { COLORS } from '../src/constants/theme';
import { ONBOARDING_DONE_KEY } from './(onboarding)/index';

SplashScreen.preventAutoHideAsync();

// ─── Auth + onboarding guard ──────────────────────────────────────────────────
function AuthGate() {
  const { user, loading } = useAuth();
  const router            = useRouter();
  const segments          = useSegments();
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [onboardingDone,    setOnboardingDone]    = useState(false);

  // Start native accessibility bridge (listens for text events from Android service)
  useAccessibility();

  useEffect(() => {
    startGlobalMonitor();
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_DONE_KEY).then(val => {
      setOnboardingDone(val === 'true');
      setOnboardingChecked(true);
    });
  }, []);

  useEffect(() => {
    if (loading || !onboardingChecked) return;

    const inAuthGroup  = segments[0] === '(auth)';
    const inOnboarding = segments[0] === '(onboarding)';

    if (!user && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (user && !onboardingDone && !inOnboarding) {
      router.replace('/(onboarding)');
    } else if (user && onboardingDone && (inAuthGroup || inOnboarding)) {
      router.replace('/(tabs)/home');
    }
  }, [user, loading, segments, onboardingChecked, onboardingDone]);

  if (loading || !onboardingChecked) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={COLORS.anant} size="large" />
      </View>
    );
  }

  return <Slot />;
}

// ─── Root layout ──────────────────────────────────────────────────────────────
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_700Bold,
    SpaceGrotesk_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  const [splashDone, setSplashDone] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    const unsubNet   = startNetworkMonitor();
    const unsubQueue = startQueueDrainer();
    const appStateSub = AppState.addEventListener('change', async nextState => {
      if (appStateRef.current.match(/active/) && nextState === 'background') {
        await recordBackgroundTime();
      }
      if (nextState === 'active' && appStateRef.current === 'background') {
        const lock = await shouldLock();
        if (lock) setIsLocked(true);
      }
      appStateRef.current = nextState;
    });
    return () => { unsubNet(); unsubQueue(); appStateSub.remove(); };
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <ThemeProvider><I18nProvider><AuthProvider>
        <AuthGate />
      </AuthProvider></I18nProvider></ThemeProvider>

      {/* App lock overlay */}
      {isLocked && <AppLockScreen onUnlocked={() => { setIsLocked(false); clearLockTimer(); }} />}

      {/* Offline banner — slides down from top when disconnected */}
      <OfflineBanner />

      {/* Animated splash overlays everything until complete */}
      {!splashDone && (
        <AnimatedSplash onDone={() => setSplashDone(true)} />
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    backgroundColor: COLORS.bg0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
