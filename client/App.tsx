import React from "react";
import { StyleSheet } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";

import RootStackNavigator from "@/navigation/RootStackNavigator";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import { useNavigationContainerRef } from "@react-navigation/native";
import { pushNotificationService } from "@/lib/pushNotifications";
import { useEffect } from "react";

export default function App() {
  const navigationRef = useNavigationContainerRef();

  useEffect(() => {
    const initNotifications = async () => {
      try {
        await pushNotificationService.initialize(navigationRef);
      } catch (error) {
        // Fail silently - notifications are non-critical
        // In production, log to error tracking service (e.g., Sentry)
        console.warn('Push notification initialization failed:', error);
      }
    };
    initNotifications();
  }, [navigationRef]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <GestureHandlerRootView style={styles.root}>
            <KeyboardProvider>
              <NavigationContainer ref={navigationRef}>
                <RootStackNavigator />
              </NavigationContainer>
              <StatusBar style="light" />
            </KeyboardProvider>
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
