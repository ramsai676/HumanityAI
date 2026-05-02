// src/services/veritasService.ts
// Veritas — background misinformation & clickbait scanner.

import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { analyzeContent, type VeritasResult } from './gemini';

export const VERITAS_TASK = 'VERITAS_BACKGROUND_SCAN';

const THREATS_KEY  = 'veritas_threats';
const SCANNED_KEY  = 'veritas_scanned_hashes';
const SETTINGS_KEY = 'veritas_settings';
const MAX_THREATS  = 100;
const MAX_HASHES   = 500; // dedup cache

// ─── Types ────────────────────────────────────────────────────────────────────
export interface ThreatRecord {
  id: string;
  content: string;         // original headline/post snippet
  source: string;          // 'Instagram' | 'WhatsApp' | 'Facebook' | 'Manual' | etc.
  trustScore: number;
  riskLevel: 'green' | 'yellow' | 'red';
  flags: string[];
  verdict: string;
  detectedAt: string;      // ISO
  dismissed: boolean;
}

export interface VeritasSettings {
  enabled: boolean;
  scanInstagram: boolean;
  scanWhatsApp: boolean;
  scanFacebook: boolean;
  warnOnYellow: boolean;   // notify on yellow too, or only red
  autoScan: boolean;       // feed manual text into scanner automatically
  realTimeScan: boolean;   // analyze on-screen content
}

export const DEFAULT_VERITAS_SETTINGS: VeritasSettings = {
  enabled: true,
  scanInstagram: true,
  scanWhatsApp: true,
  scanFacebook: true,
  warnOnYellow: false,
  autoScan: true,
  realTimeScan: true,
};

export interface VeritasSummary {
  totalScanned: number;
  totalThreats: number;
  redCount: number;
  yellowCount: number;
  greenCount: number;
  lastScanAt: string;
}

// ─── Simple hash for dedup ────────────────────────────────────────────────────
function quickHash(s: string): string {
  let h = 0;
  for (let i = 0; i < Math.min(s.length, 200); i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return h.toString(36);
}

// ─── Dedup cache ──────────────────────────────────────────────────────────────
async function isAlreadyScanned(text: string): Promise<boolean> {
  const raw = await AsyncStorage.getItem(SCANNED_KEY);
  const hashes: string[] = raw ? JSON.parse(raw) : [];
  return hashes.includes(quickHash(text));
}

async function markScanned(text: string): Promise<void> {
  const raw = await AsyncStorage.getItem(SCANNED_KEY);
  const hashes: string[] = raw ? JSON.parse(raw) : [];
  hashes.push(quickHash(text));
  await AsyncStorage.setItem(SCANNED_KEY, JSON.stringify(hashes.slice(-MAX_HASHES)));
}

// ─── Threat storage ───────────────────────────────────────────────────────────
export async function getThreats(includeGreen = false): Promise<ThreatRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(THREATS_KEY);
    const all: ThreatRecord[] = raw ? JSON.parse(raw) : [];
    const filtered = includeGreen ? all : all.filter(t => t.riskLevel !== 'green');
    return filtered.sort((a, b) => new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime());
  } catch { return []; }
}

async function saveThreats(threats: ThreatRecord[]): Promise<void> {
  await AsyncStorage.setItem(THREATS_KEY, JSON.stringify(threats.slice(0, MAX_THREATS)));
}

export async function dismissThreat(id: string): Promise<void> {
  const raw = await AsyncStorage.getItem(THREATS_KEY);
  const all: ThreatRecord[] = raw ? JSON.parse(raw) : [];
  const updated = all.map(t => t.id === id ? { ...t, dismissed: true } : t);
  await saveThreats(updated);
}

export async function clearAllThreats(): Promise<void> {
  await AsyncStorage.removeItem(THREATS_KEY);
  await AsyncStorage.removeItem(SCANNED_KEY);
}

// ─── Summary stats ────────────────────────────────────────────────────────────
export async function getVeritasSummary(): Promise<VeritasSummary> {
  const all = await getThreats(true);
  return {
    totalScanned: all.length,
    totalThreats: all.filter(t => t.riskLevel !== 'green').length,
    redCount:    all.filter(t => t.riskLevel === 'red').length,
    yellowCount: all.filter(t => t.riskLevel === 'yellow').length,
    greenCount:  all.filter(t => t.riskLevel === 'green').length,
    lastScanAt:  all[0]?.detectedAt ?? '',
  };
}

// ─── Settings ─────────────────────────────────────────────────────────────────
export async function getVeritasSettings(): Promise<VeritasSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_VERITAS_SETTINGS, ...JSON.parse(raw) } : DEFAULT_VERITAS_SETTINGS;
  } catch { return DEFAULT_VERITAS_SETTINGS; }
}

export async function saveVeritasSettings(s: VeritasSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

// ─── Notifications ────────────────────────────────────────────────────────────
async function fireThreatNotification(record: ThreatRecord): Promise<void> {
  const emoji = record.riskLevel === 'red' ? '🚨' : '⚠️';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${emoji} Veritas — ${record.riskLevel === 'red' ? 'Misinformation detected' : 'Suspicious content'}`,
      body: record.verdict,
      data: { threatId: record.id, screen: 'veritas' },
    },
    trigger: null,
  });
}

// ─── Core scan function ───────────────────────────────────────────────────────
export async function scanContent(
  content: string,
  source: string = 'Manual',
): Promise<ThreatRecord | null> {
  const settings = await getVeritasSettings();
  if (!settings.enabled) return null;
  if (content.trim().length < 10) return null;

  const alreadyDone = await isAlreadyScanned(content);
  if (alreadyDone) return null;

  await markScanned(content);

  try {
    const result: VeritasResult = await analyzeContent(content);

    const record: ThreatRecord = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      content: content.slice(0, 300),
      source,
      trustScore: result.trustScore,
      riskLevel: result.riskLevel,
      flags: result.flags,
      verdict: result.verdict,
      detectedAt: new Date().toISOString(),
      dismissed: false,
    };

    // Save to storage
    const existing = await getThreats(true);
    await saveThreats([record, ...existing]);

    // Notify if threatening
    if (result.riskLevel === 'red' || (result.riskLevel === 'yellow' && settings.warnOnYellow)) {
      await fireThreatNotification(record);
    }

    return record;
  } catch (e) {
    console.error('Veritas: scan failed', e);
    return null;
  }
}

// ─── Batch scan queue (for background processing) ────────────────────────────
const QUEUE_KEY = 'veritas_scan_queue';

export async function queueForScan(items: { text: string; source: string }[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

async function processQueue(): Promise<void> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) return;
  const items: { text: string; source: string }[] = JSON.parse(raw);
  await AsyncStorage.removeItem(QUEUE_KEY);
  for (const item of items.slice(0, 10)) { // process max 10 per cycle
    await scanContent(item.text, item.source);
  }
}

// ─── Background task ──────────────────────────────────────────────────────────
TaskManager.defineTask(VERITAS_TASK, async () => {
  try {
    await processQueue();
    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerVeritasTask(): Promise<void> {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(VERITAS_TASK);
  if (!isRegistered) {
    await BackgroundFetch.registerTaskAsync(VERITAS_TASK, {
      minimumInterval: 30,
      stopOnTerminate: false,
      startOnBoot: true,
    });
  }
}

export async function unregisterVeritasTask(): Promise<void> {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(VERITAS_TASK);
  if (isRegistered) await BackgroundFetch.unregisterTaskAsync(VERITAS_TASK);
}

// ─── Risk helpers ─────────────────────────────────────────────────────────────
export function riskColor(level: ThreatRecord['riskLevel']): string {
  return level === 'red' ? '#E05C8A' : level === 'yellow' ? '#F5A623' : '#3DC9A0';
}

export function riskEmoji(level: ThreatRecord['riskLevel']): string {
  return level === 'red' ? '🚨' : level === 'yellow' ? '⚠️' : '✅';
}

export function riskLabel(level: ThreatRecord['riskLevel']): string {
  return level === 'red' ? 'High risk' : level === 'yellow' ? 'Suspicious' : 'Safe';
}

// ─── Sample posts for demo scanning ──────────────────────────────────────────
export const DEMO_POSTS = [
  { text: 'SHOCKING!! Scientists PROVE that vaccines contain 5G chips — SHARE BEFORE DELETED!!!', source: 'Facebook' },
  { text: 'You WON\'T BELIEVE what they found in tap water. MUST WATCH before it\'s too late!!', source: 'WhatsApp' },
  { text: 'New study shows moderate exercise linked to improved cardiovascular health.', source: 'Instagram' },
  { text: 'URGENT: Forward this to 10 people or your bank account will be FROZEN in 24 hours!', source: 'WhatsApp' },
  { text: 'Local community garden opens new composting program for residents.', source: 'Facebook' },
];
