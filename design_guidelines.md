# NEX AI BUILDER - DESIGN GUIDELINES

## Design Philosophy
**"Cyberpunk Executive"** - A fusion of high-finance minimalism and futuristic brutalism. The app should feel like a classified terminal access point, not just a login page.

## Global Design Language

### Color Palette ("The Void" System)
- **Primary Background**: `#050505` (OLED-optimized, merges with device bezel)
- **Surface Layer**: `#121212` (for cards and containers)
- **Glass Frost**: `rgba(25, 25, 25, 0.65)` (for overlays using expo-blur, dark tint, intensity 40)
- **Accent Gradient**: `#6366f1` to `#a855f7` (Neon Indigo - for primary actions, represents "AI Intelligence")
- **Generate Button Gradient**: `#06b6d4` to `#3b82f6` (Cyan to Electric Blue - differentiates from Auth screen)

### Text Hierarchy
- **Heading**: `#FFFFFF` (100% opacity, Heavy/Bold weight, -0.5px letter-spacing)
- **Body**: `#E0E0E0` (87% opacity, Regular weight, 1.6x line height)
- **Placeholder**: `#757575` (60% opacity)

### Typography
- **Font**: System Default (San Francisco on iOS, Roboto on Android)
- **Input Text**: Monospace font (Courier/Menlo) - symbolizes writing "code" to the machine
- **Brand**: Geometric type, 32px, letter-spacing animation from 10px to 2px on load

### Motion Physics (react-native-reanimated)
- **Entrance**: Spring animations (damping: 15, stiffness: 100)
- **Exit**: Fade out with slight scale-down (0.95x)
- **Rule**: No element ever "appears" - everything flows

## Screen 01: Authentication Portal

### Background
- **LinearGradient**: Top-left `#0f172a` to bottom-right `#000000`
- **Ambient Effect**: Floating purple light orbs moving slowly, heavily blurred

### Brand Monogram (Top Center)
- **Text**: "NEX AI" (32px, geometric type)
- **Animation**: Fade in + letter-spacing reduces from 10px to 2px (focusing effect)
- **Subtitle**: "Architect Your Reality" (12px, all-caps, `#888`)

### Glass Credential Card
- **Container**: BlurView, borderRadius 24px, 1px border `rgba(255,255,255,0.1)`
- **Shadow**: shadowOpacity 0.5, shadowRadius 30

### Input Fields
**IDLE State**:
- Background: `#1E1E1E`, height 56px, borderRadius 12px
- Left icon: SVG in `#666`
- Placeholder text with "Floating Label" pattern

**FOCUSED State**:
- Background lightens to `#252525`
- 1px border glows with accent color `#6366f1`
- Placeholder shrinks and moves to top-left

**Email Field**: Auto-capitalization OFF, Auto-correct OFF
**Password Field**: Eye toggle icon with haptic feedback (expo-haptics light impact)

### "Initialize Session" Button
- **Appearance**: LinearGradient (Indigo to Purple), height 56px, borderRadius 16px
- **Text**: "INITIALIZE" (bold, white, 1px letter-spacing)
- **PRESSED**: Scale 0.96x, opacity 0.9
- **LOADING**: Text disappears, white ActivityIndicator, gradient pulsates (opacity 0.8 to 1.0)

### Interactions
- **Validation Error**: Input shakes (X-axis animation), border turns Red `#ef4444`
- **Success**: NotificationSuccess haptic, Glass Card slides down, Brand scales up and cross-fades to Dashboard
- **Failure**: NotificationError haptic, Toast message slides from top (glassmorphism style)

## Screen 02: Builder Dashboard

### Layout Zones

**Zone A: HUD (Header)**
- **Left**: Circular avatar placeholder
- **Right**: Sign Out icon (requires confirmation modal)
- **Center**: Status indicator - Green dot `#22c55e` + "SYSTEM ONLINE" (monitors realtime connection)

**Zone B: Command Console**
- **Background**: `#1A1A1A`
- **Typography**: Monospace font (terminal aesthetic)
- **Cursor**: Solid block (not line)
- **Placeholder**: "Describe the digital construct you wish to manifest..."
- **Height**: Top 30% of screen

**Zone C: Viewport**
- **Height**: Bottom 60% of screen
- **KeyboardAvoidingView**: Collapses when keyboard appears

### Generate Button ("Launch Bar")
- **Position**: Floating below Command Console, slightly overlapping
- **Gradient**: Cyan to Electric Blue `#06b6d4` to `#3b82f6`
- **Icon**: Sparkles/Lightning Bolt
- **Haptic**: Haptics.ImpactFeedbackStyle.Heavy (feels like throwing heavy switch)
- **Loading State**: "TRANSMITTING..." with progress bar line

### Viewport States

**Empty State ("The Void")**:
- Geometric wireframe grid (SVG, dark gray lines)
- Text: "Waiting for input coordinates..."

**Loading State ("Fabrication")**:
- Wireframe grid pulses
- Cycling status messages (1.5s each):
  - "Analyzing semantic request..."
  - "Constructing DOM hierarchy..."
  - "Applying CSS styling vectors..."
  - "Finalizing render..."

**Result State ("Manifestation")**:
- 100ms white flash (energy discharge effect)
- WebView fades in smoothly
- Rounded top corners (20px)
- Floating "Fullscreen" FAB in bottom-right

## Critical Functional Requirements

### Realtime Connection
- WebSocket (not polling) via Supabase realtime subscription
- Filter: Only listen to current user's profile row
- Success haptic trigger on HTML receipt

### Error Handling
- **Network Failure**: Generate button disabled (opacity 0.5), text "RECONNECTING..."
- **Timeout (30s)**: Reset state, show "Neural Link Unstable. Please retry."

### Keyboard Management
- Use KeyboardAvoidingView with behavior="padding"
- Zone C collapses when keyboard appears
- Zone C expands when keyboard dismissed

## Required Libraries
- expo-linear-gradient
- expo-blur
- expo-haptics
- react-native-reanimated
- react-native-webview
- lucide-react-native (for vector icons)
- @supabase/supabase-js

## Visual Polish Details
- All touchable components have visual feedback
- Never use emojis - use system/Lucide icons only
- Avoid drop shadows except for floating elements
- Maintain premium feel through subtle gradients and glassmorphism
- Every interaction includes appropriate haptic feedback