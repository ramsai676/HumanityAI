// src/services/networkMonitor.ts
// Watches device connectivity and exposes status to the whole app.
// Uses @react-native-community/netinfo (included in Expo SDK).

import NetInfo, {
  NetInfoState,
  NetInfoSubscription,
} from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STATUS_KEY = 'network_last_known_status';

// ── Global state (module-level singleton) ─────────────────────────────────────
let _isOnline      = true;
let _subscribers: ((online: boolean) => void)[] = [];
let _subscription: NetInfoSubscription | null = null;

function notify(online: boolean) {
  _isOnline = online;
  _subscribers.forEach(fn => fn(online));
}

// ── Start monitoring (call once at app startup in _layout.tsx) ────────────────
export function startNetworkMonitor(): () => void {
  if (_subscription) return () => {};          // already started

  _subscription = NetInfo.addEventListener((state: NetInfoState) => {
    const online = !!(state.isConnected && state.isInternetReachable !== false);
    if (online !== _isOnline) {
      notify(online);
      AsyncStorage.setItem(STATUS_KEY, online ? 'online' : 'offline');
    }
  });

  // Seed initial state
  NetInfo.fetch().then((state: NetInfoState) => {
    const online = !!(state.isConnected && state.isInternetReachable !== false);
    notify(online);
  });

  return () => {
    _subscription?.();
    _subscription = null;
  };
}

// ── Instant synchronous read (best-effort) ────────────────────────────────────
export function isOnline(): boolean { return _isOnline; }

// ── Subscribe / unsubscribe ───────────────────────────────────────────────────
export function subscribeNetwork(fn: (online: boolean) => void): () => void {
  _subscribers.push(fn);
  fn(_isOnline);                                // fire immediately with current state
  return () => {
    _subscribers = _subscribers.filter(s => s !== fn);
  };
}

// ── Async check (accurate but ~200ms) ─────────────────────────────────────────
export async function checkOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return !!(state.isConnected && state.isInternetReachable !== false);
}
