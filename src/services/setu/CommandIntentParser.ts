// src/services/setu/CommandIntentParser.ts

import { cachedCall } from '../gemini';
import { ParsedVoiceIntent } from './types/VoiceCommand.types';

export async function parseAdvancedVoiceIntent(
  transcript: string,
  detectedLanguage: string = 'en',
  mode: string = 'standard'
): Promise<ParsedVoiceIntent> {
  const system = `You are Setu, an intelligent voice assistant processing commands from a user.
The user is currently in "${mode}" mode.
Classify their command into exactly one of these intents:
OPEN_APP, CALL_CONTACT, SEND_MESSAGE, ADJUST_SETTING, READ_SCREEN, OPEN_URL, EMERGENCY_ALERT, UNKNOWN.

Return ONLY valid JSON matching this schema:
{
  "intent": "OPEN_APP", // MUST be one of the enums
  "target": "WhatsApp", // name of contact, app, or setting
  "parameters": {}, // any extra details like message body {"body": "I'll be late"}
  "confidence": 0.95, // 0.0 to 1.0
  "detectedLanguage": "${detectedLanguage}"
}`;

  const raw = await cachedCall(
    'setu',
    ['setu_advanced', transcript.trim().toLowerCase(), mode],
    [{ role: 'user', parts: [{ text: `Transcript: "${transcript}"` }] }],
    system,
    0.3,
    { text: transcript }
  );

  if (!raw) {
    return {
      intent: 'UNKNOWN',
      confidence: 0,
      detectedLanguage,
    };
  }

  try {
    const data = JSON.parse(raw.replace(/```json|```/g, '').trim());
    return {
      intent: data.intent || 'UNKNOWN',
      target: data.target,
      parameters: data.parameters || {},
      confidence: typeof data.confidence === 'number' ? data.confidence : 1.0,
      detectedLanguage: data.detectedLanguage || detectedLanguage,
    } as ParsedVoiceIntent;
  } catch (err) {
    return {
      intent: 'UNKNOWN',
      confidence: 0,
      detectedLanguage,
    };
  }
}
