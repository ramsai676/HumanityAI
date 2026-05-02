// app/help.tsx — Humanitarian Help Hub
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Animated, Linking, Dimensions, Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';
import { speak, stopSpeaking } from '../src/services/setuService';

const { width } = Dimensions.get('window');

// ── Breathing Exercise Component ───────────────────────────────────────────────
function Breather() {
  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<'Inhale' | 'Hold' | 'Exhale' | 'Wait'>('Wait');
  const scale = useRef(new Animated.Value(1)).current;
  
  const startBreathing = async () => {
    setActive(true);
    speak("Let's take a moment. Breathe with the circle. Inhale... hold... and exhale.", "en-US");
    runPhase();
  };

  const stopBreathing = () => {
    setActive(false);
    stopSpeaking();
    scale.setValue(1);
  };

  const runPhase = () => {
    if (!active) return;
    
    // Inhale
    setPhase('Inhale');
    Animated.timing(scale, { toValue: 1.8, duration: 4000, useNativeDriver: true }).start(() => {
        // Hold
        setPhase('Hold');
        setTimeout(() => {
            // Exhale
            setPhase('Exhale');
            Animated.timing(scale, { toValue: 1, duration: 4000, useNativeDriver: true }).start(() => {
                if (active) runPhase();
            });
        }, 2000);
    });
  };

  return (
    <View style={b.wrap}>
      <Text style={b.title}>{active ? phase : 'Need a moment?'}</Text>
      <View style={b.circleContainer}>
        <Animated.View style={[b.circle, { transform: [{ scale }] }]} />
        {!active && (
          <TouchableOpacity style={b.playBtn} onPress={startBreathing}>
            <Ionicons name="play" size={24} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
      {active && (
        <TouchableOpacity style={b.stopBtn} onPress={stopBreathing}>
          <Text style={b.stopText}>Finish</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const b = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 20 },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: COLORS.text1, marginBottom: 30 },
  circleContainer: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center' },
  circle: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.setu + '44', borderWidth: 2, borderColor: COLORS.setu },
  playBtn: { position: 'absolute', width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.setu, justifyContent: 'center', alignItems: 'center', elevation: 4 },
  stopBtn: { marginTop: 40, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.bg2, borderWidth: 1, borderColor: COLORS.border },
  stopText: { fontFamily: 'Inter_500Medium', fontSize: 13, color: COLORS.text2 },
});

// ── Resource Card ──────────────────────────────────────────────────────────────
function ResourceCard({ title, desc, icon, url }: { title: string, desc: string, icon: any, url: string }) {
  return (
    <TouchableOpacity style={r.card} onPress={() => Linking.openURL(url)}>
      <View style={r.iconWrap}>
        <Ionicons name={icon} size={20} color={COLORS.setu} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={r.title}>{title}</Text>
        <Text style={r.desc}>{desc}</Text>
      </View>
      <Ionicons name="open-outline" size={16} color={COLORS.text3} />
    </TouchableOpacity>
  );
}

const r = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.bg1, padding: 16, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.setu + '18', justifyContent: 'center', alignItems: 'center' },
  title: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 14, color: COLORS.text1 },
  desc: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3, marginTop: 2 },
});

export default function HelpHub() {
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Humanitarian Help Hub</Text>
        </View>

        {/* SOS Card */}
        <View style={styles.sosCard}>
          <View style={styles.sosIconWrap}>
            <Ionicons name="heart" size={24} color="#fff" />
          </View>
          <Text style={styles.sosTitle}>You are not alone.</Text>
          <Text style={styles.sosText}>If you are in immediate danger or need someone to talk to, support is just a click away.</Text>
          <TouchableOpacity style={styles.callBtn} onPress={() => Linking.openURL('tel:988')}>
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.callText}>Call Support (988)</Text>
          </TouchableOpacity>
        </View>

        <Breather />

        {/* Resources */}
        <View style={{ marginTop: 20 }}>
          <Text style={styles.secTitle}>Mental Health Resources</Text>
          <ResourceCard 
            title="Crisis Text Line" 
            desc="Text HOME to 741741 to connect with a Crisis Counselor." 
            icon="chatbubble-ellipses-outline" 
            url="https://www.crisistextline.org/" 
          />
          <ResourceCard 
            title="NAMI Support" 
            desc="National Alliance on Mental Illness help and education." 
            icon="business-outline" 
            url="https://www.nami.org/help" 
          />
        </View>

        {/* Digital Safety */}
        <View style={{ marginTop: 20 }}>
          <Text style={styles.secTitle}>Digital Safety & Truth</Text>
          <ResourceCard 
            title="FactCheck.org" 
            desc="Exposing deception in US politics." 
            icon="shield-checkmark-outline" 
            url="https://www.factcheck.org/" 
          />
          <ResourceCard 
            title="Digital Wellness Lab" 
            desc="Resources for healthy digital habits." 
            icon="laptop-outline" 
            url="https://digitalwellnesslab.org/" 
          />
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg, paddingTop: 56, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 30 },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  headerTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: COLORS.text1 },
  
  sosCard: { backgroundColor: COLORS.sentience + '22', borderRadius: RADIUS.lg, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: COLORS.sentience + '55' },
  sosIconWrap: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.sentience, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  sosTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: COLORS.text1 },
  sosText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.sentience, paddingHorizontal: 24, paddingVertical: 12, borderRadius: RADIUS.md, marginTop: 24 },
  callText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 15, color: '#fff' },
  
  secTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 14, color: COLORS.text3, marginBottom: 12, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.8 },
});
