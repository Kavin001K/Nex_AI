import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import {
  NavigationContainer,
  useNavigationContainerRef,
} from "@react-navigation/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { enableScreens } from "react-native-screens";

import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";

import RootStackNavigator from "@/navigation/RootStackNavigator";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { pushNotificationService } from "@/lib/pushNotifications";
import { AuthProvider } from "@/context/AuthContext";
import { SettingsProvider } from "@/context/SettingsContext";
import { OfflineBanner } from "@/components/OfflineBanner";
import { RealtimeManager } from "@/components/RealtimeManager";

// Enable native screens for navigation performance
enableScreens(true);

import * as SplashScreen from "expo-splash-screen";
import * as Font from "expo-font";

// Maintain splash screen while assets load
SplashScreen.preventAutoHideAsync().catch(() => {
  /* ignore */
});

function AppContent() {
  const navigationRef = useNavigationContainerRef();
  const insets = useSafeAreaInsets();
  const [appIsReady, setAppIsReady] = React.useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        // Preload fonts & critical assets
        await Font.loadAsync({
          ...require("@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf"),
          // Add custom fonts here if added later
        });

        // Initialize services
        await pushNotificationService.initialize(navigationRef);

        // Artificial delay for smooth transition (optional)
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (e) {
        console.warn(e);
      } finally {
        setAppIsReady(true);
      }
    }

    prepare();
  }, [navigationRef]);

  const onLayoutRootView = React.useCallback(async () => {
    if (appIsReady) {
      await SplashScreen.hideAsync();
    }
  }, [appIsReady]);

  if (!appIsReady) {
    return null;
  }

  const linking = {
    prefixes: ["nexai://"],
    config: {
      screens: {
        ResetPassword: "reset-password",
      },
    },
  };

  return (
    <>
      <RealtimeManager />
      {/* Global Offline Banner - appears at top */}
      <View 
        style={{ flex: 1, paddingTop: insets.top, backgroundColor: "#050505" }}
        onLayout={onLayoutRootView}
      >
        <OfflineBanner />
        <NavigationContainer ref={navigationRef} linking={linking}>
          <RootStackNavigator />
        </NavigationContainer>
      </View>
      <StatusBar style="light" />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SettingsProvider>
            <SafeAreaProvider>
              <GestureHandlerRootView style={styles.root}>
                <KeyboardProvider>
                  <AppContent />
                </KeyboardProvider>
              </GestureHandlerRootView>
            </SafeAreaProvider>
          </SettingsProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#050505",
  },
});
