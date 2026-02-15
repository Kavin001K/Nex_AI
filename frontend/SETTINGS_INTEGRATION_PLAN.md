# Comprehensive Settings Integration & App Behavior Plan

## 1. Settings Integration
The core philosophy is that settings must have immediate and tangible effects on the application behavior. We will rigorously enforce state-based behavior modification.

### Haptic Feedback
- **Current State**: Managed via `SettingsContext` (`preferences.hapticFeedback`) and checked in `SettingsScreen`.
- **Integration Plan**:
  - create a global hook `useHaptics()` that wraps `expo-haptics`.
  - This hook will subscribe to `SettingsContext`.
  - If `hapticFeedback` is `false`, the hook will essentially be a no-op.
  - **Action**: Refactor all direct `Haptics.impactAsync` calls to use `useHaptics()`.

### Sound Effects
- **Current State**: Managed via `SettingsContext` (`preferences.soundEffects`).
- **Integration Plan**:
  - Similar to Haptics, create a `useSound()` hook.
  - Ensure all UI sounds (button taps, success chimes) route through this hook.
  - **Action**: Audit app for any un-gated sound playing and wrap them.

### Theme & Visuals
- **Current State**: `SettingsContext` has `ThemePreferences`.
- **Integration Plan**:
  - The app currently enforces a Dark Mode (LinearGradient backgrounds).
  - We will strictly enforce the "Always On" Dark Mode as per current design direction (Premium/Deep Tech aesthetic), but allow *Accent Color* customization to reflect in buttons, active tab icons, and headers.
  - **Action**: Bind `settings.theme.accentColor` to the global style constants or context so it propagates to all `ThemedText` highlights and button backgrounds.

## 2. Feature Removal: Last Seen & Online Status
We will remove the "Online Status" and "Last Active" features.

### Justification
1.  **Privacy First**: Users in a professional or high-value networking context (which Nex AI seems to be) often value discretion. Real-time monitoring of status can be invasive.
2.  **Reduced Anxiety**: "Last Seen" creates pressure to respond immediately. Removing it encourages thoughtful, asynchronous communication.
3.  **Performance & Complexity**: Tracking real-time presence requires constant websocket "heartbeats" which drain battery and consume bandwidth. Removing this simplifies the backend and frontend logic significantly.

### Implementation
- Remove `showOnlineStatus` and `showLastActive` from `PrivacySettings` interface in `SettingsContext.tsx`.
- Remove the UI toggles from `SettingsScreen.tsx`.
- Remove any database columns or RPC calls related to updating/fetching this timestamp (if they exist solely for this purpose).

## 3. Permissions Management
Permissions should not be an afterthought or an interruption during critical flows.

### Streamlined Process
1.  **Initial Launch (Onboarding)**:
    - Introduce a dedicated "Permissions Primer" slide in the `OnboardingScreen`.
    - Explain *why* we need permissions (Notifications for events, Location for nearby events, etc.).
    - Request all critical permissions (Push Notifications, Location) in this single step.
2.  **handling Rejection**:
    - If a user denies permissions, do not pester them immediately.
    - Show a subtle "Enable Permissions" banner in relevant sections (e.g., "Enable Location to see local events" in Events tab) rather than popups.

## 4. Notification System
We will build a robust, user-centric notification engine.

### Architecture
- **Service**: Enhance `lib/pushNotifications.ts`.
- **Types**:
  - `Remote`: Critical alerts, new connections (managed by Backend + Supabase Edge Functions).
  - `Local`: Reminders, Timers (managed by device schedule).

### Features
1.  **Automatic Push Notifications**:
    - Triggered by backend events (e.g., "Connection Request Received", "Event Canceled").
    - Respect `SettingsContext` toggles (`notifications.connections`, `notifications.events`).
2.  **Timer-Based Reminders**:
    - **Logic**: When a user RSVP to an event, immediately schedule a *Local Notification* for `EventStartTime - 30 minutes`.
    - **Implementation**:
      ```typescript
      // Pseudo-code in EventRSVP action
      if (settings.notifications.events) {
        Notifications.scheduleNotificationAsync({
          content: { title: "Event Starting Soon", body: event.title },
          trigger: { date: new Date(event.startDate - 30 * 60000) }
        });
      }
      ```
3.  **Customization**:
    - Ensure `NotificationSettingsScreen` offers granular controls (as it currently seems to do), but ensure these controls *actually* start/stop the logic.

## 5. User Experience (UX) Design
### Logical Navigation
- **Hierarchy**: Settings should be grouped by *Intent* (Me, App, Legal).
- **Consolidation**: Move the detailed `NotificationSettingsScreen` content directly into `SettingsScreen` (expandable sections) OR make the navigation explicit and smooth.
- **Visuals**: Use the `FadeIn` animations consistently.

### Design Recommendations
- **Dynamic Headers**: As user scrolls `SettingsScreen`, fade in the title in the center.
- **Micro-interactions**: Use the `Switch` toggle animation to trigger a subtle background color shift (e.g., row glows slightly when enabled).
- **Clean Interface**: Remove the "Dark Mode" toggle if it's always on. Instead, show "Theme: Dark (Default)" as a read-only or info item to avoid user confusion.

## 6. Feature Innovation
Leverage settings to create a personalized experience.

### "Focus Mode" (Smart Do Not Disturb)
- **Idea**: Sync with the user's "Event Roles".
- **Mechanism**: If the user is currently in a "Chairman" or "Speaker" role for an *ongoing* event, automatically suppress non-critical notifications.
- **Setting**: "Auto-Focus during Events" toggle.

### Gamified Profile Completeness
- **Idea**: "Profile Strength" meter in Settings.
- **Mechanism**: Dynamic progress bar based on filled fields (Bio, Avatar, LinkedIn, etc.).
- **Unlocks**: 100% profile strength grants a "Verified" badge or similar visual flair.

## 7. Testing and Feedback
### Plan
1.  **Unit Testing**:
    - Test `SettingsContext` reducers/updates.
    - Test `useHaptics` (mocking expo-haptics).
2.  **User Acceptance Testing (UAT)**:
    - **Scenario**: Turn off Haptics -> Navigate entire app -> Verify 0 vibrations.
    - **Scenario**: RSVP to event -> Verify Local Notification is scheduled (using dev tools).
3.  **Feedback Loop**:
    - Add a "Send Feedback" button in the `Support` section of Settings.
    - Analytics: Track which settings are changed most frequently to understand user friction points.

## 8. Documentation for Development Team
- **Artifacts**:
  - `SETTINGS_INTEGRATION_PLAN.md` (This file).
  - Updated `SettingsContext.tsx` with new interfaces.
  - Updated `SettingsScreen.tsx` removing deprecated features.
- **Diagrams**:
  - **Flow**: Onboarding -> Permission Request -> Main App.
  - **Data**: User toggles Switch -> Context Updates -> `AsyncStorage` (Cache) -> `Supabase` (Cloud) -> App Behavior changes.
