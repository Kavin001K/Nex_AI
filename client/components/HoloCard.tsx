import React from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useAnimatedSensor,
    SensorType,
    withSpring,
    interpolate,
    Extrapolation
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export const HoloCard = ({ children }: { children: React.ReactNode }) => {
    // 1. Activate Gyroscope
    const sensor = useAnimatedSensor(SensorType.GYROSCOPE);

    const animatedStyle = useAnimatedStyle(() => {
        const { x, y } = sensor.sensor.value;

        // 2. Map rotation to tilt (Limited to 10 degrees for subtlety)
        const rotateX = interpolate(y, [-1, 1], [10, -10], Extrapolation.CLAMP);
        const rotateY = interpolate(x, [-1, 1], [-10, 10], Extrapolation.CLAMP);

        return {
            transform: [
                { perspective: 1000 },
                { rotateX: `${withSpring(rotateX)}deg` },
                { rotateY: `${withSpring(rotateY)}deg` }
            ],
        };
    });

    return (
        <Animated.View style={[styles.cardContainer, animatedStyle]}>
            {/* 3. Glassmorphism Background */}
            <LinearGradient
                colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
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
        height: 220,
        borderRadius: 24,
        marginVertical: 20,
        alignSelf: 'center',
    },
    gradient: {
        flex: 1,
        borderRadius: 24,
        padding: 1, // For border effect
        overflow: 'hidden',
    },
    innerBorder: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    }
});
