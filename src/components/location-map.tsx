import { StyleSheet, Text, View } from "react-native";

import { Colors } from "@/constants/theme";
import type { LocationMapProps } from "./location-map.types";

export function LocationMap(_props: LocationMapProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Open the iOS or Android app to use the interactive map.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, alignItems: "center", justifyContent: "center", backgroundColor: Colors.background },
  text: { textAlign: "center", color: Colors.heading },
});
