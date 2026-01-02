import { Platform } from "react-native";

/**
 * Optimized Theme System - Nex AI
 *
 * Design principles:
 * 1. Productivity-first: Minimal visual noise, maximum readability
 * 2. Performance-focused: Reduced animation complexity
 * 3. Accessible: High contrast ratios, clear typography
 */

export const Colors = {
  // Base palette - Optimized for OLED displays and readability
  primary: "#6C5CE7", // Cleaner purple, less saturated
  primaryLight: "#A29BFE",
  secondary: "#00CEC9", // Cyan accent

  // Semantic colors
  success: "#00B894",
  warning: "#FDCB6E",
  error: "#D63031",
  info: "#74B9FF",

  // Neutral scale (optimized for dark mode)
  neutral: {
    50: "#F8F9FA",
    100: "#E9ECEF",
    200: "#DEE2E6",
    300: "#CED4DA",
    400: "#ADB5BD",
    500: "#6C757D",
    600: "#495057",
    700: "#343A40",
    800: "#212529",
    900: "#121212",
    950: "#0A0A0A",
  },

  // Theme variants
  light: {
    text: "#212529",
    textSecondary: "#495057",
    textMuted: "#6C757D",
    background: "#FFFFFF",
    backgroundSecondary: "#F8F9FA",
    surface: "#FFFFFF",
    surfaceElevated: "#FFFFFF",
    border: "#DEE2E6",
    accent: "#6C5CE7",
    // Legacy support
    backgroundRoot: "#FFFFFF",
    backgroundDefault: "#F8F9FA",
    backgroundTertiary: "#FFFFFF",
    backgroundInput: "#F8F9FA",
    backgroundInputFocused: "#FFFFFF",
    tabIconDefault: "#6C757D",
    tabIconSelected: "#6C5CE7",
    link: "#6C5CE7",
    accentEnd: "#A29BFE",
    generateStart: "#00CEC9",
    generateEnd: "#74B9FF",
    success: "#00B894",
    error: "#D63031",
    glassFrost: "rgba(255, 255, 255, 0.65)",
    buttonText: "#FFFFFF",
    textPlaceholder: "#6C757D",
  },
  dark: {
    text: "#F8F9FA",
    textSecondary: "#CED4DA",
    textMuted: "#6C757D",
    background: "#0A0A0A",
    backgroundSecondary: "#121212",
    surface: "#1A1A1A",
    surfaceElevated: "#252525",
    border: "rgba(255, 255, 255, 0.1)",
    accent: "#6C5CE7",

    // Legacy support (backward compatibility)
    backgroundRoot: "#0A0A0A",
    backgroundDefault: "#121212",
    backgroundTertiary: "#1A1A1A",
    backgroundInput: "#1A1A1A",
    backgroundInputFocused: "#252525",
    tabIconDefault: "#6C757D",
    tabIconSelected: "#6C5CE7",
    link: "#6C5CE7",
    accentEnd: "#A29BFE",
    generateStart: "#00CEC9",
    generateEnd: "#74B9FF",
    success: "#00B894",
    error: "#D63031",
    glassFrost: "rgba(26, 26, 26, 0.65)",
    buttonText: "#FFFFFF",
    textPlaceholder: "#6C757D",
  },
};

export const Gradients = {
  primary: ["#6C5CE7", "#A29BFE"] as const,
  surface: ["#1A1A1A", "#121212"] as const,
  accent: ["#00CEC9", "#6C5CE7"] as const,
  // Legacy
  authBackground: ["#0A0A0A", "#121212"] as const,
  primaryButton: ["#6C5CE7", "#A29BFE"] as const,
  generateButton: ["#00CEC9", "#74B9FF"] as const,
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

// Simplified shadows - reduced for performance
export const Shadows = {
  sm: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  // Accent glow (for primary elements)
  accent: {
    shadowColor: "#6C5CE7",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  // Legacy
  glassCard: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  button: {
    shadowColor: "#6C5CE7",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
};

// Optimized animation config - reduced complexity
export const AnimationConfig = {
  // Fast, snappy animations (60fps target)
  fast: {
    duration: 150,
  },
  normal: {
    duration: 250,
  },
  slow: {
    duration: 400,
  },
  // Spring configs (minimal bounce for productivity feel)
  spring: {
    damping: 20,
    stiffness: 300,
    mass: 0.8,
  },
  springGentle: {
    damping: 25,
    stiffness: 200,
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
