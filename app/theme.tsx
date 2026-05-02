// app/theme.tsx — Phase 15: Theme picker screen

import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, type ThemeMode } from '../src/hooks/useTheme';
import { SPACING, RADIUS } from '../src/constants/theme';

const OPTIONS: { mode: ThemeMode; icon: keyof typeof Ionicons.glyphMap; label: string; sub: string }[] = [
  { mode: 'dark',   icon: 'moon',         label: 'Dark',   sub: 'Deep dark background — easier on the eyes at night.' },
  { mode: 'light',  icon: 'sunny',        label: 'Light',  sub: 'Clean white background — great for bright environments.' },
  { mode: 'system', icon: 'phone-portrait', label: 'System', sub: 'Follows your device display settings automatically.' },
];

// Colour swatch preview per theme
const SWATCHES: Record<ThemeMode, string[]> = {
  dark:   ['#0A0A0F','#111118','#1A1A26','#7C6FF7','#E05C8A','#3DC9A0'],
  light:  ['#F4F3F8','#FFFFFF','#EEEDF5','#5547D4','#D0446E','#1B9E78'],
  system: ['#111118','#F4F3F8','#7C6FF7','#5547D4','#E05C8A','#D0446E'],
};

export default function ThemeScreen() {
  const router = useRouter();
  const { mode, setMode, colors, isDark } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.bg0 }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.bg2, borderColor: colors.border }]}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text2} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text1 }]}>Appearance</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: 12, paddingBottom: 40 }}>
        <Text style={[styles.subtitle, { color: colors.text2 }]}>
          Choose how HumanityAI looks. Your choice is saved and applied instantly.
        </Text>

        {OPTIONS.map(opt => {
          const selected = mode === opt.mode;
          return (
            <TouchableOpacity
              key={opt.mode}
              style={[
                styles.card,
                { backgroundColor: colors.bg1, borderColor: selected ? colors.anant + '70' : colors.border },
                selected && { backgroundColor: colors.anant + '0D' },
              ]}
              onPress={() => setMode(opt.mode)}
              activeOpacity={0.82}
            >
              {/* Icon + text */}
              <View style={[styles.iconWrap, { backgroundColor: (selected ? colors.anant : colors.text3) + '20' }]}>
                <Ionicons name={opt.icon} size={20} color={selected ? colors.anant : colors.text2} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.label, { color: selected ? colors.anant : colors.text1 }]}>
                  {opt.label}
                </Text>
                <Text style={[styles.sub, { color: colors.text3 }]}>{opt.sub}</Text>
                {/* Colour swatches */}
                <View style={styles.swatches}>
                  {SWATCHES[opt.mode].map((c, i) => (
                    <View key={i} style={[styles.swatch, { backgroundColor: c,
                      borderWidth: i < 3 ? 0 : 0,
                      opacity: selected ? 1 : 0.7 }]} />
                  ))}
                </View>
              </View>
              {selected && (
                <Ionicons name="checkmark-circle" size={22} color={colors.anant} />
              )}
            </TouchableOpacity>
          );
        })}

        {/* Live palette preview */}
        <View style={[styles.previewBox, { backgroundColor: colors.bg1, borderColor: colors.border }]}>
          <Text style={[styles.previewTitle, { color: colors.text1 }]}>Current palette</Text>
          <View style={styles.previewRow}>
            {[
              { label: 'Background',  color: colors.bg0    },
              { label: 'Card',        color: colors.bg1    },
              { label: 'Sentience',   color: colors.sentience },
              { label: 'Veritas',     color: colors.veritas   },
              { label: 'Setu',        color: colors.setu      },
              { label: 'Anant',       color: colors.anant     },
            ].map(item => (
              <View key={item.label} style={styles.previewChip}>
                <View style={[styles.previewSwatch, { backgroundColor: item.color,
                  borderWidth: 1, borderColor: colors.border }]} />
                <Text style={[styles.previewLabel, { color: colors.text3 }]}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: SPACING.lg, paddingTop: 56, paddingBottom: SPACING.md,
    borderBottomWidth: 1,
  },
  backBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 20 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginBottom: 4 },
  card: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 14,
    borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1,
  },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  label: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 17 },
  sub: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  swatches: { flexDirection: 'row', gap: 4, marginTop: 6 },
  swatch: { width: 16, height: 16, borderRadius: 4 },
  previewBox: { borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, gap: 10, marginTop: 4 },
  previewTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 13 },
  previewRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  previewChip: { alignItems: 'center', gap: 4 },
  previewSwatch: { width: 36, height: 36, borderRadius: 8 },
  previewLabel: { fontFamily: 'Inter_400Regular', fontSize: 9, textAlign: 'center' },
});
