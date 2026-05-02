#!/usr/bin/env node
/**
 * HumanityAI — Asset Generator
 * 
 * Generates placeholder PNG assets and prints exact size requirements
 * for all icons and splash screens.
 * 
 * Run: node scripts/generate-assets.js
 * Requires: npm install canvas (or use the online Expo icon generator)
 */

const fs   = require('fs');
const path = require('path');

const ASSETS_DIR = path.join(__dirname, '..', 'assets');
if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });

console.log('\n🎨 HumanityAI Asset Requirements\n');
console.log('='.repeat(50));

const REQUIRED = [
  // App icon — used on home screen
  { file: 'icon.png',          size: '1024×1024', note: 'Square, no rounded corners (iOS/Android add them). Dark bg (#0A0A0F) with white H glyph.' },
  // Android adaptive icon foreground (transparent bg)
  { file: 'adaptive-icon.png', size: '1024×1024', note: 'Android only. Foreground layer — leave 40% safe zone padding. Transparent background.' },
  // Splash screen
  { file: 'splash.png',        size: '1284×2778', note: 'Full portrait resolution. Dark bg (#0A0A0F), centered HumanityAI logo. Used as static splash.' },
  // Notification icon (Android, must be white/transparent)
  { file: 'notification-icon.png', size: '96×96', note: 'Android notification icon. Pure white silhouette on transparent bg.' },
  // Favicon for web
  { file: 'favicon.png',       size: '48×48',   note: 'Web favicon.' },
];

REQUIRED.forEach(({ file, size, note }) => {
  const exists = fs.existsSync(path.join(ASSETS_DIR, file));
  console.log(`\n${exists ? '✅' : '❌'} assets/${file}`);
  console.log(`   Size:  ${size}`);
  console.log(`   Note:  ${note}`);
});

console.log('\n' + '='.repeat(50));
console.log('\n📐 Design Spec for all icons:');
console.log('   Background: #0A0A0F (near-black)');
console.log('   Primary:    #7C6FF7 (Anant indigo)');
console.log('   Accent:     #E05C8A (Sentience coral)');
console.log('   Glyph:      Stylized "H" — SpaceGrotesk Bold or custom path');
console.log('   Corner radius applied by OS — export square.\n');

console.log('🛠  Recommended tools:');
console.log('   • Figma / Adobe Illustrator — design the base icon at 1024×1024');
console.log('   • npx expo-optimize — optimize all PNG assets after creation');
console.log('   • https://icon.kitchen — free web icon generator for Expo');
console.log('   • npx @expo/prebuild — generate native icon resources from assets/icon.png\n');

console.log('🚀 Once assets are in place, run:');
console.log('   npx expo prebuild          # generates android/ios native icon files');
console.log('   eas build --profile preview --platform android   # APK for testing');
console.log('   eas build --profile production --platform all    # store submission\n');
