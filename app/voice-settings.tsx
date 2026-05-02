// app/voice-settings.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, Switch, StyleSheet, TouchableOpacity, Alert, Linking, Platform, ScrollView } from 'react-native';
import { getSetuSettings, saveSetuSettings } from '../src/services/setuService';
import { VoiceControlMode } from '../src/services/setu/types/VoiceCommand.types';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS } from '../src/constants/theme';
import { StatusBar } from 'expo-status-bar';

export default function VoiceSettingsScreen() {
  const [mode, setMode] = useState<VoiceControlMode>('standard');
  const [isEngineEnabled, setIsEngineEnabled] = useState(false);

  useEffect(() => {
    getSetuSettings().then((settings: any) => {
      if (settings.voiceControlMode) setMode(settings.voiceControlMode);
      if (settings.isVoiceEngineEnabled) setIsEngineEnabled(settings.isVoiceEngineEnabled);
    });
  }, []);

  const handleModeChange = async (newMode: VoiceControlMode) => {
    setMode(newMode);
    const settings = await getSetuSettings();
    await saveSetuSettings({ ...settings, voiceControlMode: newMode } as any);
  };

  const toggleEngine = async (value: boolean) => {
    if (value) {
      if (Platform.OS === 'android') {
        Alert.alert(
          "Accessibility Permission",
          "Setu needs Accessibility permission to control your phone by voice. No data leaves your device. Please enable it in Settings.",
          [
            { text: "Cancel", style: "cancel", onPress: () => setIsEngineEnabled(false) },
            { text: "Open Settings", onPress: () => {
              Linking.sendIntent("android.settings.ACCESSIBILITY_SETTINGS");
              setIsEngineEnabled(true);
            }}
          ]
        );
      } else {
        setIsEngineEnabled(value);
      }
    } else {
      setIsEngineEnabled(value);
    }
    
    const settings = await getSetuSettings();
    await saveSetuSettings({ ...settings, isVoiceEngineEnabled: value } as any);
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ padding: SPACING.lg, marginTop: 40 }}>
        <Text style={styles.title}>Voice Control & Actions</Text>
        
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                <Ionicons name="mic-circle" size={24} color={COLORS.setu} />
                <Text style={styles.label}>Always-On Voice Engine</Text>
            </View>
            <Switch value={isEngineEnabled} onValueChange={toggleEngine} />
          </View>
          <Text style={styles.descriptionText}>Continuously listens for "Hey Setu" using Whisper.</Text>
        </View>

        <Text style={styles.subtitle}>Response Mode</Text>
        <View style={styles.modeContainer}>
          <ModeButton selected={mode === 'standard'} onPress={() => handleModeChange('standard')} label="Standard" icon="person" />
          <ModeButton selected={mode === 'researcher'} onPress={() => handleModeChange('researcher')} label="Researcher" icon="flask" />
          <ModeButton selected={mode === 'elderly'} onPress={() => handleModeChange('elderly')} label="Elderly" icon="heart" />
        </View>
        
        <View style={styles.descBox}>
            <Text style={styles.description}>
            {mode === 'elderly' && "Slower responses, repeats commands before acting. Emergency alert always active."}
            {mode === 'researcher' && "Minimal interruption. Fast, silent actions."}
            {mode === 'standard' && "Balanced voice responses and normal functionality."}
            </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function ModeButton({ selected, onPress, label, icon }: any) {
  return (
    <TouchableOpacity
      style={[styles.modeBtn, selected && styles.modeBtnSelected]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Ionicons name={icon as any} size={24} color={selected ? '#fff' : COLORS.text2} />
      <Text style={[styles.modeText, selected && styles.modeTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg0 },
  title: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 24, marginBottom: 20, color: COLORS.text1 },
  card: { backgroundColor: COLORS.bg1, padding: SPACING.md, borderRadius: RADIUS.lg, marginBottom: 20, borderWidth: 1, borderColor: COLORS.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontFamily: 'Inter_500Medium', fontSize: 16, color: COLORS.text1 },
  descriptionText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3, marginTop: 8 },
  subtitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 18, marginBottom: 12, color: COLORS.text1 },
  modeContainer: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm },
  modeBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 16, backgroundColor: COLORS.bg1, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border },
  modeBtnSelected: { backgroundColor: COLORS.setu, borderColor: COLORS.setu },
  modeText: { fontFamily: 'Inter_500Medium', marginTop: 8, color: COLORS.text2, fontSize: 13 },
  modeTextSelected: { color: '#fff' },
  descBox: { marginTop: 20, padding: SPACING.md, backgroundColor: COLORS.bg2, borderRadius: RADIUS.md },
  description: { fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text2, fontStyle: 'italic', textAlign: 'center' },
});
