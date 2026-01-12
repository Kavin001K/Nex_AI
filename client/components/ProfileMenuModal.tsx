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
    Settings,
    Share2,
    User,
    LogOut,
    QrCode,
    PlusCircle,
    HelpCircle,
    X,
    UserCog,
    Copy
} from "lucide-react-native";
import Animated, {
    FadeIn,
    FadeOut,
    SlideInDown,
    SlideOutDown
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "./ThemedText";

interface ProfileMenuModalProps {
    isVisible: boolean;
    onClose: () => void;
    onOptionPress: (option: string) => void;
}

export const ProfileMenuModal = ({
    isVisible,
    onClose,
    onOptionPress
}: ProfileMenuModalProps) => {
    const insets = useSafeAreaInsets();

    const menuOptions = [
        { id: 'settings', label: 'App Settings', icon: Settings, color: '#94a3b8' },
        { id: 'profile_settings', label: 'Profile Settings', icon: UserCog, color: '#6366f1' },
        { id: 'add_event', label: 'Create New Event', icon: PlusCircle, color: '#10b981' },
        { id: 'edit', label: 'Edit Profile Info', icon: User, color: '#ec4899' },
        { id: 'mycard', label: 'My Digital Card', icon: QrCode, color: '#a855f7' },
        { id: 'share', label: 'Share My Profile', icon: Share2, color: '#3b82f6' },
        { id: 'copy', label: 'Copy Profile Link', icon: Copy, color: '#38bdf8' },
        { id: 'help', label: 'Help & Support', icon: HelpCircle, color: '#facc15' },
        { id: 'logout', label: 'Sign Out', icon: LogOut, color: '#ef4444' },
    ];

    if (!isVisible) return null;

    return (
        <Modal
            transparent
            visible={isVisible}
            animationType="none"
            onRequestClose={onClose}
        >
            <View style={styles.container}>
                <Animated.View
                    entering={FadeIn.duration(200)}
                    exiting={FadeOut.duration(200)}
                    style={StyleSheet.absoluteFill}
                >
                    <Pressable style={styles.backdrop} onPress={onClose} />
                </Animated.View>

                <Animated.View
                    entering={SlideInDown.duration(300)}
                    exiting={SlideOutDown.duration(250)}
                    style={[styles.content, { paddingBottom: insets.bottom + 20 }]}
                >
                    <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill} />

                    <View style={styles.handle} />

                    <View style={styles.header}>
                        <ThemedText style={styles.title}>Menu Options</ThemedText>
                        <Pressable onPress={onClose} style={styles.closeBtn}>
                            <X size={20} color="#FFF" />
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
                                <View style={[styles.iconContainer, { backgroundColor: `${option.color}20` }]}>
                                    <option.icon size={22} color={option.color} />
                                </View>
                                <ThemedText style={[
                                    styles.optionLabel,
                                    option.id === 'logout' && { color: '#ef4444' }
                                ]}>
                                    {option.label}
                                </ThemedText>
                            </Pressable>
                        ))}
                    </View>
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
        backgroundColor: 'rgba(0,0,0,0.7)',
    },
    content: {
        backgroundColor: 'rgba(20, 20, 35, 0.85)',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
    },
    handle: {
        width: 36,
        height: 4,
        backgroundColor: 'rgba(255,255,255,0.3)',
        borderRadius: 2,
        alignSelf: 'center',
        marginTop: 10,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 15,
        paddingBottom: 5,
    },
    title: {
        fontSize: 19,
        fontWeight: '800',
        color: '#FFF',
        letterSpacing: 0.5,
    },
    closeBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    optionsContainer: {
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    optionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    pressedOption: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 15,
    },
    iconContainer: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 16,
    },
    optionLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#FFFFFF',
    },
    noBorder: {
        borderBottomWidth: 0,
    }
});
