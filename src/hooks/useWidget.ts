// src/hooks/useWidget.ts
// Pushes cross-module stats to the Android home screen widget.
// Call once in home.tsx on mount and after any module update.

import { NativeModules, Platform } from 'react-native';
import { getMoodHistory, emotionToEmoji } from '../services/sentienceService';
import { getVeritasSummary } from '../services/veritasService';
import { getProgress } from '../services/anantStorage';

const { HumanityWidget } = NativeModules;

export async function pushWidgetUpdate(): Promise<void> {
  if (Platform.OS !== 'android' || !HumanityWidget) return;

  try {
    const [moodH, veritasS, anantP] = await Promise.all([
      getMoodHistory(),
      getVeritasSummary(),
      getProgress(),
    ]);

    const latest   = moodH[moodH.length - 1];
    const moodText = latest
      ? `${emotionToEmoji(latest.emotion)}  ${latest.emotion.charAt(0).toUpperCase() + latest.emotion.slice(1)}`
      : '😐  Neutral';

    const threats = String(veritasS.redCount + veritasS.yellowCount);
    const hints   = String(anantP.totalHints);
    const streak  = String(anantP.streak);

    HumanityWidget.update(moodText, threats, hints, streak);
  } catch (e) {
    console.warn('useWidget: pushWidgetUpdate failed', e);
  }
}

export function useWidget() {
  return { pushWidgetUpdate };
}
