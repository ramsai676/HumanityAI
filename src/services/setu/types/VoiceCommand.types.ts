// src/services/setu/types/VoiceCommand.types.ts

export type VoiceControlMode = 'standard' | 'elderly' | 'researcher';

export type IntentCategory =
  | 'OPEN_APP'
  | 'CALL_CONTACT'
  | 'SEND_MESSAGE'
  | 'ADJUST_SETTING'
  | 'READ_SCREEN'
  | 'OPEN_URL'
  | 'EMERGENCY_ALERT'
  | 'UNKNOWN';

export interface ParsedVoiceIntent {
  intent: IntentCategory;
  target?: string;
  parameters?: Record<string, any>;
  confidence: number;
  detectedLanguage: string;
}

export interface VoiceCommandAuditEntry {
  id: string;
  timestamp: string;
  transcript: string;
  detectedLanguage: string;
  mode: VoiceControlMode;
  parsedIntent: ParsedVoiceIntent;
  executionSuccess: boolean;
  errorMessage?: string;
}
