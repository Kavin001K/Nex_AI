---
description: How to integrate and use the AI-generated portfolio system
---

# AI Portfolio System Integration Guide

This guide explains how to use the Dynamic AI Portfolio System with the Vibe Engine.

## 📁 Files Created

1. **`client/types/portfolio.ts`** - TypeScript interfaces
2. **`client/lib/vibeEngine.ts`** - Theme parser (Vibe Engine)
3. **`client/screens/GeneratedPortfolioScreen.tsx`** - Portfolio display screen

## 🗄️ Database Schema

Ensure your Supabase database has the `site_configs` table:

```sql
CREATE TABLE site_configs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username TEXT UNIQUE NOT NULL,
  design_manifest JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Enable RLS
ALTER TABLE site_configs ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Public read access" ON site_configs
  FOR SELECT USING (true);
```

### Design Manifest JSON Structure

```json
{
  "headline": "Creative Developer",
  "bio": "Building amazing digital experiences...",
  "theme": "Sleek Tech: Deep Charcoal background with Cyan accents",
  "layout": "Modern Grid",
  "username": "johndoe"
}
```

## 🎨 Vibe Engine - Theme Parsing

The Vibe Engine parses AI-generated theme descriptions into usable colors:

### Supported Keywords

| Category | Keywords | Result |
|----------|----------|--------|
| **Light Mode** | white, cream, minimalist, light, paper | Light background palette |
| **Dark: Charcoal** | charcoal | Zinc-900 → Zinc-800 gradient |
| **Dark: Midnight** | black, midnight | Pure black gradient |
| **Dark: Space** | space, galaxy | Deep purple space gradient |
| **Accent: Blue** | blue | `#3b82f6` |
| **Accent: Electric** | electric | `#2563eb` |
| **Accent: Cyan** | cyan, teal | `#06b6d4` |
| **Accent: Purple** | purple, violet | `#a855f7` |
| **Accent: Pink** | pink, magenta | `#ec4899` |
| **Accent: Orange** | orange, sunset | `#f97316` |
| **Accent: Green** | green, emerald | `#22c55e` |
| **Accent: Gold** | gold, yellow | `#eab308` |
| **Accent: Red** | red, crimson | `#ef4444` |

### Usage Example

```typescript
import { parseThemeFromManifest } from "@/lib/vibeEngine";

const theme = parseThemeFromManifest("Sleek Tech: Deep Charcoal background with Cyan accents");
// Result:
// {
//   background: ["#18181b", "#27272a"],
//   text: "#f8fafc",
//   accent: "#06b6d4",
//   cardBg: "rgba(255, 255, 255, 0.05)",
//   isDark: true
// }
```

## 🧭 Navigation

The screen is already integrated into `RootStackNavigator.tsx`. Navigate to it like this:

```typescript
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

// Navigate to a portfolio
navigation.navigate("GeneratedPortfolio", { username: "johndoe" });
```

## 🔧 Creating a Portfolio (Backend)

To create a portfolio for a user, insert into `site_configs`:

```typescript
import { supabase } from "@/lib/supabase";

const createPortfolio = async (username: string, manifest: DesignManifest) => {
  const { data, error } = await supabase
    .from("site_configs")
    .upsert({
      username,
      design_manifest: manifest,
    })
    .select()
    .single();

  return { data, error };
};

// Example usage with AI-generated content:
await createPortfolio("johndoe", {
  headline: "Full-Stack Developer",
  bio: "Passionate about building scalable web applications",
  theme: "Modern Tech: Deep Charcoal background with Electric Blue accents",
  layout: "Bento Grid",
});
```

## 🎯 Deep Linking (Optional)

To support URLs like `nex.app/portfolio/username`, add to your linking config:

```typescript
// In your linking configuration
const linking = {
  prefixes: ["https://nex.app", "nex://"],
  config: {
    screens: {
      App: {
        screens: {
          GeneratedPortfolio: "portfolio/:username",
        },
      },
    },
  },
};
```

## ✅ Testing

1. Insert a test record into Supabase:
```sql
INSERT INTO site_configs (username, design_manifest)
VALUES (
  'testuser',
  '{"headline": "Test Portfolio", "bio": "This is a test bio", "theme": "Galaxy Dark: Space background with Purple accents", "layout": "Modern Grid"}'
);
```

2. Navigate to the screen:
```typescript
navigation.navigate("GeneratedPortfolio", { username: "testuser" });
```

## 🚀 Future Enhancements

- [ ] Add real project data from a `portfolio_items` table
- [ ] Implement contact form instead of mailto link
- [ ] Add social links section
- [ ] Support custom fonts in theme
- [ ] Add theme preview/editor
