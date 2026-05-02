// app/sync.tsx — Phase 19: Cloud Sync screen

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Alert, ScrollView, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  backupToCloud, restoreFromCloud, getSyncMeta,
  formatBytes, type SyncMeta,
} from '../src/services/cloudSync';
import { useNetwork } from '../src/hooks/useNetwork';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';
import { format, parseISO } from 'date-fns';

type SyncStatus = 'idle' | 'backing_up' | 'restoring' | 'success' | 'error';

function formatDate(iso: string): string {
  if (!iso) return 'Never';
  try { return format(parseISO(iso), 'MMM d, yyyy · h:mm a'); }
  catch { return '—'; }
}

export default function SyncScreen() {
  const router = useRouter();
  const { online } = useNetwork();
  const [meta, setMeta]       = useState<SyncMeta | null>(null);
  const [status, setStatus]   = useState<SyncStatus>('idle');
  const [message, setMessage] = useState('');
  const spinAnim = useRef(new Animated.Value(0)).current;
  const spinRef  = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => { getSyncMeta().then(setMeta); }, []);

  useEffect(() => {
    if (status === 'backing_up' || status === 'restoring') {
      spinRef.current = Animated.loop(
        Animated.timing(spinAnim, { toValue: 1, duration: 1200, useNativeDriver: true })
      );
      spinRef.current.start();
    } else {
      spinRef.current?.stop();
      spinAnim.setValue(0);
    }
  }, [status]);

  const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const handleBackup = async () => {
    if (!online) { Alert.alert('No internet', 'Connect to the internet to back up.'); return; }
    Alert.alert('Back up to Google Drive?',
      'This will upload all your mood records, threat history, chat sessions, and settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Back up', onPress: async () => {
          setStatus('backing_up');
          const result = await backupToCloud();
          setStatus(result.success ? 'success' : 'error');
          setMessage(result.message);
          if (result.success) setMeta(await getSyncMeta());
          setTimeout(() => setStatus('idle'), 3000);
        }},
      ]
    );
  };

  const handleRestore = async () => {
    if (!online) { Alert.alert('No internet', 'Connect to the internet to restore.'); return; }
    Alert.alert('Restore from Google Drive?',
      '⚠️ This will overwrite all current data on this device with your backed-up data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', style: 'destructive', onPress: async () => {
          setStatus('restoring');
          const result = await restoreFromCloud();
          setStatus(result.success ? 'success' : 'error');
          setMessage(result.message);
          if (result.success) setMeta(await getSyncMeta());
          setTimeout(() => setStatus('idle'), 4000);
        }},
      ]
    );
  };

  const isWorking = status === 'backing_up' || status === 'restoring';

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
        </TouchableOpacity>
        <Text style={styles.title}>Cloud Sync</Text>
        {!online && (
          <View style={styles.offlinePill}>
            <Ionicons name="cloud-offline-outline" size={12} color={COLORS.text3} />
            <Text style={styles.offlineText}>Offline</Text>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: SPACING.md, paddingBottom: 40 }}>

        {/* Cloud icon */}
        <View style={styles.cloudHero}>
          <Animated.View style={{ transform: [{ rotate: isWorking ? spin : '0deg' }] }}>
            <View style={[styles.cloudOrb, { borderColor: online ? COLORS.anant + '55' : COLORS.border }]}>
              <Ionicons
                name={isWorking ? 'sync' : online ? 'cloud' : 'cloud-offline'}
                size={36}
                color={online ? COLORS.anant : COLORS.text3}
              />
            </View>
          </Animated.View>
          <Text style={styles.heroTitle}>Google Drive Backup</Text>
          <Text style={styles.heroSub}>
            All data is backed up to your personal Google Drive.{'\n'}
            No HumanityAI servers ever see your data.
          </Text>
        </View>

        {/* Status message */}
        {status !== 'idle' && (
          <View style={[styles.statusBox, {
            backgroundColor: status === 'success' ? COLORS.setu + '15'
              : status === 'error' ? COLORS.sentience + '15' : COLORS.anant + '15',
            borderColor: status === 'success' ? COLORS.setu + '44'
              : status === 'error' ? COLORS.sentience + '44' : COLORS.anant + '44',
          }]}>
            {isWorking
              ? <ActivityIndicator size="small" color={COLORS.anant} />
              : <Ionicons
                  name={status === 'success' ? 'checkmark-circle' : 'close-circle'}
                  size={16}
                  color={status === 'success' ? COLORS.setu : COLORS.sentience}
                />
            }
            <Text style={[styles.statusText, {
              color: status === 'success' ? COLORS.setu : status === 'error' ? COLORS.sentience : COLORS.anant
            }]}>
              {isWorking
                ? (status === 'backing_up' ? 'Backing up to Google Drive...' : 'Restoring from Google Drive...')
                : message
              }
            </Text>
          </View>
        )}

        {/* Last sync info */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name="cloud-upload-outline" size={16} color={COLORS.anant} />
            <View>
              <Text style={styles.infoLabel}>Last backup</Text>
              <Text style={styles.infoValue}>{formatDate(meta?.lastBackupAt ?? '')}</Text>
            </View>
          </View>
          <View style={[styles.infoRow, { borderTopWidth: 1, borderTopColor: COLORS.border }]}>
            <Ionicons name="cloud-download-outline" size={16} color={COLORS.setu} />
            <View>
              <Text style={styles.infoLabel}>Last restore</Text>
              <Text style={styles.infoValue}>{formatDate(meta?.lastRestoreAt ?? '')}</Text>
            </View>
          </View>
          {meta?.backupSizeBytes ? (
            <View style={[styles.infoRow, { borderTopWidth: 1, borderTopColor: COLORS.border }]}>
              <Ionicons name="document-outline" size={16} color={COLORS.text2} />
              <View>
                <Text style={styles.infoLabel}>Backup size</Text>
                <Text style={styles.infoValue}>{formatBytes(meta.backupSizeBytes)}</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* What's backed up */}
        <View style={styles.infoCard}>
          <Text style={styles.infoCardTitle}>What's included</Text>
          {[
            { icon: 'heart'  as const, label: 'Mood history & settings',    color: COLORS.sentience },
            { icon: 'shield' as const, label: 'Threat records & settings',  color: COLORS.veritas   },
            { icon: 'mic'    as const, label: 'Command history & settings', color: COLORS.setu      },
            { icon: 'bulb'   as const, label: 'Chat sessions & progress',   color: COLORS.anant     },
            { icon: 'settings-outline' as const, label: 'App preferences (theme, language)', color: COLORS.text2 },
          ].map((item, i) => (
            <View key={i} style={[styles.includeRow, i > 0 && { borderTopWidth: 1, borderTopColor: COLORS.border }]}>
              <View style={[styles.includeIcon, { backgroundColor: item.color + '20' }]}>
                <Ionicons name={item.icon} size={13} color={item.color} />
              </View>
              <Text style={styles.includeLabel}>{item.label}</Text>
              <Ionicons name="checkmark" size={13} color={COLORS.setu} />
            </View>
          ))}
        </View>

        {/* Action buttons */}
        <TouchableOpacity
          style={[styles.primaryBtn, (!online || isWorking) && { opacity: 0.5 }]}
          onPress={handleBackup}
          disabled={!online || isWorking}
          activeOpacity={0.85}
        >
          <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
          <Text style={styles.primaryBtnText}>Back up now</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.secondaryBtn, (!online || isWorking) && { opacity: 0.5 }]}
          onPress={handleRestore}
          disabled={!online || isWorking}
          activeOpacity={0.85}
        >
          <Ionicons name="cloud-download-outline" size={18} color={COLORS.sentience} />
          <Text style={styles.secondaryBtnText}>Restore from Drive</Text>
        </TouchableOpacity>

        <View style={styles.noteBox}>
          <Ionicons name="lock-closed-outline" size={13} color={COLORS.text3} />
          <Text style={styles.noteText}>
            Data is stored in your personal Google Drive under "HumanityAI_Backup.json".
            Only you can access it. HumanityAI has no server-side storage.
          </Text>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SPACING.lg, paddingTop: 56, paddingBottom: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: COLORS.text1, flex: 1 },
  offlinePill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.bg2, borderRadius: RADIUS.full, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: COLORS.border },
  offlineText: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3 },
  cloudHero: { alignItems: 'center', paddingVertical: SPACING.lg, gap: 10 },
  cloudOrb: { width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.anant + '15', borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: COLORS.text1 },
  heroSub: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2, textAlign: 'center', lineHeight: 20 },
  statusBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1 },
  statusText: { fontFamily: 'Inter_400Regular', fontSize: 13, flex: 1, lineHeight: 19 },
  infoCard: { backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
  infoCardTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 13, color: COLORS.text1, padding: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: SPACING.md },
  infoLabel: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3 },
  infoValue: { fontFamily: 'Inter_500Medium', fontSize: 13, color: COLORS.text1, marginTop: 1 },
  includeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: SPACING.md, paddingVertical: 10 },
  includeIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  includeLabel: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text1, flex: 1 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.anant, borderRadius: RADIUS.md, paddingVertical: 14 },
  primaryBtnText: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 15, color: '#fff' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.sentience + '12', borderRadius: RADIUS.md, paddingVertical: 14, borderWidth: 1, borderColor: COLORS.sentience + '44' },
  secondaryBtnText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 15, color: COLORS.sentience },
  noteBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: COLORS.bg1, borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  noteText: { fontFamily: 'Inter_400Regular', fontSize: 11, color: COLORS.text3, flex: 1, lineHeight: 17 },
});
