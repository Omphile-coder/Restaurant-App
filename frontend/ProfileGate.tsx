import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Routes } from "./App";
import { useAuth } from "./AuthContext";
import { BottomTabs } from "./Discover";
import Register from "./Register";
import { styles } from "./theme";

type Props = NativeStackScreenProps<Routes, "Register">;
export default function ProfileGate(props: Props) {
  const { session, status, signOut, retry } = useAuth();
  if (status === "ready" && !session) return <Register {...props} />;
  return (
    <SafeAreaView style={styles.page}>
      <View style={[styles.content, { flex: 1 }]}>
        <Text style={styles.brand}>Loaf &amp; Purr</Text>
        {status === "checking" ? (
          <ActivityIndicator accessibilityLabel="Checking session" color="#2348BF" />
        ) : session ? (
          <>
            <Text style={styles.title}>My account</Text>
            <Text style={styles.body}>{session.email}</Text>
            <Pressable accessibilityRole="button" onPress={signOut}>
              <Text style={styles.retry}>Sign out</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.body} accessibilityRole="alert">
              {status === "clearFailed" ? "Could not remove the saved session. Try signing out again." : "Could not verify your session. Check your connection."}
            </Text>
            {status === "offline" && (
              <Pressable accessibilityRole="button" onPress={retry}>
                <Text style={styles.retry}>Try again</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" onPress={signOut}>
              <Text style={styles.retry}>Clear saved session</Text>
            </Pressable>
          </>
        )}
      </View>
      <BottomTabs current="Profile" select={tab => {
        if (tab === "Discover") props.navigation.popTo("Discover");
        if (tab === "Menu") props.navigation.popTo("Menu");
      }} />
    </SafeAreaView>
  );
}
