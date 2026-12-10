import { faChevronDown } from "@fortawesome/free-solid-svg-icons/faChevronDown";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons/faChevronRight";
import { FontAwesomeIcon } from "@fortawesome/react-native-fontawesome";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { useTheme } from "@/hooks/use-theme";
import type { GroupMember, GroupPermissions } from "@/lib/auth-api";

type MemberPermissionsSettingProps = {
  members: GroupMember[];
  permissions: GroupPermissions | null;
  onChange: (userId: number, permissions: string[]) => Promise<void>;
};

function memberName(member: GroupMember) {
  return member.profile.displayName
    ? `${member.profile.displayName} (@${member.username})`
    : member.username;
}

export function MemberPermissionsSetting({
  members,
  permissions,
  onChange,
}: MemberPermissionsSettingProps) {
  const Colors = useTheme();
  const styles = useMemo(() => createStyles(Colors), [Colors]);
  const [isOpen, setIsOpen] = useState(false);
  const [savingUserId, setSavingUserId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(
    userId: number,
    current: string[],
    key: string,
    enabled: boolean,
  ) {
    const next = enabled
      ? [...current, key]
      : current.filter((item) => item !== key);
    setSavingUserId(userId);
    setError(null);
    try {
      await onChange(userId, next);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not update permissions.",
      );
    } finally {
      setSavingUserId(null);
    }
  }

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen((open) => !open)}
        style={styles.header}
      >
        <Text style={styles.headerLabel}>Member permissions</Text>
        <FontAwesomeIcon
          icon={isOpen ? faChevronDown : faChevronRight}
          size={16}
          color={Colors.interface.text}
        />
      </Pressable>

      {isOpen && (
        <View style={styles.body}>
          {!permissions ? (
            <Text style={styles.hint}>Loading permissions…</Text>
          ) : permissions.members.length === 0 ? (
            <Text style={styles.hint}>
              There is no one else in this group yet.
            </Text>
          ) : (
            permissions.members.map(({ userId, permissions: granted }) => {
              const member = members.find((item) => item.id === userId);
              if (!member) return null;
              return (
                <View key={userId} style={styles.member}>
                  <Text style={styles.memberName}>{memberName(member)}</Text>
                  {permissions.available.map(({ key, label }) => (
                    <View key={key} style={styles.permissionRow}>
                      <Text style={styles.permissionLabel}>{label}</Text>
                      <Switch
                        trackColor={{ true: Colors.button.primary.color }}
                        disabled={savingUserId === userId}
                        value={granted.includes(key)}
                        onValueChange={(enabled) =>
                          void toggle(userId, granted, key, enabled)
                        }
                      />
                    </View>
                  ))}
                </View>
              );
            })
          )}
          {error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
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
    gap: 14,
    paddingHorizontal: 4,
    paddingBottom: 16,
  },
  hint: {
    color: Colors.interface.text,
  },
  member: {
    gap: 6,
  },
  memberName: {
    color: Colors.heading,
    fontSize: 15,
    fontWeight: "600",
  },
  permissionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  permissionLabel: {
    flexShrink: 1,
    color: Colors.interface.text,
    fontSize: 15,
  },
  error: {
    color: Colors.error.urgent,
    fontSize: 14,
  },
});
