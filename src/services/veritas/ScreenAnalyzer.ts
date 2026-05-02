// src/services/veritas/ScreenAnalyzer.ts
import { NativeEventEmitter, NativeModules } from 'react-native';
import { scanContent, getVeritasSettings } from '../veritasService';
import { EphemeralMemory } from '../PrivacyGuard';

const { DeviceEventManagerModule } = NativeModules;
const eventEmitter = DeviceEventManagerModule ? new NativeEventEmitter(DeviceEventManagerModule as any) : null;

export function startScreenAnalyzer() {
  if (!eventEmitter) return;
  
  eventEmitter.addListener('onScreenContentUpdate', async (event: {appPackage: string, extractedText: string, timestamp: number}) => {
    const settings = await getVeritasSettings();
    if (!settings.enabled) return;

    let source = 'System';
    if(event.appPackage.includes('whatsapp')) source = 'WhatsApp';
    else if(event.appPackage.includes('instagram')) source = 'Instagram';
    else if(event.appPackage.includes('facebook')) source = 'Facebook';

    if ((source === 'WhatsApp' && !settings.scanWhatsApp) ||
        (source === 'Instagram' && !settings.scanInstagram) ||
        (source === 'Facebook' && !settings.scanFacebook)) {
      return;
    }

    const memory = new EphemeralMemory(event.extractedText);
    
    // Background execution via existing Veritas logic
    await scanContent(memory.get(), source);
    
    // Execute Privacy Guard
    memory.clear();
  });
}
