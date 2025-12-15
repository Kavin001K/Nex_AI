/**
 * PressableScale.tsx - Tactile Button Component
 * 
 * A pressable component that provides tactile feedback through:
 * - Scale animation (shrinks to 0.95 on press)
 * - Optional haptic feedback
 * - Smooth spring animations
 */

import React, { useCallback } from 'react';
import { Platform, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    runOnJS,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';

interface PressableScaleProps extends Omit<PressableProps, 'onPress' | 'style'> {
    onPress?: () => void;
    onLongPress?: () => void;
    style?: StyleProp<ViewStyle>;
    children: React.ReactNode;
    scaleValue?: number;
    hapticFeedback?: boolean;
    hapticType?: 'light' | 'medium' | 'heavy';
    disabled?: boolean;
}

const springConfig = {
    damping: 15,
    stiffness: 400,
    mass: 0.8,
};

export const PressableScale: React.FC<PressableScaleProps> = ({
    onPress,
    onLongPress,
    style,
    children,
    scaleValue = 0.95,
    hapticFeedback = true,
    hapticType = 'light',
    disabled = false,
    ...props
}) => {
    const scale = useSharedValue(1);

    const triggerHaptic = useCallback(() => {
        if (Platform.OS === 'web' || !hapticFeedback) return;
        try {
            switch (hapticType) {
                case 'medium':
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    break;
                case 'heavy':
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    break;
                default:
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        } catch { }
    }, [hapticFeedback, hapticType]);

    const handlePress = useCallback(() => {
        if (disabled) return;
        triggerHaptic();
        onPress?.();
    }, [disabled, triggerHaptic, onPress]);

    const handleLongPress = useCallback(() => {
        if (disabled) return;
        if (hapticFeedback && Platform.OS !== 'web') {
            try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            } catch { }
        }
        onLongPress?.();
    }, [disabled, hapticFeedback, onLongPress]);

    const gesture = Gesture.Tap()
        .enabled(!disabled)
        .onBegin(() => {
            scale.value = withSpring(scaleValue, springConfig);
        })
        .onFinalize(() => {
            scale.value = withSpring(1, springConfig);
        })
        .onEnd(() => {
            runOnJS(handlePress)();
        });

    const longPressGesture = Gesture.LongPress()
        .enabled(!disabled && !!onLongPress)
        .minDuration(500)
        .onStart(() => {
            runOnJS(handleLongPress)();
        });

    const composedGesture = Gesture.Race(gesture, longPressGesture);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: disabled ? 0.5 : 1,
    }));

    return (
        <GestureDetector gesture={composedGesture}>
            <Animated.View style={[style, animatedStyle]} {...props}>
                {children}
            </Animated.View>
        </GestureDetector>
    );
};

export default PressableScale;
