// src/services/cache/offlineQueue.ts
// Queues API requests that fail due to no connectivity.
// Automatically drains the queue when the network comes back online.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { subscribeNetwork, isOnline } from '../networkMonitor';

const QUEUE_KEY = 'offline_request_queue';
const MAX_QUEUE = 50;

// ── Types ─────────────────────────────────────────────────────────────────────
export type QueuedRequestType =
  | 'sentience_analysis'
  | 'veritas_scan'
  | 'setu_intent'
  | 'anant_hint';

export interface QueuedRequest {
  id:        string;
  type:      QueuedRequestType;
  payload:   Record<string, string>;   // serialisable args
  queuedAt:  string;                   // ISO
  attempts:  number;
  maxRetries: number;
}

type DrainHandler = (req: QueuedRequest) => Promise<void>;

// ── Queue storage ──────────────────────────────────────────────────────────────
async function loadQueue(): Promise<QueuedRequest[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

async function saveQueue(queue: QueuedRequest[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(0, MAX_QUEUE)));
}

export async function enqueue(
  type: QueuedRequestType,
  payload: Record<string, string>,
  maxRetries = 3,
): Promise<void> {
  const queue = await loadQueue();
  queue.push({
    id:        Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    type, payload, maxRetries, attempts: 0,
    queuedAt:  new Date().toISOString(),
  });
  await saveQueue(queue);
}

export async function getQueueSize(): Promise<number> {
  const q = await loadQueue();
  return q.length;
}

export async function clearQueue(): Promise<void> {
  await AsyncStorage.removeItem(QUEUE_KEY);
}

// ── Drain engine ──────────────────────────────────────────────────────────────
const _handlers: Partial<Record<QueuedRequestType, DrainHandler>> = {};
let _draining = false;

/** Register a handler for a specific request type. */
export function registerHandler(
  type: QueuedRequestType,
  handler: DrainHandler,
): void {
  _handlers[type] = handler;
}

/** Process all queued requests in order. */
export async function drainQueue(): Promise<{ processed: number; failed: number }> {
  if (_draining || !isOnline()) return { processed: 0, failed: 0 };
  _draining = true;

  let processed = 0, failed = 0;
  let queue = await loadQueue();

  const remaining: QueuedRequest[] = [];

  for (const req of queue) {
    const handler = _handlers[req.type];
    if (!handler) { remaining.push(req); continue; }

    try {
      await handler(req);
      processed++;
    } catch {
      const updated = { ...req, attempts: req.attempts + 1 };
      if (updated.attempts < updated.maxRetries) {
        remaining.push(updated);   // retry later
      } else {
        failed++;                  // discard exhausted request
      }
    }
  }

  await saveQueue(remaining);
  _draining = false;
  return { processed, failed };
}

// ── Auto-drain on reconnect ───────────────────────────────────────────────────
let _drainUnsub: (() => void) | null = null;

export function startQueueDrainer(): () => void {
  if (_drainUnsub) return _drainUnsub;

  _drainUnsub = subscribeNetwork(online => {
    if (online) {
      // Small delay to let the connection stabilise
      setTimeout(() => drainQueue(), 1500);
    }
  });

  return () => {
    _drainUnsub?.();
    _drainUnsub = null;
  };
}
