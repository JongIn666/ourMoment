import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { TextInputThemed } from "@/components/text-input-themed";
import { useTheme } from '@/hooks/use-theme';

type NewTagMenuProps = {
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
};

export function NewTagMenu({ visible, onClose, onCreate }: NewTagMenuProps) {
  const Colors = useTheme();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function close() {
    setName("");
    setError(null);
    onClose();
  }

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give the tag a name.");
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await onCreate(trimmed);
      close();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not create the tag.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={close}
    >
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: Colors.box.background }]}>
          <Text style={[styles.title, { color: Colors.heading }]}>New tag</Text>
          <TextInputThemed
            autoFocus
            maxLength={30}
            onChangeText={setName}
            onSubmitEditing={handleCreate}
            placeholder="Tag name"
            value={name}
          />
          {error && (
            <Text accessibilityRole="alert" style={[styles.error, {color: Colors.error.urgent}]}>
              {error}
            </Text>
          )}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={isSaving}
              onPress={close}
              style={styles.actionButton}
            >
              <Text style={[styles.cancelText, { color: Colors.interface.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isSaving}
              onPress={handleCreate}
              style={[styles.createButton, { backgroundColor: Colors.button.primary.color }]}
            >
              <Text style={[styles.createText, { color: Colors.button.primary.label }]}>
                {isSaving ? "Creating…" : "Create"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  dialog: {
    width: "100%",
    maxWidth: 400,
    gap: 14,
    padding: 22,
    borderRadius: 12,
  },
  title: {fontSize: 20,
    fontWeight: "700",
  },
  error: {
    fontSize: 14,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
  },
  actionButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  cancelText: {fontWeight: "600",
  },
  createButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
  },
  createText: {fontWeight: "700",
  },
});
