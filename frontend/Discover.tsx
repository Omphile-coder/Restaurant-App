import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { CinnamonBun } from "./FoodImage";
import { styles } from "./theme";

type DiscoverProps = {
  openMenu: () => void;
  children: ReactNode;
};

export function Discover({ openMenu, children }: DiscoverProps) {
  return (
    <View style={styles.discover}>
      <View style={styles.header}>
        <Text style={styles.brand}>Loaf &amp; Purr</Text>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={openMenu}>
          <Text style={styles.action}>Order online</Text>
        </Pressable>
      </View>
      <View style={styles.copy}>
        <Text style={styles.kicker}>Order online &#183; Pickup or delivery</Text>
        <Text accessibilityRole="header" style={styles.headline}>Good food, better company.</Text>
        <Text style={styles.body}>Fresh bakes, savoury bites and drinks from our little cat caf&#233;.</Text>
      </View>
      <CinnamonBun />
      <View style={styles.categoryBrowse}>
        <Text style={styles.sectionTitle}>What sounds good?</Text>
        {children}
      </View>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Made with love</Text>
    </View>
  );
}

const tabs = ["Discover", "Menu", "Cart", "Profile"] as const;
type BrowseTab = "Discover" | "Menu";

export function BottomTabs({ current, select }: { current: BrowseTab; select: (tab: BrowseTab) => void }) {
  return (
    <View style={styles.tabs}>
      {tabs.map(tab => {
        const selected = tab === current;
        const disabled = tab === "Cart" || tab === "Profile";
        return (
          <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected, disabled }}
            disabled={disabled} style={styles.tabTarget}
            onPress={() => { if (!disabled && !selected) select(tab); }}>
            <Text style={[styles.tabText, selected && styles.currentTab]}>{tab}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
