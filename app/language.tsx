// app/language.tsx — Phase 13: App UI language picker

import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation, LOCALE_OPTIONS } from '../src/i18n/useTranslation';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';

export default function LanguageScreen() {
  const router = useRouter();
  const { locale, setLocale, t } = useTranslation();

  const handleSelect = async (code: typeof LOCALE_OPTIONS[number]['code']) => {
    await setLocale(code);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg0 }}>
      <StatusBar style="light" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={20} color={COLORS.text2} />
        </TouchableOpacity>
        <Text style={styles.title}>App Language</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: 10, paddingBottom: 40 }}>
        <Text style={styles.subtitle}>
          Choose the language for all HumanityAI interface text.
          This does not affect Setu voice recognition — set that separately in the Setu tab.
        </Text>

        {LOCALE_OPTIONS.map(option => {
          const selected = locale === option.code;
          return (
            <TouchableOpacity
              key={option.code}
              style={[styles.card, selected && styles.cardSelected]}
              onPress={() => handleSelect(option.code)}
              activeOpacity={0.8}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.cardLabel, selected && { color: COLORS.anant }]}>
                  {option.nativeLabel}
                </Text>
                <Text style={styles.cardSub}>{option.label}</Text>
              </View>
              {selected && (
                <Ionicons name="checkmark-circle" size={22} color={COLORS.anant} />
              )}
            </TouchableOpacity>
          );
        })}

        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={14} color={COLORS.anant} />
          <Text style={styles.noteText}>
            More languages coming soon. If you'd like to contribute a translation, contact us via the app feedback button.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: SPACING.lg, paddingTop: 56, paddingBottom: SPACING.md,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20, color: COLORS.text1 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text2, lineHeight: 20, marginBottom: 8 },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg,
    padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border,
  },
  cardSelected: { borderColor: COLORS.anant + '60', backgroundColor: COLORS.anant + '0D' },
  cardLabel: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: COLORS.text1 },
  cardSub: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text3 },
  note: { flexDirection: 'row', gap: 8, backgroundColor: COLORS.anant + '10', borderRadius: RADIUS.md, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.anant + '30', alignItems: 'flex-start', marginTop: 8 },
  noteText: { fontFamily: 'Inter_400Regular', fontSize: 12, color: COLORS.text2, lineHeight: 18, flex: 1 },
});
