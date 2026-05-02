// src/services/sentience/PassiveMoodEngine.ts
import { NativeEventEmitter, NativeModules } from 'react-native';
import * as Notifications from 'expo-notifications';
import { cachedCall } from '../gemini';
import { getSentienceSettings, appendMoodRecord, type MoodRecord } from '../sentienceService';
import { EphemeralMemory } from '../PrivacyGuard';

const { DeviceEventManagerModule } = NativeModules;
const eventEmitter = DeviceEventManagerModule ? new NativeEventEmitter(DeviceEventManagerModule as any) : null;

let buffer: Array<{pkg: string, text: string, time: number}> = [];
let analysisInterval: any = null;

export function startPassiveMoodEngine() {
  if (!eventEmitter) return;
  
  eventEmitter.addListener('onPassiveContentUpdate', async (event: {appPackage: string, contentType: string, extractedText: string, timestamp: number}) => {
    const settings = await getSentienceSettings();
    if (!settings.enabled) return;
    
    buffer.push({ pkg: event.appPackage, text: event.extractedText, time: event.timestamp });
    
    const tenMinsAgo = Date.now() - 10 * 60 * 1000;
    buffer = buffer.filter(b => b.time > tenMinsAgo);
  });

  if (!analysisInterval) {
    analysisInterval = setInterval(runPassiveBatch, 5 * 60 * 1000);
  }
}

export async function runPassiveBatch() {
  const settings = await getSentienceSettings();
  if (!settings.enabled || buffer.length === 0) return;

  const currentSources = [...new Set(buffer.map(b => b.pkg))];
  const mem = new EphemeralMemory(buffer.map(b => `[${b.pkg}]: ${b.text}`).join('\n\n'));
  buffer = [];

  const system = `You are an emotional intelligence engine. Based on the following content a person has been reading/watching/messaging in the last few minutes, infer their current emotional state. Respond ONLY in JSON:
{ "dominantMood": "joy|sadness|anger|fear|surprise|neutral", "moodScore": 0, "emotionalSignals": ["",""], "stressIndicators": ["",""], "recommendedAction": "string|null", "confidence": 0 }`;

  try {
    const raw = await cachedCall(
        'sentience' as any,
        ['passive', Date.now().toString()],
        [{ role: 'user', parts: [{ text: mem.get() }] }],
        system, 0.4
    );

    mem.clear();

    if (!raw) return; // offline or empty response — skip silently

    // Robustly extract JSON from response
    let result: any = null;
    try {
      result = JSON.parse(raw.trim());
    } catch {
      const start = raw.indexOf('{');
      const end = raw.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        try { result = JSON.parse(raw.slice(start, end + 1)); } catch { /* skip */ }
      }
    }
    if (!result) return;

    if (result.confidence > 0.6) {
      const record: MoodRecord & { isPassive?: boolean, sources?: string[] } = {
        timestamp: new Date().toISOString(),
        emotion: result.dominantMood,
        distressScore: result.stressIndicators.length > 0 ? (100 - result.moodScore)/100 : 0,
        angerScore: result.dominantMood === 'anger' ? 0.8 : 0,
        summary: result.recommendedAction || "Analyzed from background activity",
        insight: result.emotionalSignals?.join(', ') || '',
        intervention: result.stressIndicators.length > 2 ? 'blue_protocol' : 'none',
        textSampleSize: 100,
        isPassive: true,
        sources: currentSources,
      };
      
      await appendMoodRecord(record);

      if (result.stressIndicators.length > 2 && settings.notifyOnDistress) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '🤖 Sentience noticed something',
            body: 'Sentience noticed you might be stressed. Tap for a 2-min breathing exercise.',
            data: { screen: 'sentience' }
          },
          trigger: null,
        });
      } else if (result.moodScore < 30) {
        await Notifications.scheduleNotificationAsync({
            content: {
              title: '💡 Anant is here for you',
              body: 'Tough hour? Anant is ready to talk it out.',
              data: { screen: 'anant' }
            },
            trigger: null,
          });
      }
    }
  } catch (e) {
    mem.clear();
    console.error('Passive Mood Error', e);
  }
}
