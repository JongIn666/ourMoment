import { faChevronDown } from "@fortawesome/free-solid-svg-icons/faChevronDown";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons/faChevronRight";
import { FontAwesomeIcon } from "@fortawesome/react-native-fontawesome";
import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/hooks/use-theme";
import type { GroupMember } from "@/lib/auth-api";

type TransferOwnershipSettingProps = {
  members: GroupMember[];
  currentUserId: number | undefined;
  onTransfer: (member: GroupMember) => Promise<void>;
};

function memberName(member: GroupMember) {
  return member.profile.displayName
    ? `${member.profile.displayName} (@${member.username})`
    : member.username;
}

export function TransferOwnershipSetting({
  members,
  currentUserId,
  onTransfer,
}: TransferOwnershipSettingProps) {
  const Colors = useTheme();
  const styles = useMemo(() => createStyles(Colors), [Colors]);
  const [isOpen, setIsOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otherMembers = members.filter((member) => member.id !== currentUserId);
  const selected =
    otherMembers.find((member) => member.id === selectedId) ?? null;

  async function transfer(member: GroupMember) {
    setIsSaving(true);
    setError(null);
    try {
      await onTransfer(member);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not transfer ownership.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function handleConfirm() {
    if (!selected) return;
    Alert.alert(
      "Transfer ownership?",
      `${memberName(selected)} will become the owner of this group.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Transfer",
          style: "destructive",
          onPress: () => void transfer(selected),
        },
      ],
    );
  }

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen((open) => !open)}
        style={styles.header}
      >
        <Text style={styles.headerLabel}>Transfer ownership</Text>
        <FontAwesomeIcon
          icon={isOpen ? faChevronDown : faChevronRight}
          size={16}
          color={Colors.interface.text}
        />
      </Pressable>

      {isOpen && (
        <View style={styles.body}>
          {otherMembers.length === 0 ? (
            <Text style={styles.hint}>
              There is no one else in this group yet. Invite someone first.
            </Text>
          ) : (
            <>
              <Text style={styles.label}>New owner</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isPickerOpen }}
                disabled={isSaving}
                onPress={() => setIsPickerOpen((open) => !open)}
                style={styles.dropdown}
              >
                <Text
                  style={selected ? styles.dropdownText : styles.placeholder}
                >
                  {selected ? memberName(selected) : "Choose a member"}
                </Text>
                <FontAwesomeIcon
                  icon={faChevronDown}
                  size={14}
                  color={Colors.interface.text}
                />
              </Pressable>

              {isPickerOpen && (
                <View style={styles.options}>
                  {otherMembers.map((member) => (
                    <Pressable
                      key={member.id}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: member.id === selectedId,
                      }}
                      onPress={() => {
                        setSelectedId(member.id);
                        setIsPickerOpen(false);
                      }}
                      style={[
                        styles.option,
                        member.id === selectedId && styles.optionSelected,
                      ]}
                    >
                      <Text style={styles.dropdownText}>
                        {memberName(member)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {error && (
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              )}

              <Pressable
                accessibilityRole="button"
                disabled={!selected || isSaving}
                onPress={handleConfirm}
                style={[
                  styles.confirmButton,
                  (!selected || isSaving) && styles.disabled,
                ]}
              >
                <Text style={styles.confirmText}>
                  {isSaving ? "Transferring…" : "Confirm"}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const createStyles = (Colors: ReturnType<typeof useTheme>) => StyleSheet.create({
  section: {
    borderBottomWidth: 1,
    borderColor: Colors.box.border,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 56,
    paddingHorizontal: 4,
  },
  headerLabel: {
    color: Colors.interface.text,
    fontSize: 17,
  },
  body: {
    gap: 8,
    paddingHorizontal: 4,
    paddingBottom: 16,
  },
  label: {
    color: Colors.heading,
    fontSize: 15,
    fontWeight: "600",
  },
  hint: {
    color: Colors.interface.text,
  },
  dropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.box.border,
    backgroundColor: Colors.box.background,
  },
  dropdownText: {
    flexShrink: 1,
    color: Colors.interface.text,
    fontSize: 16,
  },
  placeholder: {
    color: Colors.interface.text,
    fontSize: 16,
    opacity: 0.6,
  },
  options: {
    borderWidth: 1,
    borderColor: Colors.box.border,
    backgroundColor: Colors.box.background,
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  optionSelected: {
    backgroundColor: Colors.button.primary.color,
  },
  error: {
    color: Colors.error.urgent,
    fontSize: 14,
  },
  confirmButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 18,
    backgroundColor: Colors.button.danger.color,
  },
  confirmText: {
    color: Colors.button.danger.label,
    fontSize: 16,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.45,
  },
});
