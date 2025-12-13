import React, { useState, useEffect, useCallback } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useAuth } from "@/hooks/useAuth";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { Colors } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useFocusEffect } from "@react-navigation/native";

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
import AppTourScreen from "@/screens/AppTourScreen";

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
  const { user, isNewSignup, clearNewSignupFlag } = useAuth();
  const [shouldShowSetup, setShouldShowSetup] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const checkProfileStatus = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    try {
      // If this is a new signup, always show profile setup
      if (isNewSignup) {
        setShouldShowSetup(true);
        setIsLoading(false);
        return;
      }

      // For returning users, check if their profile is complete
      // If not complete, they still need to fill it out
      const { data, error } = await supabase
        .from("profiles")
        .select("is_profile_complete, full_name")
        .eq("id", user.id)
        .single();

      if (error) {
        console.log("Profile check error:", error);
        // If profile doesn't exist, show setup
        setShouldShowSetup(true);
      } else {
        // Only show setup if profile is incomplete AND it's a new signup
        // For returning logins, always go to Dashboard even if profile is incomplete
        const isComplete = data?.is_profile_complete || (data?.full_name && data.full_name.length > 0);
        setShouldShowSetup(!isComplete && isNewSignup);
      }
    } catch (e) {
      console.log("Profile check exception:", e);
      setShouldShowSetup(false);
    } finally {
      setIsLoading(false);
    }
  }, [user, isNewSignup]);

  // Check profile on mount
  useEffect(() => {
    checkProfileStatus();
  }, [checkProfileStatus]);

  // Clear new signup flag when navigating away from ProfileSetup
  const handleProfileComplete = useCallback(async () => {
    await clearNewSignupFlag();
    setShouldShowSetup(false);
  }, [clearNewSignupFlag]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.dark.accent} />
      </View>
    );
  }

  // Determine initial route: new signups go to ProfileSetup, returning users go to Dashboard
  const initialRouteName = shouldShowSetup ? "ProfileSetup" : "Dashboard";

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
        name="AppTour"
        component={AppTourScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

// Main Root Navigator
export default function RootStackNavigator() {
  const screenOptions = useScreenOptions({ transparent: false });
  const { isAuthenticated, isLoading } = useAuth();
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(true); // Skip for now

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.dark.accent} />
      </View>
    );
  }

  // Not authenticated - show auth flow
  if (!isAuthenticated) {
    return (
      <Stack.Navigator screenOptions={screenOptions}>
        {!hasSeenOnboarding && (
          <Stack.Screen
            name="Onboarding"
            component={OnboardingScreen}
            options={{ headerShown: false }}
          />
        )}
        <Stack.Screen
          name="Auth"
          component={AuthScreen}
          options={{ headerShown: false }}
        />
      </Stack.Navigator>
    );
  }

  // Authenticated - show main app
  return <AuthenticatedNavigator />;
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
