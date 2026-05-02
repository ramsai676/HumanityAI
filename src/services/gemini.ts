// src/services/gemini.ts — v3: robust JSON + proper null handling

import axios from 'axios';
import { GEMINI_API_KEY, GEMINI_BASE_URL, GEMINI_MODEL } from '../constants/api';
import { isOnline } from './networkMonitor';
import {
  getCached, setCached,
  type CacheCategory,
} from './cache/responseCache';
import { enqueue } from './cache/offlineQueue';

// ── Core request ──────────────────────────────────────────────────────────────
export interface GeminiMessage { role: 'user' | 'model'; parts: { text: string }[]; }

/** Robustly extract JSON from a string that might contain extra text. */
function extractJSON(str: string): any {
  try {
    // 1. Try direct parse first
    return JSON.parse(str.trim());
  } catch {
    try {
      // 2. Look for ```json ... ``` block
      const match = str.match(/```json\s*([\s\S]*?)\s*```/);
      if (match?.[1]) return JSON.parse(match[1].trim());

      // 3. Fallback: find first { and last }
      const start = str.indexOf('{');
      const end   = str.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        return JSON.parse(str.slice(start, end + 1).trim());
      }
    } catch {
      return null;
    }
    return null;
  }
}

async function callGemini(
  messages: GeminiMessage[],
  systemInstruction?: string,
  temperature = 0.7,
): Promise<string> {
  const url  = `${GEMINI_BASE_URL}/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  const body: Record<string, unknown> = {
    contents: messages,
    generationConfig: { temperature, maxOutputTokens: 1024 },
  };
  if (systemInstruction) {
    body.system_instruction = { parts: [{ text: systemInstruction }] };
  }
  try {
    const res = await axios.post(url, body, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15_000,
    });
    return res.data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  } catch (error: any) {
    const detail = error.response?.data?.error?.message ?? error.message;
    console.error('[Gemini] API Error:', detail);
    throw error;
  }
}

// ── Cached wrapper ────────────────────────────────────────────────────────────
export let lastApiError = '';

export async function cachedCall(
  category:    CacheCategory,
  keyParts:    string[],
  messages:    GeminiMessage[],
  system?:     string,
  temperature  = 0.4,
  offlinePayload?: Record<string, string>,
): Promise<string | null> {
  // 1. Try cache first (works offline too)
  const cached = await getCached(keyParts, category);
  if (cached) return cached;

  // 3. Online — call API and cache result (Bypassed NetInfo check to prevent false negatives)
  try {
    const result = await callGemini(messages, system, temperature);
    if (result) await setCached(keyParts, result, category);
    lastApiError = '';
    return result || null;
  } catch (error: any) {
    lastApiError = error?.message || 'Unknown API Error';
    if (error?.response?.data?.error?.message) {
       lastApiError = error.response.data.error.message;
    }
    return null;
  }
}

// ── Module 1: Sentience ───────────────────────────────────────────────────────
export interface SentienceResult {
  primaryEmotion: 'joy' | 'sadness' | 'anger' | 'fear' | 'surprise' | 'neutral';
  distressScore:  number;
  angerScore:     number;
  summary:        string;
  insight:        string;
  intervention:   'none' | 'blue_protocol' | 'pause_protocol';
  fromCache?:     boolean;
}

const SENTIENCE_FALLBACK: SentienceResult = {
  primaryEmotion: 'neutral', distressScore: 0, angerScore: 0,
  summary: 'Analysis unavailable.', insight: '', intervention: 'none',
};

export async function analyzeSentiment(textBuffer: string): Promise<SentienceResult> {
  const system = `You are HumanityAI Sentience. Analyze the user's text and return ONLY JSON:
{"primaryEmotion":"joy|sadness|anger|fear|surprise|neutral","distressScore":0.0,"angerScore":0.0,"summary":"one sentence","insight":"one sentence context-aware insight","intervention":"none|blue_protocol|pause_protocol"}

Holistic Analysis: The text contains tags like (SEARCH), (SOCIAL), (MEDIA). Analyze how these factors interact.
Rules: blue_protocol if distressScore>0.65, pause_protocol if angerScore>0.75.`;

  const snippet = textBuffer.slice(0, 200).trim();
  const raw = await cachedCall(
    'sentience',
    ['sentience', snippet],
    [{ role: 'user', parts: [{ text: `Analyze:\n\n${textBuffer}` }] }],
    system, 0.3,
    { text: textBuffer },
  );

  if (raw === null) {
    return { ...SENTIENCE_FALLBACK, summary: 'Offline — analysis queued.' };
  }
  if (raw === '') {
    return { ...SENTIENCE_FALLBACK, summary: 'AI returned an empty response. Try again.' };
  }

  try {
    const result = extractJSON(raw);
    if (!result) throw new Error('No JSON found');
    return result as SentienceResult;
  } catch (e) {
    console.error('[Sentience] JSON parse failed. Raw:', raw, 'Error:', e);
    return SENTIENCE_FALLBACK;
  }
}

// ── Module 2: Veritas ─────────────────────────────────────────────────────────
export interface VeritasResult {
  trustScore: number;
  riskLevel:  'green' | 'yellow' | 'red';
  flags:      string[];
  verdict:    string;
  fromCache?: boolean;
}

const VERITAS_FALLBACK: VeritasResult = {
  trustScore: 0.5, riskLevel: 'yellow', flags: [], verdict: 'Analysis unavailable.',
};

export async function analyzeContent(headline: string): Promise<VeritasResult> {
  const system = `You are HumanityAI Veritas. Analyze this text and return ONLY JSON:
{"trustScore":0.0,"riskLevel":"green|yellow|red","flags":["array","of","tactics"],"verdict":"one sentence"}
Rules: green>=0.70, yellow 0.30-0.69, red<0.30.`;

  const raw = await cachedCall(
    'veritas',
    ['veritas', headline.trim()],
    [{ role: 'user', parts: [{ text: `Analyze:\n\n${headline}` }] }],
    system, 0.2,
    { text: headline },
  );

  if (raw === null) {
    return { ...VERITAS_FALLBACK, verdict: 'Offline — scan queued for when you reconnect.' };
  }
  if (raw === '') {
    return VERITAS_FALLBACK;
  }

  try {
    const result = extractJSON(raw);
    if (!result) throw new Error('No JSON found');
    return result as VeritasResult;
  } catch (e) {
    console.error('[Veritas] JSON parse failed. Raw:', raw, 'Error:', e);
    return VERITAS_FALLBACK;
  }
}

// ── Module 3: Setu ────────────────────────────────────────────────────────────
export interface AutomationStep {
  type: 'open' | 'click' | 'type' | 'global';
  target: string;
  value?: string;
}

export interface SetuIntent {
  action:  'call'|'message'|'search'|'open_app'|'settings'|'weather'|'navigate'|'automation'|'unknown';
  target?: string;
  body?:   string;
  steps?:  AutomationStep[];
  reply:   string;
  fromCache?: boolean;
}

const SETU_OFFLINE: SetuIntent  = { action: 'unknown', reply: "I'm offline right now. Try again when connected." };
const SETU_FALLBACK: SetuIntent = { action: 'unknown', reply: "Sorry, I didn't catch that. Try rephrasing." };

export async function parseVoiceIntent(transcript: string): Promise<SetuIntent> {
  const system = `You are Setu voice assistant. Extract intent and return ONLY JSON:
{"action":"call|message|search|open_app|settings|weather|navigate|automation|unknown","target":"...","body":"...","steps":[],"reply":"short confirmation"}

Action Chains (automation):
If a user asks for complex multi-step tasks (e.g. "Message John on WhatsApp that I am late"), use "action": "automation" and break it down into steps.`;

  const raw = await cachedCall(
    'setu',
    ['setu', transcript.trim().toLowerCase()],
    [{ role: 'user', parts: [{ text: transcript }] }],
    system, 0.4,
    { text: transcript },
  );

  if (raw === null) return SETU_OFFLINE;
  if (raw === '') return SETU_FALLBACK;

  try {
    const result = extractJSON(raw);
    if (!result) throw new Error('No JSON found');
    return result as SetuIntent;
  } catch (e) {
    console.error('[Setu] JSON parse failed. Raw:', raw, 'Error:', e);
    return SETU_FALLBACK;
  }
}

// ── Module 4: Anant ───────────────────────────────────────────────────────────
export interface AnantMessage { role: 'user' | 'model'; text: string; }

export async function getAnantHint(
  history: AnantMessage[],
  userMessage: string,
): Promise<string> {
  const system = `You are Anant, a Socratic mentor. NEVER give direct answers — only increasingly specific hints.
End every response with a question. Keep responses under 120 words. Be warm and encouraging.`;

  const contextKey = [
    ...history.slice(-2).map(m => m.text.slice(0, 80)),
    userMessage.slice(0, 100),
  ].join('|');

  const messages: GeminiMessage[] = [
    ...history.map(m => ({ role: m.role, parts: [{ text: m.text }] })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const raw = await cachedCall(
    'anant',
    ['anant', contextKey],
    messages, system, 0.7,
    { userMessage, historyLen: String(history.length) },
  );

  if (raw === null) {
    return `[Debug: ${lastApiError || 'NetInfo block'}] I'm offline right now — but keep thinking! Try breaking the problem into smaller pieces. What's the very first step you'd need to take?`;
  }
  if (raw === '') {
    return "Anant is pondering deeply but couldn't find a hint right now. Try rephrasing your question?";
  }

  return raw;
}
