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
import { ArrowLeft, FileText } from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";

interface TermsOfServiceScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

const SECTIONS = [
    {
        title: "1. Acceptance of Terms",
        content: `By accessing or using NEX Networking ("NEX", "we", "us", or "our"), you agree to be bound by these Terms of Service and all applicable laws and regulations.

If you do not agree with any of these terms, you are prohibited from using or accessing this application. The materials contained in this app are protected by applicable copyright and trademark law.`
    },
    {
        title: "2. Use License",
        content: `Permission is granted to temporarily download one copy of NEX for personal, non-commercial transitory viewing only. This is the grant of a license, not a transfer of title, and under this license you may not:

• Modify or copy the materials
• Use the materials for any commercial purpose
• Attempt to decompile or reverse engineer any software contained in NEX
• Remove any copyright or other proprietary notations from the materials
• Transfer the materials to another person or "mirror" the materials on any other server

This license shall automatically terminate if you violate any of these restrictions and may be terminated by NEX at any time.`
    },
    {
        title: "3. User Accounts",
        content: `When you create an account with us, you must provide accurate, complete, and current information. Failure to do so constitutes a breach of the Terms.

You are responsible for:
• Safeguarding your password
• All activities that occur under your account
• Notifying us immediately of any unauthorized use

You must not use as a username the name of another person with intent to impersonate that person. We reserve the right to refuse service, terminate accounts, or remove content in our sole discretion.`
    },
    {
        title: "4. User Content",
        content: `Our app allows you to post, link, store, share and otherwise make available certain information, text, graphics, or other material ("Content"). You are responsible for the Content that you post.

By posting Content, you grant us the right to use, modify, publicly perform, publicly display, reproduce, and distribute such Content on and through NEX.

You agree that this license includes the right for us to make your Content available to other users of the Service, who may also use your Content subject to these Terms.`
    },
    {
        title: "5. Prohibited Activities",
        content: `You may not access or use the Service for any purpose other than that for which we make it available. You agree not to:

• Use the Service for any illegal purpose
• Harass, abuse, or harm another person
• Submit false or misleading information
• Upload viruses or malicious code
• Interfere with security features
• Engage in unauthorized framing or linking
• Trick or defraud other users
• Collect user information for unauthorized purposes
• Create fake accounts or impersonate others
• Use the app to spam or advertise products/services

Violating these prohibitions may result in immediate account termination.`
    },
    {
        title: "6. Intellectual Property",
        content: `The Service and its original content (excluding Content provided by users), features, and functionality are and will remain the exclusive property of NEX and its licensors.

Our trademarks and trade dress may not be used in connection with any product or service without the prior written consent of NEX.

We respect intellectual property rights. If you believe that any material infringes upon your copyright, please contact us with details.`
    },
    {
        title: "7. Third-Party Links",
        content: `Our Service may contain links to third-party websites or services that are not owned or controlled by NEX.

NEX has no control over, and assumes no responsibility for, the content, privacy policies, or practices of any third-party websites or services. You further acknowledge and agree that NEX shall not be responsible or liable for any damage or loss caused by such content.

We strongly advise you to read the terms and conditions and privacy policies of any third-party websites or services that you visit.`
    },
    {
        title: "8. Termination",
        content: `We may terminate or suspend your account immediately, without prior notice or liability, for any reason whatsoever, including without limitation if you breach the Terms.

Upon termination, your right to use the Service will immediately cease. If you wish to terminate your account, you may simply discontinue using the Service or delete your account from Settings.

All provisions of the Terms shall survive termination, including ownership provisions, warranty disclaimers, indemnity, and limitations of liability.`
    },
    {
        title: "9. Disclaimer",
        content: `Your use of the Service is at your sole risk. The Service is provided on an "AS IS" and "AS AVAILABLE" basis, without warranties of any kind.

NEX makes no warranties that:
• The Service will function uninterrupted or error-free
• The results obtained will be accurate or reliable
• The quality will meet your expectations
• Any errors will be corrected

We do not warrant that the Service is free of viruses or other harmful components.`
    },
    {
        title: "10. Limitation of Liability",
        content: `In no event shall NEX, its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential or punitive damages, including loss of profits, data, or other intangible losses.

Our liability is limited to the maximum extent permitted by law. In jurisdictions that limit the exclusion of certain warranties, some of the above limitations may not apply to you.`
    },
    {
        title: "11. Governing Law",
        content: `These Terms shall be governed by the laws of the jurisdiction in which NEX operates, without regard to its conflict of law provisions.

Our failure to enforce any right or provision of these Terms will not be considered a waiver of those rights. If any provision of these Terms is held to be invalid or unenforceable, the remaining provisions will remain in effect.`
    },
    {
        title: "12. Changes to Terms",
        content: `We reserve the right to modify or replace these Terms at any time. If a revision is material, we will try to provide at least 30 days' notice prior to any new terms taking effect.

What constitutes a material change will be determined at our sole discretion. By continuing to access or use our Service after those revisions become effective, you agree to be bound by the revised terms.`
    },
    {
        title: "13. Contact Us",
        content: `If you have any questions about these Terms of Service, please contact us at:

Email: legal@nexnetworking.app
Address: 123 Innovation Street, Tech City, TC 12345

For general support: support@nexnetworking.app
For privacy concerns: privacy@nexnetworking.app`
    },
];

export default function TermsOfServiceScreen({ navigation }: TermsOfServiceScreenProps) {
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
                <ThemedText style={styles.headerTitle}>Terms of Service</ThemedText>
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
                        <FileText size={48} color="#6366f1" />
                        <ThemedText style={styles.heroTitle}>Terms of Service</ThemedText>
                        <ThemedText style={styles.heroSubtitle}>
                            Please read these terms carefully before using NEX Networking.
                        </ThemedText>
                    </LinearGradient>
                </Animated.View>

                <Animated.View entering={FadeInDown.delay(200)}>
                    <ThemedText style={styles.lastUpdated}>
                        Last Updated: December 13, 2024
                    </ThemedText>

                    <ThemedText style={styles.introduction}>
                        Welcome to NEX Networking! These Terms of Service govern your use of our mobile application and services. By using NEX, you agree to these terms in full.
                    </ThemedText>
                </Animated.View>

                {/* Sections */}
                {SECTIONS.map((section, index) => (
                    <Animated.View
                        key={index}
                        entering={FadeInDown.delay(300 + index * 30)}
                        style={styles.section}
                    >
                        <ThemedText style={styles.sectionTitle}>{section.title}</ThemedText>
                        <ThemedText style={styles.sectionContent}>{section.content}</ThemedText>
                    </Animated.View>
                ))}

                {/* Footer */}
                <Animated.View entering={FadeInDown.delay(800)} style={styles.footer}>
                    <ThemedText style={styles.footerText}>
                        By using NEX Networking, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service.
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
        lineHeight: 20,
    },
});
