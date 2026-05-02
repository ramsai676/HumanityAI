// src/services/anantStorage.ts
// Persists Anant chat sessions and solved-problem tracking.

import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSIONS_KEY   = 'anant_sessions';
const PROGRESS_KEY   = 'anant_progress';
const MAX_SESSIONS   = 30;

// ─── Types ────────────────────────────────────────────────────────────────────
export interface StoredMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string; // ISO string
}

export interface ChatSession {
  id: string;
  title: string;          // first user message (truncated)
  domain: string;         // auto-detected: Math, Coding, Science, etc.
  messages: StoredMessage[];
  createdAt: string;
  updatedAt: string;
  solved: boolean;        // user marked as "I got it!"
}

export interface AnantProgress {
  totalHints: number;
  totalSessions: number;
  solvedCount: number;
  streak: number;         // consecutive days with at least 1 session
  lastActiveDate: string; // ISO date string YYYY-MM-DD
}

// ─── Session CRUD ──────────────────────────────────────────────────────────────
export async function getAllSessions(): Promise<ChatSession[]> {
  try {
    const raw = await AsyncStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const sessions: ChatSession[] = JSON.parse(raw);
    // Sort newest first
    return sessions.sort((a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function getSession(id: string): Promise<ChatSession | null> {
  const sessions = await getAllSessions();
  return sessions.find(s => s.id === id) ?? null;
}

export async function saveSession(session: ChatSession): Promise<void> {
  try {
    const sessions = await getAllSessions();
    const idx = sessions.findIndex(s => s.id === session.id);

    if (idx >= 0) {
      sessions[idx] = { ...session, updatedAt: new Date().toISOString() };
    } else {
      sessions.unshift({ ...session, updatedAt: new Date().toISOString() });
    }

    // Keep only MAX_SESSIONS
    const trimmed = sessions.slice(0, MAX_SESSIONS);
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(trimmed));
  } catch (e) {
    console.error('AnantStorage: saveSession failed', e);
  }
}

export async function deleteSession(id: string): Promise<void> {
  const sessions = await getAllSessions();
  const filtered = sessions.filter(s => s.id !== id);
  await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(filtered));
}

export async function clearAllSessions(): Promise<void> {
  await AsyncStorage.removeItem(SESSIONS_KEY);
}

// ─── Domain auto-detection ──────────────────────────────────────────────────
export function detectDomain(text: string): string {
  const t = text.toLowerCase();
  if (/\b(code|function|algorithm|array|loop|class|bug|error|syntax|python|java|javascript|typescript|react)\b/.test(t)) return 'Coding';
  if (/\b(equation|formula|derivative|integral|matrix|geometry|algebra|calculus|proof|theorem|sqrt|angle)\b/.test(t)) return 'Math';
  if (/\b(atom|molecule|chemical|reaction|force|gravity|velocity|energy|cell|biology|evolution|physics|chemistry)\b/.test(t)) return 'Science';
  if (/\b(should i|decision|career|money|relationship|job|startup|invest|choose|advice)\b/.test(t)) return 'Life';
  return 'General';
}

// ─── Progress tracking ────────────────────────────────────────────────────────
export async function getProgress(): Promise<AnantProgress> {
  try {
    const raw = await AsyncStorage.getItem(PROGRESS_KEY);
    if (!raw) return { totalHints: 0, totalSessions: 0, solvedCount: 0, streak: 0, lastActiveDate: '' };
    return JSON.parse(raw) as AnantProgress;
  } catch {
    return { totalHints: 0, totalSessions: 0, solvedCount: 0, streak: 0, lastActiveDate: '' };
  }
}

export async function incrementHints(): Promise<void> {
  const p = await getProgress();
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  const newStreak = p.lastActiveDate === yesterday ? p.streak + 1
                  : p.lastActiveDate === today     ? p.streak
                  : 1;

  await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify({
    ...p,
    totalHints: p.totalHints + 1,
    streak: newStreak,
    lastActiveDate: today,
  }));
}

export async function incrementSessions(): Promise<void> {
  const p = await getProgress();
  await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify({
    ...p,
    totalSessions: p.totalSessions + 1,
  }));
}

export async function markSolved(): Promise<void> {
  const p = await getProgress();
  await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify({
    ...p,
    solvedCount: p.solvedCount + 1,
  }));
}
