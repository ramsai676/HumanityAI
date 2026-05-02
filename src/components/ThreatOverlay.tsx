// src/components/ThreatOverlay.tsx
import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Animated, 
  TouchableOpacity, Dimensions, Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS } from '../constants/theme';
import { type ThreatRecord } from '../services/veritasService';

interface ThreatOverlayProps {
  visible: boolean;
  threat: ThreatRecord | null;
  onDismiss: () => void;
}

const { width } = Dimensions.get('window');

/**
 * Veritas Threat Overlay
 * In a production native build, this would be rendered inside a 
 * separate WindowManager window with TYPE_APPLICATION_OVERLAY.
 */
export default function ThreatOverlay({ visible, threat, onDismiss }: ThreatOverlayProps) {
  const slideAnim = useRef(new Animated.Value(200)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 50, friction: 8 }).start();
    } else {
      Animated.timing(slideAnim, { toValue: 300, duration: 250, useNativeDriver: true }).start();
    }
  }, [visible]);

  if (!threat && !visible) return null;

  const isRed = threat?.riskLevel === 'red';

  return (
    <Modal visible={visible} transparent animationType="none">
      <View style={styles.overlay}>
        <Animated.View style={[
          styles.card, 
          { transform: [{ translateY: slideAnim }], borderTopColor: isRed ? COLORS.sentience : COLORS.veritas }
        ]}>
          <View style={styles.header}>
            <View style={[styles.statusBadge, { backgroundColor: isRed ? COLORS.sentience : COLORS.veritas }]}>
              <Ionicons name="shield" size={16} color="#fff" />
              <Text style={styles.statusText}>Veritas Shield Active</Text>
            </View>
            <TouchableOpacity onPress={onDismiss} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.text2} />
            </TouchableOpacity>
          </View>

          <Text style={styles.contentTitle}>
            {isRed ? 'Misinformation Detected' : 'Suspicious Context'}
          </Text>
          
          <Text style={styles.quote} numberOfLines={2}>
            "{threat?.content}"
          </Text>

          <View style={styles.verdictBox}>
            <Text style={styles.verdictTitle}>AI VERDICT</Text>
            <Text style={styles.verdictText}>{threat?.verdict}</Text>
          </View>

          <View style={styles.footer}>
            <View style={{ flex: 1 }}>
              <Text style={styles.flagsLabel}>FLAGS IDENTIFIED</Text>
              <Text style={styles.flagsText}>{threat?.flags.join(' · ')}</Text>
            </View>
            <TouchableOpacity style={styles.actionBtn} onPress={onDismiss}>
              <Text style={styles.actionText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  card: { 
    backgroundColor: COLORS.bg1, 
    borderTopLeftRadius: RADIUS.lg, 
    borderTopRightRadius: RADIUS.lg, 
    padding: SPACING.lg, 
    borderTopWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full },
  statusText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 11, color: '#fff' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.bg2, alignItems: 'center', justifyContent: 'center' },
  
  contentTitle: { fontFamily: 'SpaceGrotesk_700Bold', fontSize: 18, color: COLORS.text1, marginBottom: 12 },
  quote: { fontFamily: 'Inter_400Regular', fontSize: 13, color: COLORS.text3, fontStyle: 'italic', marginBottom: 20, lineHeight: 20 },
  
  verdictBox: { backgroundColor: COLORS.bg2, borderRadius: RADIUS.md, padding: 16, borderWidth: 1, borderColor: COLORS.border, marginBottom: 20 },
  verdictTitle: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 10, color: COLORS.text3, letterSpacing: 1, marginBottom: 6 },
  verdictText: { fontFamily: 'Inter_400Regular', fontSize: 14, color: COLORS.text1, lineHeight: 22 },
  
  footer: { flexDirection: 'row', alignItems: 'flex-end', gap: 20 },
  flagsLabel: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 10, color: COLORS.text3, letterSpacing: 1, marginBottom: 4 },
  flagsText: { fontFamily: 'Inter_500Medium', fontSize: 11, color: COLORS.veritas },
  actionBtn: { backgroundColor: COLORS.bg2, paddingHorizontal: 24, paddingVertical: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  actionText: { fontFamily: 'SpaceGrotesk_600SemiBold', fontSize: 14, color: COLORS.text1 },
});
