// src/services/cloudSync.ts
// Backs up and restores all HumanityAI data to/from Google Drive.
// Uses the Google Drive REST API v3 with the user's OAuth token
// obtained via @react-native-google-signin/google-signin.
//
// Backup file: "HumanityAI_Backup.json" in the user's Drive root.
// All data is stored in a single JSON file — no server required.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

const BACKUP_FILENAME   = 'HumanityAI_Backup.json';
const DRIVE_FILES_URL   = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL  = 'https://www.googleapis.com/upload/drive/v3/files';
const SYNC_META_KEY     = 'cloud_sync_meta';

// ── Data keys backed up ───────────────────────────────────────────────────────
const BACKUP_KEYS = [
  'sentience_mood_history',
  'sentience_settings',
  'veritas_threats',
  'veritas_settings',
  'setu_command_history',
  'setu_settings',
  'anant_sessions',
  'anant_progress',
  'notification_center_alerts',
  'humanity_locale',
  'humanity_theme_mode',
];

// ── Types ─────────────────────────────────────────────────────────────────────
export interface SyncMeta {
  lastBackupAt:    string;    // ISO
  lastRestoreAt:   string;
  driveFileId:     string;
  backupSizeBytes: number;
}

export interface SyncResult {
  success:   boolean;
  message:   string;
  timestamp: string;
  sizeBytes?: number;
}

// ── Get OAuth access token ────────────────────────────────────────────────────
async function getAccessToken(): Promise<string> {
  const tokens = await GoogleSignin.getTokens();
  return tokens.accessToken;
}

// ── Drive API helpers ─────────────────────────────────────────────────────────
async function findBackupFile(token: string): Promise<string | null> {
  const query = encodeURIComponent(
    `name='${BACKUP_FILENAME}' and trashed=false`
  );
  const res = await fetch(`${DRIVE_FILES_URL}?q=${query}&fields=files(id,name,size)`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return data.files?.[0]?.id ?? null;
}

async function downloadFile(token: string, fileId: string): Promise<string> {
  const res = await fetch(`${DRIVE_FILES_URL}/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.text();
}

async function uploadFile(
  token: string,
  content: string,
  existingFileId: string | null,
): Promise<string> {
  const blob    = new Blob([content], { type: 'application/json' });
  const size    = content.length;

  if (existingFileId) {
    // Update existing file
    const res = await fetch(
      `${DRIVE_UPLOAD_URL}/${existingFileId}?uploadType=media`,
      {
        method:  'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: content,
      }
    );
    const data = await res.json();
    return data.id ?? existingFileId;
  } else {
    // Create new file — two-part: metadata + media
    const metadata = JSON.stringify({ name: BACKUP_FILENAME, mimeType: 'application/json' });
    const boundary = '-------backup_boundary';
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      'Content-Type: application/json',
      '',
      content,
      `--${boundary}--`,
    ].join('\r\n');

    const res = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary="${boundary}"`,
      },
      body,
    });
    const data = await res.json();
    return data.id ?? '';
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Read sync metadata (last backup time, file ID, etc.) */
export async function getSyncMeta(): Promise<SyncMeta | null> {
  const raw = await AsyncStorage.getItem(SYNC_META_KEY);
  return raw ? JSON.parse(raw) : null;
}

/** Back up all module data to Google Drive. */
export async function backupToCloud(): Promise<SyncResult> {
  try {
    const token = await getAccessToken();

    // Collect all data
    const entries = await AsyncStorage.multiGet(BACKUP_KEYS);
    const payload: Record<string, string | null> = {};
    entries.forEach(([key, value]) => { payload[key] = value; });

    const backup = {
      version:    '1.0',
      backedUpAt: new Date().toISOString(),
      device:     'HumanityAI',
      data:       payload,
    };

    const content = JSON.stringify(backup);

    // Find existing file or create new
    const existingId = await findBackupFile(token);
    const fileId     = await uploadFile(token, content, existingId);

    const meta: SyncMeta = {
      lastBackupAt:    new Date().toISOString(),
      lastRestoreAt:   (await getSyncMeta())?.lastRestoreAt ?? '',
      driveFileId:     fileId,
      backupSizeBytes: content.length,
    };
    await AsyncStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));

    return {
      success: true,
      message: `Backed up ${Object.keys(payload).length} data categories to Google Drive.`,
      timestamp: meta.lastBackupAt,
      sizeBytes: content.length,
    };
  } catch (e) {
    return {
      success: false,
      message: `Backup failed: ${(e as Error).message}`,
      timestamp: new Date().toISOString(),
    };
  }
}

/** Restore all module data from Google Drive. */
export async function restoreFromCloud(): Promise<SyncResult> {
  try {
    const token = await getAccessToken();

    const fileId = await findBackupFile(token);
    if (!fileId) {
      return { success: false, message: 'No backup found in Google Drive.', timestamp: new Date().toISOString() };
    }

    const raw    = await downloadFile(token, fileId);
    const backup = JSON.parse(raw) as { version: string; data: Record<string, string | null> };

    if (!backup.data) {
      return { success: false, message: 'Backup file is invalid or empty.', timestamp: new Date().toISOString() };
    }

    // Restore each key
    const pairs: [string, string][] = Object.entries(backup.data)
      .filter(([, v]) => v !== null) as [string, string][];
    await AsyncStorage.multiSet(pairs);

    const meta: SyncMeta = {
      lastBackupAt:    (await getSyncMeta())?.lastBackupAt ?? '',
      lastRestoreAt:   new Date().toISOString(),
      driveFileId:     fileId,
      backupSizeBytes: raw.length,
    };
    await AsyncStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));

    return {
      success: true,
      message: `Restored ${pairs.length} data categories from Google Drive. Restart the app to see restored data.`,
      timestamp: meta.lastRestoreAt,
      sizeBytes: raw.length,
    };
  } catch (e) {
    return {
      success: false,
      message: `Restore failed: ${(e as Error).message}`,
      timestamp: new Date().toISOString(),
    };
  }
}

/** Format bytes to a human-readable string */
export function formatBytes(bytes: number): string {
  if (bytes < 1024)       return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
