// app/analytics.tsx — Phase 18: Analytics Dashboard

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Animated, Dimensions, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  buildWeeklyReport, wellbeingLabel, wellbeingColor,
  type WeeklyReport, type DailyMoodPoint,
} from '../src/services/analyticsService';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

const { width } = Dimensions.get('window');
const CHART_W   = width - SPACING.lg * 2 - SPACING.md * 2;
const BAR_W     = (CHART_W - 6 * 4) / 7;    // 7 days, 4px gaps

// ── Mini bar chart ─────────────────────────────────────────────────────────────
function BarChart({ data, maxVal, color, height = 60 }: {
  data: number[];
  maxVal: number;
  color: string;
  height?: number;
}) {
  const anims = useRef(data.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.stagger(60, anims.map((a, i) =>
      Animated.spring(a, {
        toValue: maxVal > 0 ? data[i] / maxVal : 0,
        useNativeDriver: true,
        tension: 60,
        friction: 8,
      })
    )).start();
  }, [data.join(',')]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 4 }}>
      {data.map((val, i) => (
        <View key={i} style={{ flex: 1, height, justifyContent: 'flex-end', alignItems: 'center' }}>
          <Animated.View style={{
            width: '80%',
            height,
            borderRadius: 3,
            backgroundColor: color + (val === 0 ? '22' : '99'),
            borderWidth: val > 0 ? 1 : 0,
            borderColor: color,
            transform: [{
              scaleY: anims[i],
            }],
            transformOrigin: 'bottom',
          }} />
        </View>
      ))}
    </View>
  );
}

// ── Day labels row ────────────────────────────────────────────────────────────
function DayLabels({ labels }: { labels: string[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
      {labels.map((l, i) => (
        <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, color: COLORS.text3 }}>
          {l}
        </Text>
      ))}
    </View>
  );
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ value, label, sub, color, icon }: {
  value: string; label: string; sub?: string;
  color: string; icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={[styles.statCard, { borderColor: color + '33' }]}>
      <View style={[styles.statIcon, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {sub && <Text style={styles.statSub}>{sub}</Text>}
    </View>
  );
}

// ── Section card ──────────────────────────────────────────────────────────────
function SectionCard({ title, accentColor, children }: {
  title: string; accentColor: string; children: React.ReactNode;
}) {
  return (
    <View style={[styles.sectionCard, { borderTopColor: accentColor }]}>
      <Text style={[styles.sectionTitle, { color: accentColor }]}>{title}</Text>
      {children}
    </View>
  );
}

// ── Well-being dial ────────────────────────────────────────────────────────────
function WellbeingDial({ score }: { score: number }) {
  const anim   = useRef(new Animated.Value(0)).current;
  const color  = wellbeingColor(score);
  const label  = wellbeingLabel(score);

  useEffect(() => {
    Animated.spring(anim, { toValue: score / 100, useNativeDriver: false, tension: 40, friction: 10 }).start();
  }, [score]);

  return (
    <View style={styles.dialWrap}>
      <View style={[styles.dialOuter, { borderColor: color + '33' }]}>
        <View style={[styles.dialInner, { backgroundColor: color + '15' }]}>
          <Text style={[styles.dialScore, { color }]}>{score}</Text>
          <Text style={styles.dialSlash}>/100</Text>
        </View>
      </View>
      <Text style={[styles.dialLabel, { color }]}>{label}</Text>
    </View>
  );
}

// ── Trend badge ────────────────────────────────────────────────────────────────
function TrendBadge({ trend }: { trend: 'up' | 'down' | 'stable' }) {
  const cfg = trend === 'up'
    ? { icon: 'trending-up'   as const, color: COLORS.setu,      label: 'Improving' }
    : trend === 'down'
    ? { icon: 'trending-down' as const, color: COLORS.sentience, label: 'Declining' }
    : { icon: 'remove'        as const, color: COLORS.text2,     label: 'Stable'    };
  return (
    <View style={[styles.trendBadge, { backgroundColor: cfg.color + '18', borderColor: cfg.color + '44' }]}>
      <Ionicons name={cfg.icon} size={13} color={cfg.color} />
      <Text style={[styles.trendLabel, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function AnalyticsScreen() {
  const router  = useRouter();
  const [report, setReport]     = useState<WeeklyReport | null>(null);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    buildWeeklyReport().then(r => { setReport(r); setLoading(false); });
  }, []);

  if (loading || !report) {
    return (
      <View style={styles.loader}>
        <StatusBar style="light" />
        <ActivityIndicator color={COLORS.anant} size="large" />
        <Text style={styles.loaderText}>Building your report...</Text>
      </View>
    );
  }

  const dayLabels = report.moodPoints.map(p => p.date);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Weekly Report</Text>
            <Text style={styles.subtitle}>{report.weekLabel}</Text>
          </View>
          <TrendBadge trend={report.wellbeingTrend} />
        </View>

        {/* Well-being score */}
        <View style={styles.wellbeingCard}>
          <WellbeingDial score={report.overallWellbeingScore} />
          <View style={styles.wellbeingRight}>
            <Text style={styles.wellbeingTitle}>Overall well-being</Text>
            <Text style={styles.wellbeingDesc}>
              Composite score based on mood stability, threat exposure, learning activity, and Anant streaks.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              {[
                { v: `${(report.avgWeeklyDistress * 100).toFixed(0)}%`, l: 'Avg distress', c: COLORS.sentience },
                { v: String(report.totalThreats),                        l: 'Threats',      c: COLORS.veritas   },
                { v: String(report.totalHints),                          l: 'Hints',        c: COLORS.anant     },
                { v: `${report.streakDays}🔥`,                          l: 'Streak',       c: COLORS.anant     },
              ].map(item => (
                <View key={item.l} style={styles.microStat}>
                  <Text style={[styles.microVal, { color: item.c }]}>{item.v}</Text>
                  <Text style={styles.microLabel}>{item.l}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Holistic Insight Card */}
        <View style={styles.insightCard}>
          <View style={styles.insightHeader}>
            <Ionicons name="sparkles" size={18} color={COLORS.setu} />
            <Text style={styles.insightTitle}>Holistic Well-being Insight</Text>
          </View>
          <Text style={styles.insightText}>
            {report.latestHolisticInsight}
          </Text>
          <View style={styles.insightFooter}>
            <Text style={styles.insightSource}>Analysis based on Searches, Messages & Media</Text>
          </View>
        </View>

        {/* ── Sentience section ──────────────────────────────────────────── */}
        <SectionCard title="💙 Sentience — Mood" accentColor={COLORS.sentience}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: SPACING.md }}>
            <StatCard value={String(report.totalMoodRecords)} label="Records"
              color={COLORS.sentience} icon="heart" />
            <StatCard value={report.topEmotion} label="Top emotion"
              color={COLORS.sentience} icon="happy-outline" />
            <StatCard value={String(report.interventionCount)} label="Alerts"
              color={COLORS.sentience} icon="notifications-outline" />
          </View>
          <Text style={styles.chartLabel}>Distress level — last 7 days</Text>
          <BarChart
            data={report.moodPoints.map(p => p.avgDistress)}
            maxVal={1}
            color={COLORS.sentience}
            height={72}
          />
          <DayLabels labels={dayLabels} />
        </SectionCard>

        {/* ── Veritas section ────────────────────────────────────────────── */}
        <SectionCard title="🛡️ Veritas — Trust Shield" accentColor={COLORS.veritas}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: SPACING.md }}>
            <StatCard value={String(report.redThreats)}    label="High risk"  color={COLORS.sentience} icon="alert-circle" />
            <StatCard value={String(report.yellowThreats)} label="Warnings"   color={COLORS.veritas}   icon="warning" />
            <StatCard value={report.topThreatSource}       label="Top source" color={COLORS.veritas}   icon="logo-instagram" />
          </View>
          <Text style={styles.chartLabel}>Threats detected — last 7 days</Text>
          <BarChart
            data={report.threatPoints.map(p => p.red + p.yellow)}
            maxVal={Math.max(1, ...report.threatPoints.map(p => p.red + p.yellow))}
            color={COLORS.veritas}
            height={72}
          />
          <DayLabels labels={dayLabels} />
        </SectionCard>

        {/* ── Setu section ───────────────────────────────────────────────── */}
        <SectionCard title="🎙️ Setu — Voice Commands" accentColor={COLORS.setu}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: SPACING.md }}>
            <StatCard value={String(report.totalCommands)}
              label="Commands" color={COLORS.setu} icon="mic" />
            <StatCard value={`${(report.successRate * 100).toFixed(0)}%`}
              label="Success rate" color={COLORS.setu} icon="checkmark-circle" />
            <StatCard value={report.topAction === '—' ? '—' : report.topAction}
              label="Top action" color={COLORS.setu} icon="star-outline" />
          </View>
          <Text style={styles.chartLabel}>Commands — last 7 days</Text>
          <BarChart
            data={report.commandPoints.map(p => p.count)}
            maxVal={Math.max(1, ...report.commandPoints.map(p => p.count))}
            color={COLORS.setu}
            height={72}
          />
          <DayLabels labels={dayLabels} />
        </SectionCard>

        {/* ── Anant section ──────────────────────────────────────────────── */}
        <SectionCard title="🧠 Anant — Learning" accentColor={COLORS.anant}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: SPACING.md }}>
            <StatCard value={String(report.totalHints)}     label="Hints"    color={COLORS.anant} icon="bulb" />
            <StatCard value={String(report.problemsSolved)} label="Solved"   color={COLORS.anant} icon="trophy" />
            <StatCard value={report.topDomain === '—' ? '—' : report.topDomain}
              label="Top domain" color={COLORS.anant} icon="book-outline" />
          </View>
          <Text style={styles.chartLabel}>Hints received — last 7 days</Text>
          <BarChart
            data={report.anantPoints.map(p => p.hints)}
            maxVal={Math.max(1, ...report.anantPoints.map(p => p.hints))}
            color={COLORS.anant}
            height={72}
          />
          <DayLabels labels={dayLabels} />
        </SectionCard>

        {/* Empty state hint */}
        {report.totalMoodRecords === 0 && report.totalThreats === 0 && report.totalCommands === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons name="bar-chart-outline" size={36} color={COLORS.text3} />
            <Text style={styles.emptyTitle}>No data yet this week</Text>
            <Text style={styles.emptyBody}>
              Use Sentience, Veritas, Setu, and Anant throughout the week — your activity will appear here as graphs.
            </Text>
          </View>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: SPACING.lg, paddingTop: 56, paddingBottom: 48, gap: SPACING.md },
  loader: { flex: 1, backgroundColor: COLORS.bg0, alignItems: 'center', justifyContent: 'center', gap: 16 },
  loaderText: { fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text2 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: SPACING.sm },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 22, color: COLORS.text1 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3, marginTop: 1 },

  trendBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.full, borderWidth: 1 },
  trendLabel: { fontFamily: 'Inter_500Medium', fontSize: 11 },

  wellbeingCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  dialWrap: { alignItems: 'center', gap: 6 },
  dialOuter: { width: 90, height: 90, borderRadius: 45, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dialInner: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  dialScore: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 26, lineHeight: 28 },
  dialSlash: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3 },
  dialLabel: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  wellbeingRight: { flex: 1 },
  wellbeingTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 14, color: COLORS.text1 },
  wellbeingDesc: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text2, lineHeight: 16, marginTop: 3 },
  microStat: { alignItems: 'center', backgroundColor: COLORS.bg2, borderRadius: RADIUS.sm, paddingHorizontal: 8, paddingVertical: 4 },
  microVal: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 13 },
  microLabel: { fontFamily: 'Inter_400Regular', fontSize: 9, color: COLORS.text3 },
  
  insightCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.setu + '44', gap: 10 },
  insightHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  insightTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 13, color: COLORS.text1 },
  insightText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2, lineHeight: 20, fontStyle: 'italic' },
  insightFooter: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 8 },
  insightSource: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3 },

  sectionCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, borderTopWidth: 3, gap: 4 },
  sectionTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 14, marginBottom: 8 },

  statCard: { flex: 1, backgroundColor: COLORS.bg2, borderRadius: RADIUS.md, padding: SPACING.sm, alignItems: 'center', borderWidth: 1, gap: 3 },
  statIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  statValue: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16 },
  statLabel: { fontFamily: 'Inter_400Regular', fontSize: 9, color: COLORS.text3, textAlign: 'center' },
  statSub: { fontFamily: 'Inter_400Regular', fontSize: 9, color: COLORS.text3 },

  chartLabel: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3, marginBottom: 6, marginTop: 4 },

  emptyCard: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 17, color: COLORS.text2 },
  emptyBody: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3, textAlign: 'center', lineHeight: 20, paddingHorizontal: 24 },
});
