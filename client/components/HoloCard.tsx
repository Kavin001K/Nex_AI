import React from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
    interpolate,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

/**
 * HoloCard - Premium animated card wrapper
 * Uses a subtle floating animation that works in Expo Go
 * Gyroscope tilt requires dev build, so we use CSS-based animation as fallback
 */
export const HoloCard = ({ children }: { children: React.ReactNode }) => {
    const floatAnim = useSharedValue(0);

    React.useEffect(() => {
        // Gentle floating animation
        floatAnim.value = withRepeat(
            withTiming(1, { duration: 4000 }),
            -1,
            true
        );
    }, []);

    const animatedStyle = useAnimatedStyle(() => {
        const rotateX = interpolate(floatAnim.value, [0, 0.5, 1], [-1.5, 1.5, -1.5]);
        const rotateY = interpolate(floatAnim.value, [0, 0.5, 1], [1, -1, 1]);
        const translateY = interpolate(floatAnim.value, [0, 0.5, 1], [0, -3, 0]);

        return {
            transform: [
                { perspective: 1200 },
                { rotateX: `${rotateX}deg` },
                { rotateY: `${rotateY}deg` },
                { translateY },
            ],
        };
    });

    return (
        <Animated.View style={[styles.cardContainer, animatedStyle]}>
            <LinearGradient
                colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
                style={styles.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <View style={styles.innerBorder} />
                {children}
            </LinearGradient>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    cardContainer: {
        width: width * 0.9,
        height: 320,
        borderRadius: 24,
        marginVertical: 20,
        alignSelf: 'center',
        shadowColor: '#6366f1',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 20,
        elevation: 15,
    },
    gradient: {
        flex: 1,
        borderRadius: 24,
        overflow: 'hidden',
    },
    innerBorder: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.12)',
    }
});
