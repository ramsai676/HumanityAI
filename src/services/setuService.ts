// src/services/setuService.ts
// Setu — voice controller service.
// Handles mic permission, recording, speech-to-text, intent parsing,
// action execution, TTS response, and command history.

import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import * as Linking from 'expo-linking';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parseVoiceIntent, type SetuIntent, type AutomationStep } from './gemini';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface SetuCommand {
  id: string;
  transcript: string;
  intent: SetuIntent;
  executedAt: string;
  success: boolean;
  error?: string;
}

export interface SetuSettings {
  language: string;           // BCP-47 e.g. 'en-US', 'te-IN', 'hi-IN'
  speakResponse: boolean;
  wakeWord: string;           // 'Hey Setu' (displayed; actual detection needs native)
  hapticFeedback: boolean;
  voiceControlMode: 'standard' | 'phone_control';
}

export const DEFAULT_SETU_SETTINGS: SetuSettings = {
  language: 'en-US',
  speakResponse: true,
  wakeWord: 'Hey Setu',
  hapticFeedback: true,
  voiceControlMode: 'standard',
};

const HISTORY_KEY  = 'setu_command_history';
const SETTINGS_KEY = 'setu_settings';
const MAX_HISTORY  = 50;

export const SUPPORTED_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'ta-IN', label: 'Tamil (தமிழ்)' },
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml-IN', label: 'Malayalam (മലയാളം)' },
  { code: 'bn-IN', label: 'Bengali (বাংলা)' },
];

// ─── Settings ─────────────────────────────────────────────────────────────────
export async function getSetuSettings(): Promise<SetuSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETU_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETU_SETTINGS;
  } catch { return DEFAULT_SETU_SETTINGS; }
}

export async function saveSetuSettings(s: SetuSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

// ─── Command history ──────────────────────────────────────────────────────────
export async function getCommandHistory(): Promise<SetuCommand[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

async function saveCommand(cmd: SetuCommand): Promise<void> {
  const history = await getCommandHistory();
  history.unshift(cmd);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
}

export async function clearCommandHistory(): Promise<void> {
  await AsyncStorage.removeItem(HISTORY_KEY);
}

// ─── Mic permission ───────────────────────────────────────────────────────────
export async function requestMicPermission(): Promise<boolean> {
  const { status } = await Audio.requestPermissionsAsync();
  return status === 'granted';
}

// ─── Audio recording ──────────────────────────────────────────────────────────
let activeRecording: Audio.Recording | null = null;

export async function startRecording(): Promise<void> {
  const granted = await requestMicPermission();
  if (!granted) throw new Error('Microphone permission denied.');

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY
  );
  activeRecording = recording;
}

export async function stopRecording(): Promise<string | null> {
  if (!activeRecording) return null;
  try {
    await activeRecording.stopAndUnloadAsync();
    const uri = activeRecording.getURI();
    activeRecording = null;
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    return uri ?? null;
  } catch {
    activeRecording = null;
    return null;
  }
}

// ─── TTS (speak response back to user) ───────────────────────────────────────
export async function speak(text: string, language = 'en-US'): Promise<void> {
  Speech.stop();
  await Speech.speak(text, {
    language,
    pitch: 1.0,
    rate: 0.9,
  });
}

export function stopSpeaking(): void {
  Speech.stop();
}

// ─── Action executor ──────────────────────────────────────────────────────────
// NOTE: On Expo Go, Linking.openURL covers calls, SMS, and browser.
// Full system-level actions (open specific apps, change settings) require
// a development build or bare workflow.

export interface ActionResult {
  success: boolean;
  message: string;
}

async function executeAutomationChain(
  steps: AutomationStep[], 
  onProgress?: (step: AutomationStep, index: number, total: number) => void
): Promise<ActionResult> {
  const { HumanityAccessibility } = require('react-native').NativeModules;
  if (!HumanityAccessibility) return { success: false, message: 'Automation bridge unavailable.' };

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    try {
      if (onProgress) onProgress(step, i, steps.length);
      // Delay to allow UI to settle between steps
      await new Promise(r => setTimeout(r, 1400));
      await HumanityAccessibility.runAutomationStep(step.type, step.target, step.value || null);
    } catch (e) {
      return { success: false, message: `Automation failed at step ${i + 1}: ${step.type} ${step.target}. ${(e as Error).message}` };
    }
  }
  return { success: true, message: 'Automation sequence completed successfully.' };
}

export async function executeIntent(
  intent: SetuIntent, 
  onProgress?: (step: AutomationStep, index: number, total: number) => void
): Promise<ActionResult> {
  try {
    switch (intent.action) {
      case 'automation':
        if (!intent.steps || intent.steps.length === 0) return { success: false, message: 'No automation steps provided.' };
        return await executeAutomationChain(intent.steps, onProgress);

      case 'open_app': {
        if (!intent.target) return { success: false, message: 'No app specified.' };
        const { HumanityAccessibility } = require('react-native').NativeModules;
        if (HumanityAccessibility) {
          try {
            await HumanityAccessibility.runAutomationStep("open", intent.target, null);
            return { success: true, message: `Opening ${intent.target}` };
          } catch (e) { /* fallback to deep link */ }
        }
        const appSchemes: Record<string, string> = {
          youtube: 'vnd.youtube://', spotify: 'spotify://',
          instagram: 'instagram://', whatsapp: 'whatsapp://',
          twitter: 'twitter://', maps: 'maps://',
          camera: 'camera://', photos: 'photos://',
        };
        const key = intent.target.toLowerCase();
        const scheme = appSchemes[key];
        if (scheme) {
          const canOpen = await Linking.canOpenURL(scheme);
          if (canOpen) { await Linking.openURL(scheme); return { success: true, message: `Opening ${intent.target}` }; }
        }
        await Linking.openURL(`https://www.google.com/search?q=open+${encodeURIComponent(intent.target)}+app`);
        return { success: true, message: `Searching for ${intent.target}` };
      }

      case 'call':
        if (!intent.target) return { success: false, message: 'No contact specified.' };
        await Linking.openURL(`tel:${encodeURIComponent(intent.target)}`);
        return { success: true, message: `Calling ${intent.target}` };

      case 'message':
        if (!intent.target) return { success: false, message: 'No contact specified.' };
        const smsBody = intent.body ? `?body=${encodeURIComponent(intent.body)}` : '';
        await Linking.openURL(`sms:${encodeURIComponent(intent.target)}${smsBody}`);
        return { success: true, message: `Opening message to ${intent.target}` };

      case 'search':
        if (!intent.target) return { success: false, message: 'No search query.' };
        await Linking.openURL(`https://www.google.com/search?q=${encodeURIComponent(intent.target)}`);
        return { success: true, message: `Searching for "${intent.target}"` };

      case 'navigate':
        if (!intent.target) return { success: false, message: 'No destination specified.' };
        await Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(intent.target)}`);
        return { success: true, message: `Navigating to ${intent.target}` };

      case 'weather':
        const q = intent.target ? encodeURIComponent(intent.target) : 'my+location';
        await Linking.openURL(`https://www.google.com/search?q=weather+${q}`);
        return { success: true, message: `Checking weather${intent.target ? ` for ${intent.target}` : ''}` };

      case 'settings':
        await Linking.openSettings();
        return { success: true, message: 'Opening settings' };

      default:
        return { success: false, message: "I'm not sure how to do that yet. Try rephrasing your command." };
    }
  } catch (e) {
    return { success: false, message: `Could not execute: ${(e as Error).message}` };
  }
}

// ─── Full voice pipeline ──────────────────────────────────────────────────────
// Simulate STT with text input for Expo Go compatibility.
// In a native build, replace simulateTranscript with real STT.

export async function processVoiceCommand(
  transcript: string, 
  onProgress?: (step: AutomationStep, index: number, total: number) => void
): Promise<{
  intent: SetuIntent;
  result: ActionResult;
  command: SetuCommand;
}> {
  // Parse intent via Gemini
  const intent = await parseVoiceIntent(transcript);

  // Execute
  const result = await executeIntent(intent, onProgress);

  const command: SetuCommand = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    transcript,
    intent,
    executedAt: new Date().toISOString(),
    success: result.success,
    error: result.success ? undefined : result.message,
  };

  await saveCommand(command);
  return { intent, result, command };
}

// ─── Quick command suggestions ────────────────────────────────────────────────
export const QUICK_COMMANDS = [
  { label: 'Call Mom',                   icon: 'call-outline'          },
  { label: 'Search for pizza near me',   icon: 'search-outline'        },
  { label: 'Navigate to airport',        icon: 'navigate-outline'      },
  { label: "What's the weather today?",  icon: 'partly-sunny-outline'  },
  { label: 'Open WhatsApp',              icon: 'logo-whatsapp'         },
  { label: 'Message John: Running late', icon: 'chatbubble-outline'    },
  { label: 'Open phone settings',        icon: 'settings-outline'      },
  { label: 'Search YouTube for music',   icon: 'musical-notes-outline' },
];

export function actionIcon(action: SetuIntent['action']): string {
  const map: Record<string, string> = {
    call: 'call', message: 'chatbubble', search: 'search',
    navigate: 'navigate', weather: 'partly-sunny', open_app: 'apps',
    settings: 'settings', unknown: 'help-circle',
  };
  return map[action] ?? 'help-circle';
}
