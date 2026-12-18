import { Modal, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useRef } from "react";
import { Button } from "./ShopUI";
import { styles } from "./theme";
import { api } from "./api";

export function PaystackSheet({
  link,
  finish,
}: {
  link: { url: string; callback?: string };
  finish: () => void;
}) {
  const closing = useRef(false);
  function close() {
    if (closing.current) return;
    closing.current = true;
    finish();
  }
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={styles.page}>
        <View style={{ padding: 12 }}>
          <Button label="Back to checkout" press={close} />
        </View>
        <WebView
          source={{ uri: link.url }}
          startInLoadingState
          onError={close}
        />
      </SafeAreaView>
    </Modal>
  );
}
