import { WebView } from 'react-native-webview';
import { SafeAreaView, BackHandler } from 'react-native';
import { useRef } from 'react';

export default function App() {
  const webViewRef = useRef(null);

  const handleBack = () => {
    if (webViewRef.current) {
      webViewRef.current.goBack();
      return true;
    }
    return false;
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <WebView
        ref={webViewRef}
        source={{ uri: 'https://nex-ai-1210b.web.app' }}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
      />
    </SafeAreaView>
  );
}
