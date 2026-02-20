// client/lib/vibeEngine.ts
import { ParsedTheme } from "../types/portfolio";

// A safe fallback theme in case parsing fails
export const DEFAULT_THEME: ParsedTheme = {
  background: ["#0f172a", "#1e1b4b"], // Deep Navy/Slate
  text: "#FFFFFF",
  accent: "#6366f1", // Indigo
  cardBg: "rgba(255, 255, 255, 0.05)",
  isDark: true,
};

/**
 * Parses a descriptive theme string into a concrete color palette.
 * @param description e.g. "Sleek Tech: Deep Charcoal background with Cyan accents"
 */
export function parseThemeFromManifest(description: string = ""): ParsedTheme {
  const desc = description.toLowerCase();

  // 1. DETECT BASE MODE (Light vs Dark)
  // We assume Dark Mode is the default unless "white", "cream", or "light" is explicitly mentioned.
  const isLight =
    desc.includes("white") ||
    desc.includes("cream") ||
    desc.includes("light") ||
    desc.includes("minimalist") ||
    desc.includes("paper");

  // 2. EXTRACT ACCENT COLOR
  // We scan the text for color keywords.
  let accent = "#6366f1"; // Default Indigo

  if (desc.includes("blue")) accent = "#3b82f6"; // Blue
  if (desc.includes("electric")) accent = "#2563eb"; // Electric Blue
  if (desc.includes("cyan") || desc.includes("teal")) accent = "#06b6d4"; // Cyan
  if (desc.includes("purple") || desc.includes("violet")) accent = "#a855f7"; // Purple
  if (desc.includes("pink") || desc.includes("magenta")) accent = "#ec4899"; // Pink
  if (desc.includes("orange") || desc.includes("sunset")) accent = "#f97316"; // Orange
  if (desc.includes("green") || desc.includes("emerald")) accent = "#22c55e"; // Green
  if (desc.includes("gold") || desc.includes("yellow")) accent = "#eab308"; // Gold
  if (desc.includes("red") || desc.includes("crimson")) accent = "#ef4444"; // Red

  // 3. CONSTRUCT THE THEME
  if (isLight) {
    return {
      background: ["#f8fafc", "#e2e8f0"], // Off-white gradient
      text: "#1e293b", // Slate 800
      accent: accent,
      cardBg: "rgba(0, 0, 0, 0.03)",
      isDark: false,
    };
  } else {
    // Handling different "Dark" vibes
    let background: [string, string, ...string[]] =
      DEFAULT_THEME.background as [string, string, ...string[]];

    if (desc.includes("charcoal")) {
      background = ["#18181b", "#27272a"]; // Zinc 900 -> 800
    } else if (desc.includes("black") || desc.includes("midnight")) {
      background = ["#000000", "#111111"]; // Pure Black
    } else if (desc.includes("space") || desc.includes("galaxy")) {
      background = ["#0b0014", "#2e1065"]; // Deep Purple Space
    }

    return {
      background,
      text: "#f8fafc", // Off-white text
      accent: accent,
      cardBg: "rgba(255, 255, 255, 0.05)",
      isDark: true,
    };
  }
}
