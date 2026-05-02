// src/services/notificationCenter.ts
// Unified in-app notification feed for Sentience + Veritas alerts.
// Every push notification fired by either module also writes here
// so users can review the full alert history inside the app.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const ALERTS_KEY = 'notification_center_alerts';
const MAX_ALERTS = 200;

// ─── Types ────────────────────────────────────────────────────────────────────
export type AlertSource = 'sentience' | 'veritas' | 'setu' | 'system';
export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface AppAlert {
  id: string;
  source: AlertSource;
  severity: AlertSeverity;
  title: string;
  body: string;
  data?: Record<string, string>;
  receivedAt: string;   // ISO
  read: boolean;
  dismissed: boolean;
}

// ─── Storage ──────────────────────────────────────────────────────────────────
export async function getAlerts(includeRead = true): Promise<AppAlert[]> {
  try {
    const raw = await AsyncStorage.getItem(ALERTS_KEY);
    const all: AppAlert[] = raw ? JSON.parse(raw) : [];
    return includeRead ? all : all.filter(a => !a.read);
  } catch { return []; }
}

export async function addAlert(alert: Omit<AppAlert, 'id' | 'receivedAt' | 'read' | 'dismissed'>): Promise<AppAlert> {
  const full: AppAlert = {
    ...alert,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    receivedAt: new Date().toISOString(),
    read: false,
    dismissed: false,
  };
  const existing = await getAlerts();
  const updated  = [full, ...existing].slice(0, MAX_ALERTS);
  await AsyncStorage.setItem(ALERTS_KEY, JSON.stringify(updated));
  return full;
}

export async function markRead(id: string): Promise<void> {
  const alerts  = await getAlerts();
  const updated = alerts.map(a => a.id === id ? { ...a, read: true } : a);
  await AsyncStorage.setItem(ALERTS_KEY, JSON.stringify(updated));
}

export async function markAllRead(): Promise<void> {
  const alerts  = await getAlerts();
  const updated = alerts.map(a => ({ ...a, read: true }));
  await AsyncStorage.setItem(ALERTS_KEY, JSON.stringify(updated));
}

export async function dismissAlert(id: string): Promise<void> {
  const alerts  = await getAlerts();
  const updated = alerts.map(a => a.id === id ? { ...a, dismissed: true } : a);
  await AsyncStorage.setItem(ALERTS_KEY, JSON.stringify(updated));
}

export async function clearAllAlerts(): Promise<void> {
  await AsyncStorage.removeItem(ALERTS_KEY);
}

export async function getUnreadCount(): Promise<number> {
  const alerts = await getAlerts();
  return alerts.filter(a => !a.read && !a.dismissed).length;
}

// ─── Helpers to add typed alerts from each module ────────────────────────────
export async function addSentienceAlert(
  title: string, body: string, severity: AlertSeverity = 'warning'
): Promise<void> {
  await addAlert({ source: 'sentience', severity, title, body });
}

export async function addVeritasAlert(
  title: string, body: string, data?: Record<string, string>
): Promise<void> {
  await addAlert({ source: 'veritas', severity: 'critical', title, body, data });
}

export async function addSystemAlert(title: string, body: string): Promise<void> {
  await addAlert({ source: 'system', severity: 'info', title, body });
}

// ─── Listen to incoming push notifications and mirror to the center ───────────
export function setupNotificationListener(): () => void {
  const sub = Notifications.addNotificationReceivedListener(notification => {
    const { title, body, data } = notification.request.content;
    if (!title) return;

    const source: AlertSource =
      String(data?.screen ?? '').includes('sentience') ? 'sentience'
      : String(data?.screen ?? '').includes('veritas')  ? 'veritas'
      : 'system';

    const severity: AlertSeverity =
      source === 'veritas'   ? 'critical'
      : source === 'sentience' ? 'warning'
      : 'info';

    addAlert({
      source, severity,
      title: title ?? '',
      body:  body  ?? '',
      data:  data as Record<string, string> | undefined,
    });
  });

  return () => sub.remove();
}

// ─── Source metadata ──────────────────────────────────────────────────────────
export function alertMeta(source: AlertSource): { color: string; icon: string; label: string } {
  switch (source) {
    case 'sentience': return { color: '#E05C8A', icon: 'heart',  label: 'Sentience' };
    case 'veritas':   return { color: '#F5A623', icon: 'shield', label: 'Veritas'   };
    case 'setu':      return { color: '#3DC9A0', icon: 'mic',    label: 'Setu'      };
    default:          return { color: '#9896B0', icon: 'notifications', label: 'System' };
  }
}

export function severityColor(s: AlertSeverity): string {
  return s === 'critical' ? '#E05C8A' : s === 'warning' ? '#F5A623' : '#9896B0';
}
