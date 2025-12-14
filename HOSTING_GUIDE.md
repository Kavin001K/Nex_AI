# Hosting Guide for Nex AI

## ❌ Railway Issue
Railway runs Node.js server-side which doesn't understand:
- Babel `@` path aliases
- React Native web bundling

Railway is designed for **backend APIs**, not React Native/Expo apps.

---

## ✅ Recommended Hosting Platforms

### 1. **EAS (Expo Application Services)** - BEST FOR THIS PROJECT
The official hosting for Expo apps. Handles all configurations automatically.

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Build for web
eas build --platform web

# Or preview locally first
npx expo export:web
```

**Pros:**
- Zero configuration needed
- Automatic path alias handling
- Native builds for iOS/Android
- Free tier available

---

### 2. **Vercel** - Great for Web Preview
```bash
# Install Vercel CLI
npm install -g vercel

# Build web version
npx expo export:web

# Deploy dist folder
vercel --prod ./dist
```

**Pros:**
- Simple deployment
- Auto SSL
- Preview URLs for each commit

---

### 3. **Netlify** - Alternative
```bash
# Build web
npx expo export:web

# Deploy dist folder via Netlify UI or CLI
netlify deploy --prod --dir=dist
```

---

### 4. **Render** - If you need API hosting too
Similar to Railway but better for full-stack.

---

## 🛠️ Fix for Railway (if you must use it)

Create `webpack.config.js` in root:

```javascript
const createExpoWebpackConfigAsync = require("@expo/webpack-config");
const path = require("path");

module.exports = async function (env, argv) {
  const config = await createExpoWebpackConfigAsync(env, argv);
  
  // Fix @ alias
  config.resolve.alias = {
    ...config.resolve.alias,
    "@": path.resolve(__dirname, "client"),
    "@shared": path.resolve(__dirname, "shared"),
  };
  
  return config;
};
```

Then add to `package.json`:
```json
"scripts": {
  "build:web": "expo export:web",
  "start:railway": "npx serve dist"
}
```

---

## 🚀 Quick Start with EAS (Recommended)

```bash
# 1. Install EAS
npm install -g eas-cli

# 2. Login
eas login

# 3. Initialize
eas init

# 4. Preview web locally
npx expo start --web

# 5. Build for production
eas build --platform all
```

---

## 📱 For Mobile Testing

1. **Expo Go** - Scan QR code from `npx expo start`
2. **EAS Build** - Get APK/IPA files
3. **TestFlight** (iOS) / **Internal Testing** (Android)

---

## Summary

| Platform | Best For | Easy Setup |
|----------|----------|------------|
| **EAS** | Full app deployment | ⭐⭐⭐⭐⭐ |
| **Vercel** | Web preview | ⭐⭐⭐⭐ |
| **Netlify** | Static web | ⭐⭐⭐⭐ |
| ~~Railway~~ | Backend only | ❌ Not supported |
