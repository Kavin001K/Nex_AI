/**
 * TicketCard - Optimized Event Ticket Component
 *
 * Simplified for performance:
 * - Removed parallax effects
 * - Reduced gradient complexity
 * - Cleaner visual design
 * - Better readability
 */

import React from "react";
import { StyleSheet, View, Pressable, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import {
  Calendar,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Ticket,
} from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius, Shadows } from "@/constants/theme";

// ============================================
// TYPE DEFINITIONS
// ============================================
export interface TicketData {
  ticket_id: string;
  entry_pass: string;
  status: string;
  payment_status: string;
  registered_at: string;
  event: {
    id: string;
    title: string;
    cover_image: string | null;
    start_date: string;
    end_date: string;
    venue_name: string;
    city: string;
    event_type: string;
    event_status: string;
    is_paid: boolean;
    is_public: boolean;
    price: number;
  };
}

interface TicketCardProps {
  ticket: TicketData;
  index: number;
  onPress: (ticket: TicketData) => void;
  isPast?: boolean;
}

// ============================================
// HELPER FUNCTIONS
// ============================================
const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

const formatTime = (dateStr: string): string => {
  const date = new Date(dateStr);
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getStatusInfo = (ticket: TicketData) => {
  const eventStatus = ticket.event.event_status;
  const ticketStatus = ticket.status;

  if (eventStatus === "cancelled") {
    return { label: "Cancelled", color: Colors.error, icon: AlertCircle };
  }
  if (eventStatus === "completed") {
    return {
      label: "Attended",
      color: Colors.neutral[500],
      icon: CheckCircle2,
    };
  }
  if (ticketStatus === "approved") {
    return { label: "Confirmed", color: Colors.success, icon: CheckCircle2 };
  }
  if (ticketStatus === "pending") {
    return { label: "Pending", color: Colors.warning, icon: Clock };
  }
  return { label: ticketStatus, color: Colors.neutral[500], icon: AlertCircle };
};

// ============================================
// TICKET CARD COMPONENT
// ============================================
export default function TicketCard({
  ticket,
  index,
  onPress,
  isPast = false,
}: TicketCardProps) {
  const statusInfo = getStatusInfo(ticket);
  const StatusIcon = statusInfo.icon;

  const triggerHaptic = async () => {
    if (Platform.OS === "web") return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch { }
  };

  const handlePress = () => {
    triggerHaptic();
    onPress(ticket);
  };

  return (
    <Animated.View
      entering={FadeIn.delay(Math.min(index * 50, 200)).duration(200)}
      style={styles.cardWrapper}
    >
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.card,
          isPast && styles.cardPast,
          pressed && styles.cardPressed,
        ]}
      >
        {/* Cover Image */}
        {ticket.event.cover_image && (
          <View style={styles.coverContainer}>
            <Image
              source={{ uri: ticket.event.cover_image }}
              style={styles.coverImage}
              contentFit="cover"
              transition={200}
            />
            <LinearGradient
              colors={["transparent", "rgba(10, 10, 10, 0.9)"]}
              style={styles.coverOverlay}
            />
          </View>
        )}

        {/* Content */}
        <View style={styles.content}>
          {/* Top Row */}
          <View style={styles.topRow}>
            {/* Event Type */}
            <View style={styles.typeBadge}>
              <Ticket size={10} color={Colors.dark.accent} />
              <ThemedText style={styles.typeText}>
                {ticket.event.is_paid ? "PREMIUM" : "FREE"}
              </ThemedText>
            </View>

            {/* Status */}
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusInfo.color + "20" },
              ]}
            >
              <StatusIcon
                size={12}
                color={statusInfo.color}
                fill={
                  statusInfo.label === "Confirmed"
                    ? statusInfo.color
                    : "transparent"
                }
              />
              <ThemedText
                style={[styles.statusText, { color: statusInfo.color }]}
              >
                {statusInfo.label}
              </ThemedText>
            </View>
          </View>

          {/* Title */}
          <ThemedText style={styles.title} numberOfLines={2}>
            {ticket.event.title}
          </ThemedText>

          {/* Details */}
          <View style={styles.detailsRow}>
            <View style={styles.detailItem}>
              <Calendar size={14} color={Colors.dark.accent} />
              <ThemedText style={styles.detailText}>
                {formatDate(ticket.event.start_date)}
              </ThemedText>
            </View>
            <View style={styles.detailItem}>
              <Clock size={14} color={Colors.dark.accent} />
              <ThemedText style={styles.detailText}>
                {formatTime(ticket.event.start_date)}
              </ThemedText>
            </View>
          </View>

          {ticket.event.venue_name && (
            <View style={styles.locationRow}>
              <MapPin size={14} color={Colors.neutral[400]} />
              <ThemedText style={styles.locationText} numberOfLines={1}>
                {ticket.event.venue_name}
                {ticket.event.city ? `, ${ticket.event.city}` : ""}
              </ThemedText>
            </View>
          )}

          {/* Bottom Section - QR */}
          <View style={styles.bottomSection}>
            <View style={styles.qrContainer}>
              <QRCode
                value={ticket.entry_pass}
                size={56}
                color="#FFFFFF"
                backgroundColor="transparent"
              />
            </View>

            <View style={styles.passInfo}>
              <ThemedText style={styles.passLabel}>ENTRY PASS</ThemedText>
              <ThemedText style={styles.passCode}>
                {ticket.entry_pass}
              </ThemedText>
              <ThemedText style={styles.tapHint}>
                Tap for full screen
              </ThemedText>
            </View>
          </View>
        </View>

        {/* Notch decorations */}
        <View style={[styles.notch, styles.notchLeft]} />
        <View style={[styles.notch, styles.notchRight]} />
      </Pressable>
    </Animated.View>
  );
}

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  cardWrapper: {
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: Colors.dark.border,
    ...Shadows.md,
  },
  cardPast: {
    opacity: 0.6,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  coverContainer: {
    height: 100,
    overflow: "hidden",
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  coverOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    padding: Spacing.lg,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.dark.accent + "15",
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  typeText: {
    fontSize: 10,
    fontWeight: "700",
    color: Colors.dark.accent,
    letterSpacing: 0.5,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "600",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.dark.text,
    marginBottom: Spacing.md,
    lineHeight: 24,
  },
  detailsRow: {
    flexDirection: "row",
    gap: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  detailItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  detailText: {
    fontSize: 13,
    color: Colors.dark.accent,
    fontWeight: "500",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: Spacing.lg,
  },
  locationText: {
    fontSize: 13,
    color: Colors.neutral[400],
    flex: 1,
  },
  bottomSection: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
    borderStyle: "dashed",
  },
  qrContainer: {
    padding: Spacing.sm,
    backgroundColor: Colors.dark.accent + "10",
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.dark.accent + "30",
    marginRight: Spacing.lg,
  },
  passInfo: {
    flex: 1,
  },
  passLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: Colors.neutral[500],
    letterSpacing: 1,
    marginBottom: 4,
  },
  passCode: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.dark.text,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  tapHint: {
    fontSize: 11,
    color: Colors.neutral[500],
  },
  notch: {
    position: "absolute",
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.dark.background,
    top: "50%",
    marginTop: 20,
  },
  notchLeft: {
    left: -10,
  },
  notchRight: {
    right: -10,
  },
});
