// app/(tabs)/anant.tsx — Anant Socratic Mentor
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, FlatList, TextInput, TouchableOpacity,
  StyleSheet, Animated, Easing, Modal, ActivityIndicator,
  KeyboardAvoidingView, Platform, Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  getAllSessions, saveSession, deleteSession,
  getProgress, incrementHints, incrementSessions, markSolved, detectDomain,
  type ChatSession, type AnantProgress, type StoredMessage
} from '../../src/services/anantStorage';
import { getAnantHint } from '../../src/services/gemini';
import { COLORS, SPACING, RADIUS, GLOWS } from '../../src/constants/theme';
import BackgroundAura from '../../src/components/BackgroundAura';

const { width } = Dimensions.get('window');

type ChatMessage = { id: string; role: 'user' | 'model'; text: string; timestamp: Date; };

const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const DOMAIN_COLORS: Record<string, string> = {
  Math: COLORS.setu,
  Coding: COLORS.anant,
  Science: COLORS.veritas,
  Life: COLORS.sentience,
  General: COLORS.text2,
};

const SUGGESTIONS = [
  { emoji: '💻', text: "I'm stuck on a bug and don't know where to look." },
  { emoji: '🧮', text: "I don't understand this math formula." },
  { emoji: '🌱', text: "I need to make a tough career decision." },
  { emoji: '⚛️', text: "Can we break down this science concept?" }
];

// ── Breathing Bulb ──────────────────────────────────────────────────────────
function BreathingBulb({ active }: { active?: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View style={bulb.container}>
      <Animated.View style={[bulb.glow, {
        opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.4] }),
        transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }],
      }]} />
      <Ionicons name="bulb" size={18} color={COLORS.anant} style={GLOWS.vibrant(COLORS.anant) as any} />
    </View>
  );
}

const bulb = StyleSheet.create({
  container: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: COLORS.anant },
});

// ── Message bubble ────────────────────────────────────────────────────────────
function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === 'user';
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, { toValue: 1, useNativeDriver: true, tension: 60, friction: 9 }).start();
  }, []);

  return (
    <Animated.View style={[
      styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowBot,
      { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] },
    ]}>
      {!isUser && (
        <View style={styles.botAvatar}>
          <BreathingBulb />
        </View>
      )}
      <View style={[
        styles.bubble,
        isUser ? styles.bubbleUser : styles.bubbleBot,
        !isUser && styles.glassBubble
      ]}>
        <Text style={[styles.bubbleText, isUser ? styles.bubbleTextUser : styles.bubbleTextBot]}>{msg.text}</Text>
        <Text style={[styles.bubbleTime, isUser && { color: 'rgba(255,255,255,0.4)' }]}>
          {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    </Animated.View>
  );
}

// ── Typing indicator ──────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <View style={[styles.bubbleRow, styles.bubbleRowBot]}>
      <View style={styles.botAvatar}><BreathingBulb active /></View>
      <View style={[styles.bubbleBot, styles.glassBubble, { paddingVertical: 14, paddingHorizontal: 18 }]}>
        <ActivityIndicator size="small" color={COLORS.anant} />
      </View>
    </View>
  );
}

// ── History modal ─────────────────────────────────────────────────────────────
function HistoryModal({ visible, onClose, onSelect, onDelete }: {
  visible: boolean; onClose: () => void;
  onSelect: (s: ChatSession) => void; onDelete: (id: string) => void;
}) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [progress, setProgress] = useState<AnantProgress | null>(null);

  useEffect(() => {
    if (visible) {
      getAllSessions().then(setSessions);
      getProgress().then(setProgress);
    }
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Mission Control</Text>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="close" size={20} color={COLORS.text1} />
          </TouchableOpacity>
        </View>

        {progress && (
          <View style={styles.statsRow}>
            {[
              { label: 'HINTS', value: progress.totalHints, color: COLORS.anant },
              { label: 'SOLVED', value: progress.solvedCount, color: COLORS.setu },
              { label: 'STREAK', value: progress.streak, color: COLORS.sentience },
            ].map(s => (
              <View key={s.label} style={styles.statBox}>
                <Text style={[styles.statVal, { color: s.color }, GLOWS.vibrant(s.color) as any]}>{s.value}</Text>
                <Text style={styles.statLbl}>{s.label}</Text>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.sectionLabel}>LATEST INSIGHTS</Text>

        <FlatList
          data={sessions}
          keyExtractor={s => s.id}
          contentContainerStyle={{ gap: 12, paddingHorizontal: SPACING.lg, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.sessionCard} onPress={() => { onSelect(item); onClose(); }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <View style={[styles.domainPill, { backgroundColor: (DOMAIN_COLORS[item.domain] ?? COLORS.text2) + '15', borderColor: (DOMAIN_COLORS[item.domain] ?? COLORS.text2) + '40' }]}>
                  <Text style={[styles.domainText, { color: DOMAIN_COLORS[item.domain] ?? COLORS.text2 }]}>{item.domain.toUpperCase()}</Text>
                </View>
                {item.solved && <Ionicons name="sparkles" size={14} color={COLORS.setu} style={GLOWS.vibrant(COLORS.setu) as any} />}
              </View>
              <Text style={styles.sessionTitle} numberOfLines={1}>{item.title}</Text>
              <Text style={styles.sessionMeta}>{item.messages.length} interactions</Text>
            </TouchableOpacity>
          )}
          ListEmptyComponent={() => (
             <View style={styles.emptyState}>
               <Ionicons name="chatbubbles-outline" size={40} color={COLORS.text3} />
               <Text style={styles.emptyText}>No knowledge threads yet</Text>
             </View>
          )}
        />
      </View>
    </Modal>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function AnantScreen() {
  const [messages, setMessages]   = useState<ChatMessage[]>([]);
  const [input, setInput]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [sessionId, setSessionId] = useState(makeId());
  const [domain, setDomain]       = useState('General');
  const [solved, setSolved]       = useState(false);
  const [hintCount, setHintCount] = useState(0);
  const [showHistory, setHistory] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const WELCOME: ChatMessage = {
    id: 'welcome', role: 'model', timestamp: new Date(),
    text: "I'm Anant — your guide to deep understanding. I won't give you answers, but I'll illuminate the path there.\n\nWhat challenge are you facing today?",
  };

  useEffect(() => { setMessages([WELCOME]); }, []);
  const scrollToBottom = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);

  useEffect(() => {
    const userMsgs = messages.filter(m => m.id !== 'welcome' && m.role === 'user');
    if (userMsgs.length === 0) return;
    saveSession({
      id: sessionId, title: userMsgs[0].text.slice(0, 80), domain, solved,
      messages: messages.filter(m => m.id !== 'welcome').map(m => ({ id: m.id, role: m.role, text: m.text, timestamp: m.timestamp.toISOString() })),
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    });
  }, [messages, solved]);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    if (messages.filter(m => m.role === 'user').length === 0) { setDomain(detectDomain(trimmed)); await incrementSessions(); }
    const userMsg: ChatMessage = { id: makeId(), role: 'user', text: trimmed, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput(''); setLoading(true); scrollToBottom();
    try {
      const reply = await getAnantHint(messages.filter(m => m.id !== 'welcome').map(m => ({ role: m.role, text: m.text })), trimmed);
      setMessages(prev => [...prev, { id: makeId(), role: 'model', text: reply, timestamp: new Date() }]);
      setHintCount(c => c + 1); await incrementHints();
    } catch {
      setMessages(prev => [...prev, { id: makeId(), role: 'model', text: "Signal lost. Please try again.", timestamp: new Date() }]);
    } finally { setLoading(false); scrollToBottom(); }
  }, [messages, loading]);

  const handleSolved = async () => {
    setSolved(true); await markSolved();
    setMessages(prev => [...prev, { id: makeId(), role: 'model', timestamp: new Date(), text: "🎉 Brilliance! You've found the answer within yourself. That knowledge is now permanently yours." }]);
    scrollToBottom();
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <BackgroundAura color={COLORS.anant} />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>SOCRATIC MENTOR</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }}>
            <Text style={styles.headerTitle}>Anant</Text>
            {domain !== 'General' && (
              <View style={[styles.domainPillHeader, { borderColor: COLORS.anant + '60' }]}>
                <Text style={[styles.domainText, { color: COLORS.anant }]}>{domain.toUpperCase()}</Text>
              </View>
            )}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {!solved && messages.length > 2 && (
            <TouchableOpacity style={styles.solvedBtn} onPress={handleSolved}>
              <Ionicons name="checkmark-circle" size={16} color={COLORS.setu} />
              <Text style={styles.solvedBtnText}>CRACKED IT</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.iconBtn} onPress={() => setHistory(true)}>
            <Ionicons name="stats-chart" size={18} color={COLORS.text1} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={styles.messagesContent} showsVerticalScrollIndicator={false}>
        {messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)}
        {loading && <TypingIndicator />}
        
        {messages.length === 1 && (
          <View style={styles.suggestions}>
             <Text style={styles.suggestLabel}>CHOOSE A PATH</Text>
             {SUGGESTIONS.map((s, i) => (
               <TouchableOpacity key={i} style={styles.suggestChip} onPress={() => sendMessage(s.text)}>
                 <Text style={{ fontSize: 18 }}>{s.emoji}</Text>
                 <Text style={styles.suggestChipText}>{s.text}</Text>
               </TouchableOpacity>
             ))}
          </View>
        )}
      </ScrollView>

      {/* Input Bar */}
      <View style={styles.inputContainer}>
        <View style={styles.inputWrapper}>
          <TextInput style={styles.input} value={input} onChangeText={setInput} placeholder="Ask deeply..." placeholderTextColor={COLORS.text3} multiline />
          <TouchableOpacity style={[styles.sendBtn, !input.trim() && { opacity: 0.5 }]} onPress={() => sendMessage(input)} disabled={!input.trim()}>
            <Ionicons name="arrow-up" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <HistoryModal visible={showHistory} onClose={() => setHistory(false)} onSelect={loadSession => {
          setSessionId(loadSession.id); setDomain(loadSession.domain); setSolved(loadSession.solved);
          setMessages([WELCOME, ...loadSession.messages.map(m => ({ id: m.id, role: m.role as 'user'|'model', text: m.text, timestamp: new Date(m.timestamp) }))]);
      }} onDelete={deleteSession} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.lg, paddingTop: 64, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: COLORS.borderGlass },
  headerSub: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.anant, letterSpacing: 2 },
  headerTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 32, color: COLORS.text1 },
  solvedBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.setu + '15', paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.full, borderWidth: 1, borderColor: COLORS.setu + '40' },
  solvedBtnText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.setu, letterSpacing: 1 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.bg1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.borderGlass },
  
  messages: { flex: 1 },
  messagesContent: { padding: SPACING.lg, gap: 20, paddingBottom: 100 },
  
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  bubbleRowUser: { justifyContent: 'flex-end' },
  bubbleRowBot: { justifyContent: 'flex-start' },
  botAvatar: { marginTop: 4 },
  
  bubble: { maxWidth: '78%', padding: 16, borderRadius: 20 },
  bubbleUser: { backgroundColor: COLORS.anant, borderTopRightRadius: 4 },
  bubbleBot: { backgroundColor: COLORS.bg1, borderTopLeftRadius: 4 },
  glassBubble: { backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: COLORS.borderGlass },
  
  bubbleText: { fontFamily: 'Inter_500Medium', fontSize: 15, lineHeight: 22 },
  bubbleTextUser: { color: COLORS.bg0 },
  bubbleTextBot: { color: COLORS.text1 },
  bubbleTime: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3, marginTop: 8, alignSelf: 'flex-end' },

  suggestions: { gap: 12, marginTop: 20 },
  suggestLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 11, color: COLORS.text3, letterSpacing: 1.5, marginBottom: 8 },
  suggestChip: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.bg1, padding: 16, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.borderGlass },
  suggestChipText: { fontFamily: 'Inter_600SemiBold', fontSize: 14, color: COLORS.text2, flex: 1 },

  inputContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20, backgroundColor: 'transparent' },
  inputWrapper: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: COLORS.bg1, padding: 8, borderRadius: 30, borderWidth: 1, borderColor: COLORS.borderGlass, ...GLOWS.vibrant(COLORS.anant) },
  input: { flex: 1, maxHeight: 120, paddingHorizontal: 16, paddingVertical: 12, fontFamily: 'Inter_400Regular', fontSize: 16, color: COLORS.text1 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.anant, alignItems: 'center', justifyContent: 'center' },

  modalContainer: { flex: 1, backgroundColor: COLORS.bg0, paddingTop: 20 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.lg, borderBottomWidth: 1, borderBottomColor: COLORS.borderGlass },
  modalTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, color: COLORS.text1 },
  statsRow: { flexDirection: 'row', gap: 12, padding: SPACING.lg },
  statBox: { flex: 1, backgroundColor: COLORS.bg1, padding: 16, borderRadius: RADIUS.lg, alignItems: 'center', borderWidth: 1, borderColor: COLORS.borderGlass },
  statVal: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24 },
  statLbl: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 9, color: COLORS.text3, marginTop: 4, letterSpacing: 1 },
  sectionLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 11, color: COLORS.text3, letterSpacing: 2, paddingHorizontal: SPACING.lg, marginVertical: 12 },
  sessionCard: { backgroundColor: COLORS.bg1, marginHorizontal: SPACING.lg, padding: 18, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.borderGlass, marginBottom: 12 },
  sessionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: COLORS.text1 },
  sessionMeta: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 4 },
  domainPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  domainPillHeader: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1, marginLeft: 4 },
  domainText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10 },
  emptyState: { alignItems: 'center', marginTop: 80, gap: 12 },
  emptyText: { fontFamily: 'Inter_500Medium', fontSize: 16, color: COLORS.text3 },
});
