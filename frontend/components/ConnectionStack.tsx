import React, { useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Modal, TouchableOpacity, Image, Platform } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    interpolate,
    runOnJS,
    Extrapolate,
    useAnimatedReaction
} from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { ChevronUp, ChevronDown, QrCode, MapPin, ChevronRight, X } from 'lucide-react-native';

// --- Constants & Types ---
const { width } = Dimensions.get('window');
const CARD_HEIGHT = 220;
const CARD_WIDTH = width * 0.85; // Slightly wider for this design
const VISIBLE_ITEMS = 3;

// Type for connection items
export interface ConnectionItem {
    id: string;
    full_name: string;
    job_title?: string;
    company_name?: string;
    city?: string;
    avatar_url?: string;
    connection_count?: number;
    bio?: string;
    tags?: string[];
    card_theme?: string;
}

// --- Components ---

// 1. The Detail Modal
const ConnectionDetailModal = ({ visible, connection, onClose }: any) => {
    if (!connection) return null;

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <LinearGradient colors={['#1e293b', '#0f172a']} style={styles.modalHeader}>
                        {connection.avatar_url ? (
                            <Image source={{ uri: connection.avatar_url }} style={styles.modalAvatarImg} />
                        ) : (
                            <View style={[styles.modalAvatarImg, { backgroundColor: '#334155', alignItems: 'center', justifyContent: 'center' }]}>
                                <Text style={styles.modalAvatar}>{connection.full_name[0]}</Text>
                            </View>
                        )}
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <X size={20} color="#FFF" />
                        </TouchableOpacity>
                    </LinearGradient>

                    <View style={styles.modalBody}>
                        <Text style={styles.modalName}>{connection.full_name}</Text>
                        <Text style={styles.modalRole}>{connection.job_title} @ {connection.company_name}</Text>
                        <Text style={styles.modalLocation}>{connection.city || 'Global'}</Text>

                        <View style={styles.tagContainer}>
                            {connection.tags?.map((tag: any) => (
                                <View key={tag} style={styles.tag}><Text style={styles.tagText}>{tag}</Text></View>
                            ))}
                        </View>
                        <Text style={styles.modalBio}>{connection.bio}</Text>
                        <TouchableOpacity style={styles.actionButton}>
                            <Text style={styles.actionButtonText}>Message</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

// 2. The Premium Dark Card
const Card = ({ item, index, activeIndex, onPress }: any) => {
    const animatedStyle = useAnimatedStyle(() => {
        const offset = index - activeIndex.value;

        if (offset < -1 || offset > VISIBLE_ITEMS) {
            return { display: 'none' };
        }

        const absOffset = Math.abs(offset);

        const translateY = interpolate(
            offset,
            [0, 1],
            [0, 30],
            Extrapolate.EXTEND
        );

        const scale = interpolate(
            absOffset,
            [0, 1],
            [1, 0.95], // Subtle scale
            Extrapolate.CLAMP
        );

        const opacity = interpolate(
            offset,
            [-1, 0, VISIBLE_ITEMS - 1, VISIBLE_ITEMS],
            [0, 1, 0.5, 0],
            Extrapolate.CLAMP
        );

        const rotateX = interpolate(
            offset,
            [0, 1],
            [0, 5],
            Extrapolate.EXTEND
        );

        return {
            display: 'flex',
            zIndex: 100 - index,
            opacity,
            transform: [
                { perspective: 1000 },
                { translateY },
                { scale },
                { rotateX: `${rotateX}deg` }
            ],
        };
    });

    return (
        <Animated.View style={[styles.cardContainer, animatedStyle]}>
            <TouchableOpacity
                activeOpacity={0.95}
                onPress={() => onPress(item, index)}
                style={styles.cardInner}
            >
                <LinearGradient
                    colors={['#1e293b', '#0f172a']} // Dark Slate Gradient
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.cardGradient}
                >
                    {/* Glass Overlay */}
                    <LinearGradient
                        colors={["rgba(255,255,255,0.03)", "transparent"]}
                        style={StyleSheet.absoluteFill}
                    />

                    {/* Header: Badge & QR */}
                    <View style={styles.cardHeader}>
                        <View style={[styles.logoBadge, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                            <View style={[styles.brandDot, { backgroundColor: '#8B5CF6' }]} />
                            <Text style={styles.brandText}>NEX</Text>
                        </View>
                        <View style={styles.miniQrBtn}>
                            <QrCode size={16} color="#FFF" />
                        </View>
                    </View>

                    {/* Body */}
                    <View style={styles.cardBody}>
                        <View style={styles.avatarContainer}>
                            {item.avatar_url ? (
                                <Image source={{ uri: `${item.avatar_url}?width=100&height=100` }} style={styles.avatarImg} />
                            ) : (
                                <View style={[styles.avatarImg, { backgroundColor: '#334155', alignItems: 'center', justifyContent: 'center' }]}>
                                    <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>{item.full_name?.[0]}</Text>
                                </View>
                            )}
                            <View style={styles.onlineBadge} />
                        </View>

                        <View style={styles.infoCol}>
                            <Text style={styles.cardName} numberOfLines={1}>{item.full_name}</Text>
                            <Text style={styles.cardRole} numberOfLines={1}>
                                {item.job_title} {item.company_name ? `| ${item.company_name}` : ''}
                            </Text>
                            <View style={styles.metaRow}>
                                <MapPin size={10} color="rgba(255,255,255,0.6)" />
                                <Text style={styles.metaText}>{item.city || 'Global'}</Text>
                            </View>
                        </View>
                    </View>

                    {/* Footer */}
                    <View style={styles.cardFooter}>
                        <View>
                            <Text style={styles.statNum}>{item.connection_count || 0}</Text>
                            <Text style={styles.statLabel}>Connections</Text>
                        </View>
                        <View style={styles.viewBtn}>
                            <Text style={styles.viewBtnText}>View Card</Text>
                            <ChevronRight size={14} color="#FFF" />
                        </View>
                    </View>

                </LinearGradient>
            </TouchableOpacity>
        </Animated.View>
    );
};

// 3. Navigation Buttons
const NavControls = ({ onUp, onDown, isFirst, isLast }: any) => (
    <View style={styles.navContainer}>
        <TouchableOpacity
            onPress={onUp}
            style={[styles.navButton, isFirst && styles.navButtonDisabled]}
            disabled={isFirst}
        >
            <ChevronUp color={isFirst ? "#475569" : "#FFF"} size={20} />
        </TouchableOpacity>
        <View style={{ height: 12 }} />
        <TouchableOpacity
            onPress={onDown}
            style={[styles.navButton, isLast && styles.navButtonDisabled]}
            disabled={isLast}
        >
            <ChevronDown color={isLast ? "#475569" : "#FFF"} size={20} />
        </TouchableOpacity>
    </View>
);

// 4. Main Component
interface ConnectionStackProps {
    connections?: ConnectionItem[];
}

const ConnectionStack = ({ connections = [] }: ConnectionStackProps) => {
    const activeIndex = useSharedValue(0);
    const startY = useSharedValue(0);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [selectedConnection, setSelectedConnection] = useState<ConnectionItem | null>(null);
    const [modalVisible, setModalVisible] = useState(false);

    // Use passed connections ONLY. No mocks.
    const data = connections;
    const itemCount = data.length;

    // If no connections, return null immediately (blank state)
    if (itemCount === 0) return null;

    const triggerHaptic = () => {
        if (Platform.OS !== 'web') {
            Haptics.selectionAsync();
        }
    };

    useAnimatedReaction(
        () => Math.round(activeIndex.value),
        (current, previous) => {
            if (current !== previous && previous !== null) {
                runOnJS(setCurrentIndex)(current);
                runOnJS(triggerHaptic)();
            }
        }
    );

    const handleScroll = (direction: 'up' | 'down') => {
        const nextIndex = direction === 'down' ? currentIndex + 1 : currentIndex - 1;
        if (nextIndex >= 0 && nextIndex < itemCount) {
            activeIndex.value = withSpring(nextIndex, { damping: 20, stiffness: 90 });
            triggerHaptic();
        }
    };

    const gesture = Gesture.Pan()
        .onStart(() => {
            startY.value = activeIndex.value;
        })
        .onUpdate((event) => {
            const deltaIndex = event.translationY / -80;
            activeIndex.value = Math.max(0, Math.min(startY.value + deltaIndex, itemCount - 1));
        })
        .onEnd(() => {
            const targetIndex = Math.round(activeIndex.value);
            activeIndex.value = withSpring(targetIndex, { damping: 20, stiffness: 90 });
        });

    const handleCardPress = (item: any, index: any) => {
        if (Math.round(activeIndex.value) === index) {
            setSelectedConnection(item);
            setModalVisible(true);
            triggerHaptic();
        } else {
            activeIndex.value = withSpring(index);
            triggerHaptic();
        }
    };

    return (
        <GestureHandlerRootView style={styles.container}>
            <Text style={styles.sectionTitle}>Recent Connections</Text>

            <View style={styles.stackWrapper}>
                <GestureDetector gesture={gesture}>
                    <Animated.View style={styles.cardsLayer}>
                        {data.map((item, index) => (
                            <Card
                                key={item.id}
                                item={item}
                                index={index}
                                activeIndex={activeIndex}
                                onPress={handleCardPress}
                            />
                        ))}
                    </Animated.View>
                </GestureDetector>

                {/* Floating Navigation Controls */}
                <View style={styles.controlsLayer}>
                    <NavControls
                        onUp={() => handleScroll('up')}
                        onDown={() => handleScroll('down')}
                        isFirst={currentIndex === 0}
                        isLast={currentIndex === itemCount - 1}
                    />
                </View>
            </View>

            <ConnectionDetailModal
                visible={modalVisible}
                connection={selectedConnection}
                onClose={() => setModalVisible(false)}
            />
        </GestureHandlerRootView>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingVertical: 20,
        width: '100%',
        alignItems: 'center',
        overflow: 'visible',
        minHeight: 320,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#FFF',
        alignSelf: 'flex-start',
        marginLeft: 20,
        marginBottom: 20,
    },
    stackWrapper: {
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        height: 250,
        flexDirection: 'row',
    },
    cardsLayer: {
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardContainer: {
        position: 'absolute',
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        borderRadius: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3, // Darker shadow for dark card
        shadowRadius: 20,
        elevation: 8,
    },
    cardInner: {
        flex: 1,
        borderRadius: 24,
        overflow: 'hidden',
    },
    cardGradient: {
        flex: 1,
        padding: 24,
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },

    // Header
    cardHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    logoBadge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
    },
    brandDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginRight: 6,
    },
    brandText: {
        color: "#FFF",
        fontWeight: "800",
        fontSize: 10,
        letterSpacing: 1.5,
    },
    miniQrBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(255,255,255,0.1)",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.1)",
    },

    // Body
    cardBody: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    avatarContainer: {
        marginRight: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 6,
    },
    avatarImg: {
        width: 68,
        height: 68,
        borderRadius: 34,
        borderWidth: 2,
        borderColor: "#FFF",
    },
    onlineBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: "#22c55e",
        borderWidth: 2,
        borderColor: "#0f172a",
    },
    infoCol: {
        flex: 1,
    },
    cardName: {
        color: "#FFF",
        fontSize: 22,
        fontWeight: "800",
        letterSpacing: -0.5,
        marginBottom: 4,
        textShadowColor: 'rgba(0, 0, 0, 0.3)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
    },
    cardRole: {
        color: "rgba(255,255,255,0.7)",
        fontSize: 13,
        marginBottom: 6,
    },
    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    metaText: {
        color: "rgba(255,255,255,0.5)",
        fontSize: 12,
    },

    // Footer
    cardFooter: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-end",
    },
    statNum: {
        color: "#FFF",
        fontSize: 26,
        fontWeight: "800",
        lineHeight: 30,
    },
    statLabel: {
        color: "rgba(255,255,255,0.5)",
        fontSize: 12,
    },
    viewBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "#FFF",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 4,
    },
    viewBtnText: {
        color: "#0F172A",
        fontSize: 13,
        fontWeight: "700",
    },

    // Navigation Buttons
    controlsLayer: {
        position: 'absolute',
        right: width * 0.05,
        height: 100,
        justifyContent: 'center',
        zIndex: 2000,
    },
    navContainer: {
        flexDirection: 'column',
    },
    navButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(30, 41, 59, 0.8)', // Dark semi-transparent
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    navButtonDisabled: {
        opacity: 0.3,
    },

    // Modal Styles (Updated for consistency)
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: '#0f172a', borderTopLeftRadius: 30, borderTopRightRadius: 30, height: '80%', overflow: 'hidden' },
    modalHeader: { height: 120, padding: 24, flexDirection: 'row', alignItems: 'flex-end' },
    modalAvatar: { fontSize: 40, color: 'white', fontWeight: 'bold' },
    modalAvatarImg: { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: 'white' },
    closeButton: { position: 'absolute', top: 20, right: 20, width: 40, height: 40, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    closeButtonText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
    modalBody: { padding: 24, flex: 1 },
    modalName: { fontSize: 28, fontWeight: 'bold', color: '#FFF', marginBottom: 5 },
    modalRole: { fontSize: 16, color: '#94a3b8', marginBottom: 4 },
    modalLocation: { fontSize: 14, color: '#64748b', marginBottom: 20 },
    tagContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
    tag: { backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
    tagText: { color: '#e2e8f0', fontSize: 12, fontWeight: '600' },
    modalBio: { fontSize: 16, lineHeight: 24, color: '#cbd5e1', marginBottom: 30 },
    actionButton: { backgroundColor: '#8B5CF6', paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginTop: 'auto' },
    actionButtonText: { color: 'white', fontSize: 16, fontWeight: 'bold' }
});

export default ConnectionStack;
