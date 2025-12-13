import React from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Shield } from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";

interface PrivacyPolicyScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

const SECTIONS = [
    {
        title: "1. Information We Collect",
        content: `We collect information you provide directly to us, including:

• Personal Information: Name, email address, phone number, profile photo, and professional details you choose to share.

• Professional Information: Job title, company, industry, skills, education, and career interests.

• Social Links: LinkedIn, Twitter, GitHub, and other social media profiles you connect.

• Usage Data: How you interact with our app, including connections made, events attended, and features used.

• Device Information: Device type, operating system, unique device identifiers, and mobile network information.`
    },
    {
        title: "2. How We Use Your Information",
        content: `We use the information we collect to:

• Provide, maintain, and improve our services
• Create and manage your digital business card
• Facilitate connections with other users
• Send notifications about connections and messages
• Personalize your experience and content recommendations
• Analyze usage patterns to improve our platform
• Communicate with you about updates and promotions
• Comply with legal obligations`
    },
    {
        title: "3. Information Sharing",
        content: `We share your information only in these circumstances:

• With Your Consent: When you share your card or connect with others, they can see your public profile information.

• Service Providers: We may share information with third-party vendors who assist in operating our platform.

• Legal Requirements: When required by law, subpoena, or to protect our rights.

• Business Transfers: In connection with any merger, acquisition, or sale of assets.

We never sell your personal information to advertisers or other third parties.`
    },
    {
        title: "4. Data Security",
        content: `We implement appropriate security measures to protect your information:

• All data is encrypted in transit using TLS/SSL
• Sensitive data is encrypted at rest
• Regular security audits and penetration testing
• Access controls and authentication requirements
• Secure cloud infrastructure with regular backups

While we strive to protect your information, no method of transmission over the Internet is 100% secure.`
    },
    {
        title: "5. Your Privacy Controls",
        content: `You have control over your information:

• Profile Visibility: Choose what information is visible to others
• Connection Requests: Require approval before others can connect
• Data Export: Download a copy of your data at any time
• Account Deletion: Delete your account and all associated data
• Notification Settings: Control what notifications you receive

Access these controls in Settings > Privacy.`
    },
    {
        title: "6. Data Retention",
        content: `We retain your information for as long as your account is active or as needed to provide services. You can request deletion of your account and data at any time.

After account deletion:
• Profile data is deleted within 30 days
• Backup copies are purged within 90 days
• Some data may be retained for legal compliance`
    },
    {
        title: "7. Children's Privacy",
        content: `NEX is not intended for users under 18 years of age. We do not knowingly collect information from children. If we learn we have collected personal information from a child, we will delete it promptly.`
    },
    {
        title: "8. International Transfers",
        content: `Your information may be transferred to and processed in countries other than your country of residence. We ensure appropriate safeguards are in place for such transfers in compliance with applicable law.`
    },
    {
        title: "9. Changes to This Policy",
        content: `We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new policy in the app and updating the "Last Updated" date.`
    },
    {
        title: "10. Contact Us",
        content: `If you have questions about this Privacy Policy or our practices, please contact us at:

Email: privacy@nexnetworking.app
Address: 123 Innovation Street, Tech City, TC 12345

For data protection inquiries in the EU, contact our Data Protection Officer at dpo@nexnetworking.app`
    },
];

export default function PrivacyPolicyScreen({ navigation }: PrivacyPolicyScreenProps) {
    const insets = useSafeAreaInsets();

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
                <ThemedText style={styles.headerTitle}>Privacy Policy</ThemedText>
                <View style={{ width: 48 }} />
            </View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Hero Section */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.hero}>
                    <LinearGradient
                        colors={["rgba(99, 102, 241, 0.15)", "rgba(168, 85, 247, 0.1)"]}
                        style={styles.heroGradient}
                    >
                        <Shield size={48} color="#6366f1" />
                        <ThemedText style={styles.heroTitle}>Your Privacy Matters</ThemedText>
                        <ThemedText style={styles.heroSubtitle}>
                            We're committed to protecting your data and being transparent about how we use it.
                        </ThemedText>
                    </LinearGradient>
                </Animated.View>

                <Animated.View entering={FadeInDown.delay(200)}>
                    <ThemedText style={styles.lastUpdated}>
                        Last Updated: December 13, 2024
                    </ThemedText>

                    <ThemedText style={styles.introduction}>
                        This Privacy Policy describes how NEX Networking ("we", "our", or "us") collects, uses, and shares information about you when you use our mobile application and services.
                    </ThemedText>
                </Animated.View>

                {/* Sections */}
                {SECTIONS.map((section, index) => (
                    <Animated.View
                        key={index}
                        entering={FadeInDown.delay(300 + index * 50)}
                        style={styles.section}
                    >
                        <ThemedText style={styles.sectionTitle}>{section.title}</ThemedText>
                        <ThemedText style={styles.sectionContent}>{section.content}</ThemedText>
                    </Animated.View>
                ))}

                {/* Footer */}
                <Animated.View entering={FadeInDown.delay(800)} style={styles.footer}>
                    <ThemedText style={styles.footerText}>
                        By using NEX, you agree to this Privacy Policy.
                    </ThemedText>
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
    hero: {
        marginBottom: 24,
        borderRadius: 20,
        overflow: "hidden",
    },
    heroGradient: {
        padding: 24,
        alignItems: "center",
    },
    heroTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 16,
    },
    heroSubtitle: {
        fontSize: 14,
        color: "#9ca3af",
        textAlign: "center",
        marginTop: 8,
        lineHeight: 22,
    },
    lastUpdated: {
        fontSize: 12,
        color: "#6366f1",
        marginBottom: 16,
    },
    introduction: {
        fontSize: 15,
        color: "#d1d5db",
        lineHeight: 24,
        marginBottom: 24,
    },
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 17,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 12,
    },
    sectionContent: {
        fontSize: 14,
        color: "#9ca3af",
        lineHeight: 24,
    },
    footer: {
        marginTop: 24,
        padding: 20,
        backgroundColor: "#111827",
        borderRadius: 14,
        alignItems: "center",
    },
    footerText: {
        fontSize: 13,
        color: "#6b7280",
        textAlign: "center",
    },
});
