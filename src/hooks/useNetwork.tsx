// src/hooks/useNetwork.tsx
// React hook that provides live network status.
// Also exports the <OfflineBanner /> component used across all screens.

import React, { useState, useEffect } from 'react';
import {
  View, Text, Animated, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { subscribeNetwork, isOnline } from '../services/networkMonitor';
import { getQueueSize } from '../services/cache/offlineQueue';
import { COLORS, RADIUS, SPACING } from '../constants/theme';

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useNetwork() {
  const [online, setOnline]       = useState(isOnline());
  const [queueSize, setQueueSize] = useState(0);

  useEffect(() => {
    const unsub = subscribeNetwork(async (status) => {
      setOnline(status);
      if (!status) {
        const size = await getQueueSize();
        setQueueSize(size);
      } else {
        setQueueSize(0);
      }
    });
    return unsub;
  }, []);

  return { online, queueSize };
}

// ── Offline banner component ──────────────────────────────────────────────────
export function OfflineBanner() {
  const { online, queueSize } = useNetwork();
  const slideAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: online ? 0 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [online]);

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-48, 0],
  });

  return (
    <Animated.View style={[styles.banner, { transform: [{ translateY }] }]}>
      <Ionicons name="cloud-offline-outline" size={14} color="#fff" />
      <Text style={styles.text}>
        {queueSize > 0
          ? `Offline · ${queueSize} request${queueSize > 1 ? 's' : ''} queued`
          : 'Offline · cached data shown'}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#555566',
    paddingVertical: 10,
    paddingHorizontal: SPACING.md,
  },
  text: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: '#fff',
  },
});
