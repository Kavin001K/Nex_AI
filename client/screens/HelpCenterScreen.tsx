import React, { useState } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Linking,
    TextInput,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    HelpCircle,
    MessageSquare,
    Mail,
    ChevronRight,
    ChevronDown,
    Search,
    Phone,
    FileText,
    Shield,
    Users,
    CreditCard,
    Smartphone,
    Wifi,
    QrCode,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";

interface HelpCenterScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface FAQItem {
    question: string;
    answer: string;
    category: string;
}

const FAQ_DATA: FAQItem[] = [
    {
        category: "Getting Started",
        question: "How do I create my digital business card?",
        answer: "After signing up, complete your profile setup by adding your personal information, professional details, skills, and social links. Your digital card is automatically generated and can be customized in the 'My Card' section."
    },
    {
        category: "Getting Started",
        question: "How do I share my card with others?",
        answer: "You can share your card by: 1) Showing your QR code for others to scan, 2) Tapping 'NFC Share' if both devices support NFC, or 3) Using the 'Share Card' button to send a link via any app."
    },
    {
        category: "Connections",
        question: "How do I connect with someone?",
        answer: "Tap the 'Scan' button on the dashboard and point your camera at their QR code. Once scanned, you'll be automatically connected and can start messaging."
    },
    {
        category: "Connections",
        question: "Can I remove a connection?",
        answer: "Yes, go to Connections, tap on the person's profile, and select 'Remove Connection' from the options menu."
    },
    {
        category: "Card Customization",
        question: "How do I change my card design?",
        answer: "Go to 'My Card', tap the palette icon, and choose from various themes and color schemes. You can also customize fonts and layout."
    },
    {
        category: "Card Customization",
        question: "Can I add a logo to my card?",
        answer: "Yes! In the card customization settings, you can upload a company logo or personal brand image to appear on your card."
    },
    {
        category: "Privacy & Security",
        question: "Who can see my profile information?",
        answer: "Only your connections can see your full profile. Others can only see basic information like name and headline when scanning your QR code."
    },
    {
        category: "Privacy & Security",
        question: "How do I make my profile private?",
        answer: "Go to Settings > Privacy and toggle on 'Private Profile'. This requires approval before others can connect with you."
    },
    {
        category: "NFC & Sharing",
        question: "Why isn't NFC working?",
        answer: "NFC requires a development build and physical devices with NFC support. In Expo Go, NFC is not available. Use QR codes for sharing instead."
    },
    {
        category: "Account",
        question: "How do I delete my account?",
        answer: "Go to Settings > Account > Delete Account. This action is permanent and will remove all your data, connections, and messages."
    },
];

const CATEGORIES = [
    { key: "all", label: "All", icon: HelpCircle },
    { key: "Getting Started", label: "Getting Started", icon: Smartphone },
    { key: "Connections", label: "Connections", icon: Users },
    { key: "Card Customization", label: "Card", icon: CreditCard },
    { key: "Privacy & Security", label: "Privacy", icon: Shield },
    { key: "NFC & Sharing", label: "Sharing", icon: QrCode },
];

export default function HelpCenterScreen({ navigation }: HelpCenterScreenProps) {
    const insets = useSafeAreaInsets();
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

    const filteredFAQs = FAQ_DATA.filter((faq) => {
        const matchesCategory = selectedCategory === "all" || faq.category === selectedCategory;
        const matchesSearch = searchQuery === "" ||
            faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
            faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    const handleContact = async (type: "email" | "chat") => {
        if (type === "email") {
            await Linking.openURL("mailto:support@nexnetworking.app?subject=Help%20Request");
        } else {
            Alert.alert("Coming Soon", "Live chat support is coming soon!");
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050510", "#050510"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>Help Center</ThemedText>
                <View style={{ width: 48 }} />
            </View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Search */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.searchContainer}>
                    <Search size={20} color="#6b7280" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search help articles..."
                        placeholderTextColor="#6b7280"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                </Animated.View>

                {/* Categories */}
                <Animated.View entering={FadeInDown.delay(200)}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.categoriesScroll}
                    >
                        {CATEGORIES.map((cat) => (
                            <Pressable
                                key={cat.key}
                                onPress={() => setSelectedCategory(cat.key)}
                                style={[
                                    styles.categoryChip,
                                    selectedCategory === cat.key && styles.categoryChipActive,
                                ]}
                            >
                                <cat.icon
                                    size={16}
                                    color={selectedCategory === cat.key ? "#FFFFFF" : "#6b7280"}
                                />
                                <ThemedText
                                    style={[
                                        styles.categoryText,
                                        selectedCategory === cat.key && styles.categoryTextActive,
                                    ]}
                                >
                                    {cat.label}
                                </ThemedText>
                            </Pressable>
                        ))}
                    </ScrollView>
                </Animated.View>

                {/* Contact Options */}
                <Animated.View entering={FadeInDown.delay(300)} style={styles.contactSection}>
                    <Pressable onPress={() => handleContact("email")} style={styles.contactCard}>
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.contactIcon}
                        >
                            <Mail size={24} color="#FFFFFF" />
                        </LinearGradient>
                        <View style={styles.contactContent}>
                            <ThemedText style={styles.contactTitle}>Email Support</ThemedText>
                            <ThemedText style={styles.contactDesc}>Get help via email</ThemedText>
                        </View>
                        <ChevronRight size={20} color="#6b7280" />
                    </Pressable>

                    <Pressable onPress={() => handleContact("chat")} style={styles.contactCard}>
                        <LinearGradient
                            colors={["#22c55e", "#16a34a"]}
                            style={styles.contactIcon}
                        >
                            <MessageSquare size={24} color="#FFFFFF" />
                        </LinearGradient>
                        <View style={styles.contactContent}>
                            <ThemedText style={styles.contactTitle}>Live Chat</ThemedText>
                            <ThemedText style={styles.contactDesc}>Chat with our team</ThemedText>
                        </View>
                        <ChevronRight size={20} color="#6b7280" />
                    </Pressable>
                </Animated.View>

                {/* FAQs */}
                <Animated.View entering={FadeInDown.delay(400)}>
                    <ThemedText style={styles.sectionTitle}>
                        Frequently Asked Questions
                    </ThemedText>

                    {filteredFAQs.map((faq, index) => (
                        <Pressable
                            key={index}
                            onPress={() => setExpandedIndex(expandedIndex === index ? null : index)}
                            style={styles.faqItem}
                        >
                            <View style={styles.faqHeader}>
                                <ThemedText style={styles.faqQuestion} numberOfLines={expandedIndex === index ? undefined : 2}>
                                    {faq.question}
                                </ThemedText>
                                <ChevronDown
                                    size={20}
                                    color="#6b7280"
                                    style={{
                                        transform: [{ rotate: expandedIndex === index ? "180deg" : "0deg" }],
                                    }}
                                />
                            </View>
                            {expandedIndex === index && (
                                <Animated.View entering={FadeInDown.duration(200)}>
                                    <ThemedText style={styles.faqAnswer}>{faq.answer}</ThemedText>
                                    <View style={styles.faqCategory}>
                                        <ThemedText style={styles.faqCategoryText}>{faq.category}</ThemedText>
                                    </View>
                                </Animated.View>
                            )}
                        </Pressable>
                    ))}

                    {filteredFAQs.length === 0 && (
                        <View style={styles.noResults}>
                            <HelpCircle size={48} color="#374151" />
                            <ThemedText style={styles.noResultsText}>
                                No articles found matching your search.
                            </ThemedText>
                        </View>
                    )}
                </Animated.View>

                {/* Footer Links */}
                <Animated.View entering={FadeInDown.delay(500)} style={styles.footerLinks}>
                    <Pressable
                        onPress={() => navigation.navigate("PrivacyPolicy")}
                        style={styles.footerLink}
                    >
                        <FileText size={18} color="#6366f1" />
                        <ThemedText style={styles.footerLinkText}>Privacy Policy</ThemedText>
                    </Pressable>
                    <Pressable
                        onPress={() => navigation.navigate("TermsOfService")}
                        style={styles.footerLink}
                    >
                        <Shield size={18} color="#6366f1" />
                        <ThemedText style={styles.footerLinkText}>Terms of Service</ThemedText>
                    </Pressable>
                </Animated.View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    backButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111827",
        borderRadius: 14,
        paddingHorizontal: 16,
        marginBottom: 20,
    },
    searchInput: {
        flex: 1,
        height: 52,
        color: "#FFFFFF",
        fontSize: 16,
        marginLeft: 12,
    },
    categoriesScroll: {
        marginBottom: 24,
        marginHorizontal: -20,
        paddingHorizontal: 20,
    },
    categoryChip: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        backgroundColor: "#1f2937",
        marginRight: 10,
        gap: 6,
    },
    categoryChipActive: {
        backgroundColor: "#6366f1",
    },
    categoryText: {
        fontSize: 14,
        color: "#6b7280",
    },
    categoryTextActive: {
        color: "#FFFFFF",
        fontWeight: "600",
    },
    contactSection: {
        gap: 12,
        marginBottom: 32,
    },
    contactCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111827",
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: "#1f2937",
    },
    contactIcon: {
        width: 48,
        height: 48,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
    },
    contactContent: {
        flex: 1,
        marginLeft: 16,
    },
    contactTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    contactDesc: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 16,
    },
    faqItem: {
        backgroundColor: "#111827",
        borderRadius: 14,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#1f2937",
    },
    faqHeader: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
    },
    faqQuestion: {
        flex: 1,
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
        marginRight: 12,
        lineHeight: 22,
    },
    faqAnswer: {
        fontSize: 14,
        color: "#9ca3af",
        marginTop: 12,
        lineHeight: 22,
    },
    faqCategory: {
        marginTop: 12,
        alignSelf: "flex-start",
    },
    faqCategoryText: {
        fontSize: 12,
        color: "#6366f1",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    noResults: {
        alignItems: "center",
        paddingVertical: 48,
    },
    noResultsText: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 16,
        textAlign: "center",
    },
    footerLinks: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 24,
        marginTop: 32,
    },
    footerLink: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    footerLinkText: {
        fontSize: 14,
        color: "#6366f1",
    },
});
