import React, { useState, useEffect, useCallback } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useAuthContext } from "@/context/AuthContext";
import { ActivityIndicator, View, StyleSheet, Animated, Easing } from "react-native";
import { Colors } from "@/constants/theme";
import { profileService } from "@/lib/ProfileService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";

// Screens
import AuthScreen from "@/screens/AuthScreen";
import OnboardingScreen from "@/screens/OnboardingScreen";
import ProfileSetupScreen from "@/screens/ProfileSetupScreen";
import NetworkingDashboard from "@/screens/NetworkingDashboard";
import MyCardScreen from "@/screens/MyCardScreen";
import ScannerScreen from "@/screens/ScannerScreen";
import ConnectionsScreen from "@/screens/ConnectionsScreen";
import ConnectionDetailScreen from "@/screens/ConnectionDetailScreen";
import ChatScreen from "@/screens/ChatScreen";
import ChatRoomScreen from "@/screens/ChatRoomScreen";
import SearchScreen from "@/screens/SearchScreen";
import EventsScreen from "@/screens/EventsScreen";
import NotificationsScreen from "@/screens/NotificationsScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import NetworkTreeScreen from "@/screens/NetworkTreeScreen";
import EditProfileScreen from "@/screens/EditProfileScreen";
import HelpCenterScreen from "@/screens/HelpCenterScreen";
import PrivacyPolicyScreen from "@/screens/PrivacyPolicyScreen";
import TermsOfServiceScreen from "@/screens/TermsOfServiceScreen";
import AppTourScreen from "@/screens/AppTourScreen";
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

// AsyncStorage keys
const ONBOARDING_COMPLETE_KEY = "@nex_onboarding_complete";
const APP_TOUR_COMPLETE_KEY = "@nex_app_tour_complete";

export type RootStackParamList = {
  Onboarding: undefined;
  Auth: undefined;
  ProfileSetup: undefined;
  Dashboard: undefined;
  MyCard: undefined;
  Scanner: undefined;
  Search: undefined;
  Events: undefined;
  Connections: undefined;
  ConnectionDetail: { id: string };
  Chat: undefined;
  ChatRoom: { chatId: string };
  Notifications: undefined;
  Settings: undefined;
  EditProfile: undefined;
  NetworkTree: undefined;
  HelpCenter: undefined;
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
  AppTour: undefined;
  CreateEvent: { eventId?: string; mode?: 'edit' } | undefined;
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
  App: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Skeleton Loading Screen - Premium shimmer effect
function SkeletonScreen() {
  const shimmerAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    const shimmer = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    shimmer.start();
    return () => shimmer.stop();
  }, []);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-200, 200],
  });

  const SkeletonBox = ({ width, height, style }: any) => (
    <View style={[styles.skeletonBox, { width, height }, style]}>
      <Animated.View
        style={[
          styles.shimmer,
          { transform: [{ translateX }] },
        ]}
      >
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.1)', 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );

  return (
    <View style={styles.skeletonContainer}>
      <LinearGradient
        colors={["#0f172a", "#050505", "#050505"]}
        style={StyleSheet.absoluteFill}
      />
      {/* Header skeleton */}
      <View style={styles.skeletonHeader}>
        <SkeletonBox width={48} height={48} style={{ borderRadius: 24 }} />
        <SkeletonBox width={150} height={24} style={{ borderRadius: 8 }} />
        <SkeletonBox width={48} height={48} style={{ borderRadius: 24 }} />
      </View>
      {/* Profile card skeleton */}
      <View style={styles.skeletonCard}>
        <SkeletonBox width={80} height={80} style={{ borderRadius: 40, alignSelf: 'center' }} />
        <SkeletonBox width="60%" height={20} style={{ borderRadius: 6, alignSelf: 'center', marginTop: 16 }} />
        <SkeletonBox width="40%" height={16} style={{ borderRadius: 6, alignSelf: 'center', marginTop: 8 }} />
      </View>
      {/* Action buttons skeleton */}
      <View style={styles.skeletonActions}>
        <SkeletonBox width="45%" height={50} style={{ borderRadius: 12 }} />
        <SkeletonBox width="45%" height={50} style={{ borderRadius: 12 }} />
      </View>
      {/* List items skeleton */}
      {[1, 2, 3].map((i) => (
        <View key={i} style={styles.skeletonListItem}>
          <SkeletonBox width={50} height={50} style={{ borderRadius: 25 }} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <SkeletonBox width="70%" height={16} style={{ borderRadius: 6 }} />
            <SkeletonBox width="50%" height={12} style={{ borderRadius: 6, marginTop: 8 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

// Authenticated Navigator - shows after login
function AuthenticatedNavigator() {
  const screenOptions = useScreenOptions({ transparent: false });
  const [checkedTour, setCheckedTour] = useState(false);
  const [shouldShowTour, setShouldShowTour] = useState(false);

  // Check App Tour Status only once
  useEffect(() => {
    const checkTour = async () => {
      try {
        const tourComplete = await AsyncStorage.getItem(APP_TOUR_COMPLETE_KEY);
        setShouldShowTour(tourComplete !== "true");
      } catch (e) {
        console.log("Error checking tour status:", e);
      } finally {
        setCheckedTour(true);
      }
    };
    checkTour();
  }, []);

  if (!checkedTour) {
    return <SkeletonScreen />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        ...screenOptions,
        headerShown: false,
        animation: 'fade_from_bottom',
        animationDuration: 300,
        contentStyle: { backgroundColor: '#050505' },
        fullScreenGestureEnabled: true,
      }}
      initialRouteName={shouldShowTour ? "AppTour" : "Dashboard"}
    >
      <Stack.Screen
        name="Dashboard"
        component={NetworkingDashboard}
        options={{
          headerShown: false,
          animation: 'none',
        }}
      />
      <Stack.Screen
        name="AppTour"
        component={AppTourScreen}
        options={{
          headerShown: false,
          gestureEnabled: false,
          animation: 'fade',
        }}
      />
      {/* Feature Screens */}
      <Stack.Screen name="MyCard" component={MyCardScreen} />
      <Stack.Screen
        name="Scanner"
        component={ScannerScreen}
        options={{
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="Events" component={EventsScreen} />
      <Stack.Screen name="Connections" component={ConnectionsScreen} />
      <Stack.Screen name="ConnectionDetail" component={ConnectionDetailScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="ChatRoom" component={ChatRoomScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="NetworkTree" component={NetworkTreeScreen} />
      <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
      <Stack.Screen
        name="CreateEvent"
        component={CreateEventScreen}
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen name="EventDetail" component={EventDetailScreen} />
      <Stack.Screen
        name="EventScanner"
        component={EventScannerScreen}
        options={{
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen name="EventAttendees" component={EventAttendeesScreen} />
      <Stack.Screen name="EventManagement" component={EventManagementScreen} />
      <Stack.Screen name="MyTickets" component={MyTicketsScreen} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
      <Stack.Screen name="EventAnalytics" component={EventAnalyticsDashboard} />
      <Stack.Screen name="StaffManagement" component={StaffManagementScreen} />
      <Stack.Screen name="StaffInvitations" component={StaffInvitationsScreen} />
      <Stack.Screen name="EventRoleDashboard" component={EventRoleDashboard} />
      <Stack.Screen name="FullscreenWebView" component={FullscreenWebViewScreen} />
    </Stack.Navigator>
  );
}

// Main Root Navigator
export default function RootStackNavigator() {
  const { status } = useAuthContext();
  const screenOptions = useScreenOptions({ transparent: false });
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean | null>(null);

  // Check onboarding status (only for unauthenticated flow)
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

  if (status === "IDLE" || status === "CHECKING" || hasSeenOnboarding === null) {
    return <SkeletonScreen />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#050505' } }}>
      {status === "UNAUTHENTICATED" ? (
        // Auth Flow
        <Stack.Group screenOptions={screenOptions}>
          {!hasSeenOnboarding && (
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          )}
          <Stack.Screen name="Auth" component={AuthScreen} />
        </Stack.Group>
      ) : status === "PROFILE_INCOMPLETE" ? (
        // Force Profile Setup
        <Stack.Screen
          name="ProfileSetup"
          component={ProfileSetupScreen}
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom'
          }}
        />
      ) : (
        // Main App
        <Stack.Screen name="App" component={AuthenticatedNavigator} />
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundRoot,
  },
  placeholderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundRoot,
  },
  // Skeleton Screen Styles
  skeletonContainer: {
    flex: 1,
    backgroundColor: "#050505",
    paddingTop: 60,
    paddingHorizontal: 20,
  },
  skeletonHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 32,
  },
  skeletonCard: {
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
  },
  skeletonActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  skeletonListItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  skeletonBox: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  shimmer: {
    width: 200,
    height: "100%",
  },
});

