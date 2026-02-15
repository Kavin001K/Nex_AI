import { Platform } from "react-native";

/**
 * Nex AI — Design System
 *
 * 60/30/10 Color Rule:
 *   60% — Deep Tech Navy   #0B1F3B  (backgrounds, large surfaces)
 *   30% — Slate Blue/Steel #2E4A7D  (cards, sections, secondary panels)
 *   10% — Electric Blue     #00C2FF  (CTA, highlights, active states)
 *
 * Optimized for:
 *   - OLED display efficiency
 *   - Human comfort & psychological calm
 *   - High contrast readability
 *   - Minimal visual noise
 */

export const Colors = {
  // ── Core Palette (60/30/10) ──
  primary: "#00C2FF",        // Electric Blue Accent (10%)
  primaryLight: "#33D1FF",
  secondary: "#2E4A7D",      // Slate Blue (30%)

  // Semantic
  success: "#34D399",
  warning: "#FBBF24",
  error: "#F87171",
  info: "#60A5FA",

  // Neutral scale (navy-based)
  neutral: {
    50: "#E8EDF5",
    100: "#C5D0E3",
    200: "#A3B4D1",
    300: "#8DA4C4",
    400: "#6B8AB3",
    500: "#5A7499",
    600: "#3D5A82",
    700: "#2E4A7D",
    800: "#1A3358",
    900: "#0B1F3B",
    950: "#071629",
  },

  // ── Light theme ──
  light: {
    text: "#0B1F3B",
    textSecondary: "#2E4A7D",
    textMuted: "#5A7499",
    background: "#F0F4F8",
    backgroundSecondary: "#E3EAF2",
    surface: "#FFFFFF",
    surfaceElevated: "#FFFFFF",
    border: "#C5D0E3",
    accent: "#00C2FF",
    // Legacy support
    backgroundRoot: "#F0F4F8",
    backgroundDefault: "#E3EAF2",
    backgroundTertiary: "#FFFFFF",
    backgroundInput: "#E3EAF2",
    backgroundInputFocused: "#FFFFFF",
    tabIconDefault: "#5A7499",
    tabIconSelected: "#00C2FF",
    link: "#00C2FF",
    accentEnd: "#33D1FF",
    generateStart: "#00C2FF",
    generateEnd: "#0099CC",
    success: "#34D399",
    error: "#F87171",
    glassFrost: "rgba(255, 255, 255, 0.65)",
    buttonText: "#FFFFFF",
    textPlaceholder: "#5A7499",
  },

  // ── Dark theme (Primary — 60/30/10 system) ──
  dark: {
    text: "#E8EDF5",
    textSecondary: "#8DA4C4",
    textMuted: "#5A7499",
    background: "#0B1F3B",           // 60% — Deep Tech Navy
    backgroundSecondary: "#0E2445",
    surface: "#1A3358",              // 30% transition
    surfaceElevated: "#2E4A7D",      // 30% — Slate Blue
    border: "rgba(46, 74, 125, 0.4)",
    accent: "#00C2FF",               // 10% — Electric Blue

    // Legacy support (backward compatibility)
    backgroundRoot: "#071629",
    backgroundDefault: "#0B1F3B",
    backgroundTertiary: "#1A3358",
    backgroundInput: "#1A3358",
    backgroundInputFocused: "#2E4A7D",
    tabIconDefault: "#5A7499",
    tabIconSelected: "#00C2FF",
    link: "#00C2FF",
    accentEnd: "#33D1FF",
    generateStart: "#00C2FF",
    generateEnd: "#0099CC",
    success: "#34D399",
    error: "#F87171",
    glassFrost: "rgba(11, 31, 59, 0.75)",
    buttonText: "#FFFFFF",
    textPlaceholder: "#5A7499",
  },
};

export const Gradients = {
  primary: ["#00C2FF", "#0099CC"] as const,
  surface: ["#1A3358", "#0B1F3B"] as const,
  accent: ["#00C2FF", "#2E4A7D"] as const,
  // Legacy
  authBackground: ["#071629", "#0B1F3B"] as const,
  primaryButton: ["#00C2FF", "#0099CC"] as const,
  generateButton: ["#00C2FF", "#0099CC"] as const,
};

// Optimized spacing scale (8pt grid)
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  "3xl": 48,
  "4xl": 64,
  // Specific component sizes
  inputHeight: 52,
  buttonHeight: 52,
  iconSize: {
    sm: 16,
    md: 20,
    lg: 24,
    xl: 32,
  },
};

export const BorderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  full: 9999,
  // Component specific
  card: 16,
  button: 12,
  input: 12,
  avatar: 9999,
};

// Optimized typography - focus on readability
export const Typography = {
  // Display styles
  h1: {
    fontSize: 28,
    fontWeight: "700" as const,
    lineHeight: 36,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 24,
    fontWeight: "600" as const,
    lineHeight: 32,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 20,
    fontWeight: "600" as const,
    lineHeight: 28,
  },
  h4: {
    fontSize: 17,
    fontWeight: "600" as const,
    lineHeight: 24,
  },
  // Body styles
  body: {
    fontSize: 15,
    fontWeight: "400" as const,
    lineHeight: 22,
  },
  bodySmall: {
    fontSize: 13,
    fontWeight: "400" as const,
    lineHeight: 18,
  },
  // UI styles
  caption: {
    fontSize: 11,
    fontWeight: "500" as const,
    lineHeight: 14,
    letterSpacing: 0.5,
    textTransform: "uppercase" as const,
  },
  label: {
    fontSize: 13,
    fontWeight: "500" as const,
    lineHeight: 18,
  },
  button: {
    fontSize: 15,
    fontWeight: "600" as const,
    lineHeight: 20,
  },
  // Legacy
  small: {
    fontSize: 14,
    fontWeight: "400" as const,
  },
  link: {
    fontSize: 15,
    fontWeight: "500" as const,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: "System",
    mono: "Menlo",
  },
  android: {
    sans: "Roboto",
    mono: "monospace",
  },
  default: {
    sans: "System",
    mono: "monospace",
    serif: "serif",
    rounded: "System",
  },
  web: {
    sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace",
    serif: "Georgia, 'Times New Roman', serif",
    rounded:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
});

// Shadows — accent glow uses Electric Blue
export const Shadows = {
  sm: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  // Accent glow — Electric Blue
  accent: {
    shadowColor: "#00C2FF",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  // Legacy
  glassCard: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  button: {
    shadowColor: "#00C2FF",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
};

// Animation — comfort-optimized springs
export const AnimationConfig = {
  // Fast, snappy (60fps target)
  fast: {
    duration: 150,
  },
  normal: {
    duration: 250,
  },
  slow: {
    duration: 400,
  },
  // Spring configs (gentle for psychological comfort)
  spring: {
    damping: 22,
    stiffness: 260,
    mass: 0.9,
  },
  springGentle: {
    damping: 28,
    stiffness: 180,
    mass: 1,
  },
  // Legacy
  springFast: {
    damping: 20,
    stiffness: 300,
  },
};

// Export utility for quick access
export const theme = {
  colors: Colors,
  gradients: Gradients,
  spacing: Spacing,
  borderRadius: BorderRadius,
  typography: Typography,
  fonts: Fonts,
  shadows: Shadows,
  animation: AnimationConfig,
};

export default theme;
