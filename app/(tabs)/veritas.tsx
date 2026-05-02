import React, { useRef, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, TouchableOpacity, Switch, ActivityIndicator, TextInput, ScrollView, Alert, NativeModules, NativeEventEmitter } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, GLOWS } from '../../src/constants/theme';
import BackgroundAura from '../../src/components/BackgroundAura';
import { riskColor, riskEmoji, riskLabel, scanContent, dismissThreat, getThreats, getVeritasSummary, getVeritasSettings, saveVeritasSettings, registerVeritasTask, type ThreatRecord, type VeritasSettings, type VeritasSummary } from '../../src/services/veritasService';

const { width } = Dimensions.get('window');

// ── Trust score gauge ─────────────────────────────────────────────────────────
function TrustGauge({ score, level }: { score: number; level: ThreatRecord['riskLevel'] }) {
  const animVal = useRef(new Animated.Value(0)).current;
  const color = riskColor(level);

  useEffect(() => {
    Animated.timing(animVal, { toValue: score, duration: 800, useNativeDriver: false }).start();
  }, [score]);

  const barWidth = animVal.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={gauge.wrap}>
      <View style={gauge.track}>
        <Animated.View style={[gauge.fill, { width: barWidth, backgroundColor: color, shadowColor: color }]} />
      </View>
      <Text style={[gauge.label, { color }]}>{Math.round(score * 100)}%</Text>
    </View>
  );
}

const gauge = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 4, backgroundColor: COLORS.bg3, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 6, elevation: 8 },
  label: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 12, minWidth: 36, textAlign: 'right' },
});

// ── Threat card ───────────────────────────────────────────────────────────────
function ThreatCard({ record, onDismiss }: { record: ThreatRecord; onDismiss: () => void }) {
  const color = riskColor(record.riskLevel);
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(slideAnim, { toValue: 1, useNativeDriver: true, tension: 55, friction: 8 }).start();
  }, []);

  const time = new Date(record.detectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <Animated.View style={[
      card.container,
      { borderTopColor: color, opacity: slideAnim,
        transform: [{ translateY: slideAnim.interpolate({ inputRange: [0,1], outputRange: [20,0] }) }] },
      record.dismissed && card.dismissed,
    ]}>
      <View style={card.header}>
        <View style={[card.riskBadge, { backgroundColor: color + '15', borderColor: color + '50' }]}>
          <Text style={[card.riskText, { color }]}>{riskEmoji(record.riskLevel)} {riskLabel(record.riskLevel).toUpperCase()}</Text>
        </View>
        <Text style={card.time}>{time}</Text>
      </View>

      <Text style={card.content} numberOfLines={2}>"{record.content}"</Text>

      <View style={card.analysisBox}>
        <Text style={card.analysisLabel}>VERITAS VERDICT</Text>
        <Text style={card.verdictText}>{record.verdict}</Text>
      </View>

      <View style={card.footer}>
        <View style={card.sourcePill}>
          <Ionicons name="apps" size={10} color={COLORS.text3} />
          <Text style={card.sourceText}>{record.source}</Text>
        </View>
        <TouchableOpacity style={card.dismissBtn} onPress={onDismiss}>
          <Ionicons name="eye-off-outline" size={14} color={COLORS.text3} />
          <Text style={card.dismissText}>Dismiss</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const card = StyleSheet.create({
  container: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: 20, borderWidth: 1, borderColor: COLORS.borderGlass, borderTopWidth: 4, marginBottom: 16 },
  dismissed: { opacity: 0.4 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  riskBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  riskText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, letterSpacing: 0.5 },
  time: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3 },
  content: { fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text2, fontStyle: 'italic', marginBottom: 16 },
  analysisBox: { backgroundColor: COLORS.bg2, borderRadius: RADIUS.md, padding: 12, borderWidth: 1, borderColor: COLORS.borderGlass },
  analysisLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 9, color: COLORS.text3, letterSpacing: 1, marginBottom: 4 },
  verdictText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text1, lineHeight: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  sourcePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.bg0, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full },
  sourceText: { fontFamily: 'Inter_500Medium', fontSize: 10, color: COLORS.text3 },
  dismissBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dismissText: { fontFamily: 'Inter_500Medium', fontSize: 12, color: COLORS.text3 },
});

// ── Main screen ───────────────────────────────────────────────────────────────
export default function VeritasScreen() {
  const [threats, setThreats]       = useState<ThreatRecord[]>([]);
  const [summary, setSummary]       = useState<VeritasSummary | null>(null);
  const [settings, setSettings]     = useState<VeritasSettings | null>(null);
  const [input, setInput]           = useState('');
  const [scanning, setScanning]     = useState(false);
  const [liveResult, setLiveResult] = useState<ThreatRecord | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab]   = useState<'scan' | 'feed'>('scan');
  const [scanningApp, setScanningApp] = useState<string | null>(null);

  const shieldScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadData();
    registerVeritasTask();
    Animated.loop(
      Animated.sequence([
        Animated.timing(shieldScale, { toValue: 1.15, duration: 2000, useNativeDriver: true }),
        Animated.timing(shieldScale, { toValue: 1.0,  duration: 2000, useNativeDriver: true }),
      ])
    ).start();

    const { DeviceEventManagerModule } = NativeModules;
    if (DeviceEventManagerModule) {
      const em = new NativeEventEmitter(DeviceEventManagerModule);
      const sub = em.addListener('onScreenContentUpdate', (evt) => {
        setScanningApp(evt.appPackage);
        setTimeout(() => setScanningApp(null), 3500);
      });
      return () => sub.remove();
    }
  }, []);

  const loadData = async () => {
    const [t, s, sets] = await Promise.all([getThreats(), getVeritasSummary(), getVeritasSettings()]);
    setThreats(t.filter(r => !r.dismissed));
    setSummary(s);
    setSettings(sets);
  };

  const handleScan = async (text = input, source = 'Manual') => {
    if (text.trim().length < 5) { Alert.alert('Insight', 'Please paste content to analyze.'); return; }
    setScanning(true);
    setLiveResult(null);
    const record = await scanContent(text.trim(), source);
    if (record) {
      setLiveResult(record);
      if (record.riskLevel !== 'green') setThreats(prev => [record, ...prev]);
      setSummary(await getVeritasSummary());
    }
    setInput('');
    setScanning(false);
  };

  const handleDismiss = async (id: string) => {
    await dismissThreat(id);
    setThreats(prev => prev.filter(t => t.id !== id));
  };

  const shieldColor = summary && summary.redCount > 0 ? COLORS.sentience
    : summary && summary.yellowCount > 0 ? COLORS.warning : COLORS.veritas;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />
      <BackgroundAura color={shieldColor} />
      
      {/* Cyber Grid Pattern */}
      <View style={styles.gridOverlay} pointerEvents="none" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerSub, { color: shieldColor }]}>TRUTH SHIELD</Text>
            <Text style={styles.headerTitle}>Veritas</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {settings && (
               <Switch value={settings.enabled}
                 onValueChange={async (v) => {
                   const newSettings = { ...settings, enabled: v };
                   setSettings(newSettings);
                   await saveVeritasSettings(newSettings);
                 }}
                 trackColor={{ false: COLORS.bg3, true: shieldColor + '88' }}
                 thumbColor={settings.enabled ? shieldColor : COLORS.text3} />
            )}
            <TouchableOpacity style={styles.settingsBtn} onPress={() => setShowSettings(!showSettings)}>
              <Ionicons name="options-outline" size={20} color={COLORS.text1} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Shield Hub */}
        <View style={[styles.shieldHero, { borderColor: shieldColor + '44' }]}>
           <Animated.View style={[styles.shieldVisual, { transform: [{ scale: shieldScale }] }]}>
              <View style={[styles.shieldRing, { borderColor: shieldColor + '60' }]} />
              <View style={[styles.shieldCore, { backgroundColor: shieldColor }]}>
                 <Ionicons name="shield-checkmark" size={32} color="#fff" />
              </View>
           </Animated.View>
           
           <View style={{ flex: 1 }}>
              <Text style={styles.heroStatus}>SHIELD ACTIVE</Text>
              <Text style={[styles.heroMsg, { color: shieldColor }]}>
                 {summary?.redCount ? `${summary.redCount} Threats Detected` : 'Environment Secured'}
              </Text>
              <View style={styles.statsRow}>
                 <Text style={styles.statText}>{summary?.totalScanned ?? 0} Scanned</Text>
                 <View style={styles.statDot} />
                 <Text style={styles.statText}>{summary?.greenCount ?? 0} Safe</Text>
              </View>
           </View>
        </View>

        {/* Scanning Indicator (Android Only) */}
        {scanningApp && (
          <View style={styles.scanningBar}>
            <ActivityIndicator size="small" color={COLORS.veritas} />
            <Text style={styles.scanningText}>Scanning {scanningApp}...</Text>
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          {(['scan', 'feed'] as const).map(t => (
            <TouchableOpacity key={t} style={[styles.tab, activeTab === t && styles.tabActive]} onPress={() => setActiveTab(t)}>
              <Text style={[styles.tabLabel, activeTab === t && styles.tabLabelActive]}>
                {t === 'scan' ? 'Manual Scan' : 'Threat Feed'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        {activeTab === 'scan' ? (
          <View style={styles.glassCard}>
            <Text style={styles.cardTitle}>Intelligence Scanner</Text>
            <Text style={styles.cardSub}>Analyze news headlines, WhatsApp forwards, or posts.</Text>
            
            <TextInput
              style={styles.textArea}
              value={input}
              onChangeText={setInput}
              placeholder="Paste content to analyze..."
              placeholderTextColor={COLORS.text3}
              multiline numberOfLines={4}
            />

            <TouchableOpacity style={[styles.scanBtn, scanning && { opacity: 0.6 }]} onPress={() => handleScan()} disabled={scanning}>
              {scanning ? <ActivityIndicator color="#fff" /> : <Text style={styles.scanBtnText}>Scan for Misinformation</Text>}
            </TouchableOpacity>

            {liveResult && (
              <View style={[styles.liveResult, { borderColor: riskColor(liveResult.riskLevel) + '55' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Text style={{ fontSize: 18 }}>{riskEmoji(liveResult.riskLevel)}</Text>
                  <Text style={[styles.resultTitle, { color: riskColor(liveResult.riskLevel) }]}>{riskLabel(liveResult.riskLevel).toUpperCase()}</Text>
                </View>
                <TrustGauge score={liveResult.trustScore} level={liveResult.riskLevel} />
                <Text style={styles.resultVerdict}>{liveResult.verdict}</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={{ gap: 4 }}>
            {threats.length === 0 ? (
               <View style={styles.emptyFeed}>
                  <Ionicons name="shield-outline" size={48} color={COLORS.text3} />
                  <Text style={styles.emptyTitle}>Your feed is clear</Text>
                  <Text style={styles.emptySub}>Suspicious activity detected in other apps will appear here.</Text>
               </View>
            ) : (
               threats.map(t => <ThreatCard key={t.id} record={t} onDismiss={() => handleDismiss(t.id)} />)
            )}
          </View>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg, paddingTop: 64, paddingBottom: 40, gap: SPACING.md },
  gridOverlay: { ...StyleSheet.absoluteFillObject, opacity: 0.03, backgroundColor: 'transparent', borderWidth: 0, borderColor: COLORS.veritas, borderStyle: 'solid' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  headerSub: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, letterSpacing: 2 },
  headerTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 32, color: COLORS.text1 },
  settingsBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.borderGlass },

  shieldHero: { flexDirection: 'row', alignItems: 'center', gap: 24, backgroundColor: COLORS.bg1, padding: 24, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.borderGlass },
  shieldVisual: { width: 70, height: 70, alignItems: 'center', justifyContent: 'center' },
  shieldRing: { position: 'absolute', width: 74, height: 74, borderRadius: 37, borderWidth: 2 },
  shieldCore: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 12 },
  
  heroStatus: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 10, color: COLORS.text3, letterSpacing: 1 },
  heroMsg: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, marginTop: 2 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  statText: { fontFamily: 'Inter_500Medium', fontSize: 12, color: COLORS.text3 },
  statDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: COLORS.text3 },

  scanningBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.bg2, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.veritas + '44' },
  scanningText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 12, color: COLORS.veritas },

  tabsContainer: { flexDirection: 'row', backgroundColor: COLORS.bg1, padding: 4, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.borderGlass },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabActive: { backgroundColor: COLORS.bg2 },
  tabLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: COLORS.text3 },
  tabLabelActive: { color: COLORS.text1 },

  glassCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: 20, borderWidth: 1, borderColor: COLORS.borderGlass },
  cardTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: COLORS.text1 },
  cardSub: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 4, marginBottom: 20 },
  
  textArea: { backgroundColor: COLORS.bg2, borderRadius: RADIUS.md, padding: 16, fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text1, borderWidth: 1, borderColor: COLORS.borderGlass, minHeight: 100, textAlignVertical: 'top', marginBottom: 20 },
  scanBtn: { backgroundColor: COLORS.veritas, borderRadius: RADIUS.md, paddingVertical: 16, alignItems: 'center' },
  scanBtnText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 15, color: '#fff' },

  liveResult: { marginTop: 20, padding: 16, borderRadius: RADIUS.md, backgroundColor: COLORS.bg2, borderWidth: 1 },
  resultTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13, letterSpacing: 1 },
  resultVerdict: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2, marginTop: 12, lineHeight: 20 },

  emptyFeed: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: COLORS.text1 },
  emptySub: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3, textAlign: 'center', paddingHorizontal: 40, lineHeight: 20 },
});
