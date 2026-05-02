// src/services/setu/VoiceCommandRouter.ts
import { NativeModules } from 'react-native';
import { cachedCall } from '../gemini';
import { speak } from '../setuService';

const { AccessibilityBridgeModule } = NativeModules;

export interface VoiceActionIntent {
  action: string;
  target: string | null;
  value: string | null;
  appPackage: string | null;
  confidence: number;
}

export async function routeVoiceCommand(transcript: string): Promise<boolean> {
  const system = `You are a phone voice controller. Parse this voice command into a structured action. Respond ONLY in JSON:
{ "action": "string", "target": "string|null", "value": "string|null", "appPackage": "string|null", "confidence": 0.0 }
Valid actions: OPEN_APP, TAP_ELEMENT, SCROLL_DOWN, SCROLL_UP, TYPE_TEXT, GO_BACK, GO_HOME, MAKE_CALL, SEND_WHATSAPP, OPEN_NOTIFICATIONS, UNKNOWN`;

  try {
    const raw = await cachedCall(
      'setu' as any,
      ['route', transcript.trim().toLowerCase()],
      [{ role: 'user', parts: [{ text: transcript }] }],
      system, 0.2
    );

    const intent: VoiceActionIntent = JSON.parse(raw.replace(/```json|```/g, '').trim());

    if (intent.action !== 'UNKNOWN' && intent.confidence > 0.8) {
      if (AccessibilityBridgeModule) {
        AccessibilityBridgeModule.performVoiceAction(JSON.stringify(intent));
        let reply = `Executing ${intent.action}`;
        if (intent.action === 'OPEN_APP') reply = `Opening application`;
        await speak(reply, 'en-US');
        return true;
      }
    } else if (intent.action === 'UNKNOWN') {
      await speak("I didn't quite catch that. Could you rephrase?", 'en-US');
      return true;
    }
  } catch (e) {
    console.error('Route error', e);
  }
  return false;
}
