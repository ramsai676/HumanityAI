// src/services/analyticsService.ts
// Aggregates cross-module data into time-series analytics.
// Powers the analytics dashboard and weekly report card.

import { getMoodHistory, emotionToColor, type MoodRecord } from './sentienceService';
import { getThreats, type ThreatRecord } from './veritasService';
import { getCommandHistory, type SetuCommand } from './setuService';
import { getAllSessions, getProgress, type ChatSession } from './anantStorage';
import { format, subDays, startOfDay, endOfDay, eachDayOfInterval, isWithinInterval } from 'date-fns';

// ── Types ─────────────────────────────────────────────────────────────────────
export interface DailyMoodPoint {
  date:          string;      // 'Mon', 'Tue' etc.
  fullDate:      string;      // ISO date string
  avgDistress:   number;      // 0-1
  avgAnger:      number;      // 0-1
  dominantEmotion: string;
  recordCount:   number;
}

export interface DailyThreatPoint {
  date:     string;
  fullDate: string;
  red:      number;
  yellow:   number;
  green:    number;
  total:    number;
}

export interface DailyCommandPoint {
  date:     string;
  fullDate: string;
  count:    number;
  success:  number;
}

export interface DailyAnantPoint {
  date:     string;
  fullDate: string;
  hints:    number;
  solved:   number;
}

export interface WeeklyReport {
  weekLabel:     string;      // e.g. "Mar 10 – Mar 17"
  generatedAt:   string;

  // Sentience
  moodPoints:         DailyMoodPoint[];
  avgWeeklyDistress:  number;
  topEmotion:         string;
  totalMoodRecords:   number;
  interventionCount:  number;

  // Veritas
  threatPoints:       DailyThreatPoint[];
  totalThreats:       number;
  redThreats:         number;
  yellowThreats:      number;
  topThreatSource:    string;

  // Setu
  commandPoints:      DailyCommandPoint[];
  totalCommands:      number;
  successRate:        number;
  topAction:          string;

  // Anant
  anantPoints:        DailyAnantPoint[];
  totalHints:         number;
  problemsSolved:     number;
  topDomain:          string;
  streakDays:         number;

  // Overall
  overallWellbeingScore: number;   // 0-100 composite
  wellbeingTrend:        'up' | 'down' | 'stable';
  latestHolisticInsight: string;   // Added for Sentience V2
}

// ── Date helpers ──────────────────────────────────────────────────────────────
function last7Days(): Date[] {
  const today = new Date();
  return eachDayOfInterval({ start: subDays(today, 6), end: today });
}

function dayLabel(d: Date): string {
  return format(d, 'EEE');   // Mon, Tue...
}

function isoDate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

function inDay(isoString: string, day: Date): boolean {
  const date = new Date(isoString);
  return isWithinInterval(date, { start: startOfDay(day), end: endOfDay(day) });
}

// ── Build report ──────────────────────────────────────────────────────────────
export async function buildWeeklyReport(): Promise<WeeklyReport> {
  const days = last7Days();

  const [moodH, threats, commands, sessions, progress] = await Promise.all([
    getMoodHistory(),
    getThreats(true),
    getCommandHistory(),
    getAllSessions(),
    getProgress(),
  ]);

  // ── Sentience daily points ─────────────────────────────────────────────────
  const moodPoints: DailyMoodPoint[] = days.map(day => {
    const recs = moodH.filter(r => inDay(r.timestamp, day));
    if (!recs.length) return { date: dayLabel(day), fullDate: isoDate(day), avgDistress: 0, avgAnger: 0, dominantEmotion: 'neutral', recordCount: 0 };
    const avg = (arr: number[]) => arr.reduce((s, v) => s + v, 0) / arr.length;
    const counts: Record<string, number> = {};
    recs.forEach(r => { counts[r.emotion] = (counts[r.emotion] ?? 0) + 1; });
    const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'neutral';
    return {
      date: dayLabel(day), fullDate: isoDate(day),
      avgDistress: avg(recs.map(r => r.distressScore)),
      avgAnger:    avg(recs.map(r => r.angerScore)),
      dominantEmotion: dominant,
      recordCount: recs.length,
    };
  });

  const weekMoodRecs = moodH.filter(r => inDay(r.timestamp, days[0]) || days.some(d => inDay(r.timestamp, d)));
  const avgWeeklyDistress = weekMoodRecs.length
    ? weekMoodRecs.reduce((s, r) => s + r.distressScore, 0) / weekMoodRecs.length : 0;
  const emotionCounts: Record<string, number> = {};
  weekMoodRecs.forEach(r => { emotionCounts[r.emotion] = (emotionCounts[r.emotion] ?? 0) + 1; });
  const topEmotion = Object.entries(emotionCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'neutral';
  const interventionCount = moodH.filter(r => r.intervention !== 'none' && days.some(d => inDay(r.timestamp, d))).length;

  // ── Veritas daily points ────────────────────────────────────────────────────
  const threatPoints: DailyThreatPoint[] = days.map(day => {
    const recs = threats.filter(t => inDay(t.detectedAt, day));
    return {
      date: dayLabel(day), fullDate: isoDate(day),
      red:    recs.filter(t => t.riskLevel === 'red').length,
      yellow: recs.filter(t => t.riskLevel === 'yellow').length,
      green:  recs.filter(t => t.riskLevel === 'green').length,
      total:  recs.length,
    };
  });

  const weekThreats = threats.filter(t => days.some(d => inDay(t.detectedAt, d)));
  const sourceCounts: Record<string, number> = {};
  weekThreats.forEach(t => { sourceCounts[t.source] = (sourceCounts[t.source] ?? 0) + 1; });
  const topThreatSource = Object.entries(sourceCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';

  // ── Setu daily points ───────────────────────────────────────────────────────
  const commandPoints: DailyCommandPoint[] = days.map(day => {
    const recs = commands.filter(c => inDay(c.executedAt, day));
    return {
      date: dayLabel(day), fullDate: isoDate(day),
      count:   recs.length,
      success: recs.filter(c => c.success).length,
    };
  });

  const weekCmds = commands.filter(c => days.some(d => inDay(c.executedAt, d)));
  const actionCounts: Record<string, number> = {};
  weekCmds.forEach(c => { actionCounts[c.intent.action] = (actionCounts[c.intent.action] ?? 0) + 1; });
  const topAction = Object.entries(actionCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
  const successRate = weekCmds.length ? weekCmds.filter(c => c.success).length / weekCmds.length : 0;

  // ── Anant daily points ──────────────────────────────────────────────────────
  const anantPoints: DailyAnantPoint[] = days.map(day => {
    const daySessions = sessions.filter(s => inDay(s.updatedAt, day));
    const hints  = daySessions.reduce((s, sess) => s + sess.messages.filter(m => m.role === 'model').length, 0);
    const solved = daySessions.filter(s => s.solved).length;
    return { date: dayLabel(day), fullDate: isoDate(day), hints, solved };
  });

  const weekSessions = sessions.filter(s => days.some(d => inDay(s.updatedAt, d)));
  const domainCounts: Record<string, number> = {};
  weekSessions.forEach(s => { domainCounts[s.domain] = (domainCounts[s.domain] ?? 0) + 1; });
  const topDomain = Object.entries(domainCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
  const weekHints  = anantPoints.reduce((s, p) => s + p.hints, 0);
  const weekSolved = anantPoints.reduce((s, p) => s + p.solved, 0);

  // ── Composite well-being score (0-100) ─────────────────────────────────────
  // Higher score = better well-being
  // Factors: low distress (+), low threats (+), high hints (+), high solved (+)
  const distressPenalty  = avgWeeklyDistress * 40;
  const threatPenalty    = Math.min(weekThreats.filter(t => t.riskLevel === 'red').length * 5, 30);
  const hintsBonus       = Math.min(weekHints * 2, 20);
  const solvedBonus      = Math.min(weekSolved * 5, 20);
  const streakBonus      = Math.min(progress.streak * 2, 10);
  const rawScore = 100 - distressPenalty - threatPenalty + hintsBonus + solvedBonus + streakBonus;
  const overallWellbeingScore = Math.round(Math.max(0, Math.min(100, rawScore)));

  // Trend: compare this week's distress to last 3 days
  const recentDistress = moodPoints.slice(-3).reduce((s, p) => s + p.avgDistress, 0) / 3;
  const earlierDistress = moodPoints.slice(0, 3).reduce((s, p) => s + p.avgDistress, 0) / 3;
  const wellbeingTrend: 'up' | 'down' | 'stable' =
    recentDistress < earlierDistress - 0.05 ? 'up' :
    recentDistress > earlierDistress + 0.05 ? 'down' : 'stable';

  const weekLabel = `${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d')}`;

  return {
    weekLabel, generatedAt: new Date().toISOString(),
    moodPoints, avgWeeklyDistress, topEmotion,
    totalMoodRecords: weekMoodRecs.length, interventionCount,
    threatPoints,
    totalThreats: weekThreats.length,
    redThreats:   weekThreats.filter(t => t.riskLevel === 'red').length,
    yellowThreats: weekThreats.filter(t => t.riskLevel === 'yellow').length,
    topThreatSource,
    commandPoints,
    totalCommands: weekCmds.length,
    successRate, topAction,
    anantPoints,
    totalHints: weekHints, problemsSolved: weekSolved,
    topDomain, streakDays: progress.streak,
    overallWellbeingScore, wellbeingTrend,
    latestHolisticInsight: moodH[moodH.length - 1]?.insight ?? 'No AI insights available yet.',
  };
}

// ── Well-being score label ────────────────────────────────────────────────────
export function wellbeingLabel(score: number): string {
  if (score >= 80) return 'Thriving';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Moderate';
  if (score >= 20) return 'Struggling';
  return 'Needs attention';
}

export function wellbeingColor(score: number): string {
  if (score >= 80) return '#3DC9A0';
  if (score >= 60) return '#7C6FF7';
  if (score >= 40) return '#F5A623';
  return '#E05C8A';
}
