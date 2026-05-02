// src/services/setu/VoiceCommandEngine.ts

import * as WhisperService from '../whisperService';
import { routeVoiceCommand } from './VoiceCommandRouter';
import { getSetuSettings } from '../setuService';

let isEngineRunning = false;

export async function startVoiceEngine() {
  if (isEngineRunning) return;
  isEngineRunning = true;
  
  listenLoop();
}

export function stopVoiceEngine() {
  isEngineRunning = false;
  WhisperService.cancelRecording();
}

async function listenLoop() {
  while (isEngineRunning) {
    try {
      await WhisperService.startRecording();
      // Record for 4 seconds chunks
      await new Promise(resolve => setTimeout(resolve, 4000));
      
      const stt = await WhisperService.stopAndTranscribe(null); // Auto detect language
      const transcript = stt.transcript.toLowerCase().trim();
      
      const settings = await getSetuSettings();
      const mode = (settings as any).voiceControlMode || 'standard';
      
      // Basic Wake word verification
      if (transcript.startsWith('setu') || transcript.startsWith('hey setu')) {
        // Route directly to Accessibility Service Router
        await routeVoiceCommand(transcript);
        
        // Pause to avoid reading out its own output
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
    } catch (e) {
      console.warn("Voice Engine Loop Error:", e);
      await new Promise(resolve => setTimeout(resolve, 2000)); // Cool down
    }
  }
}
