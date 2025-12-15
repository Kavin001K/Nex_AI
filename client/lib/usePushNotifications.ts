/**
 * Hook to initialize and manage push notifications
 * Use this in your root App component
 */

import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { pushNotificationService } from './pushNotifications';
import * as Notifications from 'expo-notifications';

export function usePushNotifications(navigationRef?: any) {
    const appState = useRef(AppState.currentState);
    const initialized = useRef(false);

    useEffect(() => {
        // Initialize push notifications
        const initNotifications = async () => {
            if (initialized.current) return;

            try {
                await pushNotificationService.initialize(navigationRef);
                initialized.current = true;
                console.log('Push notifications initialized');
            } catch (error) {
                console.error('Failed to initialize push notifications:', error);
            }
        };

        initNotifications();

        // Handle app state changes
        const subscription = AppState.addEventListener('change', handleAppStateChange);

        return () => {
            subscription.remove();
            pushNotificationService.cleanup();
        };
    }, [navigationRef]);

    const handleAppStateChange = (nextAppState: AppStateStatus) => {
        if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
            // App came to foreground - clear badge
            pushNotificationService.clearBadge();
        }
        appState.current = nextAppState;
    };

    return {
        getToken: () => pushNotificationService.getToken(),
        getPreferences: () => pushNotificationService.getPreferences(),
        updatePreferences: (prefs: any) => pushNotificationService.updatePreferences(prefs),
        scheduleLocal: (title: string, body: string, data?: any, delay?: number) =>
            pushNotificationService.scheduleLocalNotification(title, body, data, delay),
        clearBadge: () => pushNotificationService.clearBadge(),
    };
}

export default usePushNotifications;
