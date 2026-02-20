import React from "react";
import { StyleSheet, View, Pressable, Platform } from "react-native";
import { WebView } from "react-native-webview";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { X } from "lucide-react-native";

import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { Colors, Spacing, Shadows } from "@/constants/theme";

type FullscreenWebViewRouteProp = RouteProp<
  RootStackParamList,
  "FullscreenWebView"
>;

export default function FullscreenWebViewScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute<FullscreenWebViewRouteProp>();
  const { html } = route.params;

  const handleClose = async () => {
    if (Platform.OS !== "web") {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {}
    }
    navigation.goBack();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.closeButton} onPress={handleClose}>
          <X size={24} color={Colors.dark.text} />
        </Pressable>
      </View>
      <WebView
        source={{ html }}
        style={styles.webview}
        javaScriptEnabled
        scalesPageToFit
        originWhitelist={["*"]}
        // Security hardening
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        domStorageEnabled={false}
        thirdPartyCookiesEnabled={false}
        cacheEnabled={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  header: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.button,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
