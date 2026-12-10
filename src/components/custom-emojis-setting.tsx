import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { TextInputThemed } from "@/components/text-input-themed";
import { useTheme } from "@/hooks/use-theme";

type CustomEmojisSettingProps = {
  emojis: string[];
  canManage: boolean;
  onChange: (emojis: string[]) => Promise<void>;
};

export function CustomEmojisSetting({
  emojis,
  canManage,
  onChange,
}: CustomEmojisSettingProps) {
  const Colors = useTheme();
  const styles = useMemo(() => createStyles(Colors), [Colors]);
  const [newEmoji, setNewEmoji] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: string[]) {
    setIsSaving(true);
    setError(null);
    try {
      await onChange(next);
      return true;
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not update the emojis.",
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  function confirmDelete(emoji: string) {
    if (emojis.length <= 1) {
      Alert.alert(
        "Keep one emoji",
        "A group needs at least one custom reaction emoji.",
      );
      return;
    }
    Alert.alert(
      `Delete ${emoji}?`,
      `${emoji} will be removed from this group, and every ${emoji} reaction on this group's posts will be deleted.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void save(emojis.filter((item) => item !== emoji)),
        },
      ],
    );
  }

  async function addEmoji() {
    const emoji = newEmoji.trim();
    if (!emoji) return;
    if (emojis.includes(emoji)) {
      setError("That emoji is already in this group.");
      return;
    }
    if (emojis.length >= 20) {
      setError("A group can have at most 20 custom emojis.");
      return;
    }
    if (await save([...emojis, emoji])) setNewEmoji("");
  }

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={styles.headingLabel}>Custom emojis</Text>
        <Text style={styles.count}>{emojis.length}/20</Text>
      </View>

      <View style={styles.list}>
        {emojis.map((emoji) => (
          <View key={emoji} style={styles.chip}>
            <Text style={styles.emoji}>{emoji}</Text>
            {canManage && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${emoji}`}
                disabled={isSaving}
                hitSlop={6}
                onPress={() => confirmDelete(emoji)}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteText}>×</Text>
              </Pressable>
            )}
          </View>
        ))}
      </View>

      {canManage && (
        <View style={styles.addRow}>
          <TextInputThemed
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={16}
            onChangeText={setNewEmoji}
            onSubmitEditing={addEmoji}
            placeholder="Type an emoji"
            returnKeyType="done"
            style={styles.input}
            value={newEmoji}
          />
          <Pressable
            accessibilityRole="button"
            disabled={isSaving || !newEmoji.trim() || emojis.length >= 20}
            onPress={addEmoji}
            style={[
              styles.addButton,
              (isSaving || !newEmoji.trim() || emojis.length >= 20) &&
                styles.disabled,
            ]}
          >
            <Text style={styles.addText}>Add</Text>
          </Pressable>
        </View>
      )}

      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const createStyles = (Colors: ReturnType<typeof useTheme>) => StyleSheet.create({
  section: {
    gap: 10,
    paddingHorizontal: 4,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: Colors.box.border,
  },
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headingLabel: {
    color: Colors.interface.text,
    fontSize: 17,
  },
  count: {
    color: Colors.interface.text,
    fontSize: 12,
  },
  list: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: Colors.box.border,
    backgroundColor: Colors.box.background,
  },
  emoji: {
    fontSize: 21,
  },
  deleteButton: {
    justifyContent: "center",
    alignItems: "center",
    width: 25,
    height: 25,
  },
  deleteText: {
    color: Colors.button.danger.color,
    fontSize: 21,
  },
  addRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  input: {
    flex: 1,
  },
  addButton: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.button.primary.border,
    backgroundColor: Colors.button.primary.color,
  },
  addText: {
    color: Colors.button.primary.label,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.45,
  },
  error: {
    color: Colors.error.urgent,
    fontSize: 14,
  },
});
