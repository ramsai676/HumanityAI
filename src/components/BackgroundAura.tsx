// src/components/BackgroundAura.tsx
import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions } from 'react-native';
import { COLORS } from '../constants/theme';

const { width, height } = Dimensions.get('window');

interface AuraProps {
  color?: string;
}

/**
 * BackgroundAura
 * Provides an animated, vibrant ambient glow in the background.
 */
export default function BackgroundAura({ color = COLORS.setu }: AuraProps) {
  const moveX = useRef(new Animated.Value(0)).current;
  const moveY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0.15)).current;

  useEffect(() => {
    const runAnim = () => {
      Animated.parallel([
        Animated.sequence([
          Animated.timing(moveX, {
            toValue: Math.random() * 100 - 50,
            duration: 8000,
            useNativeDriver: true,
          }),
          Animated.timing(moveX, {
            toValue: Math.random() * 100 - 50,
            duration: 8000,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(moveY, {
            toValue: Math.random() * 80 - 40,
            duration: 9000,
            useNativeDriver: true,
          }),
          Animated.timing(moveY, {
            toValue: Math.random() * 80 - 40,
            duration: 9000,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0.3, duration: 5000, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.15, duration: 5000, useNativeDriver: true }),
        ])
      ]).start(() => runAnim());
    };

    runAnim();
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[
        styles.aura,
        {
          backgroundColor: color,
          opacity,
          transform: [
            { translateX: moveX },
            { translateY: moveY },
            { scale: 2.5 }
          ]
        }
      ]} />
      {/* Secondary glow for depth */}
      <Animated.View style={[
        styles.aura,
        {
          backgroundColor: color === COLORS.setu ? COLORS.sentience : COLORS.veritas,
          opacity: Animated.multiply(opacity, 0.4),
          bottom: -100,
          right: -50,
          transform: [
            { translateX: Animated.multiply(moveX, -1) },
            { translateY: Animated.multiply(moveY, -0.5) },
            { scale: 2 }
          ]
        }
      ]} />
    </View>
  );
}

const styles = StyleSheet.create({
  aura: {
    position: 'absolute',
    top: height * 0.2,
    left: width * 0.1,
    width: 300,
    height: 300,
    borderRadius: 150,
    // Note: Blur is tricky in RN without Skia or BlurView, 
    // but using very low opacity + large scale + overlap creates a similar look.
  },
});
