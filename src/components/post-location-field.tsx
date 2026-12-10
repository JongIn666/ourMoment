import { useMemo, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { LocationMap } from "@/components/location-map";
import { TextInputThemed } from "@/components/text-input-themed";
import { useTheme } from "@/hooks/use-theme";
import { emptyLocation, hasCoordinates, type Coordinate, type PostLocation } from "@/lib/post-location";

type Props = {
  value: PostLocation;
  onChange: (value: PostLocation) => void;
  onUseCurrent: () => Promise<void>;
  isLocating: boolean;
  error: string | null;
  disabled?: boolean;
};

export function PostLocationField({ value, onChange, onUseCurrent, isLocating, error, disabled }: Props) {
  const Colors = useTheme();
  const styles = useMemo(() => createStyles(Colors), [Colors]);
  const [isOpen, setIsOpen] = useState(false);
  const [coordinate, setCoordinate] = useState<Coordinate | null>(null);
  const [name, setName] = useState("");

  return (
    <View style={styles.section}>
      <Text style={styles.label}>Location</Text>
      <TextInputThemed
        accessibilityLabel="Post location"
        value={value.location}
        onChangeText={(location) => onChange({ ...emptyLocation, location })}
        editable={!disabled}
        maxLength={255}
        placeholder="Add a location"
      />
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={disabled || isLocating} onPress={onUseCurrent} style={styles.action}>
          <Text style={styles.actionText}>{isLocating ? "Finding location…" : "Use current location"}</Text>
        </Pressable>
        {Platform.OS !== "web" && (
          <Pressable
            accessibilityRole="button"
            disabled={disabled}
            onPress={() => {
              Keyboard.dismiss();
              setCoordinate(hasCoordinates(value) ? { latitude: value.latitude, longitude: value.longitude } : null);
              setName(value.location);
              setIsOpen(true);
            }}
            style={styles.action}
          >
            <Text style={styles.actionText}>Choose on map</Text>
          </Pressable>
        )}
        {(value.location || hasCoordinates(value)) && (
          <Pressable accessibilityRole="button" disabled={disabled} onPress={() => onChange(emptyLocation)} style={styles.action}>
            <Text style={styles.actionText}>Clear</Text>
          </Pressable>
        )}
      </View>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Modal visible={isOpen} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setIsOpen(false)}>
        <SafeAreaProvider style={styles.pickerSafeArea}>
          <SafeAreaView style={styles.pickerSafeArea} edges={["top", "right", "bottom", "left"]}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboardAvoider}>
              <View style={styles.picker}>
                <View style={styles.pickerHeader}>
                  <Text style={styles.title}>Choose location</Text>
                  <Pressable accessibilityRole="button" onPress={() => setIsOpen(false)} style={styles.cancel}>
                    <Text style={styles.actionText}>Cancel</Text>
                  </Pressable>
                </View>
                <TextInputThemed accessibilityLabel="Location name" value={name} maxLength={255} onChangeText={setName} placeholder="Location name" returnKeyType="done" onSubmitEditing={Keyboard.dismiss} />
                <View style={styles.map}>
                  <LocationMap
                    points={coordinate ? [{ id: "selected", coordinate, title: name.trim() || "Selected location" }] : []}
                    onChoose={(point) => {
                      Keyboard.dismiss();
                      setCoordinate(point);
                    }}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={!coordinate || disabled}
                  onPress={() => {
                    if (!coordinate) return;
                    onChange({ ...coordinate, location: name.trim() || `${coordinate.latitude.toFixed(4)}, ${coordinate.longitude.toFixed(4)}` });
                    setIsOpen(false);
                  }}
                  style={[styles.confirm, !coordinate && styles.disabled]}
                >
                  <Text style={styles.confirmText}>Use this location</Text>
                </Pressable>
              </View>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>
    </View>
  );
}

const createStyles = (Colors: ReturnType<typeof useTheme>) => StyleSheet.create({
  section: { gap: 7 },
  label: { color: Colors.heading, fontSize: 15, fontWeight: "600" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  action: { minHeight: 36, justifyContent: "center" },
  actionText: { color: Colors.textLink, fontSize: 14, fontWeight: "600" },
  error: { color: "#9B2C2C", fontSize: 14 },
  pickerSafeArea: { flex: 1, backgroundColor: Colors.background },
  keyboardAvoider: { flex: 1 },
  picker: { flex: 1, padding: 16, gap: 12 },
  pickerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, flexShrink: 0 },
  title: { flex: 1, color: Colors.heading, fontSize: 22, fontWeight: "700" },
  cancel: { minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "flex-end", flexShrink: 0 },
  map: { flex: 1, minHeight: 0, overflow: "hidden", borderWidth: 2, borderColor: Colors.box.border },
  confirm: { minHeight: 48, flexShrink: 0, paddingVertical: 10, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", backgroundColor: Colors.button.primary.color, borderWidth: 2, borderColor: Colors.button.primary.border },
  confirmText: { color: Colors.button.primary.label, fontSize: 18 },
  disabled: { opacity: 0.5 },
});
