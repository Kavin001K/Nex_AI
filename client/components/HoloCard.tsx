/**
 * HoloCard.tsx - Gyroscopic 3D Card Effect
 * 
 * A premium card component that tilts based on device orientation (gyroscope),
 * creating a holographic/parallax effect. Perfect for profile cards.
 */

import React from 'react';
import { StyleSheet, Dimensions, View, Platform } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    useAnimatedSensor,
    SensorType,
    withSpring,
    interpolate,
    Extrapolation,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface HoloCardProps {
    children: React.ReactNode;
    width?: number;
    height?: number;
    borderRadius?: number;
    glowColor?: string;
    intensity?: number;
}

export const HoloCard: React.FC<HoloCardProps> = ({
    children,
    width = SCREEN_WIDTH * 0.9,
    height = 220,
    borderRadius = 24,
    glowColor = '#6366f1',
    intensity = 40,
}) => {
    // Gyroscope sensor for parallax effect
    const sensor = useAnimatedSensor(SensorType.GYROSCOPE, {
        interval: 20, // 50Hz update rate
    });

    const cardStyle = useAnimatedStyle(() => {
        const { x, y } = sensor.sensor.value;

        // Convert gyro data to rotation degrees (clamped)
        // x axis tilt -> rotateY
        // y axis tilt -> rotateX
        const rotateX = interpolate(y, [-2, 2], [10, -10], Extrapolation.CLAMP);
        const rotateY = interpolate(x, [-2, 2], [-10, 10], Extrapolation.CLAMP);

        return {
            transform: [
                { perspective: 1000 },
                { rotateX: `${withSpring(rotateX)}deg` },
                { rotateY: `${withSpring(rotateY)}deg` }
            ],
        };
    });

    const shineStyle = useAnimatedStyle(() => {
        const { x, y } = sensor.sensor.value;
        // Move shine based on tilt
        const translateX = interpolate(x, [-2, 2], [-100, 100], Extrapolation.CLAMP);
        const translateY = interpolate(y, [-2, 2], [-100, 100], Extrapolation.CLAMP);

        return {
            transform: [{ translateX }, { translateY }],
            opacity: interpolate(Math.abs(x) + Math.abs(y), [0, 3], [0, 0.5], Extrapolation.CLAMP),
        };
    });

    return (
        <Animated.View style={[styles.container, cardStyle, { width, height, borderRadius }]}>
            {/* Glow Effect */}
            <View style={[styles.glow, { backgroundColor: glowColor, borderRadius }]} />

            {/* Glass Background */}
            {Platform.OS === 'ios' ? (
                <BlurView intensity={intensity} tint="dark" style={[StyleSheet.absoluteFill, { borderRadius }]}>
                    <LinearGradient
                        colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.04)']}
                        style={StyleSheet.absoluteFill}
                    />
                </BlurView>
            ) : (
                <View style={[StyleSheet.absoluteFill, styles.androidGlass, { borderRadius }]}>
                    <LinearGradient
                        colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.04)']}
                        style={StyleSheet.absoluteFill}
                    />
                </View>
            )}

            {/* Content */}
            <View style={styles.content}>
                {children}
            </View>

            {/* Shine Overlay */}
            <Animated.View style={[styles.shine, shineStyle]} pointerEvents="none">
                <LinearGradient
                    colors={['transparent', 'rgba(255,255,255,0.4)', 'transparent']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                />
            </Animated.View>

            {/* Border */}
            <View style={[styles.border, { borderRadius }]} pointerEvents="none" />
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        overflow: 'hidden',
        position: 'relative',
    },
    glow: {
        position: 'absolute',
        top: -4,
        left: -4,
        right: -4,
        bottom: -4,
        opacity: 0.4,
        shadowColor: '#6366f1',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 20,
        elevation: 10,
    },
    androidGlass: {
        backgroundColor: 'rgba(20, 20, 35, 0.9)',
    },
    content: {
        flex: 1,
        zIndex: 1,
    },
    shine: {
        ...StyleSheet.absoluteFillObject,
        width: '150%',
        height: '150%',
        left: '-25%',
        top: '-25%',
    },
    border: {
        ...StyleSheet.absoluteFillObject,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.15)',
    },
});

export default HoloCard;
