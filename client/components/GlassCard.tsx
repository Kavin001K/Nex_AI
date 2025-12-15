/**
 * GlassCard.tsx - Glassmorphism Card Component
 * 
 * A premium glass-effect card with:
 * - Frosted glass background (expo-blur)
 * - Subtle border glow
 * - Neon accent options
 */

import React from 'react';
import { StyleSheet, View, ViewStyle, Platform, StyleProp } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

interface GlassCardProps {
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    intensity?: number;
    borderRadius?: number;
    padding?: number;
    glowColor?: string;
    showGlow?: boolean;
    variant?: 'default' | 'elevated' | 'outlined';
}

export const GlassCard: React.FC<GlassCardProps> = ({
    children,
    style,
    intensity = 30,
    borderRadius = 20,
    padding = 16,
    glowColor = '#6366f1',
    showGlow = false,
    variant = 'default',
}) => {
    const getBorderStyle = () => {
        switch (variant) {
            case 'elevated':
                return {
                    borderColor: 'rgba(255, 255, 255, 0.2)',
                    borderWidth: 1,
                    shadowColor: glowColor,
                    shadowOffset: { width: 0, height: 8 },
                    shadowOpacity: 0.3,
                    shadowRadius: 16,
                    elevation: 8,
                };
            case 'outlined':
                return {
                    borderColor: glowColor,
                    borderWidth: 1,
                };
            default:
                return {
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                };
        }
    };

    const renderContent = () => (
        <View style={[styles.content, { padding }]}>
            {children}
        </View>
    );

    if (Platform.OS === 'ios') {
        return (
            <View style={[styles.container, { borderRadius }, getBorderStyle(), style]}>
                {showGlow && (
                    <View
                        style={[
                            styles.glowEffect,
                            {
                                backgroundColor: glowColor,
                                borderRadius: borderRadius + 4,
                            },
                        ]}
                    />
                )}
                <BlurView
                    intensity={intensity}
                    tint="dark"
                    style={[StyleSheet.absoluteFill, { borderRadius, overflow: 'hidden' }]}
                >
                    <LinearGradient
                        colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={StyleSheet.absoluteFill}
                    />
                </BlurView>
                {renderContent()}
            </View>
        );
    }

    // Android fallback - no blur but still looks good
    return (
        <View style={[styles.container, { borderRadius }, getBorderStyle(), style]}>
            {showGlow && (
                <View
                    style={[
                        styles.glowEffect,
                        {
                            backgroundColor: glowColor,
                            borderRadius: borderRadius + 4,
                        },
                    ]}
                />
            )}
            <LinearGradient
                colors={['rgba(30, 30, 50, 0.95)', 'rgba(20, 20, 35, 0.98)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius }]}
            />
            <LinearGradient
                colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius }]}
            />
            {renderContent()}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        overflow: 'hidden',
        position: 'relative',
    },
    content: {
        flex: 1,
        zIndex: 1,
    },
    glowEffect: {
        position: 'absolute',
        top: -4,
        left: -4,
        right: -4,
        bottom: -4,
        opacity: 0.2,
    },
});

export default GlassCard;
