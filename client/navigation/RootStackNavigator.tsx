import React, { useState, useEffect, useCallback } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useAuth } from "@/hooks/useAuth";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { Colors } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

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
  CreateEvent: undefined;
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
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Placeholder screen for screens not yet implemented
function PlaceholderScreen({ navigation }: any) {
  return (
    <View style={styles.placeholderContainer}>
      <ActivityIndicator size="large" color={Colors.dark.accent} />
    </View>
  );
}

// Authenticated Navigator - shows after login
function AuthenticatedNavigator() {
  const screenOptions = useScreenOptions({ transparent: false });
  const { user, isNewSignup, clearNewSignupFlag, isLoading: authLoading } = useAuth();
  const [shouldShowSetup, setShouldShowSetup] = useState<boolean | null>(null);
  const [shouldShowTour, setShouldShowTour] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);
  const hasCheckedRef = React.useRef(false);
  const lastCheckedUserRef = React.useRef<string | null>(null);

  // Reset check when user changes
  React.useEffect(() => {
    if (user?.id !== lastCheckedUserRef.current) {
      hasCheckedRef.current = false;
      lastCheckedUserRef.current = user?.id || null;
      setShouldShowSetup(null);
      setIsLoading(true);
    }
  }, [user?.id]);
  const checkProfileStatus = useCallback(async () => {
    // Wait for auth to finish loading
    if (authLoading) {
      console.log("Auth still loading, waiting...");
      return;
    }

    if (!user) {
      console.log("No user, skipping profile check");
      setIsLoading(false);
      return;
    }

    // Prevent duplicate checks
    if (hasCheckedRef.current) {
      console.log("Already checked, skipping");
      return;
    }
    hasCheckedRef.current = true;

    console.log("Starting profile check for user:", user.id);
    console.log("isNewSignup flag:", isNewSignup);

    try {
      // Check if app tour has been completed
      const tourComplete = await AsyncStorage.getItem(APP_TOUR_COMPLETE_KEY);

      // Check if profile exists and is complete
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("is_profile_complete, full_name, job_title")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        console.log("Profile fetch error:", profileError);
      }

      // Determine if profile needs setup
      const profileExists = !!profileData;
      const hasName = profileData?.full_name && profileData.full_name.trim().length > 0;
      const hasJobTitle = profileData?.job_title && profileData.job_title.trim().length > 0;
      const isProfileComplete = profileData?.is_profile_complete === true;

      // IMPORTANT: Show profile setup if:
      // 1. Profile doesn't exist at all, OR
      // 2. Profile exists but is not marked complete AND (no name OR no job title)
      // This ensures new signups ALWAYS go through profile setup
      const needsSetup = !profileExists || (!isProfileComplete && (!hasName || !hasJobTitle));

      // Show tour only for new signups who haven't seen it and have completed profile
      const showTour = tourComplete !== "true" && isNewSignup && !needsSetup;

      console.log("Profile check result:", {
        profileExists,
        hasName,
        hasJobTitle,
        isProfileComplete,
        isNewSignup,
        needsSetup,
        showTour,
        tourComplete: tourComplete === "true"
      });

      setShouldShowSetup(needsSetup);
      setShouldShowTour(showTour);

    } catch (e) {
      console.log("Profile check exception:", e);
      // On error, assume profile setup is needed for safety
      setShouldShowSetup(true);
      setShouldShowTour(false);
    } finally {
      setIsLoading(false);
    }
  }, [user, isNewSignup, authLoading]);

  // Check profile when auth is ready
  useEffect(() => {
    if (!authLoading && user) {
      checkProfileStatus();
    } else if (!authLoading && !user) {
      setIsLoading(false);
    }
  }, [authLoading, user, checkProfileStatus]);

  // Handle profile setup completion - navigate to Dashboard then show Tour
  const handleProfileComplete = useCallback(async () => {
    await clearNewSignupFlag();
    setShouldShowSetup(false);
    // Tour will be shown via Dashboard's initial check
  }, [clearNewSignupFlag]);

  // Mark tour as complete
  const markTourComplete = useCallback(async () => {
    await AsyncStorage.setItem(APP_TOUR_COMPLETE_KEY, "true");
    setShouldShowTour(false);
  }, []);

  // Show loading while checking profile status
  // IMPORTANT: Also wait for shouldShowSetup to be determined (not null)
  if (isLoading || shouldShowSetup === null) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.dark.accent} />
      </View>
    );
  }

  // Determine initial route:
  // 1. Incomplete profiles go to ProfileSetup
  // 2. New signups after profile go to AppTour
  // 3. Returning users with complete profile go straight to Dashboard
  let initialRouteName: keyof RootStackParamList = "Dashboard";
  if (shouldShowSetup === true) {
    initialRouteName = "ProfileSetup";
  } else if (shouldShowTour) {
    initialRouteName = "AppTour";
  }

  console.log("Navigator rendering with initialRoute:", initialRouteName, {
    shouldShowSetup,
    shouldShowTour,
  });

  return (
    <Stack.Navigator
      screenOptions={screenOptions}
      initialRouteName={initialRouteName}
    >
      <Stack.Screen
        name="ProfileSetup"
        component={ProfileSetupScreen}
        options={{
          headerShown: false,
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="AppTour"
        component={AppTourScreen}
        options={{
          headerShown: false,
          gestureEnabled: false,
        }}
      />
      <Stack.Screen
        name="Dashboard"
        component={NetworkingDashboard}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MyCard"
        component={MyCardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Scanner"
        component={ScannerScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Search"
        component={SearchScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Events"
        component={EventsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Connections"
        component={ConnectionsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ConnectionDetail"
        component={ConnectionDetailScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Chat"
        component={ChatScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="ChatRoom"
        component={ChatRoomScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="NetworkTree"
        component={NetworkTreeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="HelpCenter"
        component={HelpCenterScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TermsOfService"
        component={TermsOfServiceScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CreateEvent"
        component={CreateEventScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventScanner"
        component={EventScannerScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventAttendees"
        component={EventAttendeesScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventManagement"
        component={EventManagementScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="MyTickets"
        component={MyTicketsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventAnalytics"
        component={EventAnalyticsDashboard}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="StaffManagement"
        component={StaffManagementScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="StaffInvitations"
        component={StaffInvitationsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EventRoleDashboard"
        component={EventRoleDashboard}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

// Main Root Navigator
export default function RootStackNavigator() {
  const screenOptions = useScreenOptions({ transparent: false });
  const { isAuthenticated, isLoading } = useAuth();
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean | null>(null);
  const [isCheckingOnboarding, setIsCheckingOnboarding] = useState(true);

  // Check onboarding status on mount
  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const seen = await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY);
        setHasSeenOnboarding(seen === "true");
      } catch (e) {
        console.log("Error checking onboarding status:", e);
        setHasSeenOnboarding(true); // Default to seen on error
      } finally {
        setIsCheckingOnboarding(false);
      }
    };
    checkOnboarding();
  }, []);

  // Show loading while checking auth or onboarding status
  if (isLoading || isCheckingOnboarding) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.dark.accent} />
      </View>
    );
  }

  // Authenticated users go to the main app
  if (isAuthenticated) {
    return <AuthenticatedNavigator />;
  }

  // Not authenticated - show onboarding/auth flow
  // Flow: Onboarding (if first time) → Auth (Login/Signup)
  return (
    <Stack.Navigator
      screenOptions={screenOptions}
      initialRouteName={hasSeenOnboarding ? "Auth" : "Onboarding"}
    >
      <Stack.Screen
        name="Onboarding"
        component={OnboardingScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Auth"
        component={AuthScreen}
        options={{ headerShown: false }}
      />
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
});

