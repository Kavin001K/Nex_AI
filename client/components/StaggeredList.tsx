/**
 * StaggeredList.tsx - Animated Staggered List Component
 * 
 * A wrapper that animates children with staggered fade-in and slide-up effects.
 * Perfect for lists, grids, and any sequential content.
 */

import React from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import Animated, {
    FadeInDown,
    FadeInUp,
    FadeInLeft,
    FadeInRight,
    Layout,
} from 'react-native-reanimated';

type AnimationDirection = 'up' | 'down' | 'left' | 'right';

interface StaggeredItemProps {
    children: React.ReactNode;
    index: number;
    delay?: number;
    duration?: number;
    direction?: AnimationDirection;
    style?: StyleProp<ViewStyle>;
}

interface StaggeredListProps {
    children: React.ReactNode[];
    baseDelay?: number;
    staggerDelay?: number;
    duration?: number;
    direction?: AnimationDirection;
    containerStyle?: StyleProp<ViewStyle>;
    itemStyle?: StyleProp<ViewStyle>;
}

const getEnteringAnimation = (
    direction: AnimationDirection,
    delay: number,
    duration: number
) => {
    const config = {
        delay,
        duration,
        damping: 15,
        stiffness: 100,
    };

    switch (direction) {
        case 'up':
            return FadeInUp.delay(delay).duration(duration).springify();
        case 'down':
            return FadeInDown.delay(delay).duration(duration).springify();
        case 'left':
            return FadeInLeft.delay(delay).duration(duration).springify();
        case 'right':
            return FadeInRight.delay(delay).duration(duration).springify();
        default:
            return FadeInDown.delay(delay).duration(duration).springify();
    }
};

/**
 * Individual staggered item
 */
export const StaggeredItem: React.FC<StaggeredItemProps> = ({
    children,
    index,
    delay = 50,
    duration = 400,
    direction = 'up',
    style,
}) => {
    const itemDelay = index * delay;

    return (
        <Animated.View
            entering={getEnteringAnimation(direction, itemDelay, duration)}
            layout={Layout.springify()}
            style={style}
        >
            {children}
        </Animated.View>
    );
};

/**
 * Staggered list container - automatically staggers all children
 */
export const StaggeredList: React.FC<StaggeredListProps> = ({
    children,
    baseDelay = 0,
    staggerDelay = 50,
    duration = 400,
    direction = 'up',
    containerStyle,
    itemStyle,
}) => {
    return (
        <View style={containerStyle}>
            {React.Children.map(children, (child, index) => (
                <Animated.View
                    key={index}
                    entering={getEnteringAnimation(
                        direction,
                        baseDelay + index * staggerDelay,
                        duration
                    )}
                    layout={Layout.springify()}
                    style={itemStyle}
                >
                    {child}
                </Animated.View>
            ))}
        </View>
    );
};

/**
 * Hook for manual staggered animation control
 */
export const useStaggeredDelay = (index: number, baseDelay = 0, staggerDelay = 50) => {
    return baseDelay + index * staggerDelay;
};

export default StaggeredList;
