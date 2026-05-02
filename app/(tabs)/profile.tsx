import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Image, Alert, ScrollView, Share } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { COLORS, SPACING, RADIUS, GLOWS } from '../../src/constants/theme';
import BackgroundAura from '../../src/components/BackgroundAura';
import { useAuth } from '../../src/hooks/useAuth';
import { useAccessibility } from '../../src/hooks/useAccessibility';

import { getMoodHistory, getSentienceSettings, saveSentienceSettings } from '../../src/services/sentienceService';
import { getThreats, getVeritasSettings, saveVeritasSettings } from '../../src/services/veritasService';
import { getCommandHistory, getSetuSettings, saveSetuSettings } from '../../src/services/setuService';
import { getProgress, getAllSessions } from '../../src/services/anantStorage';
import { setHapticsEnabled } from '../../src/services/haptics';

// ── Section wrapper ───────────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={sec.wrap}>
      <Text style={sec.title}>{title}</Text>
      <View style={sec.card}>{children}</View>
    </View>
  );
}
const sec = StyleSheet.create({
  wrap: { gap: 10, marginTop: 10 },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.text3, letterSpacing: 2, paddingLeft: 4 },
  card: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.borderGlass, overflow: 'hidden' },
});

// ── Row item ──────────────────────────────────────────────────────────────────
function Row({ icon, iconColor = COLORS.text2, label, value, onPress, toggle, toggleValue, onToggle, destructive = false, last = false }: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  toggle?: boolean;
  toggleValue?: boolean;
  onToggle?: (v: boolean) => void;
  destructive?: boolean;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[row.wrap, !last && row.border]}
      onPress={onPress}
      disabled={!onPress && !toggle}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={[row.iconWrap, { backgroundColor: iconColor + '10', borderColor: iconColor + '30' }]}>
        <Ionicons name={icon} size={16} color={iconColor} />
      </View>
      <Text style={[row.label, destructive && { color: COLORS.sentience }]}>{label}</Text>
      {value ? <Text style={row.value}>{value}</Text> : null}
      {toggle && onToggle
        ? <Switch value={toggleValue} onValueChange={onToggle}
            trackColor={{ false: COLORS.bg3, true: iconColor + '60' }}
            thumbColor={toggleValue ? iconColor : COLORS.text3} />
        : onPress
          ? <Ionicons name="chevron-forward" size={14} color={COLORS.text3} />
          : null
      }
    </TouchableOpacity>
  );
}
const row = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 15 },
  border: { borderBottomWidth: 1, borderBottomColor: COLORS.borderGlass },
  iconWrap: { width: 36, height: 36, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  label: { fontFamily: 'Inter_500Medium', fontSize: 14, color: COLORS.text1, flex: 1 },
  value: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3 },
});

// ── Stat chip ─────────────────────────────────────────────────────────────────
function StatChip({ value, label, color, glow }: { value: string; label: string; color: string; glow?: any }) {
  return (
    <View style={[styles.statChip, { borderColor: color + '30' }]}>
      <Text style={[styles.statValue, { color }, glow]}>{value}</Text>
      <Text style={styles.statLabel}>{label.toUpperCase()}</Text>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const accessibility = useAccessibility();

  const [moodCount, setMoodCount]      = useState(0);
  const [threatCount, setThreatCount]  = useState(0);
  const [cmdCount, setCmdCount]        = useState(0);
  const [anantProgress, setAnantP]     = useState({ totalHints: 0, solvedCount: 0, streak: 0 });
  const [accessEnabled, setAccessEnabled] = useState(false);

  const [sentienceOn, setSentienceOn] = useState(true);
  const [veritasOn, setVeritasOn]     = useState(true);
  const [setuSpeak, setSetuSpeak]     = useState(true);
  const [hapticsOn, setHapticsOn]     = useState(true);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    const [mood, threats, cmds, progress] = await Promise.all([
      getMoodHistory(), getThreats(true), getCommandHistory(), getProgress(),
    ]);
    setMoodCount(mood.length);
    setThreatCount(threats.length);
    setCmdCount(cmds.length);
    setAnantP(progress);

    const [ss, vs, ses] = await Promise.all([
      getSentienceSettings(), getVeritasSettings(), getSetuSettings(),
    ]);
    setSentienceOn(ss.enabled);
    setVeritasOn(vs.enabled);
    setSetuSpeak(ses.speakResponse);

    if (accessibility.nativeAvailable) {
      const en = await accessibility.checkAccessibilityEnabled();
      setAccessEnabled(en);
    }
  };

  const exportData = async () => {
    const [mood, threats, cmds, sessions, progress] = await Promise.all([
      getMoodHistory(), getThreats(true), getCommandHistory(),
      getAllSessions(), getProgress(),
    ]);
    const data = {
      exportedAt: new Date().toISOString(),
      user: { name: user?.name, email: user?.email },
      sentience: { moodRecords: mood },
      veritas: { threats },
      setu: { commands: cmds },
      anant: { sessions, progress },
    };
    await Share.share({ title: 'HumanityAI Data Export', message: JSON.stringify(data, null, 2) });
  };

  const deleteAllData = () => {
    Alert.alert('Delete all data?', 'This permanently removes all records from your device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: async () => {
          const keys = await AsyncStorage.getAllKeys();
          await AsyncStorage.multiRemove(keys.filter(k => k.startsWith('sentience_') || k.startsWith('veritas_') || k.startsWith('setu_') || k.startsWith('anant_')));
          await loadAll();
      }},
    ]);
  };

  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />
      <BackgroundAura color={COLORS.setu} />
      
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Profile Identity */}
        <View style={styles.identityCard}>
          <View style={styles.avatarWrap}>
            {user?.photo ? (
              <Image source={{ uri: user.photo }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>{firstName[0]?.toUpperCase()}</Text>
              </View>
            )}
            <View style={styles.onlineBadge} />
          </View>
          <View>
            <Text style={styles.profileName}>{user?.name ?? 'Humanoid'}</Text>
            <Text style={styles.profileMeta}>{user?.email ?? 'Self-hosted agent'}</Text>
          </View>
        </View>

        {/* Activity Summary */}
        <View style={styles.statsGrid}>
          <StatChip value={String(moodCount)} label="Mind Dumps" color={COLORS.sentience} glow={GLOWS.vibrant(COLORS.sentience)} />
          <StatChip value={String(threatCount)} label="Risks Blocked" color={COLORS.veritas} glow={GLOWS.vibrant(COLORS.veritas)} />
          <StatChip value={String(cmdCount)} label="Voice Tasks" color={COLORS.setu} glow={GLOWS.vibrant(COLORS.setu)} />
          <StatChip value={String(anantProgress.totalHints)} label="Smart Hacks" color={COLORS.anant} glow={GLOWS.vibrant(COLORS.anant)} />
        </View>

        {/* Modules Control */}
        <Section title="MODULES SYSTEM">
          <Row icon="heart" iconColor={COLORS.sentience} label="Emotional Awareness (Sentience)" toggle toggleValue={sentienceOn} onToggle={async v => { setSentienceOn(v); const s = await getSentienceSettings(); await saveSentienceSettings({...s, enabled: v}); }} />
          <Row icon="shield-checkmark" iconColor={COLORS.veritas} label="Digital Defense (Veritas)" toggle toggleValue={veritasOn} onToggle={async v => { setVeritasOn(v); const s = await getVeritasSettings(); await saveVeritasSettings({...s, enabled: v}); }} />
          <Row icon="mic" iconColor={COLORS.setu} label="Voice Interface (Setu)" toggle toggleValue={setuSpeak} onToggle={async v => { setSetuSpeak(v); const s = await getSetuSettings(); await saveSetuSettings({...s, speakResponse: v}); }} />
          <Row icon="finger-print" iconColor={COLORS.anant} label="Socratic Guidance (Anant)" value="Active" last />
        </Section>

        {/* Advanced Settings */}
        <Section title="CORE CONFIG">
          <Row icon="sparkles" iconColor={COLORS.anant} label="Interface Palette" onPress={() => router.push('/theme')} />
          <Row icon="pulse" iconColor={COLORS.setu} label="Haptic Feedback" toggle toggleValue={hapticsOn} onToggle={async v => { setHapticsOn(v); await setHapticsEnabled(v); }} />
          <Row icon="download" iconColor={COLORS.setu} label="Backup Vault (Export)" onPress={exportData} />
          <Row icon="trash" iconColor={COLORS.sentience} label="Purge Memory" destructive onPress={deleteAllData} last />
        </Section>

        {/* Footer */}
        <View style={styles.footer}>
           <Text style={styles.versionText}>HUMANITY AI — VERSION 1.1.0-VIBRANT</Text>
           <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
              <Ionicons name="log-out" size={16} color={COLORS.sentience} />
              <Text style={styles.logoutText}>TERMINATE SESSION</Text>
           </TouchableOpacity>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: SPACING.lg, paddingTop: 64, paddingBottom: 60, gap: 24 },
  identityCard: { flexDirection: 'row', alignItems: 'center', gap: 20, backgroundColor: COLORS.bg1, padding: 20, borderRadius: 24, borderWidth: 1, borderColor: COLORS.borderGlass, ...GLOWS.vibrant(COLORS.setu) },
  avatarWrap: { width: 72, height: 72, position: 'relative' },
  avatar: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: COLORS.borderGlass },
  avatarFallback: { backgroundColor: COLORS.setu + '20', alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 28, color: COLORS.setu },
  onlineBadge: { position: 'absolute', bottom: 2, right: 2, width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.setu, borderWidth: 3, borderColor: COLORS.bg1 },
  profileName: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: COLORS.text1 },
  profileMeta: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3, marginTop: 2 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statChip: { width: '48%', backgroundColor: COLORS.bg1, padding: 16, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center' },
  statValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26 },
  statLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 9, color: COLORS.text3, marginTop: 4, letterSpacing: 1 },

  footer: { alignItems: 'center', marginTop: 20, gap: 16 },
  versionText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 9, color: COLORS.text3, letterSpacing: 2 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 14, borderRadius: RADIUS.full, backgroundColor: COLORS.sentience + '10', borderWidth: 1, borderColor: COLORS.sentience + '30' },
  logoutText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 11, color: COLORS.sentience, letterSpacing: 1.5 },
});
