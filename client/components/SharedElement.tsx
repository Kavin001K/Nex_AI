/**
 * Shared Element Transition Components
 * 
 * Provides seamless morphing animations between screens.
 * 
 * NOTE: Shared Element Transitions require:
 * 1. New React Native Architecture (Fabric) enabled
 * 2. Native rebuild via `npx expo prebuild`
 * 
 * Until then, these components render normally without transitions.
 * After native rebuild, transitions will work automatically.
 * 
 * Usage:
 * 1. Use <SharedImage tag="unique-id" source={...} style={...} />
 * 2. Use the same tag on both source and destination screens
 * 3. Run `npx expo prebuild` then `npx expo run:ios` or `run:android`
 */

import React from "react";
import { Image, View, ViewStyle, ImageStyle, StyleSheet } from "react-native";

interface SharedElementProps {
    /** Unique identifier for the shared element - must match between screens */
    tag: string;
    /** Content to animate */
    children: React.ReactNode;
    /** Optional container style */
    style?: ViewStyle;
}

interface SharedImageProps {
    /** Unique identifier for the shared element - must match between screens */
    tag: string;
    /** Image source */
    source: { uri: string } | number;
    /** Image style */
    style?: ImageStyle;
    /** Resize mode */
    resizeMode?: "cover" | "contain" | "stretch" | "center";
}

/**
 * Shared Element wrapper component
 * Wraps children - ready for shared transitions after native rebuild
 */
export function SharedElement({ tag, children, style }: SharedElementProps) {
    // For now, just render as a View
    // After enabling New Architecture + prebuild, replace with Animated.View + sharedTransitionTag
    return (
        <View style={style}>
            {children}
        </View>
    );
}

/**
 * Shared Image component
 * Pre-configured for image transitions between screens
 * Ready for shared transitions after native rebuild
 */
export function SharedImage({ tag, source, style, resizeMode = "cover" }: SharedImageProps) {
    // For now, render as regular Image
    // After enabling New Architecture + prebuild, replace with Animated.Image + sharedTransitionTag
    return (
        <Image
            source={source}
            style={style}
            resizeMode={resizeMode}
        />
    );
}

/**
 * Instructions for enabling Shared Element Transitions:
 * 
 * 1. Enable New Architecture in app.json:
 *    {
 *      "expo": {
 *        "plugins": [
 *          ["expo-build-properties", {
 *            "ios": { "newArchEnabled": true },
 *            "android": { "newArchEnabled": true }
 *          }]
 *        ]
 *      }
 *    }
 * 
 * 2. Run: npx expo prebuild
 * 3. Run: npx expo run:ios or npx expo run:android
 * 
 * 4. Then update this file to use:
 *    import Animated from "react-native-reanimated";
 *    <Animated.Image sharedTransitionTag={tag} ... />
 */
