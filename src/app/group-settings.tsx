import { faChevronRight } from "@fortawesome/free-solid-svg-icons/faChevronRight";
import { FontAwesomeIcon } from "@fortawesome/react-native-fontawesome";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BackButtonView } from "@/components/back-button-view";
import { CustomEmojisSetting } from "@/components/custom-emojis-setting";
import { GroupThemePicker } from "@/components/group-theme-picker";
import { MemberPermissionsSetting } from "@/components/member-permissions-setting";
import { SafeAreaViewThemed } from "@/components/safe-area-themed";
import { TransferOwnershipSetting } from "@/components/transfer-ownership-setting";
import { Colors, getGroupThemeColors } from "@/constants/theme";
import { GroupThemeProvider } from "@/context/group-theme";
import { useTheme } from "@/hooks/use-theme";
import { useSavedGroupTheme } from "@/hooks/use-saved-group-theme";
import { useAuth } from "@/context/auth";
import * as authApi from "@/lib/auth-api";

type SettingsRowProps = {
  label: string;
  onPress: () => void;
};

function SettingsRow({ label, onPress }: SettingsRowProps) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, { borderColor: theme.box.border }]}>
      <Text style={[styles.rowLabel, { color: theme.interface.text }]}>{label}</Text>
      <FontAwesomeIcon
        icon={faChevronRight}
        size={16}
        color={theme.interface.text}
      />
    </Pressable>
  );
}

export default function GroupSettings() {
  const router = useRouter();
  const { groupId, theme: initialTheme } = useLocalSearchParams<{ groupId?: string; theme?: string }>();
  const { token, user } = useAuth();
  const [group, setGroup] = useState<authApi.UserGroup | null>(null);
  const [memberPermissions, setMemberPermissionsState] =
    useState<authApi.GroupPermissions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSavingTheme, setIsSavingTheme] = useState(false);
  const groupTheme = useSavedGroupTheme(groupId, group?.id === Number(groupId) ? group.theme : initialTheme);
  const themeColors = getGroupThemeColors(groupTheme);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const id = Number(groupId);
      if (!token || !Number.isInteger(id) || id <= 0) {
        setError("This group could not be found.");
        setIsLoading(false);
        return () => {
          isActive = false;
        };
      }

      setIsLoading(true);
      setError(null);
      authApi
        .getGroup(token, id)
        .then(async (currentGroup) => {
          if (!isActive) return;
          setGroup(currentGroup);
          if (currentGroup.owner === user?.id) {
            const permissions = await authApi.getGroupPermissions(token, id);
            if (isActive) setMemberPermissionsState(permissions);
          } else {
            setMemberPermissionsState(null);
          }
        })
        .catch((caughtError: unknown) => {
          if (isActive) {
            setError(
              caughtError instanceof Error
                ? caughtError.message
                : "Could not load this group.",
            );
          }
        })
        .finally(() => {
          if (isActive) setIsLoading(false);
        });

      return () => {
        isActive = false;
      };
    }, [groupId, token, user?.id]),
  );

  const isOwner = !!group && !!user && group.owner === user.id;
  const canManageEmojis =
    !!group && (group.myPermissions ?? []).includes("manage_emojis");

  return (
    <GroupThemeProvider theme={groupTheme}>
    <SafeAreaProvider>
      <SafeAreaViewThemed style={styles.screen}>
        <BackButtonView />
        <View style={styles.headingBlock}>
          <Text style={[styles.title, { color: themeColors.heading }]}>Group settings</Text>
        </View>

        {isLoading && !group ? (
          <ActivityIndicator color={themeColors.heading} />
        ) : error || !group ? (
          <Text style={[styles.error, { color: themeColors.interface.text }]}>
            {error ?? "This group could not be found."}
          </Text>
        ) : (
          <ScrollView
            contentContainerStyle={[styles.list, { borderColor: themeColors.box.border }]}
            keyboardShouldPersistTaps="handled"
          >
            <SettingsRow
              label="Edit group"
              onPress={() =>
                router.push({
                  pathname: "/edit-group",
                  params: { groupId: String(group.id), theme: groupTheme },
                })
              }
            />

            {isOwner && (
              <View style={[styles.themeSection, { borderColor: themeColors.box.border }]}>
                <GroupThemePicker
                  value={groupTheme}
                  disabled={isSavingTheme}
                  onChange={async (theme) => {
                    if (!token || !isOwner) return;
                    setIsSavingTheme(true);
                    try {
                      const updated = await authApi.updateGroup(token, group.id, { theme });
                      setGroup(updated);
                    } catch (caughtError) {
                      Alert.alert("Could not update theme", caughtError instanceof Error ? caughtError.message : "Please try again.");
                    } finally {
                      setIsSavingTheme(false);
                    }
                  }}
                />
                {isSavingTheme && <ActivityIndicator color={themeColors.heading} />}
              </View>
            )}

            <CustomEmojisSetting
              emojis={group.reactionEmojis}
              canManage={canManageEmojis}
              onChange={async (emojis) => {
                if (!token) throw new Error("Please sign in again.");
                const result = await authApi.updateGroupReactionEmojis(
                  token,
                  group.id,
                  emojis,
                );
                setGroup((current) =>
                  current
                    ? { ...current, reactionEmojis: result.reactionEmojis }
                    : current,
                );
              }}
            />

            {isOwner && (
              <MemberPermissionsSetting
                members={group.members}
                permissions={memberPermissions}
                onChange={async (userId, permissions) => {
                  if (!token) throw new Error("Please sign in again.");
                  const result = await authApi.setMemberPermissions(
                    token,
                    group.id,
                    userId,
                    permissions,
                  );
                  setMemberPermissionsState((current) =>
                    current
                      ? {
                          ...current,
                          members: current.members.map((member) =>
                            member.userId === result.userId
                              ? { ...member, permissions: result.permissions }
                              : member,
                          ),
                        }
                      : current,
                  );
                }}
              />
            )}

            {isOwner && (
              <TransferOwnershipSetting
                members={group.members}
                currentUserId={user?.id}
                onTransfer={async (member) => {
                  if (!token) throw new Error("Please sign in again.");
                  const updated = await authApi.transferGroupOwnership(
                    token,
                    group.id,
                    member.id,
                  );
                  setGroup(updated);
                  setMemberPermissionsState(null);
                  Alert.alert(
                    "Ownership transferred",
                    `${member.profile.displayName || member.username} is now the owner of this group.`,
                  );
                }}
              />
            )}
          </ScrollView>
        )}
      </SafeAreaViewThemed>
    </SafeAreaProvider>
    </GroupThemeProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: "stretch",
    gap: 8,
  },
  headingBlock: {
    gap: 2,
    paddingBottom: 6,
  },
  title: {
    color: Colors.dwellingDarkness.heading,
    fontSize: 28,
    fontWeight: "700",
  },
  list: {
    borderTopWidth: 1,
    borderColor: Colors.dwellingDarkness.box.border,
    paddingBottom: 24,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 56,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderColor: Colors.dwellingDarkness.box.border,
  },
  rowLabel: {
    color: Colors.dwellingDarkness.interface.text,
    fontSize: 17,
  },
  error: {
    color: Colors.dwellingDarkness.interface.text,
    textAlign: "center",
  },
  themeSection: {
    paddingVertical: 16,
    gap: 6,
    borderBottomWidth: 1,
  },
});
