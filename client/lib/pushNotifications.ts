/**
 * Push Notification Service
 * Handles:
 * - Push token registration with Expo
 * - Sending notifications to Supabase
 * - Handling incoming notifications
 * - Notification preferences
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import Constants from 'expo-constants';

// Configure notification handling
try {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: true,
            shouldShowBanner: true,
            shouldShowList: true,
            priority: Notifications.AndroidNotificationPriority.HIGH,
        }),
    });
} catch (error) {
    console.warn('Error setting notification handler:', error);
}

export interface NotificationPreferences {
    event_updates: boolean;
    event_reminders: boolean;
    event_cancellations: boolean;
    registration_updates: boolean;
    connection_requests: boolean;
    connection_accepted: boolean;
    chat_messages: boolean;
    reminder_hours_before: number;
    quiet_hours_enabled: boolean;
    quiet_hours_start: string;
    quiet_hours_end: string;
}

export interface PushNotificationData {
    type?: string;
    eventId?: string;
    chatId?: string;
    connectionId?: string;
    screen?: string;
    [key: string]: any;
}

class PushNotificationService {
    private pushToken: string | null = null;
    private notificationListener: Notifications.Subscription | null = null;
    private responseListener: Notifications.Subscription | null = null;
    private navigationRef: any = null;

    /**
     * Initialize the notification service
     * Call this on app startup
     */
    async initialize(navigationRef?: any): Promise<void> {
        this.navigationRef = navigationRef;

        // Request permissions and get token
        const token = await this.registerForPushNotifications();

        if (token) {
            this.pushToken = token;
            await this.saveTokenToServer(token);
        }

        // Set up listeners
        this.setupNotificationListeners();
    }

    /**
     * Register for push notifications and get Expo push token
     */
    async registerForPushNotifications(): Promise<string | null> {
        // Check if physical device
        if (!Device.isDevice) {
            console.log('Push notifications require a physical device');
            return null;
        }

        // Check for Expo Go on Android (SDK 53+ restriction)
        if (Platform.OS === 'android' && Constants.appOwnership === 'expo') {
            console.log('Push notifications (remote) are not supported in Expo Go on Android SDK 53+. Use a development build.');
            return null;
        }

        try {
            // Check existing permissions
            const { status: existingStatus } = await Notifications.getPermissionsAsync();
            let finalStatus = existingStatus;

            // Request permissions if not granted
            if (existingStatus !== 'granted') {
                const { status } = await Notifications.requestPermissionsAsync();
                finalStatus = status;
            }

            if (finalStatus !== 'granted') {
                console.log('Push notification permission not granted');
                return null;
            }

            // Get the Expo push token
            const projectId = Constants.expoConfig?.extra?.eas?.projectId;
            const tokenData = await Notifications.getExpoPushTokenAsync({
                projectId: projectId,
            });

            console.log('Expo Push Token:', tokenData.data);

            // Configure Android channel
            if (Platform.OS === 'android') {
                await Notifications.setNotificationChannelAsync('default', {
                    name: 'Default',
                    importance: Notifications.AndroidImportance.MAX,
                    vibrationPattern: [0, 250, 250, 250],
                    lightColor: '#6366f1',
                });

                // Event-specific channel
                await Notifications.setNotificationChannelAsync('events', {
                    name: 'Events',
                    description: 'Event updates and reminders',
                    importance: Notifications.AndroidImportance.HIGH,
                    sound: 'default',
                });

                // Chat channel
                await Notifications.setNotificationChannelAsync('chat', {
                    name: 'Messages',
                    description: 'Chat messages',
                    importance: Notifications.AndroidImportance.DEFAULT,
                    sound: 'default',
                });
            }

            return tokenData.data;
        } catch (error) {
            console.error('Error registering for push notifications:', error);
            return null;
        }
    }

    /**
     * Save push token to Supabase
     */
    async saveTokenToServer(token: string): Promise<void> {
        try {
            const deviceType = Platform.OS;
            const deviceName = Device.modelName || 'Unknown Device';

            const { data, error } = await supabase.rpc('register_push_token', {
                p_token: token,
                p_device_type: deviceType,
                p_device_name: deviceName,
            });

            if (error) {
                console.error('Error saving push token:', error);
            } else {
                console.log('Push token saved successfully');
            }
        } catch (error) {
            console.error('Error saving push token to server:', error);
        }
    }

    /**
     * Set up notification listeners
     */
    setupNotificationListeners(): void {
        // Listener for when notification is received while app is foregrounded
        this.notificationListener = Notifications.addNotificationReceivedListener(
            (notification) => {
                console.log('Notification received:', notification);
                this.handleNotificationReceived(notification);
            }
        );

        // Listener for when user taps on notification
        this.responseListener = Notifications.addNotificationResponseReceivedListener(
            (response) => {
                console.log('Notification response:', response);
                this.handleNotificationResponse(response);
            }
        );
    }

    /**
     * Handle notification received while app is open
     */
    private handleNotificationReceived(notification: Notifications.Notification): void {
        const data = notification.request.content.data as PushNotificationData;

        // You can update UI, show in-app notification, etc.
        console.log('Notification data:', data);
    }

    /**
     * Handle user tapping on notification
     */
    private handleNotificationResponse(response: Notifications.NotificationResponse): void {
        const data = response.notification.request.content.data as PushNotificationData;

        if (!this.navigationRef?.current) {
            console.log('Navigation ref not available');
            return;
        }

        // Navigate based on notification type
        switch (data.type) {
            case 'event_update':
            case 'event_reminder':
            case 'registration_update':
                if (data.eventId) {
                    this.navigationRef.current.navigate('EventDetail', { eventId: data.eventId });
                }
                break;

            case 'chat_message':
                if (data.chatId) {
                    this.navigationRef.current.navigate('ChatRoom', { chatId: data.chatId });
                }
                break;

            case 'connection_request':
            case 'connection_accepted':
                this.navigationRef.current.navigate('Connections');
                break;

            default:
                // Navigate to a specific screen if provided
                if (data.screen) {
                    this.navigationRef.current.navigate(data.screen);
                }
        }
    }

    /**
     * Get notification preferences
     */
    async getPreferences(): Promise<NotificationPreferences | null> {
        try {
            const { data, error } = await supabase.rpc('get_notification_preferences');

            if (error) throw error;

            if (data?.success) {
                return data.preferences;
            }
            return null;
        } catch (error) {
            console.error('Error getting notification preferences:', error);
            return null;
        }
    }

    /**
     * Update notification preferences
     */
    async updatePreferences(preferences: Partial<NotificationPreferences>): Promise<boolean> {
        try {
            const { data, error } = await supabase.rpc('update_notification_preferences', {
                p_preferences: preferences,
            });

            if (error) throw error;

            return data?.success || false;
        } catch (error) {
            console.error('Error updating notification preferences:', error);
            return false;
        }
    }

    /**
     * Unregister device from push notifications
     */
    async unregister(): Promise<void> {
        if (this.pushToken) {
            try {
                await supabase.rpc('unregister_push_token', {
                    p_token: this.pushToken,
                });
            } catch (error) {
                console.error('Error unregistering push token:', error);
            }
        }

        this.cleanup();
    }

    /**
     * Clean up listeners
     */
    cleanup(): void {
        if (this.notificationListener) {
            this.notificationListener.remove();
        }
        if (this.responseListener) {
            this.responseListener.remove();
        }
    }

    /**
     * Get current push token
     */
    getToken(): string | null {
        return this.pushToken;
    }

    /**
     * Schedule a local notification (for testing or offline reminders)
     */
    async scheduleLocalNotification(
        title: string,
        body: string,
        data?: PushNotificationData,
        triggerSeconds?: number
    ): Promise<string> {
        const trigger = triggerSeconds ? { seconds: triggerSeconds } : null;

        const id = await Notifications.scheduleNotificationAsync({
            content: {
                title,
                body,
                data: data || {},
                sound: true,
            },
            trigger: triggerSeconds
                ? { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: triggerSeconds, repeats: false }
                : null,
        });

        return id;
    }

    /**
     * Cancel a scheduled notification
     */
    async cancelScheduledNotification(id: string): Promise<void> {
        await Notifications.cancelScheduledNotificationAsync(id);
    }

    /**
     * Cancel all scheduled notifications
     */
    async cancelAllScheduledNotifications(): Promise<void> {
        await Notifications.cancelAllScheduledNotificationsAsync();
    }

    /**
     * Get badge count
     */
    async getBadgeCount(): Promise<number> {
        return await Notifications.getBadgeCountAsync();
    }

    /**
     * Set badge count
     */
    async setBadgeCount(count: number): Promise<void> {
        await Notifications.setBadgeCountAsync(count);
    }

    /**
     * Clear badge
     */
    async clearBadge(): Promise<void> {
        await Notifications.setBadgeCountAsync(0);
    }
}

// Export singleton instance
export const pushNotificationService = new PushNotificationService();
export default pushNotificationService;
