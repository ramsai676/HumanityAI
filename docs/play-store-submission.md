# HumanityAI — Play Store Submission Package
## Phase 21: Store Listing, Privacy Policy & Release Checklist

---

## 1. Store Listing

### App Title
```
HumanityAI - AI Well-being
```
*(Max 50 chars — 25 used)*

### Short Description (80 chars max)
```
AI that protects your mind, shields you from fake news & answers with hints.
```

### Full Description (4000 chars max)

```
HumanityAI is a unified AI ecosystem designed to put your well-being first.

Four intelligent modules work together — silently, privately, and always on your side.

━━━ 💙 SENTIENCE — Your Empathy Engine ━━━
Sentience runs in the background and monitors your emotional state as you use your phone. When it detects distress or mounting anger in your typed text, it gently steps in — offering breathing exercises, calming your screen, or suggesting you save that heated message as a draft.

• Real-time mood detection using Google Gemini AI
• Blue Protocol: breathing exercise when distress is detected
• Pause Protocol: "save as draft?" nudge when anger is high
• 7-day mood timeline with daily charts
• All processing uses your personal API key — never our servers

━━━ 🛡️ VERITAS — Your Truth Shield ━━━
Veritas silently scans the social media posts, WhatsApp forwards, and news headlines you see — and warns you before you share or believe misinformation.

• Scans Instagram, WhatsApp, Facebook, and more
• Green / Yellow / Red trust scores with specific flags
• Floating overlay badge appears over any app
• Demo content built-in — test it instantly
• Deduplication: never scans the same content twice

━━━ 🎙️ SETU — Your Voice Controller ━━━
Setu lets you control your entire phone by voice — in Telugu, Hindi, Tamil, Malayalam, Kannada, Bengali, and English. No fumbling with menus.

• Real voice recording with OpenAI Whisper transcription
• Calls, messages, search, navigation, weather, app launch
• Text-to-speech responses in your language
• 8 supported languages including 6 Indian regional languages
• Works completely hands-free

━━━ 🧠 ANANT — Your Hint Mentor ━━━
Anant is a Socratic AI tutor that never gives you direct answers — only increasingly precise hints. Every problem you crack yourself builds real, lasting understanding.

• Math, Coding, Science, Life decisions, and more
• Auto-detects your subject domain
• Full session history with progress tracking
• Daily streak system to keep you learning
• Powered by Google Gemini

━━━ YOUR PRIVACY, ALWAYS ━━━
HumanityAI is built on a simple principle: your data is yours. All emotional analysis runs through your personal Gemini API key — nothing goes to our servers. Mood records, threat history, and chat sessions are stored only on your device. You can export or delete everything at any time.

━━━ MORE FEATURES ━━━
✓ Dark, Light & System theme
✓ Full offline mode — cached responses when disconnected
✓ Google Drive cloud backup & restore
✓ In-app notification center
✓ Weekly well-being analytics dashboard
✓ App lock with PIN & biometrics (Face ID / Fingerprint)
✓ Hindi, Telugu & English interface
✓ Home screen widget showing mood & threat status

HumanityAI is open to developers — all AI calls use standard Google Gemini and OpenAI Whisper APIs. Bring your own keys.
```

---

## 2. Store Metadata

### Category
```
Health & Fitness (primary)
Productivity (secondary)
```

### Content Rating
```
Everyone (PEGI 3 / Everyone)
```
*No violence, no user-generated content shared publicly, no in-app purchases.*

### Tags / Keywords
```
mental health, AI assistant, fact check, voice control, emotional wellness,
misinformation, mood tracker, AI tutor, Telugu, Hindi, well-being
```

### Contact Email
```
support@humanityai.app
```

### Privacy Policy URL
```
https://humanityai.app/privacy
```

---

## 3. Privacy Policy (Full Text)

```
HUMANITYAI PRIVACY POLICY
Last updated: January 2026

1. DATA WE COLLECT
HumanityAI stores all user data exclusively on the user's device using 
AsyncStorage. We do not operate servers that receive, store, or process 
your personal data.

2. THIRD-PARTY SERVICES
The app uses:
  - Google Gemini API (via your personal API key) for AI analysis
  - OpenAI Whisper API (optional, via your personal API key) for voice STT
  - Google Sign-In for authentication
  - Google Drive API (optional) for personal cloud backup

All API calls are made directly from your device to these providers using 
your own API credentials. HumanityAI does not see, log, or intercept these 
requests.

3. ACCESSIBILITY SERVICE (ANDROID)
The Android Accessibility Service is used for two purposes:
  - Phase 4/22: Reading visible screen text from social media apps to perform local misinformation analysis.
  - Phase 22: Enabling system-level automation (calls, messaging) in response to your voice commands.
This text is never transmitted to any HumanityAI server. It is sent to the Google Gemini API using your personal API key.

4. FOREGROUND SERVICE (ANDROID)
HumanityAI uses a Foreground Service (`specialUse`) to maintain active well-being monitoring (Sentience) and truth analysis (Veritas) while the app is in the background. This ensures you are protected from misinformation and supported emotionally at all times.

5. GOOGLE DRIVE BACKUP (OPTIONAL)
If you choose to use cloud backup, data is stored in your personal Google 
Drive account as "HumanityAI_Backup.json". Only you can access this file. 
HumanityAI has no access to your Google Drive data.

5. DATA DELETION
All data can be deleted at any time via Profile → Delete all data.
This permanently removes all records from your device.

6. CHILDREN
HumanityAI is not directed at children under 13.

7. CONTACT
privacy@humanityai.app
```

---

## 4. Release Checklist

### Assets Required
- [ ] `assets/icon.png` — 1024×1024px
- [ ] `assets/adaptive-icon.png` — 1024×1024px (Android)  
- [ ] `assets/splash.png` — 1284×2778px
- [ ] `assets/notification-icon.png` — 96×96px (white on transparent)
- [ ] 8 Play Store screenshots — 1080×1920px each
- [ ] Feature graphic — 1024×500px

### Screenshot Scenes (8 recommended)
1. Home dashboard — all 4 modules active
2. Sentience — mood timeline with breathing exercise
3. Veritas — scanning a news headline (red threat result)
4. Setu — mic active with waveform animation
5. Anant — Socratic chat with "Coding" domain
6. Analytics dashboard — weekly well-being score
7. Notifications center — mixed Sentience + Veritas alerts
8. Theme picker — dark vs light comparison

### Technical Checklist
- [ ] `GEMINI_API_KEY` replaced with onboarding flow key entry
- [ ] `GOOGLE_WEB_CLIENT_ID` set correctly
- [ ] `google-services.json` in `android/app/`
- [ ] EAS project ID set in `app.json`
- [ ] `eas build --profile production --platform android` succeeds
- [ ] App Bundle (AAB) signed with release keystore
- [ ] Target SDK 34
- [ ] Privacy policy URL live at `https://humanityai.app/privacy`
- [ ] Content rating questionnaire completed in Play Console

### Play Console Steps
1. Create app in Play Console (https://play.google.com/console)
2. Fill store listing (title, description, screenshots above)
3. Set content rating → complete questionnaire → submit
4. Add privacy policy URL
5. Upload AAB via `eas submit --platform android`
6. Complete data safety section (see below)
7. Submit for review (typically 1-3 days)

### Data Safety Section (Play Console)
| Data type | Collected | Shared | Purpose |
|-----------|-----------|--------|---------|
| Health & fitness (mood) | Yes | No | App functionality |
| Voice or sound recordings | Yes | No — sent to your OpenAI key | App functionality |
| App activity | Yes | No | App functionality |
| Files and docs | Optional | No — your Google Drive only | Backup |

---

## 5. EAS Submit Command

```bash
# Build production AAB
eas build --profile production --platform android

# Submit to Play Store (internal track first)
eas submit --platform android --latest

# Or specify a specific build
eas submit --platform android --id <build-id>
```

---

## 6. Version Naming Convention

```
v1.0.0  — Initial release (all 17 phases)
v1.1.0  — Minor feature additions
v1.0.x  — Bug fixes only
```

Current: `v1.0.0` (versionCode: 1 in app.json)
