/**
 * StaggeredList - Optimized List Animation
 *
 * Simplified for performance:
 * - Reduced animation complexity
 * - Configurable delay and duration
 * - Option to disable animations entirely
 */

import React from "react";
import { View, StyleProp, ViewStyle } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

interface StaggeredItemProps {
  children: React.ReactNode;
  index: number;
  delay?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
  animated?: boolean;
}

interface StaggeredListProps {
  children: React.ReactNode[];
  baseDelay?: number;
  staggerDelay?: number;
  duration?: number;
  containerStyle?: StyleProp<ViewStyle>;
  itemStyle?: StyleProp<ViewStyle>;
  animated?: boolean;
  maxAnimatedItems?: number; // Limit animations for performance
}

/**
 * Individual staggered item
 */
export const StaggeredItem: React.FC<StaggeredItemProps> = ({
  children,
  index,
  delay = 30,
  duration = 250,
  style,
  animated = true,
}) => {
  if (!animated) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Animated.View
      entering={FadeIn.delay(index * delay).duration(duration)}
      style={style}
    >
      {children}
    </Animated.View>
  );
};

/**
 * Staggered list container
 */
export const StaggeredList: React.FC<StaggeredListProps> = ({
  children,
  baseDelay = 0,
  staggerDelay = 30,
  duration = 250,
  containerStyle,
  itemStyle,
  animated = true,
  maxAnimatedItems = 10,
}) => {
  return (
    <View style={containerStyle}>
      {React.Children.map(children, (child, index) => {
        // Only animate first N items for performance
        const shouldAnimate = animated && index < maxAnimatedItems;
        const itemDelay = shouldAnimate ? baseDelay + index * staggerDelay : 0;

        if (!shouldAnimate) {
          return <View style={itemStyle}>{child}</View>;
        }

        return (
          <Animated.View
            key={index}
            entering={FadeIn.delay(itemDelay).duration(duration)}
            style={itemStyle}
          >
            {child}
          </Animated.View>
        );
      })}
    </View>
  );
};

/**
 * Hook for staggered delay calculation
 */
export const useStaggeredDelay = (
  index: number,
  baseDelay = 0,
  staggerDelay = 30,
  maxIndex = 10,
) => {
  if (index >= maxIndex) return 0;
  return baseDelay + index * staggerDelay;
};

export default StaggeredList;
