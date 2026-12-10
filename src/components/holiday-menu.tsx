import { useMemo } from 'react';
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

import { useTheme } from "@/hooks/use-theme";
import type { GroupMember } from "@/lib/auth-api";
import { getUpcomingHolidays } from "@/lib/holidays";

type HolidayMenuProps = {
  visible: boolean;
  members: GroupMember[];
  onClose: () => void;
};

function daysUntil(date: Date) {
  const today = new Date();
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return Math.round((date.getTime() - start.getTime()) / 86400000);
}

export function HolidayMenu({ visible, members, onClose }: HolidayMenuProps) {
  const Colors = useTheme();
  const styles = useMemo(() => createStyles(Colors), [Colors]);
  const holidays = getUpcomingHolidays(members);

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <Text style={styles.title}>Holidays</Text>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
            {holidays.map((holiday) => {
              const days = daysUntil(holiday.date);
              return (
                <View key={holiday.id} style={styles.row}>
                  <Text style={styles.emoji}>{holiday.emoji}</Text>
                  <View style={styles.text}>
                    <Text style={styles.name}>{holiday.name}</Text>
                    <Text style={styles.date}>
                      {holiday.date.toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                      {days === 0
                        ? " · Today"
                        : days === 1
                          ? " · Tomorrow"
                          : ` · in ${days} days`}
                    </Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={styles.doneButton}
            >
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (Colors: ReturnType<typeof useTheme>) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: Colors.modalBG,
  },
  dialog: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "85%",
    gap: 14,
    padding: 22,
    borderRadius: 12,
    backgroundColor: Colors.box.background,
  },
  title: {
    color: Colors.heading,
    fontSize: 20,
    fontWeight: "700",
  },
  scroll: {
    flexShrink: 1,
  },
  list: {
    gap: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emoji: {
    fontSize: 26,
  },
  text: {
    flexShrink: 1,
  },
  name: {
    color: Colors.interface.text,
    fontSize: 16,
    fontWeight: "600",
  },
  date: {
    color: Colors.interface.text,
    fontSize: 13,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  doneButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6,
    backgroundColor: Colors.button.primary.color,
  },
  doneText: {
    color: Colors.button.primary.label,
    fontWeight: "700",
  },
});
