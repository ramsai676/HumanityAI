<!-- header:start -->
<p align="center">
  <img src=".github/banner.png" alt="HumanityAI: One AI companion for well-being: chat, mood tracking, a scam scanner and voice control in 8 languages." width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/-TypeScript-1f2937?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
</p>

<!-- header:end -->

### A Unified AI Ecosystem for Human Well-Being
*React Native (Expo) · Google Gemini · OpenAI Whisper · Android Native*

---

## All 22 Phases Complete ✅

| # | Phase |
|---|-------|
| 1  | Scaffold, Google Sign-In, tab shell, Anant chatbot |
| 2  | Anant history, domain detection, progress tracking |
| 3  | Sentience background service, mood timeline, breathing |
| 4  | Veritas scanner, threat feed, dedup cache |
| 5  | Setu voice controller, TTS, 8 languages |
| 6  | Android Accessibility Service (Kotlin + RN bridge) |
| 7  | 5-step onboarding with permissions |
| 8  | Profile screen — stats, export, privacy |
| 9  | Animated splash, EAS build config |
| 10 | Whisper STT + live audio waveform |
| 11 | Android home screen widget |
| 12 | In-app notification center |
| 13 | Multi-language UI (English / Telugu / Hindi) |
| 14 | Offline mode — LRU cache + request queue |
| 15 | Dark / Light / System theme |
| 16 | Haptic feedback — custom patterns per module |
| 17 | App lock — PIN + Face ID / fingerprint |
| 18 | Analytics dashboard — weekly well-being report |
| 19 | Cloud sync — Google Drive backup & restore |
| 20 | Share & export — mood report, threat log, JSON |
| 21 | Play Store submission prep |
| 22 | Deep Phone Intelligence — Accessibility & Automation |

---

## Quick Start

### 1. Install
```bash
npm install
npx expo install \
  @expo-google-fonts/space-grotesk \
  @expo-google-fonts/inter \
  expo-file-system \
  expo-haptics \
  expo-local-authentication \
  expo-sharing \
  @react-native-community/netinfo
```

### 2. API keys — `src/constants/api.ts`
```ts
export const GEMINI_API_KEY       = 'YOUR_KEY';
export const GOOGLE_WEB_CLIENT_ID = 'YOUR_ID.apps.googleusercontent.com';
export const OPENAI_API_KEY       = 'sk-...';   // optional
```

### 3. Firebase
Place `google-services.json` in `android/app/`

### 4. Run
```bash
npx expo start              # Expo Go
npx expo run:android        # Full build
```

---

## Full Project Structure
```
HumanityAI/
├── app/
│   ├── _layout.tsx
│   ├── (auth)/login.tsx
│   ├── (onboarding)/index.tsx
│   ├── (tabs)/
│   │   ├── home.tsx          ← Analytics shortcut + bell
│   │   ├── sentience.tsx
│   │   ├── veritas.tsx
│   │   ├── setu.tsx          ← Whisper STT + waveform
│   │   ├── anant.tsx
│   │   └── profile.tsx       ← All settings + sync + share
│   ├── analytics.tsx         ← Phase 18: Weekly report + charts
│   ├── sync.tsx              ← Phase 19: Google Drive backup
│   ├── notifications.tsx
│   ├── language.tsx
│   ├── theme.tsx
│   └── lock.tsx
│
├── src/
│   ├── services/
│   │   ├── gemini.ts              ← Cache-first AI calls
│   │   ├── analyticsService.ts    ← Phase 18: Data aggregation
│   │   ├── cloudSync.ts           ← Phase 19: Drive backup
│   │   ├── exportService.ts       ← Phase 20: Share/export
│   │   ├── networkMonitor.ts
│   │   ├── haptics.ts
│   │   ├── appLock.ts
│   │   ├── sentienceService.ts
│   │   ├── veritasService.ts
│   │   ├── setuService.ts
│   │   ├── whisperService.ts
│   │   ├── anantStorage.ts
│   │   ├── notificationCenter.ts
│   │   └── cache/
│   │       ├── responseCache.ts
│   │       └── offlineQueue.ts
│   ├── hooks/
│   │   ├── useAuth.tsx
│   │   ├── useTheme.tsx
│   │   ├── useNetwork.tsx
│   │   ├── useWidget.ts
│   │   └── useAccessibility.ts
│   ├── components/
│   │   ├── AnimatedSplash.tsx
│   │   └── AppLockScreen.tsx
│   └── i18n/
│       ├── strings.ts
│       └── useTranslation.tsx
│
├── android/
│   └── app/src/main/
│       ├── java/com/humanityai/app/
│       │   ├── accessibility/   ← Java service + bridge
│       │   └── widget/          ← Home screen widget
│       └── res/
│
└── docs/
    └── play-store-submission.md  ← Phase 21: Full submission guide
```

---

## Phase 18 — Analytics

`analyticsService.ts` aggregates all module data into 7-day time-series using `date-fns`. Builds a `WeeklyReport` with daily bar chart data per module, a composite well-being score (0–100), and a trend indicator (up/down/stable). The `analytics.tsx` screen renders spring-animated bar charts using `Animated.Value`, a circular well-being dial, stat cards, and module breakdown sections.

## Phase 19 — Cloud Sync

`cloudSync.ts` uses the Google Drive REST API v3 with the user's OAuth token from Google Sign-In. Backs up all 10 AsyncStorage keys to `HumanityAI_Backup.json` in the user's Drive root. Restore overwrites local data. No HumanityAI server is ever involved.

## Phase 20 — Share & Export

`exportService.ts` provides 5 export functions:
- `shareMoodReport()` — last 30 mood records as formatted text
- `shareWeeklyReport()` — full weekly summary as plain text  
- `exportAnantSessions()` — all chat sessions as a JSON file (uses expo-sharing)
- `exportAllData()` — complete JSON export of all 4 modules
- `shareThreatLog()` — last 20 threats with verdicts and flags

## Phase 21 — Play Store

`docs/play-store-submission.md` contains: full store listing (title, short description, 4000-char description), privacy policy text, data safety section answers, screenshot scene guide (8 screens), technical pre-launch checklist, and EAS submit commands. Ready to copy-paste into Play Console.

## Phase 22 — Deep Phone Intelligence

Phase 22 implements full system-level interaction via a custom Android Accessibility Service (`HumanityAccessibilityService.kt`). 
- **Voice-to-Action:** Setu can now execute native phone actions (calls, WhatsApp, system settings) by parsing Gemini intents.
- **Background Monitoring:** A foreground monitoring service (`HumanityBackgroundService.kt`) provides real-time emotional and truth analysis even when the app is minimized.
- **Privacy First:** System interactions are audited locally in `voiceCommandAuditLog.ts` and use the `PrivacyGuard.ts` ephemeral memory pattern.

---

## All API Keys

| Key | Source | Required |
|-----|--------|----------|
| `GEMINI_API_KEY` | aistudio.google.com | ✅ Yes |
| `GOOGLE_WEB_CLIENT_ID` | console.cloud.google.com | ✅ Yes |
| `OPENAI_API_KEY` | platform.openai.com | ⬜ Optional (Whisper) |
| `google-services.json` | Firebase console | ✅ Yes (Android) |

---

## Build & Submit

```bash
# Development build (all native features)
eas build --profile development --platform android

# Production AAB for Play Store
eas build --profile production --platform android

# Submit to Play Store
eas submit --platform android --latest
```

See `docs/play-store-submission.md` for the full checklist.
