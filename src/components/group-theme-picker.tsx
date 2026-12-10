import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GROUP_THEMES, type GroupThemeName } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type GroupThemePickerProps = {
  value: GroupThemeName;
  onChange: (theme: GroupThemeName) => void;
  disabled?: boolean;
};

export function GroupThemePicker({ value, onChange, disabled = false }: GroupThemePickerProps) {
  const Colors = useTheme();

  return (
    <View style={styles.section}>
      <Text style={[styles.heading, { color: Colors.heading }]}>Group theme</Text>
      <View style={styles.options}>
        {(Object.keys(GROUP_THEMES) as GroupThemeName[]).map((name) => {
          const option = GROUP_THEMES[name];
          const selected = name === value;
          const previewColors = name === 'mintyMemories'
            ? [option.colors.button.primary.color]
            : [option.colors.background, option.colors.button.primary.color];

          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => { if (!selected) onChange(name); }}
              style={[
                styles.option,
                { borderBottomColor: Colors.box.border },
                disabled && styles.disabled,
              ]}
            >
              <View style={[styles.swatch, { borderColor: Colors.interface.border }]}>
                {previewColors.map((color, index) => (
                  <View key={index} style={[styles.colorHalf, { backgroundColor: color }]} />
                ))}
              </View>
              <Text style={[styles.label, { color: Colors.heading }, selected && styles.selectedLabel]}>{option.label}</Text>
              {selected && <Text style={[styles.checkmark, { color: Colors.heading }]}>✓</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  heading: {
    fontSize: 15,
    fontWeight: '600',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 10,
    rowGap: 4,
  },
  option: {
    flexBasis: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderBottomWidth: 1,
    gap: 8,
  },
  disabled: {
    opacity: 0.6,
  },
  swatch: {
    flexDirection: 'row',
    height: 24,
    width: 24,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  colorHalf: {
    flex: 1,
  },
  label: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  selectedLabel: {
    fontWeight: '700',
  },
  checkmark: {
    fontSize: 16,
    fontWeight: '700',
  },
});
