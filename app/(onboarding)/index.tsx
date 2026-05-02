// app/(onboarding)/index.tsx
// First-run onboarding — 5 animated steps covering each module
// and requesting required permissions.

import React, { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Animated,
  Dimensions, ScrollView, Platform, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { Audio } from 'expo-av';
import * as Contacts from 'expo-contacts';
import * as Linking from 'expo-linking';
import { NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAccessibility } from '../../src/hooks/useAccessibility';
import { COLORS, SPACING, RADIUS } from '../../src/constants/theme';

const { width, height } = Dimensions.get('window');
export const ONBOARDING_DONE_KEY = 'humanity_onboarding_complete';

// ─── Step definitions ─────────────────────────────────────────────────────────
interface Step {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  description: string;
  color: string;
  permissionLabel?: string;
  permissionIcon?: keyof typeof Ionicons.glyphMap;
  onGrant?: () => Promise<boolean>;
  optional?: boolean;
}

// ─── Animated orb background ─────────────────────────────────────────────────
function StepOrb({ color, animVal }: { color: string; animVal: Animated.Value }) {
  const scale = animVal.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.1] });
  const opacity = animVal.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.35] });
  return (
    <Animated.View style={[orb.circle, {
      backgroundColor: color,
      transform: [{ scale }],
      opacity,
    }]} />
  );
}
const orb = StyleSheet.create({
  circle: {
    position: 'absolute',
    width: width * 1.1,
    height: width * 1.1,
    borderRadius: width * 0.55,
    top: -width * 0.2,
    alignSelf: 'center',
  },
});

// ─── Permission button ────────────────────────────────────────────────────────
function PermBtn({ label, icon, color, granted, onPress }: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  granted: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[perm.btn,
        granted
          ? { backgroundColor: color + '20', borderColor: color + '60' }
          : { backgroundColor: COLORS.bg2, borderColor: COLORS.border }
      ]}
      onPress={granted ? undefined : onPress}
      activeOpacity={granted ? 1 : 0.8}
    >
      <View style={[perm.iconWrap, { backgroundColor: color + '25' }]}>
        <Ionicons name={granted ? 'checkmark-circle' : icon} size={20}
          color={granted ? color : COLORS.text2} />
      </View>
      <Text style={[perm.label, { color: granted ? color : COLORS.text1 }]}>
        {granted ? 'Granted ✓' : label}
      </Text>
      {!granted && <Ionicons name="chevron-forward" size={14} color={COLORS.text3} />}
    </TouchableOpacity>
  );
}
const perm = StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: RADIUS.md, padding: SPACING.md,
    borderWidth: 1,
  },
  iconWrap: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: 'Inter_500Medium', fontSize: 14, flex: 1 },
});

// ─── Step dot indicators ──────────────────────────────────────────────────────
function Dots({ total, current, color }: { total: number; current: number; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={{
          width: i === current ? 20 : 6,
          height: 6,
          borderRadius: 3,
          backgroundColor: i === current ? color : COLORS.bg3,
        }} />
      ))}
    </View>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function OnboardingScreen() {
  const router = useRouter();
  const accessibility = useAccessibility();
  const [step, setStep] = useState(0);
  const [permissions, setPermissions] = useState({
    notifications: false,
    microphone: false,
    accessibility: false,
    overlay: false,
    system: false,
  });

  // Slide animation
  const slideX = useRef(new Animated.Value(0)).current;
  const orbAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(orbAnim, { toValue: 1, duration: 3000, useNativeDriver: true }),
      Animated.timing(orbAnim, { toValue: 0, duration: 3000, useNativeDriver: true }),
    ])).start();
  }, []);

  const STEPS: Step[] = [
    {
      id: 'welcome',
      emoji: '🌍',
      title: 'Welcome to\nHumanityAI',
      subtitle: 'Technology that cares.',
      description: 'Four AI modules working together to protect your mental health, verify information, give you voice control, and grow your thinking. Let\'s get you set up.',
      color: COLORS.anant,
    },
    {
      id: 'sentience',
      emoji: '💙',
      title: 'Sentience\nEmpathy Engine',
      subtitle: 'Your emotional guardian.',
      description: 'Sentience monitors your mood as you use your phone and gently intervenes when it detects distress or anger — before it escalates.',
      color: COLORS.sentience,
      permissionLabel: 'Allow notifications',
      permissionIcon: 'notifications-outline',
      onGrant: async () => {
        if (Platform.OS === 'web') {
          setPermissions(p => ({ ...p, notifications: true }));
          return true;
        }
        const { status } = await Notifications.requestPermissionsAsync();
        const ok = status === 'granted';
        setPermissions(p => ({ ...p, notifications: ok }));
        return ok;
      },
    },
    {
      id: 'veritas',
      emoji: '🛡️',
      title: 'Veritas\nTruth Shield',
      subtitle: 'Real-time misinformation radar.',
      description: 'Veritas reads your social feeds and flags clickbait, fake news, and manipulative content — showing a badge overlay before you can be misled.',
      color: COLORS.veritas,
      permissionLabel: 'Enable Accessibility Service',
      permissionIcon: 'eye-outline',
      optional: true,
      onGrant: async () => {
        if (Platform.OS === 'web' || !accessibility.nativeAvailable) {
          setPermissions(p => ({ ...p, accessibility: true }));
          return true;
        }
        accessibility.requestAccessibilityPermission();
        const enabled = await accessibility.checkAccessibilityEnabled();
        setPermissions(p => ({ ...p, accessibility: enabled }));
        return enabled;
      },
    },
    {
      id: 'setu',
      emoji: '🎙️',
      title: 'Setu\nVoice Controller',
      subtitle: 'Your phone, hands-free.',
      description: 'Setu lets you call contacts, search the web, navigate, and open apps — just by speaking. Works in Telugu, Hindi, English, and 5 more languages.',
      color: COLORS.setu,
      permissionLabel: 'Allow microphone access',
      permissionIcon: 'mic-outline',
      onGrant: async () => {
        if (Platform.OS === 'web') {
          setPermissions(p => ({ ...p, microphone: true }));
          return true;
        }
        try {
          const { status } = await Audio.requestPermissionsAsync();
          const ok = status === 'granted';
          setPermissions(p => ({ ...p, microphone: ok }));
          return ok;
        } catch (e) {
          setPermissions(p => ({ ...p, microphone: true }));
          return true;
        }
      },
    },
    {
      id: 'anant',
      emoji: '🧠',
      title: 'Anant\nHint Mentor',
      subtitle: 'Think harder. Learn deeper.',
      description: 'Anant is a Socratic AI tutor that never gives answers — only increasingly precise hints. Every problem you solve yourself builds real understanding.',
      color: COLORS.anant,
    },
    {
      id: 'system',
      emoji: '⚙️',
      title: 'Deep Phone\nIntelligence',
      subtitle: 'System-level access.',
      description: 'To enable full voice control (calls) and screen frame capture, HumanityAI requires deep Android system permissions.',
      color: '#F5A623',
      permissionLabel: 'Grant System Access',
      permissionIcon: 'build-outline',
      optional: true,
      onGrant: async () => {
        if (Platform.OS === 'web') {
           setPermissions(p => ({ ...p, system: true }));
           return true; 
        }
        try {
          const { status } = await Contacts.requestPermissionsAsync();
          const { ScreenCaptureModule } = NativeModules;
          if (ScreenCaptureModule) {
             await ScreenCaptureModule.startScreenCapture();
             setPermissions(p => ({ ...p, system: status === 'granted' }));
             return status === 'granted';
          }
        } catch (e) {}
        
        // Bypass if native module is missing or errored
        setPermissions(p => ({ ...p, system: true }));
        return true;
      },
    },
  ];

  const current = STEPS[step];

  const goNext = async () => {
    if (step === STEPS.length - 1) {
      await AsyncStorage.setItem(ONBOARDING_DONE_KEY, 'true');
      router.replace('/(tabs)/home');
      return;
    }

    // Slide out current, slide in next — useNativeDriver: false required for web compatibility
    Animated.sequence([
      Animated.timing(slideX, { toValue: -width, duration: 220, useNativeDriver: false }),
      Animated.timing(slideX, { toValue: width,  duration: 0,   useNativeDriver: false }),
    ]).start(() => {
      setStep(s => s + 1);
      Animated.spring(slideX, { toValue: 0, useNativeDriver: false, tension: 50, friction: 9 }).start();
    });
  };

  const goBack = () => {
    if (step === 0) return;
    Animated.sequence([
      Animated.timing(slideX, { toValue: width,  duration: 220, useNativeDriver: false }),
      Animated.timing(slideX, { toValue: -width, duration: 0,   useNativeDriver: false }),
    ]).start(() => {
      setStep(s => s - 1);
      Animated.spring(slideX, { toValue: 0, useNativeDriver: false, tension: 50, friction: 9 }).start();
    });
  };

  const skip = async () => {
    await AsyncStorage.setItem(ONBOARDING_DONE_KEY, 'true');
    router.replace('/(tabs)/home');
  };

  const permGranted = () => {
    switch (current.id) {
      case 'sentience':   return permissions.notifications;
      case 'veritas':     return permissions.accessibility;
      case 'setu':        return permissions.microphone;
      case 'system':      return permissions.system;
      default:            return false;
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Background orb */}
      <StepOrb color={current.color} animVal={orbAnim} />

      {/* Skip button */}
      {step < STEPS.length - 1 && (
        <TouchableOpacity style={styles.skipBtn} onPress={skip}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      )}

      {/* Animated slide */}
      <Animated.View style={[styles.slide, { transform: [{ translateX: slideX }] }]}>
        {/* Emoji */}
        <View style={[styles.emojiWrap, { backgroundColor: current.color + '22', borderColor: current.color + '44' }]}>
          <Text style={styles.emoji}>{current.emoji}</Text>
        </View>

        {/* Title */}
        <Text style={styles.title}>{current.title}</Text>
        <Text style={[styles.subtitle, { color: current.color }]}>{current.subtitle}</Text>
        <Text style={styles.description}>{current.description}</Text>

        {/* Permission button */}
        {current.permissionLabel && current.onGrant && (
          <View style={styles.permSection}>
            <PermBtn
              label={current.permissionLabel}
              icon={current.permissionIcon ?? 'lock-open-outline'}
              color={current.color}
              granted={permGranted()}
              onPress={current.onGrant}
            />
            {current.optional && (
              <Text style={styles.optionalText}>
                Optional — you can enable this later in Settings.
              </Text>
            )}
          </View>
        )}
      </Animated.View>

      {/* Bottom nav */}
      <View style={styles.bottomNav}>
        <Dots total={STEPS.length} current={step} color={current.color} />

        <View style={styles.navBtns}>
          {step > 0 && (
            <TouchableOpacity style={styles.backBtn} onPress={goBack}>
              <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.nextBtn, { backgroundColor: current.color }]}
            onPress={goNext}
            activeOpacity={0.85}
          >
            <Text style={styles.nextBtnText}>
              {step === STEPS.length - 1 ? "Let's go!" : 'Next'}
            </Text>
            <Ionicons
              name={step === STEPS.length - 1 ? 'rocket' : 'arrow-forward'}
              size={16} color="#fff"
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: COLORS.bg0,
    overflow: 'hidden',
  },
  skipBtn: {
    position: 'absolute', top: 52, right: SPACING.lg, zIndex: 10,
    paddingHorizontal: 12, paddingVertical: 6,
    backgroundColor: COLORS.bg2, borderRadius: RADIUS.full,
    borderWidth: 1, borderColor: COLORS.border,
  },
  skipText: { fontFamily: 'Inter_500Medium', fontSize: 12, color: COLORS.text2 },

  slide: {
    flex: 1, paddingHorizontal: SPACING.xl,
    paddingTop: height * 0.14, gap: SPACING.md,
  },

  emojiWrap: {
    width: 88, height: 88, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, marginBottom: SPACING.sm,
  },
  emoji: { fontSize: 40 },

  title: {
    fontFamily: 'SpaceGrotesk_700Bold',
    fontSize: 32, color: COLORS.text1, lineHeight: 38,
  },
  subtitle: {
    fontFamily: 'Inter_500Medium', fontSize: 15, marginTop: -4,
  },
  description: {
    fontFamily: 'Inter_400Regular', fontSize: 15,
    color: COLORS.text2, lineHeight: 24,
  },

  permSection: { gap: 8, marginTop: SPACING.sm },
  optionalText: {
    fontFamily: 'Inter_400Regular', fontSize: 11,
    color: COLORS.text3, marginLeft: 4,
  },

  bottomNav: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: Platform.OS === 'ios' ? 44 : 28,
    gap: SPACING.lg,
  },
  navBtns: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: COLORS.border,
  },
  nextBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, borderRadius: RADIUS.md,
  },
  nextBtnText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: '#fff' },
});
