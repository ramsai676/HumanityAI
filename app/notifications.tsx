// app/notifications.tsx — Phase 12: Notification Center
// Accessible from the home screen bell icon.

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Animated, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  getAlerts, markRead, markAllRead, dismissAlert, clearAllAlerts,
  alertMeta, severityColor,
  type AppAlert, type AlertSource,
} from '../src/services/notificationCenter';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

type Filter = 'all' | AlertSource;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all',       label: 'All'       },
  { key: 'sentience', label: 'Sentience' },
  { key: 'veritas',   label: 'Veritas'   },
  { key: 'setu',      label: 'Setu'      },
  { key: 'system',    label: 'System'    },
];

// ── Alert card ────────────────────────────────────────────────────────────────
function AlertCard({ alert, onRead, onDismiss }: {
  alert: AppAlert;
  onRead: () => void;
  onDismiss: () => void;
}) {
  const meta  = alertMeta(alert.source);
  const sev   = severityColor(alert.severity);
  const anim  = useRef(new Animated.Value(1)).current;

  const time  = new Date(alert.receivedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const date  = new Date(alert.receivedAt).toLocaleDateString([], { month: 'short', day: 'numeric' });

  const handleDismiss = () => {
    Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: true }).start(onDismiss);
  };

  return (
    <Animated.View style={[
      styles.card,
      { borderLeftColor: sev, opacity: anim },
      alert.read && styles.cardRead,
    ]}>
      <TouchableOpacity onPress={onRead} activeOpacity={0.85}>
        <View style={styles.cardHeader}>
          <View style={[styles.sourceIcon, { backgroundColor: meta.color + '20' }]}>
            <Ionicons name={meta.icon as any} size={14} color={meta.color} />
          </View>
          <Text style={[styles.sourceLabel, { color: meta.color }]}>{meta.label}</Text>
          {!alert.read && <View style={[styles.unreadDot, { backgroundColor: sev }]} />}
          <Text style={styles.timeText}>{date} · {time}</Text>
          <TouchableOpacity onPress={handleDismiss} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Ionicons name="close" size={14} color={COLORS.text3} />
          </TouchableOpacity>
        </View>
        <Text style={[styles.cardTitle, alert.read && { color: COLORS.text2 }]}>{alert.title}</Text>
        <Text style={styles.cardBody} numberOfLines={3}>{alert.body}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function NotificationsScreen() {
  const router = useRouter();
  const [alerts, setAlerts]   = useState<AppAlert[]>([]);
  const [filter, setFilter]   = useState<Filter>('all');
  const [unread, setUnread]   = useState(0);

  useEffect(() => { loadAlerts(); }, []);

  const loadAlerts = async () => {
    const all = await getAlerts();
    const active = all.filter(a => !a.dismissed);
    setAlerts(active);
    setUnread(active.filter(a => !a.read).length);
  };

  const handleRead = async (id: string) => {
    await markRead(id);
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, read: true } : a));
    setUnread(c => Math.max(0, c - 1));
  };

  const handleDismiss = async (id: string) => {
    await dismissAlert(id);
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const handleMarkAllRead = async () => {
    await markAllRead();
    setAlerts(prev => prev.map(a => ({ ...a, read: true })));
    setUnread(0);
  };

  const handleClearAll = () => Alert.alert('Clear all notifications?', '', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Clear', style: 'destructive', onPress: async () => {
      await clearAllAlerts(); setAlerts([]); setUnread(0);
    }},
  ]);

  const visible = filter === 'all'
    ? alerts
    : alerts.filter(a => a.source === filter);

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unread > 0 && (
            <Text style={styles.headerSub}>{unread} unread</Text>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {unread > 0 && (
            <TouchableOpacity style={styles.actionBtn} onPress={handleMarkAllRead}>
              <Text style={styles.actionBtnText}>Mark all read</Text>
            </TouchableOpacity>
          )}
          {alerts.length > 0 && (
            <TouchableOpacity style={styles.iconBtn} onPress={handleClearAll}>
              <Ionicons name="trash-outline" size={17} color={COLORS.sentience} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTERS.map(f => {
          const active = filter === f.key;
          const count  = f.key === 'all'
            ? alerts.length
            : alerts.filter(a => a.source === f.key).length;
          if (count === 0 && f.key !== 'all') return null;
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(f.key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {f.label}
              </Text>
              {count > 0 && (
                <View style={[styles.filterBadge, active && { backgroundColor: COLORS.anant }]}>
                  <Text style={[styles.filterBadgeText, active && { color: '#fff' }]}>{count}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* List */}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 40, gap: SPACING.sm, paddingTop: SPACING.sm }}
        showsVerticalScrollIndicator={false}
      >
        {visible.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="notifications-off-outline" size={44} color={COLORS.text3} />
            <Text style={styles.emptyTitle}>
              {filter === 'all' ? 'No notifications yet' : `No ${filter} alerts`}
            </Text>
            <Text style={styles.emptyBody}>
              Sentience and Veritas will send alerts here when they detect something worth your attention.
            </Text>
          </View>
        ) : (
          visible.map(a => (
            <AlertCard
              key={a.id}
              alert={a}
              onRead={() => handleRead(a.id)}
              onDismiss={() => handleDismiss(a.id)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: SPACING.lg, paddingTop: 56, paddingBottom: SPACING.md,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  headerTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: COLORS.text1 },
  headerSub: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3, marginTop: 1 },
  actionBtn: { backgroundColor: COLORS.anant + '20', borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: COLORS.anant + '44' },
  actionBtnText: { fontFamily: 'Inter_500Medium', fontSize: 11, color: COLORS.anant },
  iconBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },

  filterRow: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, gap: 8 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full, backgroundColor: COLORS.bg1, borderWidth: 1, borderColor: COLORS.border },
  filterChipActive: { backgroundColor: COLORS.anant + '20', borderColor: COLORS.anant + '55' },
  filterText: { fontFamily: 'Inter_500Medium', fontSize: 12, color: COLORS.text2 },
  filterTextActive: { color: COLORS.anant },
  filterBadge: { backgroundColor: COLORS.bg2, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 },
  filterBadgeText: { fontFamily: 'Inter_500Medium', fontSize: 9, color: COLORS.text3 },

  card: {
    backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, padding: SPACING.md,
    borderWidth: 1, borderColor: COLORS.border, borderLeftWidth: 3, gap: 6,
  },
  cardRead: { opacity: 0.6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 2 },
  sourceIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sourceLabel: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  unreadDot: { width: 6, height: 6, borderRadius: 3 },
  timeText: { fontFamily: 'Inter_400Regular', fontSize: 10, color: COLORS.text3, marginLeft: 'auto', marginRight: 4 },
  cardTitle: { fontFamily: 'Inter_500Medium', fontSize: 14, color: COLORS.text1, lineHeight: 19 },
  cardBody: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text2, lineHeight: 18 },

  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 18, color: COLORS.text2 },
  emptyBody: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3, textAlign: 'center', lineHeight: 20, paddingHorizontal: 24 },
});
