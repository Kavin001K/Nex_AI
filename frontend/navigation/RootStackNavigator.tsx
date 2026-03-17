/**
 * RootStackNavigator - Optimized Navigation
 *
 * Key optimizations:
 * - Simplified skeleton screen (no heavy animations)
 * - Clean navigation transitions
 * - Better loading experience
 */

import React, { useState, useEffect } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useAuthContext } from "@/context/AuthContext";
import { View, StyleSheet } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { Colors, Spacing, BorderRadius } from "@/constants/theme";
import { Skeleton, Spinner } from "@/components/AnimatedLoading";
import { ThemedText } from "@/components/ThemedText";

// Screens
import AuthScreen from "@/screens/AuthScreen";
import ForgotPasswordScreen from "@/screens/ForgotPasswordScreen";
import ResetPasswordScreen from "@/screens/ResetPasswordScreen";
import OnboardingScreen from "@/screens/OnboardingScreen";
import ProfileSetupScreen from "@/screens/ProfileSetupScreen";
import NetworkingDashboard from "@/screens/NetworkingDashboard";
import MyCardScreen from "@/screens/MyCardScreen";
import ScannerScreen from "@/screens/ScannerScreen";
// import ConnectionsScreen from "@/screens/ConnectionsScreen"; // Removed
import ConnectionDetailScreen from "@/screens/ConnectionDetailScreen";
// import ChatScreen from "@/screens/ChatScreen"; // Removed
// import ChatRoomScreen from "@/screens/ChatRoomScreen"; // Removed
import SearchScreen from "@/screens/SearchScreen";
import EventsScreen from "@/screens/EventsScreen";
import NotificationsScreen from "@/screens/NotificationsScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import NetworkTreeScreen from "@/screens/NetworkTreeScreen";
import HelpCenterScreen from "@/screens/HelpCenterScreen";
import PrivacyPolicyScreen from "@/screens/PrivacyPolicyScreen";
import TermsOfServiceScreen from "@/screens/TermsOfServiceScreen";
import CreateEventScreen from "@/screens/CreateEventScreen";
import EventDetailScreen from "@/screens/EventDetailScreen";
import EventScannerScreen from "@/screens/EventScannerScreen";
import EventAttendeesScreen from "@/screens/EventAttendeesScreen";
import EventManagementScreen from "@/screens/EventManagementScreen";
import MyTicketsScreen from "@/screens/MyTicketsScreen";
import NotificationSettingsScreen from "@/screens/NotificationSettingsScreen";
import EventAnalyticsDashboard from "@/screens/EventAnalyticsDashboard";
import StaffManagementScreen from "@/screens/StaffManagementScreen";
import StaffInvitationsScreen from "@/screens/StaffInvitationsScreen";
import EventRoleDashboard from "@/screens/EventRoleDashboard";
import FullscreenWebViewScreen from "@/screens/FullscreenWebViewScreen";
import AddWorkScreen from "@/screens/AddWorkScreen";
import UserProfileScreen from "@/screens/UserProfileScreen";
import MyProfileScreen from "@/screens/MyProfileScreen";
import WorkDetailScreen from "@/screens/WorkDetailScreen";
import GeneratedPortfolioScreen from "@/screens/GeneratedPortfolioScreen";
import ProfileManagementScreen from "@/screens/ProfileManagementScreen";
import MainTabNavigator from "./MainTabNavigator";

const ONBOARDING_COMPLETE_KEY = "@nex_onboarding_complete";

export type RootStackParamList = {
  Onboarding: undefined;
  Auth: undefined;
  ProfileSetup: undefined;
  Dashboard: undefined;
  MyCard: undefined;
  Scanner: undefined;
  Search: undefined;
  Events: undefined;
  // Connections: undefined; // Removed
  ConnectionDetail: { id: string };

  // Chat: undefined; // Removed
  // ChatRoom: { chatId: string }; // Removed
  Notifications: undefined;
  Settings: undefined;
  // EditProfile removed
  NetworkTree: undefined;
  HelpCenter: undefined;
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
  CreateEvent: { eventId?: string; mode?: "edit" } | undefined;
  EventDetail: { eventId: string };
  EventScanner: { eventId: string; mode?: string };
  EventAttendees: { eventId: string };
  EventManagement: { eventId: string; role: string };
  MyTickets: undefined;
  NotificationSettings: undefined;
  EventAnalytics: { eventId?: string };
  StaffManagement: { eventId: string; eventTitle?: string };
  StaffInvitations: undefined;
  EventRoleDashboard: { eventId: string };
  FullscreenWebView: { html: string };
  AddWork: undefined;
  UserProfile: { userId: string };
  MyProfile: undefined;
  WorkDetail: { item: any };
  GeneratedPortfolio: { username: string };
  ProfileManagement: undefined;
  MainTabs: undefined;
  App: undefined;
  ForgotPassword: undefined;
  ResetPassword: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// ============================================
// LOADING SCREEN - Lightweight
// ============================================
function LoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      {/* Simple skeleton layout */}
      <View style={styles.loadingHeader}>
        <Skeleton width={48} height={48} borderRadius={24} />
        <View style={styles.loadingHeaderText}>
          <Skeleton width={120} height={16} />
          <Skeleton width={80} height={12} style={{ marginTop: 8 }} />
        </View>
      </View>

      {/* Card skeleton */}
      <View style={styles.loadingCard}>
        <Skeleton
          width={64}
          height={64}
          borderRadius={32}
          style={{ alignSelf: "center" }}
        />
        <Skeleton
          width="60%"
          height={20}
          style={{ alignSelf: "center", marginTop: 16 }}
        />
        <Skeleton
          width="40%"
          height={14}
          style={{ alignSelf: "center", marginTop: 8 }}
        />
      </View>

      {/* Actions skeleton */}
      <View style={styles.loadingActions}>
        {[1, 2, 3, 4].map((i) => (
          <View key={i} style={styles.loadingActionItem}>
            <Skeleton width={48} height={48} borderRadius={12} />
            <Skeleton width={40} height={10} style={{ marginTop: 6 }} />
          </View>
        ))}
      </View>

      {/* List skeleton */}
      <View style={styles.loadingList}>
        {[1, 2, 3].map((i) => (
          <View key={i} style={styles.loadingListItem}>
            <Skeleton width={44} height={44} borderRadius={22} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Skeleton width="70%" height={14} />
              <Skeleton width="50%" height={10} style={{ marginTop: 6 }} />
            </View>
          </View>
        ))}
      </View>

      {/* Loading indicator */}
      <View style={styles.loadingIndicator}>
        <Spinner size={20} />
        <ThemedText style={styles.loadingText}>Loading...</ThemedText>
      </View>
    </View>
  );
}

// ============================================
// AUTHENTICATED NAVIGATOR
// ============================================
function AuthenticatedNavigator() {
  const screenOptions = useScreenOptions({ transparent: false });

  return (
    <Stack.Navigator
      screenOptions={{
        ...screenOptions,
        headerShown: false,
        animation: "fade",
        animationDuration: 200,
        contentStyle: { backgroundColor: Colors.dark.background },
      }}
      initialRouteName="MainTabs"
    >
      <Stack.Screen
        name="MainTabs"
        component={MainTabNavigator}
        options={{ animation: "none" }}
      />
      {/* Feature Screens */}
      <Stack.Screen name="MyCard" component={MyCardScreen} />
      <Stack.Screen
        name="Scanner"
        component={ScannerScreen}
        options={{
          presentation: "fullScreenModal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="Events" component={EventsScreen} />
      {/* <Stack.Screen name="Connections" component={ConnectionsScreen} /> */}
      <Stack.Screen
        name="ConnectionDetail"
        component={ConnectionDetailScreen}
      />
      {/* <Stack.Screen name="Chat" component={ChatScreen} /> */}
      {/* <Stack.Screen name="ChatRoom" component={ChatRoomScreen} /> */}
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      {/* EditProfile removed - consolidated into ProfileManagement */}
      <Stack.Screen name="NetworkTree" component={NetworkTreeScreen} />
      <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
      <Stack.Screen
        name="CreateEvent"
        component={CreateEventScreen}
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen name="EventDetail" component={EventDetailScreen} />
      <Stack.Screen
        name="EventScanner"
        component={EventScannerScreen}
        options={{
          presentation: "fullScreenModal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen name="EventAttendees" component={EventAttendeesScreen} />
      <Stack.Screen name="EventManagement" component={EventManagementScreen} />
      <Stack.Screen name="MyTickets" component={MyTicketsScreen} />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
      />
      <Stack.Screen name="EventAnalytics" component={EventAnalyticsDashboard} />
      <Stack.Screen name="StaffManagement" component={StaffManagementScreen} />
      <Stack.Screen
        name="StaffInvitations"
        component={StaffInvitationsScreen}
      />
      <Stack.Screen name="EventRoleDashboard" component={EventRoleDashboard} />
      <Stack.Screen
        name="FullscreenWebView"
        component={FullscreenWebViewScreen}
      />
      <Stack.Screen
        name="AddWork"
        component={AddWorkScreen}
        options={{
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
      <Stack.Screen name="MyProfile" component={MyProfileScreen} />
      <Stack.Screen name="WorkDetail" component={WorkDetailScreen} />
      <Stack.Screen
        name="GeneratedPortfolio"
        component={GeneratedPortfolioScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="ProfileManagement" component={ProfileManagementScreen} />
    </Stack.Navigator>
  );
}

// ============================================
// ROOT NAVIGATOR
// ============================================
export default function RootStackNavigator() {
  const { status } = useAuthContext();
  const screenOptions = useScreenOptions({ transparent: false });
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean | null>(
    null,
  );

  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const seen = await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY);
        setHasSeenOnboarding(seen === "true");
      } catch (e) {
        setHasSeenOnboarding(true);
      }
    };
    checkOnboarding();
  }, []);

  if (
    status === "IDLE" ||
    status === "CHECKING" ||
    hasSeenOnboarding === null
  ) {
    return <LoadingScreen />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.dark.background },
      }}
    >
      {status === "UNAUTHENTICATED" ? (
        <Stack.Group screenOptions={screenOptions}>
          {!hasSeenOnboarding && (
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          )}
          <Stack.Screen name="Auth" component={AuthScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </Stack.Group>
      ) : status === "PROFILE_INCOMPLETE" ? (
        <Stack.Screen
          name="ProfileSetup"
          component={ProfileSetupScreen}
          options={{
            presentation: "modal",
            animation: "slide_from_bottom",
          }}
        />
      ) : (
        <Stack.Screen name="App" component={AuthenticatedNavigator} />
      )}
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
    </Stack.Navigator>
  );
}

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    paddingTop: 80,
    paddingHorizontal: Spacing.lg,
  },
  loadingHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  loadingHeaderText: {
    marginLeft: Spacing.md,
  },
  loadingCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  loadingActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.xl,
  },
  loadingActionItem: {
    alignItems: "center",
  },
  loadingList: {
    gap: Spacing.md,
  },
  loadingListItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  loadingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing["2xl"],
    gap: Spacing.sm,
  },
  loadingText: {
    fontSize: 13,
    color: Colors.neutral[500],
  },
});
