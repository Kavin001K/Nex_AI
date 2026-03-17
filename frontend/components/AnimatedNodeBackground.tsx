import React, { useEffect } from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  withDelay,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

interface NodeProps {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

const MovingNode = ({ startX, startY, endX, endY, size, duration, delay, opacity }: NodeProps) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
  }, [duration, delay, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity,
      transform: [
        { translateX: startX + (endX - startX) * progress.value },
        { translateY: startY + (endY - startY) * progress.value },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.node,
        { width: size, height: size, borderRadius: size / 2 },
        animatedStyle,
      ]}
    />
  );
};

export function AnimatedNodeBackground() {
  const pulse = useSharedValue(0.3);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 4000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.3, { duration: 4000, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [pulse]);

  const glowStyle1 = useAnimatedStyle(() => ({
    opacity: pulse.value,
    transform: [{ scale: 1 + pulse.value * 0.2 }],
  }));

  const glowStyle2 = useAnimatedStyle(() => ({
    opacity: 1 - pulse.value * 0.5,
    transform: [{ scale: 1 + (0.5 - pulse.value) * 0.2 }],
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Base Deep Space Gradient */}
      <LinearGradient
        colors={['#070F2B', '#1B1A55', '#535C91']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Abstract Glowing Blobs */}
      <Animated.View style={[styles.glowBlob, { backgroundColor: '#4338CA', top: -100, left: -50 }, glowStyle1]} />
      <Animated.View style={[styles.glowBlob, { backgroundColor: '#3B82F6', bottom: -100, right: -50 }, glowStyle2]} />

      {/* Moving Nodes */}
      <MovingNode startX={width * 0.1} startY={height * 0.2} endX={width * 0.8} endY={height * 0.3} size={4} duration={12000} delay={0} opacity={0.6} />
      <MovingNode startX={width * 0.9} startY={height * 0.6} endX={width * 0.2} endY={height * 0.8} size={6} duration={15000} delay={2000} opacity={0.4} />
      <MovingNode startX={width * 0.5} startY={height * 0.1} endX={width * 0.8} endY={height * 0.9} size={3} duration={10000} delay={1000} opacity={0.8} />
      <MovingNode startX={width * 0.2} startY={height * 0.8} endX={width * 0.6} endY={height * 0.2} size={5} duration={14000} delay={3000} opacity={0.5} />
      
      {/* Overlay to soften lines */}
      <LinearGradient
        colors={['rgba(7, 15, 43, 0.6)', 'rgba(27, 26, 85, 0.8)']}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  node: {
    position: 'absolute',
    backgroundColor: '#93C5FD',
    shadowColor: '#93C5FD',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 8,
  },
  glowBlob: {
    position: 'absolute',
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: width * 0.4,
    opacity: 0.5,
  },
});
