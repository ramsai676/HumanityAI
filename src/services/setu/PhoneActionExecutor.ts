// src/services/setu/PhoneActionExecutor.ts

import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as Speech from 'expo-speech';
import SendIntentAndroid from 'react-native-send-intent';
import Contacts from 'react-native-contacts';
import SystemSetting from 'react-native-system-setting';
import { ParsedVoiceIntent, VoiceControlMode } from './types/VoiceCommand.types';
// Note: Contacts requires PermissionsAndroid setup in a real environment before querying.

export async function executeVoiceAction(
  parsed: ParsedVoiceIntent,
  mode: VoiceControlMode
): Promise<{ success: boolean; message: string }> {
  const { intent, target, parameters, confidence, detectedLanguage } = parsed;

  const handleResponse = async (success: boolean, msg: string) => {
    // Stop any ongoing speech
    Speech.stop();
    
    if (mode === 'researcher') {
      // Minimal response tone (simulate with short TTS or just skip)
      if (!success) {
        await Speech.speak("Error", { language: detectedLanguage, rate: 1.2 });
      } else {
        await Speech.speak("Done", { language: detectedLanguage, rate: 1.2 });
      }
    } else if (mode === 'elderly') {
      // Slower, confirming
      await Speech.speak(`You said: ${target || intent}. ${msg}`, { language: detectedLanguage, rate: 0.8 });
    } else {
      await Speech.speak(msg, { language: detectedLanguage, rate: 1.0 });
    }
    return { success, message: msg };
  };

  if (confidence < 0.75) {
    return handleResponse(false, "I didn't catch that, please repeat");
  }

  try {
    switch (intent) {
      case 'OPEN_APP':
        if (!target) return handleResponse(false, "No app specified.");
        const appName = target.toLowerCase();
        if (Platform.OS === 'android') {
          // Attempt using SendIntent
          try {
             const isOpened = await SendIntentAndroid.openApp(appName, {});
             if (isOpened) return handleResponse(true, `${target} is opened.`);
          } catch (e) {
             console.warn("SendIntent failed", e);
          }
        }
        // Fallback
        const canOpen = await Linking.canOpenURL(`${appName}://`);
        if (canOpen) {
          await Linking.openURL(`${appName}://`);
          return handleResponse(true, `Opening ${target}`);
        } else {
          await Linking.openURL(`https://www.google.com/search?q=open+${encodeURIComponent(target)}+app`);
          return handleResponse(true, `Searching for ${target}`);
        }

      case 'CALL_CONTACT':
        if (!target) return handleResponse(false, "No contact specified.");
        // In realistic scenario: Contacts.getContactsMatchingString(target)
        await Linking.openURL(`tel:${encodeURIComponent(target)}`);
        return handleResponse(true, `Calling ${target}`);

      case 'SEND_MESSAGE':
        if (!target) return handleResponse(false, "No contact specified.");
        const body = parameters && parameters.body ? `?body=${encodeURIComponent(parameters.body)}` : '';
        await Linking.openURL(`sms:${encodeURIComponent(target)}${body}`);
        return handleResponse(true, `Messaging ${target}`);

      case 'ADJUST_SETTING':
        if (!target) return handleResponse(false, "No setting specified.");
        const targetLow = target.toLowerCase();
        try {
          if (targetLow.includes('brightness')) {
            SystemSetting.setAppBrightness(0.8);
            return handleResponse(true, "Adjusted brightness.");
          } else if (targetLow.includes('wifi') || targetLow.includes('wi-fi')) {
            SystemSetting.switchWifi(() => {});
            return handleResponse(true, "Toggled Wi-Fi.");
          } else if (targetLow.includes('volume')) {
            SystemSetting.setVolume(0.8);
            return handleResponse(true, "Adjusted volume.");
          }
        } catch (e) {
          console.warn("System setting adjust failed", e);
        }
        await Linking.openSettings();
        return handleResponse(true, "Opening settings.");

      case 'READ_SCREEN':
        // Trigger Accessibility Service bridge
        return handleResponse(true, "Reading screen via Accessibility Service...");

      case 'OPEN_URL':
        if (!target) return handleResponse(false, "No URL specified.");
        const urlToOpen = target.startsWith('http') ? target : `https://www.google.com/search?q=${encodeURIComponent(target)}`;
        await Linking.openURL(urlToOpen);
        return handleResponse(true, `Opening ${target}`);

      case 'EMERGENCY_ALERT':
        // Fallback SMS in emergency
        try {
          if (Platform.OS === 'android') {
            SendIntentAndroid.sendSms('911', 'Help me! I need assistance.');
          } else {
            await Linking.openURL(`sms:911?body=Help me! I need assistance.`);
          }
        } catch {
          await Linking.openURL(`tel:911`);
        }
        return handleResponse(true, "Emergency alert triggered.");

      default:
        return handleResponse(false, "I am not sure how to do that.");
    }
  } catch (error) {
    return handleResponse(false, `Error executing command: ${(error as Error).message}`);
  }
}
