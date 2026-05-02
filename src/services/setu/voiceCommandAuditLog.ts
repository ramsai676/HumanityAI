// src/services/setu/voiceCommandAuditLog.ts
import * as SecureStore from 'expo-secure-store';
import { VoiceCommandAuditEntry } from './types/VoiceCommand.types';

const AUDIT_LOG_KEY = 'setu_voice_audit_log';
const MAX_LOGS = 1000;

export async function logVoiceCommand(entry: VoiceCommandAuditEntry): Promise<void> {
  try {
    const existingStr = await SecureStore.getItemAsync(AUDIT_LOG_KEY);
    const existingLogs: VoiceCommandAuditEntry[] = existingStr ? JSON.parse(existingStr) : [];
    
    existingLogs.unshift(entry);
    
    // Keep only the latest MAX_LOGS
    if (existingLogs.length > MAX_LOGS) {
      existingLogs.length = MAX_LOGS;
    }
    
    await SecureStore.setItemAsync(AUDIT_LOG_KEY, JSON.stringify(existingLogs));
  } catch (error) {
    console.warn('Failed to save to audit log:', error);
  }
}

export async function getVoiceCommandAuditLog(): Promise<VoiceCommandAuditEntry[]> {
  try {
    const existingStr = await SecureStore.getItemAsync(AUDIT_LOG_KEY);
    return existingStr ? JSON.parse(existingStr) : [];
  } catch (error) {
    console.warn('Failed to get audit log:', error);
    return [];
  }
}

export async function clearVoiceCommandAuditLog(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(AUDIT_LOG_KEY);
  } catch (error) {
    console.warn('Failed to clear audit log:', error);
  }
}
