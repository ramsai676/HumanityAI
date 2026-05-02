import React, { useRef, useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, TouchableOpacity, Easing, ActivityIndicator, TextInput, ScrollView, Modal } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, GLOWS } from '../../src/constants/theme';
import BackgroundAura from '../../src/components/BackgroundAura';
import { OPENAI_API_KEY } from '../../src/constants/api';
import { actionIcon, getSetuSettings, getCommandHistory, startRecording, stopRecording, processVoiceCommand, type SetuSettings, type SetuCommand, QUICK_COMMANDS, speak, SUPPORTED_LANGUAGES } from '../../src/services/setuService';
import { getAudioLevel, stopAndTranscribe, toWhisperLang, type STTState } from '../../src/services/whisperService';

const { width } = Dimensions.get('window');
const WHISPER_READY = (OPENAI_API_KEY as string) !== 'YOUR_OPENAI_API_KEY';

// ── Liquid Energy Orb ────────────────────────────────────────────────────────
function EnergyOrb({ active, level, color }: { active: boolean; level: number; color: string }) {
  const scale = useRef(new Animated.Value(1)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (active) {
      Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.1 + level * 0.4, duration: 400, useNativeDriver: true }),
            Animated.timing(scale, { toValue: 1.0, duration: 400, useNativeDriver: true }),
          ]),
          Animated.timing(rotate, { toValue: 1, duration: 3000, easing: Easing.linear, useNativeDriver: true }),
        ])
      ).start();
    } else {
      Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();
    }
  }, [active, level]);

  const spin = rotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={orb.container}>
      {active && (
        <Animated.View style={[orb.glow, { backgroundColor: color, transform: [{ scale: 1.5 }] }]} />
      )}
      <Animated.View style={[orb.core, { backgroundColor: color, transform: [{ scale }, { rotate: spin }] }]}>
        <View style={orb.inner} />
      </Animated.View>
    </View>
  );
}

const orb = StyleSheet.create({
  container: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 80, height: 80, borderRadius: 40, opacity: 0.3 },
  core: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  inner: { width: 90, height: 90, position: 'absolute', top: -10, left: -10, borderRadius: 45, backgroundColor: 'rgba(255,255,255,0.1)', transform: [{ rotate: '45deg' }] },
});

// ── Command history item ──────────────────────────────────────────────────────
function CommandItem({ cmd }: { cmd: SetuCommand }) {
  const time = new Date(cmd.executedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const icon = actionIcon(cmd.intent.action) as any;
  const c    = cmd.success ? COLORS.setu : COLORS.sentience;
  return (
    <View style={styles.historyRow}>
      <View style={[styles.historyIcon, { backgroundColor: c + '15', borderColor: c + '40' }]}>
        <Ionicons name={icon} size={16} color={c} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.historyTitle} numberOfLines={1}>{cmd.transcript}</Text>
        <Text style={styles.historyReply} numberOfLines={1}>{cmd.intent.reply}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.historyTime}>{time}</Text>
        <Ionicons name={cmd.success ? 'checkmark-done' : 'alert-circle'} size={14} color={c} />
      </View>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function SetuScreen() {
  const [sttState, setSttState]   = useState<STTState>('idle');
  const [transcript, setTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [settings, setSettings]   = useState<SetuSettings | null>(null);
  const [history, setHistory]     = useState<SetuCommand[]>([]);
  const [lastCmd, setLastCmd]     = useState<SetuCommand | null>(null);
  const [manualInput, setManual]  = useState('');
  const [showHistory, setShowH]   = useState(false);
  const [showLang, setShowLang]   = useState(false);
  const [activeTab, setActiveTab] = useState<'mic' | 'type'>('mic');
  const [automationStep, setAutomationStep] = useState<{ type: string; target: string; index: number; total: number } | null>(null);

  const resultAnim = useRef(new Animated.Value(0)).current;
  const levelTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadData();
    return () => { if (levelTimer.current) clearInterval(levelTimer.current); };
  }, []);

  const loadData = async () => {
    const [s, h] = await Promise.all([getSetuSettings(), getCommandHistory()]);
    setSettings(s); setHistory(h);
  };

  const startLevelPolling = () => {
    levelTimer.current = setInterval(async () => {
      const lvl = await getAudioLevel();
      setAudioLevel(lvl);
    }, 80);
  };
  const stopLevelPolling = () => {
    if (levelTimer.current) { clearInterval(levelTimer.current); levelTimer.current = null; }
    setAudioLevel(0);
  };

  const handleMicPress = async () => {
    if (sttState === 'recording') {
      await handleStopRecording();
      return;
    }
    if (sttState !== 'idle') return;

    try {
      setSttState('recording');
      setTranscript('');
      resultAnim.setValue(0);
      await startRecording();
      startLevelPolling();
    } catch (e) {
      setSttState('error');
      setTimeout(() => setSttState('idle'), 2000);
    }
  };

  const handleStopRecording = async () => {
    stopLevelPolling();
    setSttState('processing');
    try {
      const lang = toWhisperLang(settings?.language ?? 'en-US');
      const result = await stopAndTranscribe(lang);
      if (!result.transcript) {
        setSttState('idle');
        setActiveTab('type');
        return;
      }
      setTranscript(result.transcript);
      await runCommand(result.transcript);
    } catch (e) {
      setSttState('error');
      setTimeout(() => setSttState('idle'), 2500);
    }
  };

  const runCommand = useCallback(async (text: string) => {
    setSttState('processing');
    setAutomationStep(null);
    try {
      const { command } = await processVoiceCommand(text.trim(), (step, index, total) => {
        setAutomationStep({ type: step.type, target: step.target, index: index + 1, total: total });
      });
      setLastCmd(command);
      setAutomationStep(null);
      setHistory(prev => [command, ...prev.slice(0, 49)]);
      setManual('');
      if (settings?.speakResponse) await speak(command.intent.reply, settings.language);
      Animated.spring(resultAnim, { toValue: 1, useNativeDriver: true, tension: 55, friction: 7 }).start();
      setSttState('done');
      setTimeout(() => setSttState('idle'), 3000);
    } catch {
      setSttState('error');
      setTimeout(() => setSttState('idle'), 2500);
    }
  }, [settings]);

  const isRecording   = sttState === 'recording';
  const isProcessing  = sttState === 'processing';
  const isDone        = sttState === 'done';
  const isError       = sttState === 'error';

  const accentColor = isRecording ? COLORS.sentience : isProcessing ? COLORS.veritas : isDone ? COLORS.setu : COLORS.setu;

  const langLabel = SUPPORTED_LANGUAGES.find(l => l.code === settings?.language)?.label ?? 'English';

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />
      <BackgroundAura color={accentColor} />
      
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerSub}>VOICE INTERFACE</Text>
            <Text style={styles.headerTitle}>Setu</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity style={styles.langBadge} onPress={() => setShowLang(true)}>
              <Ionicons name="language" size={14} color={COLORS.setu} />
              <Text style={styles.langText}>{langLabel}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.historyBtn} onPress={() => setShowH(true)}>
              <Ionicons name="time-outline" size={20} color={COLORS.text1} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Whisper Status Banner */}
        <View style={[styles.statusBanner, { borderColor: WHISPER_READY ? COLORS.setu + '40' : COLORS.sentience + '40' }]}>
           <View style={[styles.statusDot, { backgroundColor: WHISPER_READY ? COLORS.setu : COLORS.sentience }]} />
           <Text style={styles.statusText}>{WHISPER_READY ? 'Neural STT Engine Online' : 'Standard Voice Mode (API Key Missing)'}</Text>
        </View>

        {/* Tab Selection */}
        <View style={styles.tabsContainer}>
          {(['mic', 'type'] as const).map(t => (
            <TouchableOpacity key={t} style={[styles.tab, activeTab === t && styles.tabActive]} onPress={() => setActiveTab(t)}>
              <Ionicons name={t === 'mic' ? 'mic' : 'keypad'} size={14} color={activeTab === t ? COLORS.text1 : COLORS.text3} />
              <Text style={[styles.tabLabel, activeTab === t && styles.tabLabelActive]}>
                {t === 'mic' ? 'Voice' : 'Keyboard'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Voice Interface */}
        {activeTab === 'mic' ? (
          <View style={styles.micCenter}>
            <View style={styles.orbWrapper}>
               <EnergyOrb active={isRecording || isProcessing} level={audioLevel} color={accentColor} />
               <TouchableOpacity style={styles.orbTouch} onPress={handleMicPress} activeOpacity={0.8}>
                 {isProcessing ? <ActivityIndicator size="large" color="#fff" /> : <Ionicons name={isRecording ? 'stop' : 'mic'} size={40} color="#fff" />}
               </TouchableOpacity>
            </View>
            
            <Text style={[styles.micActionText, { color: accentColor }]}>
               {isRecording ? 'Listening...' : isProcessing ? 'Thinking...' : isDone ? 'Understood' : 'Tap to Speak'}
            </Text>
            {transcript ? <Text style={styles.transcriptText}>"{transcript}"</Text> : null}
          </View>
        ) : (
          <View style={styles.glassCard}>
            <Text style={styles.cardTitle}>Direct Command</Text>
            <Text style={styles.cardSub}>Type exactly what you want SETU to do.</Text>
            <TextInput
              style={styles.textInput}
              value={manualInput}
              onChangeText={setManual}
              placeholder="e.g. Call home, Send WhatsApp to Ramesh..."
              placeholderTextColor={COLORS.text3}
              onSubmitEditing={() => runCommand(manualInput)}
            />
            <TouchableOpacity style={[styles.sendBtn, !manualInput && { opacity: 0.5 }]} onPress={() => runCommand(manualInput)} disabled={!manualInput}>
              <Text style={styles.sendBtnText}>Execute Task</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Automation Tracking */}
        {automationStep && (
          <View style={styles.automationCard}>
            <View style={styles.autoHeader}>
              <Text style={styles.autoTitle}>EXECUTING PROTOCOL</Text>
              <Text style={styles.autoProgress}>{automationStep.index}/{automationStep.total}</Text>
            </View>
            <View style={styles.progressBar}><View style={[styles.progressFill, { width: `${(automationStep.index/automationStep.total)*100}%` }]} /></View>
            <View style={styles.stepInfo}>
               <Ionicons name="flash-outline" size={14} color={COLORS.setu} />
               <Text style={styles.stepText}>{automationStep.type.toUpperCase()}: {automationStep.target}</Text>
            </View>
          </View>
        )}

        {/* Last Command Reply */}
        {lastCmd && (
          <Animated.View style={[styles.replyCard, { opacity: resultAnim, transform: [{ translateY: resultAnim.interpolate({ inputRange:[0,1], outputRange:[20,0] }) }] }]}>
            <Ionicons name="chatbubble-ellipses" size={20} color={COLORS.setu} />
            <Text style={styles.replyText}>{lastCmd.intent.reply}</Text>
          </Animated.View>
        )}

        {/* Quick Actions */}
        <View style={styles.glassCard}>
          <Text style={styles.cardTitle}>Instant Shortcuts</Text>
          <View style={styles.shortcutGrid}>
            {QUICK_COMMANDS.map((q, i) => (
              <TouchableOpacity key={i} style={styles.shortcutItem} onPress={() => runCommand(q.label)}>
                <View style={[styles.shortcutIcon, { backgroundColor: COLORS.setu + '10' }]}><Ionicons name={q.icon as any} size={18} color={COLORS.setu} /></View>
                <Text style={styles.shortcutText} numberOfLines={1}>{q.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

      </ScrollView>

      <LangModal visible={showLang} current={settings?.language ?? 'en-US'} onSelect={c => settings && setSettings({...settings, language: c})} onClose={() => setShowLang(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg, paddingTop: 64, paddingBottom: 40, gap: SPACING.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  headerSub: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.setu, letterSpacing: 2 },
  headerTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 32, color: COLORS.text1 },
  historyBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.borderGlass },
  langBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.bg1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: COLORS.borderGlass },
  langText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: COLORS.text2 },

  statusBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.bg1, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, marginBottom: 10 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text2 },

  tabsContainer: { flexDirection: 'row', backgroundColor: COLORS.bg1, padding: 4, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.borderGlass },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, borderRadius: 10 },
  tabActive: { backgroundColor: COLORS.bg2 },
  tabLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: COLORS.text3 },
  tabLabelActive: { color: COLORS.text1 },

  micCenter: { alignItems: 'center', paddingVertical: 40 },
  orbWrapper: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  orbTouch: { position: 'absolute', width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)' },
  micActionText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, marginTop: 30, letterSpacing: 1 },
  transcriptText: { fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text3, marginTop: 10, fontStyle: 'italic', textAlign: 'center' },

  glassCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: 20, borderWidth: 1, borderColor: COLORS.borderGlass },
  cardTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: COLORS.text1 },
  cardSub: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 4, marginBottom: 20 },

  textInput: { backgroundColor: COLORS.bg2, borderRadius: RADIUS.md, padding: 16, fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text1, borderWidth: 1, borderColor: COLORS.borderGlass, marginBottom: 16 },
  sendBtn: { backgroundColor: COLORS.setu, borderRadius: RADIUS.md, paddingVertical: 14, alignItems: 'center' },
  sendBtnText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 15, color: '#fff' },

  automationCard: { backgroundColor: COLORS.bg2, padding: 20, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.setu + '44' },
  autoHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  autoTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.setu, letterSpacing: 1 },
  autoProgress: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 12, color: COLORS.text1 },
  progressBar: { height: 4, backgroundColor: COLORS.bg3, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.setu },
  stepInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  stepText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: COLORS.text2 },

  replyCard: { flexDirection: 'row', gap: 14, backgroundColor: COLORS.setu + '10', padding: 20, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.setu + '33' },
  replyText: { fontFamily: 'Inter_500Medium', fontSize: 14, color: COLORS.text1, flex: 1, lineHeight: 22 },

  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  shortcutItem: { width: '48%', backgroundColor: COLORS.bg2, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.borderGlass, flexDirection: 'row', alignItems: 'center', gap: 10 },
  shortcutIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  shortcutText: { fontFamily: 'Inter_500Medium', fontSize: 13, color: COLORS.text2, flex: 1 },

  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15 },
  historyIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  historyTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, color: COLORS.text1 },
  historyReply: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 2 },
  historyTime: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3, marginBottom: 2 },
});

function LangModal({ visible, current, onSelect, onClose }: { visible: boolean; current: string; onSelect: (c: string) => void; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: 20 }}>
          <Text style={{ color: COLORS.text1, fontSize: 18, fontFamily: 'SpaceGrotesk_700Bold', marginBottom: 15 }}>Select Language</Text>
          {SUPPORTED_LANGUAGES.map(l => (
            <TouchableOpacity key={l.code} onPress={() => { onSelect(l.code); onClose(); }} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.borderGlass, flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: current === l.code ? COLORS.setu : COLORS.text2, fontFamily: 'Inter_500Medium' }}>{l.label}</Text>
              {current === l.code && <Ionicons name="checkmark" size={18} color={COLORS.setu} />}
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={onClose} style={{ marginTop: 15, alignItems: 'center', paddingVertical: 12, backgroundColor: COLORS.bg2, borderRadius: RADIUS.md }}>
            <Text style={{ color: COLORS.text1, fontFamily: 'Inter_600SemiBold' }}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
