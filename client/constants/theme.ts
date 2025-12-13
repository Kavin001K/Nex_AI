import { Platform } from "react-native";

export const Colors = {
  light: {
    text: "#FFFFFF",
    textSecondary: "#E0E0E0",
    textPlaceholder: "#757575",
    buttonText: "#FFFFFF",
    tabIconDefault: "#757575",
    tabIconSelected: "#6366f1",
    link: "#6366f1",
    backgroundRoot: "#050505",
    backgroundDefault: "#121212",
    backgroundSecondary: "#1A1A1A",
    backgroundTertiary: "#1E1E1E",
    backgroundInput: "#1E1E1E",
    backgroundInputFocused: "#252525",
    accent: "#6366f1",
    accentEnd: "#a855f7",
    generateStart: "#06b6d4",
    generateEnd: "#3b82f6",
    success: "#22c55e",
    error: "#ef4444",
    border: "rgba(255,255,255,0.1)",
    glassFrost: "rgba(25, 25, 25, 0.65)",
  },
  dark: {
    text: "#FFFFFF",
    textSecondary: "#E0E0E0",
    textPlaceholder: "#757575",
    buttonText: "#FFFFFF",
    tabIconDefault: "#757575",
    tabIconSelected: "#6366f1",
    link: "#6366f1",
    backgroundRoot: "#050505",
    backgroundDefault: "#121212",
    backgroundSecondary: "#1A1A1A",
    backgroundTertiary: "#1E1E1E",
    backgroundInput: "#1E1E1E",
    backgroundInputFocused: "#252525",
    accent: "#6366f1",
    accentEnd: "#a855f7",
    generateStart: "#06b6d4",
    generateEnd: "#3b82f6",
    success: "#22c55e",
    error: "#ef4444",
    border: "rgba(255,255,255,0.1)",
    glassFrost: "rgba(25, 25, 25, 0.65)",
  },
};

export const Gradients = {
  authBackground: ["#0f172a", "#000000"] as const,
  primaryButton: ["#6366f1", "#a855f7"] as const,
  generateButton: ["#06b6d4", "#3b82f6"] as const,
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  "5xl": 48,
  inputHeight: 56,
  buttonHeight: 56,
};

export const BorderRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  "2xl": 30,
  "3xl": 40,
  full: 9999,
};

export const Typography = {
  h1: {
    fontSize: 32,
    fontWeight: "700" as const,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 28,
    fontWeight: "700" as const,
    letterSpacing: -0.5,
  },
  h3: {
    fontSize: 24,
    fontWeight: "600" as const,
    letterSpacing: -0.3,
  },
  h4: {
    fontSize: 20,
    fontWeight: "600" as const,
  },
  body: {
    fontSize: 16,
    fontWeight: "400" as const,
  },
  small: {
    fontSize: 14,
    fontWeight: "400" as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: "400" as const,
    letterSpacing: 1,
    textTransform: "uppercase" as const,
  },
  button: {
    fontSize: 16,
    fontWeight: "600" as const,
    letterSpacing: 1,
  },
  link: {
    fontSize: 16,
    fontWeight: "400" as const,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

export const Shadows = {
  glassCard: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 30,
    elevation: 15,
  },
  button: {
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
};

export const AnimationConfig = {
  spring: {
    damping: 15,
    stiffness: 100,
  },
  springFast: {
    damping: 20,
    stiffness: 150,
  },
};
