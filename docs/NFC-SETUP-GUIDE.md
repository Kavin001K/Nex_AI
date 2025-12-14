# NFC Setup Guide for NEX Networking

## Why NFC Shows "Not Working"

NFC functionality requires **native code** that isn't available in Expo Go. To use NFC on your iPhone or Android device, you need to create a **Development Build**.

---

## Current Status

| Feature | Expo Go | Development Build |
|---------|---------|-------------------|
| QR Code Scanning | ✅ Works | ✅ Works |
| QR Code Display | ✅ Works | ✅ Works |
| NFC Reading | ❌ Not Available | ✅ Works |
| NFC Writing | ❌ Not Available | ✅ Works |

---

## How to Enable NFC

### Step 1: Install EAS CLI
```bash
npm install -g eas-cli
```

### Step 2: Login to Expo
```bash
eas login
```

### Step 3: Configure EAS Build
Create or update `eas.json` in your project root:
```json
{
  "cli": {
    "version": ">= 3.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "ios": {
        "simulator": false
      }
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {}
  }
}
```

### Step 4: Install NFC Manager Package
```bash
npx expo install react-native-nfc-manager
```

### Step 5: Update app.json for iOS NFC
Add the following to your `app.json`:
```json
{
  "expo": {
    "ios": {
      "infoPlist": {
        "NFCReaderUsageDescription": "NEX uses NFC to instantly share your digital business card by tapping phones together."
      },
      "entitlements": {
        "com.apple.developer.nfc.readersession.formats": ["NDEF", "TAG"]
      }
    },
    "plugins": [
      "react-native-nfc-manager"
    ]
  }
}
```

### Step 6: Build for Your Device

#### For iOS (iPhone):
```bash
eas build --profile development --platform ios
```

#### For Android:
```bash
eas build --profile development --platform android
```

### Step 7: Install the Build
After the build completes:
1. Download the .ipa (iOS) or .apk (Android) file
2. For iOS: Install via Xcode, TestFlight, or ad-hoc distribution
3. For Android: Download and install directly

---

## iOS NFC Limitations

### Reading (iOS 11+)
- ✅ Read NDEF tags
- ✅ Read NEX contact data
- ✅ Works with iPhone 7 and later

### Writing (iOS 13+)
- ✅ Write NDEF tags
- ✅ Save contacts to NFC tags
- ✅ Works with iPhone 7 and later

### Background Scanning (iOS 12+)
- ⚠️ Only on iPhone XS/XR and later
- ⚠️ Only for NDEF URLs
- ❌ Not implemented for NEX contacts

---

## Android NFC Features

- ✅ Full NFC read/write support
- ✅ Works on most Android devices with NFC
- ✅ Background tag discovery
- ⚠️ Android Beam deprecated in Android 10+

---

## Troubleshooting

### "NFC Not Available" in Expo Go
This is expected. Use QR codes or build a development version.

### "NFC Disabled" Error
1. Go to Settings > NFC (or Settings > Connected devices > NFC)
2. Enable NFC

### Build Fails with NFC Errors
Ensure you have:
1. Apple Developer account with NFC capability
2. Updated provisioning profiles
3. Correct entitlements in app.json

---

## Alternative: QR Codes

While NFC requires a development build, **QR codes work perfectly in Expo Go**:

1. Open your card screen
2. Tap "Share QR Code"
3. Others scan your code to connect instantly

QR codes are just as fast and work on all devices!

---

## Support

If you need help setting up NFC, contact:
- Email: support@nexnetworking.app
- Check Help Center in the app
