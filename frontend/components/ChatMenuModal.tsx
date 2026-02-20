import React from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Modal,
    Dimensions,
} from "react-native";
import { BlurView } from "expo-blur";
import {
    User,
    Trash2,
    Ban,
    BellOff,
    Search,
    Flag,
    X
} from "lucide-react-native";
import Animated, {
    FadeIn,
    FadeOut,
    SlideInDown,
    SlideOutDown
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "./ThemedText";

interface ChatMenuModalProps {
    isVisible: boolean;
    onClose: () => void;
    onOptionPress: (option: string) => void;
    userName: string;
}

export const ChatMenuModal = ({
    isVisible,
    onClose,
    onOptionPress,
    userName
}: ChatMenuModalProps) => {
    const insets = useSafeAreaInsets();

    const menuOptions = [
        { id: 'view_profile', label: 'View Profile', icon: User, color: '#818cf8' },
        { id: 'search', label: 'Search Chat', icon: Search, color: '#60a5fa' },
        { id: 'mute', label: 'Mute Notifications', icon: BellOff, color: '#fbbf24' },
        { id: 'clear', label: 'Clear Chat', icon: Trash2, color: '#f87171' },
        { id: 'block', label: 'Block ' + userName, icon: Ban, color: '#ef4444' },
        { id: 'report', label: 'Report User', icon: Flag, color: '#f472b6' },
    ];

    if (!isVisible) return null;

    return (
        <Modal
            transparent
            visible={isVisible}
            animationType="none"
            onRequestClose={onClose}
        >
            <View style={[styles.container, { zIndex: 1000 }]}>
                <Animated.View
                    entering={FadeIn}
                    exiting={FadeOut}
                    style={StyleSheet.absoluteFill}
                >
                    <Pressable style={styles.backdrop} onPress={onClose} />
                </Animated.View>

                <Animated.View
                    entering={SlideInDown.springify().damping(20)}
                    exiting={SlideOutDown}
                    style={[styles.content, { paddingBottom: insets.bottom + 40 }]}
                >
                    <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill}>
                        <View style={styles.handle} />
                        <View style={styles.header}>
                            <ThemedText style={styles.title}>Chat Options</ThemedText>
                            <Pressable onPress={onClose} style={styles.closeBtn}>
                                <X size={20} color="#8DA4C4" />
                            </Pressable>
                        </View>

                        <View style={styles.optionsContainer}>
                            {menuOptions.map((option, index) => (
                                <Pressable
                                    key={option.id}
                                    style={({ pressed }) => [
                                        styles.optionRow,
                                        pressed && styles.pressedOption,
                                        index === menuOptions.length - 1 && styles.noBorder
                                    ]}
                                    onPress={() => {
                                        onOptionPress(option.id);
                                        onClose();
                                    }}
                                >
                                    <View style={[styles.iconContainer, { backgroundColor: `${option.color}15` }]}>
                                        <option.icon size={20} color={option.color} />
                                    </View>
                                    <ThemedText style={[
                                        styles.optionLabel,
                                        (option.id === 'block' || option.id === 'clear') && { color: '#f87171' }
                                    ]}>
                                        {option.label}
                                    </ThemedText>
                                </Pressable>
                            ))}
                        </View>
                    </BlurView>
                </Animated.View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
    },
    content: {
        backgroundColor: 'rgba(15, 23, 42, 0.8)',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    handle: {
        width: 40,
        height: 4,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 2,
        alignSelf: 'center',
        marginTop: 12,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 16,
        paddingBottom: 8,
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: '#FFF',
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    optionsContainer: {
        paddingHorizontal: 16,
        paddingTop: 8,
    },
    optionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 8,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    pressedOption: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 12,
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    optionLabel: {
        fontSize: 16,
        fontWeight: '500',
        color: '#C5D0E3',
    },
    noBorder: {
        borderBottomWidth: 0,
    }
});
