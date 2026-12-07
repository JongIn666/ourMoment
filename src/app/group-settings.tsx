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
import { MemberPermissionsSetting } from "@/components/member-permissions-setting";
import { SafeAreaViewThemed } from "@/components/safe-area-themed";
import { TransferOwnershipSetting } from "@/components/transfer-ownership-setting";
import { Colors } from "@/constants/theme";
import { useAuth } from "@/context/auth";
import * as authApi from "@/lib/auth-api";

type SettingsRowProps = {
  label: string;
  onPress: () => void;
};

function SettingsRow({ label, onPress }: SettingsRowProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <FontAwesomeIcon
        icon={faChevronRight}
        size={16}
        color={Colors.interface.text}
      />
    </Pressable>
  );
}

export default function GroupSettings() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const { token, user } = useAuth();
  const [group, setGroup] = useState<authApi.UserGroup | null>(null);
  const [memberPermissions, setMemberPermissionsState] =
    useState<authApi.GroupPermissions | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    <SafeAreaProvider>
      <SafeAreaViewThemed style={styles.screen}>
        <BackButtonView />
        <View style={styles.headingBlock}>
          <Text style={styles.eyebrow}>
            {group ? group.name.toUpperCase() : "GROUP"}
          </Text>
          <Text style={styles.title}>Group settings</Text>
        </View>

        {isLoading && !group ? (
          <ActivityIndicator color={Colors.heading} />
        ) : error || !group ? (
          <Text style={styles.error}>
            {error ?? "This group could not be found."}
          </Text>
        ) : (
          <ScrollView
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
          >
            <SettingsRow
              label="Edit group"
              onPress={() =>
                router.push({
                  pathname: "/edit-group",
                  params: { groupId: String(group.id) },
                })
              }
            />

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
  eyebrow: {
    color: Colors.heading,
    fontSize: 12,
    fontWeight: "700",
  },
  title: {
    color: Colors.heading,
    fontSize: 28,
    fontWeight: "700",
  },
  list: {
    borderTopWidth: 1,
    borderColor: Colors.box.border,
    paddingBottom: 24,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 56,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderColor: Colors.box.border,
  },
  rowLabel: {
    color: Colors.interface.text,
    fontSize: 17,
  },
  error: {
    color: Colors.interface.text,
    textAlign: "center",
  },
});
