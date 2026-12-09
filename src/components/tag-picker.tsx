import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from '@/hooks/use-theme';
import type { Tag } from "@/lib/auth-api";

type TagPickerProps = {
  tags: Tag[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
};

export function TagPicker({
  tags,
  selectedIds,
  onChange,
  disabled,
}: TagPickerProps) {
  const Colors = useTheme();
  if (tags.length === 0) {
    return <Text style={[styles.empty, { color: Colors.interface.text }]}>No tags in this group yet.</Text>;
  }

  return (
    <View style={styles.list}>
      {tags.map((tag) => {
        const isSelected = selectedIds.includes(tag.id);
        return (
          <Pressable
            key={tag.id}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            disabled={disabled}
            onPress={() =>
              onChange(
                isSelected
                  ? selectedIds.filter((id) => id !== tag.id)
                  : [...selectedIds, tag.id],
              )
            }
            style={[
              [styles.tag, { borderColor: Colors.box.border }],
              !!tag.color && { borderColor: tag.color },
              isSelected && [styles.tagSelected, { backgroundColor: Colors.button.primary.color, borderColor: Colors.button.primary.border }],
            ]}
          >
            <Text
              style={[[styles.tagText, { color: Colors.interface.text }], isSelected && [styles.tagTextSelected, { color: Colors.button.primary.label }]]}
            >
              #{tag.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 2,
    borderRadius: 16,
  },
  tagSelected: {},
  tagText: {},
  tagTextSelected: {fontWeight: "700",
  },
  empty: {},
});
