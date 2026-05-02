// src/services/sentienceService.ts
// Sentience background service — collects text, analyses mood via Gemini,
// stores history, fires notifications on distress/anger.

import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { analyzeSentiment, type SentienceResult } from './gemini';
import { THRESHOLDS } from '../constants/api';
import { Platform } from 'react-native';

// ─── Keys & task name ─────────────────────────────────────────────────────────
export const SENTIENCE_TASK   = 'SENTIENCE_BACKGROUND_ANALYSIS';
const BUFFER_KEY              = 'sentience_text_buffer';
const HISTORY_KEY             = 'sentience_mood_history';
const SETTINGS_KEY            = 'sentience_settings';
const MAX_HISTORY             = 72; // keep 3 days × 24 hourly records

// ─── Types ────────────────────────────────────────────────────────────────────
export interface MoodRecord {
  timestamp: string;       // ISO
  emotion: SentienceResult['primaryEmotion'];
  distressScore: number;
  angerScore: number;
  summary: string;
  insight: string;         // Added for Holistic Analysis
  intervention: SentienceResult['intervention'];
  textSampleSize: number;  // chars analysed
}

export interface SentienceSettings {
  enabled: boolean;
  analysisIntervalMinutes: number;  // 1, 5, 15, 30
  notifyOnDistress: boolean;
  notifyOnAnger: boolean;
  breathingExercises: boolean;
  passiveMode: boolean;
}

export const DEFAULT_SETTINGS: SentienceSettings = {
  enabled: true,
  analysisIntervalMinutes: 1,
  notifyOnDistress: true,
  notifyOnAnger: true,
  breathingExercises: true,
  passiveMode: false,
};

// ─── Text buffer ──────────────────────────────────────────────────────────────
// In a production app, the Accessibility Service (Android) pushes text here.
// For Expo, we expose appendToBuffer() so the app can feed text manually.

export async function appendToBuffer(text: string): Promise<void> {
  try {
    const existing = await AsyncStorage.getItem(BUFFER_KEY) ?? '';
    const combined = (existing + ' ' + text).slice(-8000); // keep last 8k chars
    await AsyncStorage.setItem(BUFFER_KEY, combined);
  } catch (e) {
    console.error('Sentience: appendToBuffer error', e);
  }
}

export async function clearBuffer(): Promise<void> {
  await AsyncStorage.setItem(BUFFER_KEY, '');
}

async function getBuffer(): Promise<string> {
  return (await AsyncStorage.getItem(BUFFER_KEY)) ?? '';
}

// ─── Settings ────────────────────────────────────────────────────────────────
export async function getSentienceSettings(): Promise<SentienceSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch { return DEFAULT_SETTINGS; }
}

export async function saveSentienceSettings(s: SentienceSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

// ─── Mood history ─────────────────────────────────────────────────────────────
export async function getMoodHistory(): Promise<MoodRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function appendMoodRecord(record: MoodRecord): Promise<void> {
  const history = await getMoodHistory();
  history.push(record);
  const trimmed = history.slice(-MAX_HISTORY);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
}

// ─── Notifications setup ──────────────────────────────────────────────────────
export async function setupNotifications(): Promise<void> {
  await Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    console.warn('Sentience: notification permission not granted');
  }
}

async function fireBlueProtocol(summary: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '💙 Sentience — Checking in',
      body: summary + '\n\nTap for a quick breathing exercise.',
      data: { protocol: 'blue', screen: 'sentience' },
    },
    trigger: null,
  });
}

async function firePauseProtocol(summary: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '⚠️ Sentience — Take a breath',
      body: "Your message seems heated. Maybe save it as a draft?\n\n" + summary,
      data: { protocol: 'pause', screen: 'sentience' },
    },
    trigger: null,
  });
}

// ─── Core analysis run ────────────────────────────────────────────────────────
export async function runSentienceAnalysis(force = false): Promise<MoodRecord | null> {
  const settings = await getSentienceSettings();
  if (!settings.enabled && !force) return null;

  const buffer = await getBuffer();
  const trimmed = buffer.trim();
  
  // Need at least some text — but lower bar when forced manually
  const minLength = force ? 3 : 20;
  if (trimmed.length < minLength) return null;

  try {
    const result = await analyzeSentiment(buffer);
    const record: MoodRecord = {
      timestamp: new Date().toISOString(),
      emotion: result.primaryEmotion,
      distressScore: result.distressScore,
      angerScore: result.angerScore,
      summary: result.summary,
      insight: result.insight,
      intervention: result.intervention,
      textSampleSize: buffer.length,
    };

    await appendMoodRecord(record);
    await clearBuffer();

    // Fire notifications based on intervention
    if (result.intervention === 'blue_protocol' && settings.notifyOnDistress) {
      await fireBlueProtocol(result.summary);
    } else if (result.intervention === 'pause_protocol' && settings.notifyOnAnger) {
      await firePauseProtocol(result.summary);
    }

    // Update 24/7 Persistent Notification
    const { HumanityAccessibility } = require('react-native').NativeModules;
    if (HumanityAccessibility) {
      const emoji = emotionToEmoji(result.primaryEmotion);
      HumanityAccessibility.updateBackgroundStatus(emoji, result.summary);
    }

    return record;
  } catch (e) {
    console.error('Sentience: analysis failed', e);
    return null;
  }
}

/** Initialize 24/7 Monitoring Service */
export async function startGlobalMonitor(): Promise<void> {
  const { HumanityAccessibility } = require('react-native').NativeModules;
  if (HumanityAccessibility && Platform.OS === 'android') {
    HumanityAccessibility.startBackgroundMonitor('😇', 'All systems active. Monitoring for well-being.');
  }
}

// ─── Background task registration ─────────────────────────────────────────────
if (Platform.OS !== 'web') {
  TaskManager.defineTask(SENTIENCE_TASK, async () => {
    try {
      await runSentienceAnalysis();
      return BackgroundFetch.BackgroundFetchResult.NewData;
    } catch {
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }
  });
}

export async function registerSentienceTask(): Promise<void> {
  if (Platform.OS === 'web') return;
  const settings = await getSentienceSettings();
  const intervalSeconds = settings.analysisIntervalMinutes * 60;

  const isRegistered = await TaskManager.isTaskRegisteredAsync(SENTIENCE_TASK);
  if (!isRegistered) {
    await BackgroundFetch.registerTaskAsync(SENTIENCE_TASK, {
      minimumInterval: intervalSeconds,
      stopOnTerminate: false,
      startOnBoot: true,
    });
  }
}

export async function unregisterSentienceTask(): Promise<void> {
  if (Platform.OS === 'web') return;
  const isRegistered = await TaskManager.isTaskRegisteredAsync(SENTIENCE_TASK);
  if (isRegistered) {
    await BackgroundFetch.unregisterTaskAsync(SENTIENCE_TASK);
  }
}

// ─── Mood utilities ───────────────────────────────────────────────────────────
export function emotionToEmoji(emotion: SentienceResult['primaryEmotion']): string {
  const map: Record<string, string> = {
    joy: '😊', sadness: '😔', anger: '😤', fear: '😰', surprise: '😲', neutral: '😐',
  };
  return map[emotion] ?? '😐';
}

export function emotionToColor(emotion: SentienceResult['primaryEmotion']): string {
  const map: Record<string, string> = {
    joy: '#3DC9A0', sadness: '#7C6FF7', anger: '#E05C8A',
    fear: '#F5A623', surprise: '#3DC9A0', neutral: '#9896B0',
  };
  return map[emotion] ?? '#9896B0';
}

// Compute 7-day rolling average distress
export function computeMoodTrend(history: MoodRecord[]): {
  avgDistress: number; avgAnger: number; dominantEmotion: string;
} {
  const week = history.slice(-48); // ~2 days of hourly records
  if (week.length === 0) return { avgDistress: 0, avgAnger: 0, dominantEmotion: 'neutral' };

  const avgDistress = week.reduce((s, r) => s + r.distressScore, 0) / week.length;
  const avgAnger    = week.reduce((s, r) => s + r.angerScore, 0) / week.length;

  const counts: Record<string, number> = {};
  week.forEach(r => { counts[r.emotion] = (counts[r.emotion] ?? 0) + 1; });
  const dominantEmotion = Object.entries(counts).sort((a,b) => b[1]-a[1])[0]?.[0] ?? 'neutral';

  return { avgDistress, avgAnger, dominantEmotion };
}
