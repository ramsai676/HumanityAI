// app/(tabs)/sentience.tsx — Module 1: Sentience — full implementation.

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  StyleSheet, Animated, Switch, Modal, Dimensions,
  ActivityIndicator, Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  runSentienceAnalysis, getMoodHistory, getSentienceSettings,
  saveSentienceSettings, appendToBuffer, registerSentienceTask,
  unregisterSentienceTask, setupNotifications, emotionToEmoji,
  emotionToColor, computeMoodTrend,
  type MoodRecord, type SentienceSettings,
} from '../../src/services/sentienceService';
import { COLORS, SPACING, RADIUS, GLOWS } from '../../src/constants/theme';
import BackgroundAura from '../../src/components/BackgroundAura';

const BAR_MAX = 80;

// ── Mood bar chart ───────────────────────────────────────────────────────────
function MoodBars({ history }: { history: MoodRecord[] }) {
  const recent = history.slice(-12);
  if (!recent.length) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: BAR_MAX + 28, paddingBottom: 10 }}>
      {recent.map((r, i) => {
        const h = Math.max(8, r.distressScore * BAR_MAX);
        const c = emotionToColor(r.emotion);
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
            <View style={[styles.glowingBar, { height: h, backgroundColor: c, shadowColor: c }]} />
            <Text style={{ fontSize: 13 }}>{emotionToEmoji(r.emotion)}</Text>
          </View>
        );
      })}
    </View>
  );
}

// ── Mood record row ──────────────────────────────────────────────────────────
function MoodRow({ record }: { record: MoodRecord }) {
  const c    = emotionToColor(record.emotion);
  const time = new Date(record.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const date = new Date(record.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' });
  return (
    <View style={styles.historyRow}>
      <View style={[styles.historyIndicator, { backgroundColor: c, shadowColor: c }]} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text style={styles.historyTitle}>
            {emotionToEmoji(record.emotion)} {record.emotion.charAt(0).toUpperCase() + record.emotion.slice(1)}
          </Text>
          {record.intervention !== 'none' && (
            <View style={[styles.protocolBadge, { backgroundColor: c + '15', borderColor: c + '40' }]}>
              <Text style={[styles.protocolText, { color: c }]}>
                {record.intervention === 'blue_protocol' ? 'Emergency' : 'Paused'}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.historySummary} numberOfLines={2}>
          {record.summary}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.historyTime}>{date}</Text>
        <Text style={styles.historyTime}>{time}</Text>
      </View>
    </View>
  );
}

// ── Breathing exercise modal ─────────────────────────────────────────────────
function BreathingModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const PHASES = [
    { label: 'Inhale', duration: 4 },
    { label: 'Hold',   duration: 4 },
    { label: 'Exhale', duration: 6 },
    { label: 'Hold',   duration: 2 },
  ];
  const [phase, setPhase]     = useState(0);
  const [secs, setSecs]       = useState(4);
  const scale = useRef(new Animated.Value(0.7)).current;

  useEffect(() => {
    if (!visible) return;
    setPhase(0); setSecs(PHASES[0].duration);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const toVal = phase === 0 ? 1.3 : phase === 2 ? 0.7 : (scale as any)._value;
    Animated.timing(scale, { toValue: toVal, duration: PHASES[phase].duration * 1000, useNativeDriver: true }).start();
    let s = PHASES[phase].duration;
    const t = setInterval(() => {
      s--; setSecs(s);
      if (s <= 0) {
        clearInterval(t);
        const next = (phase + 1) % 4;
        setPhase(next); setSecs(PHASES[next].duration);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [phase, visible]);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Meditative Breather</Text>
            <TouchableOpacity onPress={onClose} style={styles.modalClose}>
              <Ionicons name="close" size={20} color={COLORS.text2} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.breatherContainer}>
            <Animated.View style={[styles.breatherOrb, { transform: [{ scale }], borderColor: COLORS.sentience }]} />
            <Text style={styles.breatherPhase}>{PHASES[phase].label}</Text>
            <Text style={styles.breatherSecs}>{secs}</Text>
          </View>

          <TouchableOpacity style={styles.modalFinishBtn} onPress={onClose}>
            <Text style={styles.modalFinishText}>Finish Session</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ── Main screen ──────────────────────────────────────────────────────────────
export default function SentienceScreen() {
  const [history, setHistory]   = useState<MoodRecord[]>([]);
  const [settings, setSettings] = useState<SentienceSettings | null>(null);
  const [latest, setLatest]     = useState<MoodRecord | null>(null);
  const [testText, setTestText] = useState('');
  const [analysing, setAnalysing] = useState(false);
  const [showBreath, setBreath]   = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const orbScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadData();
    setupNotifications();
    registerSentienceTask();
    Animated.loop(
      Animated.sequence([
        Animated.timing(orbScale, { toValue: 1.15, duration: 2400, useNativeDriver: true }),
        Animated.timing(orbScale, { toValue: 1.0,  duration: 2400, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const loadData = async () => {
    const [h, s] = await Promise.all([getMoodHistory(), getSentienceSettings()]);
    setHistory(h); setSettings(s);
    if (h.length) setLatest(h[h.length - 1]);
  };

  const handleToggle = async (val: boolean) => {
    if (!settings) return;
    const s = { ...settings, enabled: val };
    setSettings(s); await saveSentienceSettings(s);
    if (val) await registerSentienceTask(); else await unregisterSentienceTask();
  };

  const analyse = async () => {
    if (testText.trim().length < 5) { Alert.alert('Insight', 'Please express your thoughts a bit more.'); return; }
    setAnalysing(true);
    await appendToBuffer(testText);
    const r = await runSentienceAnalysis(true); // force analysis for manual mind dump
    if (r) { 
      setLatest(r); 
      setHistory(h => [...h, r]); 
      setTestText(''); 
    } else {
      Alert.alert('Analysis Delayed', 'The empathy engine is still gathering context. Try writing a few more sentences.');
    }
    setAnalysing(false);
  };

  const trend = computeMoodTrend(history);
  const latestColor = latest ? emotionToColor(latest.emotion) : COLORS.sentience;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />
      <BackgroundAura color={latestColor} />
      
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerSub}>SENTIENCE ENGINE</Text>
            <Text style={styles.headerTitle}>Empathy</Text>
          </View>
          <TouchableOpacity style={styles.settingsBtn} onPress={() => setShowSettings(!showSettings)}>
            <Ionicons name="options-outline" size={20} color={COLORS.text1} />
          </TouchableOpacity>
        </View>

        {/* Hero Mood Orb */}
        <View style={styles.heroCard}>
          <Animated.View style={[styles.orbContainer, { transform: [{ scale: orbScale }] }]}>
            <View style={[styles.orbGlow, { backgroundColor: latestColor }]} />
            <Text style={styles.orbEmoji}>{latest ? emotionToEmoji(latest.emotion) : '🛡️'}</Text>
          </Animated.View>
          
          <View style={{ flex: 1 }}>
            <Text style={styles.heroStatusLabel}>SENTIMENT STATUS</Text>
            <Text style={[styles.heroMoodName, { color: latestColor }]}>
              {latest ? latest.emotion.toUpperCase() : 'SLEEPING'}
            </Text>
            <Text style={styles.heroSummary}>
              {latest?.summary ?? 'Your empathy engine is watching silently. Express yourself below to generate a real-time insight.'}
            </Text>
          </View>
        </View>

        {/* Insights Grid */}
        <View style={styles.insightsGrid}>
           {[
             { l: 'Mood Index', v: (trend.avgDistress * 100).toFixed(0) + '%', c: latestColor },
             { l: 'Stability', v: 'High', c: COLORS.veritas },
             { l: 'Dominant',  v: trend.dominantEmotion, c: COLORS.anant },
             { l: 'Sessions',  v: String(history.length), c: COLORS.setu },
           ].map(s => (
             <View key={s.l} style={styles.insightBox}>
               <Text style={[styles.insightVal, { color: s.c }]}>{s.v}</Text>
               <Text style={styles.insightLabel}>{s.l}</Text>
             </View>
           ))}
        </View>

        {/* Timeline Chart */}
        <View style={styles.glassCard}>
           <Text style={styles.cardTitle}>Emotional Timeline</Text>
           <MoodBars history={history} />
        </View>

        {/* Manual Insight */}
        <View style={styles.glassCard}>
           <Text style={styles.cardTitle}>Mind Dump</Text>
           <Text style={styles.cardSub}>Type anything on your mind for immediate analysis.</Text>
           <TextInput
             style={styles.textArea}
             value={testText}
             onChangeText={setTestText}
             placeholder="How are you feeling right now?"
             placeholderTextColor={COLORS.text3}
             multiline numberOfLines={5}
           />
           <TouchableOpacity style={[styles.analyseBtn, analysing && { opacity: 0.6 }]} onPress={analyse} disabled={analysing}>
             {analysing ? <ActivityIndicator color="#fff" /> : <Text style={styles.analyseBtnText}>Run Analysis</Text>}
           </TouchableOpacity>
        </View>

        {/* History List */}
        {history.length > 0 && (
          <View style={styles.glassCard}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15 }}>
              <Text style={styles.cardTitle}>Recent Logs</Text>
              <Ionicons name="calendar-outline" size={16} color={COLORS.text3} />
            </View>
            {[...history].reverse().slice(0, 15).map((r, i, arr) => (
              <MoodRow key={r.timestamp + i} record={r} />
            ))}
          </View>
        )}
      </ScrollView>

      <BreathingModal visible={showBreath} onClose={() => setBreath(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg, paddingTop: 64, paddingBottom: 40, gap: SPACING.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  headerSub: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.sentience, letterSpacing: 2 },
  headerTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 32, color: COLORS.text1 },
  settingsBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.borderGlass },

  heroCard: { flexDirection: 'row', alignItems: 'center', gap: 20, backgroundColor: COLORS.bg1, padding: 22, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.borderGlass },
  orbContainer: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
  orbGlow: { position: 'absolute', width: 64, height: 64, borderRadius: 32, opacity: 0.25 },
  orbEmoji: { fontSize: 36 },
  
  heroStatusLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.text3, letterSpacing: 1 },
  heroMoodName: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, marginTop: 2 },
  heroSummary: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2, lineHeight: 20, marginTop: 6 },

  insightsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  insightBox: { flex: 1, minWidth: '45%', backgroundColor: COLORS.bg1, padding: 16, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.borderGlass, alignItems: 'center' },
  insightVal: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18 },
  insightLabel: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3, marginTop: 4 },

  glassCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: 20, borderWidth: 1, borderColor: COLORS.borderGlass },
  cardTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: COLORS.text1 },
  cardSub: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 4, marginBottom: 16 },

  glowingBar: { width: 10, borderRadius: 5, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 8, elevation: 12 },

  textArea: { backgroundColor: COLORS.bg2, borderRadius: RADIUS.md, padding: 16, fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text1, borderWidth: 1, borderColor: COLORS.borderGlass, minHeight: 120, textAlignVertical: 'top', marginBottom: 16 },
  analyseBtn: { backgroundColor: COLORS.sentience, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center' },
  analyseBtnText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 15, color: '#fff' },

  historyRow: { flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.borderGlass },
  historyIndicator: { width: 6, height: 6, borderRadius: 3, marginTop: 6, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 4, elevation: 6 },
  historyTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, color: COLORS.text1 },
  protocolBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1, marginLeft: 8 },
  protocolText: { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  historySummary: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 4, lineHeight: 18 },
  historyTime: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3, lineHeight: 14 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.xl, padding: 24, borderWidth: 1, borderColor: COLORS.borderGlass, alignItems: 'center' },
  modalHeader: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 },
  modalTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: COLORS.text1 },
  modalClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center' },
  breatherContainer: { height: 300, justifyContent: 'center', alignItems: 'center' },
  breatherOrb: { width: 140, height: 140, borderRadius: 70, borderWidth: 3, shadowColor: COLORS.sentience, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 20, elevation: 20 },
  breatherPhase: { position: 'absolute', top: 120, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: COLORS.text1 },
  breatherSecs: { position: 'absolute', top: 160, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 48, color: COLORS.sentience },
  modalFinishBtn: { backgroundColor: COLORS.bg2, paddingHorizontal: 40, paddingVertical: 14, borderRadius: RADIUS.full, marginTop: 40, borderWidth: 1, borderColor: COLORS.borderGlass },
  modalFinishText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 14, color: COLORS.text1 },
});
