// src/constants/api.ts
// ⚠️  Replace placeholder values with your actual credentials before running.

export const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_MODEL = 'gemini-2.5-flash';   // fast + cheap for real-time use

// Google Sign-In OAuth Web Client ID (from Google Cloud Console)
// Used by @react-native-google-signin/google-signin
export const GOOGLE_WEB_CLIENT_ID = '572292550920-l198nrp5paul277anfc5shegha628801.apps.googleusercontent.com';

// Thresholds for module triggers
export const THRESHOLDS = {
  sentience: {
    distressScore: 0.65,     // Gemini score above this fires "Blue Protocol"
    angerScore: 0.75,        // fires "Pause Protocol"
    analysisIntervalMs: 60_000,  // analyse accumulated text every 60s
  },
  veritas: {
    misinfoScore: 0.70,      // fire warning notification above this
    scanIntervalMs: 15_000,   // scan visible screen text every 15s to respect Google Free Tier limits
  },
};

// OpenAI Whisper — real Speech-to-Text for Setu voice input (Phase 10)
// Get your key: https://platform.openai.com/api-keys
// Leave as placeholder to use manual text input fallback.
export const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY || '';
