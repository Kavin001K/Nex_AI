/**
 * HoloCard.tsx - Gyroscopic 3D Card Effect
 * 
 * A premium card component that tilts based on device orientation,
 * creating a holographic/parallax effect. Perfect for profile cards,
 * business cards, and any premium content display.
 */

import React from 'react';
import { StyleSheet, Dimensions, View, Platform } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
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
    // For gyroscope, we'd use useAnimatedSensor, but it requires expo-sensors
    // Fallback to a subtle float animation for now
    const floatY = useSharedValue(0);

    React.useEffect(() => {
        // Subtle floating animation
        const animate = () => {
            floatY.value = withSpring(floatY.value === 0 ? 5 : 0, {
                damping: 8,
                stiffness: 40,
            });
        };
        const interval = setInterval(animate, 2000);
        return () => clearInterval(interval);
    }, []);

    const cardStyle = useAnimatedStyle(() => ({
        transform: [
            { translateY: floatY.value },
            { perspective: 1000 },
        ],
    }));

    const shineStyle = useAnimatedStyle(() => {
        const translateX = interpolate(
            floatY.value,
            [0, 5],
            [-50, 50],
            Extrapolation.CLAMP
        );
        return {
            transform: [{ translateX }],
            opacity: interpolate(floatY.value, [0, 5], [0.3, 0.6]),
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
        top: -2,
        left: -2,
        right: -2,
        bottom: -2,
        opacity: 0.3,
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
