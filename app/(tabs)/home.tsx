// app/(tabs)/home.tsx — Dashboard v3: bell icon, widget push, live stats

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Animated, Dimensions, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/hooks/useAuth';
import { getMoodHistory, emotionToEmoji, emotionToColor } from '../../src/services/sentienceService';
import { getVeritasSummary } from '../../src/services/veritasService';
import { getCommandHistory } from '../../src/services/setuService';
import { getProgress } from '../../src/services/anantStorage';
import { getUnreadCount, setupNotificationListener } from '../../src/services/notificationCenter';
import { pushWidgetUpdate } from '../../src/hooks/useWidget';
import { COLORS, SPACING, RADIUS, MODULES } from '../../src/constants/theme';
import BackgroundAura from '../../src/components/BackgroundAura';

const { width } = Dimensions.get('window');
const CARD_W = (width - SPACING.lg * 2 - SPACING.md) / 2;

interface ModuleStats {
  sentience: { emotion: string; emoji: string; color: string };
  veritas:   { threats: number };
  setu:      { commands: number };
  anant:     { hints: number; streak: number };
}

async function loadAllStats(): Promise<ModuleStats> {
  const [moodH, veritasS, setuH, anantP] = await Promise.all([
    getMoodHistory(), getVeritasSummary(), getCommandHistory(), getProgress(),
  ]);
  const latest = moodH[moodH.length - 1];
  return {
    sentience: {
      emotion: latest?.emotion ?? 'neutral',
      emoji:   latest ? emotionToEmoji(latest.emotion) : '😐',
      color:   latest ? emotionToColor(latest.emotion) : COLORS.sentience,
    },
    veritas: { threats: veritasS.redCount + veritasS.yellowCount },
    setu:    { commands: setuH.length },
    anant:   { hints: anantP.totalHints, streak: anantP.streak },
  };
}

// ── Module card ───────────────────────────────────────────────────────────────
function ModuleCard({ module, stat, index, onPress }: {
  module: typeof MODULES[keyof typeof MODULES];
  stat: string; index: number; onPress: () => void;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, { toValue: 1, useNativeDriver: true, tension: 55, friction: 8, delay: 250 + index * 80 }).start();
  }, []);
  const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
    'heart': 'heart-outline', 'shield-checkmark': 'shield-checkmark-outline', 'mic': 'mic-outline', 'bulb': 'bulb-outline',
  };
  return (
    <Animated.View style={{
      opacity: anim, width: CARD_W,
      transform: [
        { scale: anim.interpolate({ inputRange: [0,1], outputRange: [0.88,1] }) },
        { translateY: anim.interpolate({ inputRange: [0,1], outputRange: [16,0] }) },
      ],
    }}>
      <TouchableOpacity style={[styles.moduleCard, { borderColor: module.color + '44' }]} onPress={onPress} activeOpacity={0.82}>
        <View style={[styles.moduleIcon, { backgroundColor: module.color + '15' }]}>
          <Ionicons name={iconMap[module.icon] as any} size={20} color={module.color} />
        </View>
        <Text style={styles.moduleName}>{module.name}</Text>
        <Text style={[styles.moduleTag, { color: COLORS.text3 }]}>{module.tagline}</Text>
        <Text style={[styles.moduleStat, { color: module.color }]}>{stat}</Text>
        <View style={styles.activePill}>
          <View style={[styles.moduleDot, { backgroundColor: module.color }]} />
          <Text style={[styles.activeText, { color: module.color }]}>Active</Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [stats, setStats]     = useState<ModuleStats | null>(null);
  const [unread, setUnread]   = useState(0);
  const headerAnim = useRef(new Animated.Value(0)).current;
  const pulseScale = useRef(new Animated.Value(1)).current;

  // ── Pulse Loop ───────────────────────────────────────────────────────────────
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseScale, { toValue: 1.25, duration: 2500, useNativeDriver: true }),
        Animated.timing(pulseScale, { toValue: 1, duration: 2500, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const greeting = () => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  };
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  useEffect(() => {
    loadData();
    Animated.timing(headerAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    const unsub = setupNotificationListener();
    return () => { unsub(); };
  }, []);

  const loadData = async () => {
    const [s, u] = await Promise.all([loadAllStats(), getUnreadCount()]);
    setStats(s); setUnread(u);
    await pushWidgetUpdate();
  };

  const moduleRoutes: Record<string, string> = {
    sentience: '/(tabs)/sentience', veritas: '/(tabs)/veritas',
    setu: '/(tabs)/setu',           anant: '/(tabs)/anant',
  };

  const moduleStats = (id: string): string => {
    if (!stats) return '—';
    switch (id) {
      case 'sentience': return `${stats.sentience.emoji} ${stats.sentience.emotion}`;
      case 'veritas':   return stats.veritas.threats > 0 ? `⚠️ ${stats.veritas.threats} Events` : '✅ Secured';
      case 'setu':      return `${stats.setu.commands} Actions`;
      case 'anant':     return `${stats.anant.streak} Day🔥`;
      default: return '—';
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />
      <BackgroundAura color={COLORS.setu} />
      
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* ── Header ───────────────────────────────────────────────────── */}
        <Animated.View style={[styles.header, {
          opacity: headerAnim,
          transform: [{ translateY: headerAnim.interpolate({ inputRange: [0,1], outputRange: [-12,0] }) }],
        }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{greeting()},</Text>
            <Text style={styles.name}>{firstName}</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity onPress={() => router.push('/notifications')} style={styles.glassBtn}>
              <Ionicons name="notifications-outline" size={20} color={COLORS.text1} />
              {unread > 0 && <View style={styles.badge} />}
            </TouchableOpacity>
            
            <TouchableOpacity onPress={() => router.push('/(tabs)/profile')} style={styles.avatarWrap}>
              {user?.photo
                ? <Image source={{ uri: user.photo }} style={styles.avatar} />
                : <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarInitial}>{firstName[0]}</Text>
                  </View>
              }
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* ── System Watch (Pulse) ────────────────────────────────────────── */}
        <View style={styles.pulseCard}>
          <View style={styles.pulseHeader}>
            <View style={styles.pulseVisual}>
              <Animated.View style={[styles.pulseAura, { transform: [{ scale: pulseScale }], opacity: pulseScale.interpolate({ inputRange: [1, 1.25], outputRange: [0.6, 0] }) }]} />
              <View style={styles.pulseCore} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pulseTitle}>Security Watch Active</Text>
              <Text style={styles.pulseSub}>HumanityAI is shielding your digital well-being</Text>
            </View>
            <TouchableOpacity style={styles.helpBtn} onPress={() => router.push('/help')}>
              <Ionicons name="heart" size={12} color="#fff" />
              <Text style={styles.helpText}>Help</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.glanceRow}>
            {[
              { label: 'Mood',    val: stats?.sentience.emoji ?? '—', c: COLORS.sentience },
              { label: 'Threats', val: stats ? String(stats.veritas.threats) : '—', c: COLORS.veritas },
              { label: 'Setu',    val: stats ? String(stats.setu.commands)   : '—', c: COLORS.setu },
              { label: 'Anant',   val: stats ? String(stats.anant.streak)     : '—', c: COLORS.anant },
            ].map((it, i) => (
              <View key={it.label} style={styles.glanceItem}>
                <Text style={[styles.glanceValue, { color: it.c }]}>{it.val}</Text>
                <Text style={styles.glanceLabel}>{it.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Grid ──────────────────────────────────────────────────────── */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
          <Text style={styles.sectionTitle}>AI Modules</Text>
          <View style={styles.statusChip}>
            <View style={[styles.activeDot, { backgroundColor: COLORS.setu }]} />
            <Text style={styles.statusChipText}>Syncing</Text>
          </View>
        </View>

        <View style={styles.grid}>
          {Object.values(MODULES).map((mod, i) => (
            <ModuleCard key={mod.id} module={mod} index={i}
              stat={moduleStats(mod.id)}
              onPress={() => router.push(moduleRoutes[mod.id] as any)} />
          ))}
        </View>

        {/* ── Quick Shortcut ────────────────────────────────────────────── */}
        <TouchableOpacity style={styles.shortcutCard} onPress={() => router.push('/analytics')}>
          <View style={styles.shortcutIcon}>
            <Ionicons name="stats-chart" size={18} color={COLORS.setu} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.shortcutTitle}>Weekly Insight</Text>
            <Text style={styles.shortcutSub}>View your sentiment trends and security report</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.text3} />
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg, paddingTop: 64, paddingBottom: 40, gap: SPACING.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  greeting: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2 },
  name: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, color: COLORS.text1 },
  glassBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.borderGlass },
  badge: { position: 'absolute', top: 12, right: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.sentience, borderWidth: 1.5, borderColor: COLORS.bg2 },
  avatarWrap: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: COLORS.setu, overflow: 'hidden' },
  avatar: { width: '100%', height: '100%' },
  avatarFallback: { backgroundColor: COLORS.setuDim, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: COLORS.setu },

  pulseCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: 20, borderWidth: 1, borderColor: COLORS.borderGlass },
  pulseHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 24 },
  pulseVisual: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  pulseAura: { position: 'absolute', width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.setu },
  pulseCore: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.setu },
  pulseTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 17, color: COLORS.text1 },
  pulseSub: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3, marginTop: 1 },
  helpBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.sentience, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full },
  helpText: { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#fff' },

  glanceRow: { flexDirection: 'row', justifyContent: 'space-between' },
  glanceItem: { alignItems: 'center', flex: 1 },
  glanceValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18 },
  glanceLabel: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3, marginTop: 4 },

  sectionTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: COLORS.text1 },
  statusChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.bg2, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full, borderWidth: 1, borderColor: COLORS.borderGlass },
  statusChipText: { fontFamily: 'Inter_500Medium', fontSize: 10, color: COLORS.text2 },
  activeDot: { width: 4, height: 4, borderRadius: 2 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  moduleCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: 18, borderWidth: 1, borderColor: COLORS.borderGlass },
  moduleIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  moduleName: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: COLORS.text1 },
  moduleTag: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  moduleStat: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, marginTop: 10 },
  activePill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  activeText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, letterSpacing: 0.5 },
  moduleDot: { width: 5, height: 5, borderRadius: 2.5 },

  shortcutCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.bg1, padding: 16, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.borderGlass, marginTop: 10 },
  shortcutIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: COLORS.setuDim, alignItems: 'center', justifyContent: 'center' },
  shortcutTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, color: COLORS.text1 },
  shortcutSub: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3, marginTop: 2 },
  
  tip: { flexDirection: 'row', gap: 8, backgroundColor: COLORS.bg1, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.borderGlass, alignItems: 'flex-start' },
});
