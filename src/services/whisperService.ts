// src/services/whisperService.ts
// Real Speech-to-Text using OpenAI Whisper API.
// Falls back gracefully to manual text input if API key is not set.
//
// How it works:
//   1. expo-av records audio to a local .m4a file
//   2. The file is read as base64
//   3. Sent to Whisper API as multipart/form-data
//   4. Transcript returned and passed to Setu for intent parsing

import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

// ─── Config ───────────────────────────────────────────────────────────────────
// Add your OpenAI API key to src/constants/api.ts:
//   export const OPENAI_API_KEY = 'sk-...';
// Whisper supports: en, te, hi, ta, kn, ml, bn and 97 other languages.
// Pass the BCP-47 language code to hint the model for better accuracy.

import { OPENAI_API_KEY } from '../constants/api';

const WHISPER_URL = 'https://api.openai.com/v1/audio/transcriptions';

// ─── Types ────────────────────────────────────────────────────────────────────
export type STTState =
  | 'idle'
  | 'requesting_permission'
  | 'recording'
  | 'processing'
  | 'done'
  | 'error';

export interface STTResult {
  transcript: string;
  language?: string;   // detected language code
  duration?: number;   // seconds
}

// ─── Recording instance ───────────────────────────────────────────────────────
let activeRecording: Audio.Recording | null = null;
let recordingStartTime = 0;

// ─── Permission ───────────────────────────────────────────────────────────────
export async function requestMicPermission(): Promise<boolean> {
  const { status } = await Audio.requestPermissionsAsync();
  return status === 'granted';
}

// ─── Start recording ──────────────────────────────────────────────────────────
export async function startRecording(): Promise<void> {
  const granted = await requestMicPermission();
  if (!granted) throw new Error('Microphone permission denied.');

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
    staysActiveInBackground: false,
  });

  const { recording } = await Audio.Recording.createAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY
  );

  activeRecording   = recording;
  recordingStartTime = Date.now();
}

// ─── Stop recording → transcribe ─────────────────────────────────────────────
export async function stopAndTranscribe(
  languageCode = 'en'
): Promise<STTResult> {
  if (!activeRecording) throw new Error('No active recording.');

  const duration = (Date.now() - recordingStartTime) / 1000;

  await activeRecording.stopAndUnloadAsync();
  const uri = activeRecording.getURI();
  activeRecording = null;

  await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

  if (!uri) throw new Error('Recording URI is null.');
  if (duration < 0.5) throw new Error('Recording too short.');

  // No API key → return empty so UI can fall back to manual input
  if (!OPENAI_API_KEY || (OPENAI_API_KEY as string) === 'YOUR_OPENAI_API_KEY') {
    return { transcript: '', duration };
  }

  return transcribeFile(uri, languageCode, duration);
}

// ─── Transcribe a local audio file ───────────────────────────────────────────
export async function transcribeFile(
  uri: string,
  languageCode: string | null = 'en',
  duration = 0
): Promise<STTResult> {
  // Map BCP-47 to ISO-639-1 that Whisper expects (e.g. 'te-IN' → 'te')
  const lang = languageCode ? languageCode.split('-')[0] : null;

  // Build multipart form manually (React Native fetch supports FormData)
  const formData = new FormData();
  formData.append('file', {
    uri,
    type: 'audio/m4a',
    name: 'recording.m4a',
  } as any);
  formData.append('model', 'whisper-1');
  if (lang) {
    formData.append('language', lang);
  }
  formData.append('response_format', 'json');

  const res = await fetch(WHISPER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      // Do NOT set Content-Type — let fetch set multipart boundary automatically
    },
    body: formData,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Whisper API error ${res.status}: ${err}`);
  }

  const data = await res.json() as { text: string };
  const transcript = (data.text ?? '').trim();

  return { transcript, language: lang, duration };
}

// ─── Cancel in-flight recording ──────────────────────────────────────────────
export async function cancelRecording(): Promise<void> {
  if (!activeRecording) return;
  try {
    await activeRecording.stopAndUnloadAsync();
  } catch { /* ignore */ }
  activeRecording = null;
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
}

// ─── Language code helpers ────────────────────────────────────────────────────
// Maps Setu's BCP-47 codes to the 2-letter ISO codes Whisper uses
export const WHISPER_LANG_MAP: Record<string, string> = {
  'en-US': 'en',
  'en-IN': 'en',
  'te-IN': 'te',
  'hi-IN': 'hi',
  'ta-IN': 'ta',
  'kn-IN': 'kn',
  'ml-IN': 'ml',
  'bn-IN': 'bn',
};

export function toWhisperLang(bcp47: string): string {
  return WHISPER_LANG_MAP[bcp47] ?? bcp47.split('-')[0];
}

// ─── Audio level meter (for recording animation) ─────────────────────────────
// Returns a 0–1 value representing current mic input level.
// Call this on a 100ms interval while recording to drive UI.
export async function getAudioLevel(): Promise<number> {
  if (!activeRecording) return 0;
  try {
    const status = await activeRecording.getStatusAsync();
    if (!status.isRecording) return 0;
    // metering is -160 (silence) to 0 (max). Normalize to 0–1.
    const db = (status as any).metering ?? -60;
    return Math.max(0, Math.min(1, (db + 60) / 60));
  } catch {
    return 0;
  }
}
