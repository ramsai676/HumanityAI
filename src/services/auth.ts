// src/services/auth.ts
// Google Sign-In via @react-native-google-signin/google-signin

import {
  GoogleSignin,
  statusCodes,
  type SignInResponse,
} from '@react-native-google-signin/google-signin';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GOOGLE_WEB_CLIENT_ID } from '../constants/api';
import { Platform } from 'react-native';

const USER_KEY = 'humanity_ai_user';

export interface HumanityUser {
  id: string;
  name: string;
  email: string;
  photo: string | null;
  signedInAt: string;
}

// ─── Configure (call once at app startup in _layout.tsx) ─────────────────────
export function configureGoogleSignIn(): void {
  if (Platform.OS === 'web') return;
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    offlineAccess: true,
    scopes: ['profile', 'email'],
  });
}

// ─── Sign In ─────────────────────────────────────────────────────────────────
export async function signInWithGoogle(): Promise<HumanityUser> {
  if (Platform.OS === 'web') {
    // Web preview mode — no native Play Services available
    const user: HumanityUser = {
      id: 'web-preview',
      name: 'Web Preview User',
      email: 'preview@humanity.ai',
      photo: null,
      signedInAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    return user;
  }

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response: SignInResponse = await GoogleSignin.signIn();

    if (!response.data) {
      throw new Error('Google Sign-In failed: no user data returned.');
    }

    const { user: gUser } = response.data;

    const user: HumanityUser = {
      id: gUser.id,
      name: gUser.name ?? 'User',
      email: gUser.email,
      photo: gUser.photo ?? null,
      signedInAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    return user;

  } catch (error: any) {
    // If it's a developer error (EAS SHA-1 mismatch), bypass to allow testing
    if (error && error.code === '10') {
      const fallbackUser: HumanityUser = {
        id: 'eas-preview',
        name: 'Humanity Tester (Bypass)',
        email: 'tester@humanity.ai',
        photo: null,
        signedInAt: new Date().toISOString(),
      };
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(fallbackUser));
      return fallbackUser;
    }
    throw error;
  }
}

// ─── Sign Out ─────────────────────────────────────────────────────────────────
export async function signOut(): Promise<void> {
  if (Platform.OS !== 'web') {
    await GoogleSignin.signOut();
  }
  await AsyncStorage.removeItem(USER_KEY);
}

// ─── Get persisted user (fast — no network) ───────────────────────────────────
export async function getStoredUser(): Promise<HumanityUser | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as HumanityUser;
  } catch {
    return null;
  }
}

// ─── Check if already signed in (Google session) ─────────────────────────────
export async function isSignedIn(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const user = await GoogleSignin.getCurrentUser();
    return user !== null;
  } catch {
    return false;
  }
}

// ─── Error code helper ────────────────────────────────────────────────────────
export function getGoogleSignInError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: string }).code;
    switch (code) {
      case statusCodes.SIGN_IN_CANCELLED:
        return 'Sign-in was cancelled.';
      case statusCodes.IN_PROGRESS:
        return 'Sign-in already in progress.';
      case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        return 'Google Play Services not available or outdated.';
      default:
        return `Google sign-in error: ${code}`;
    }
  }
  return 'An unexpected error occurred during sign-in.';
}
