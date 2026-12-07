import { faChevronRight } from "@fortawesome/free-solid-svg-icons/faChevronRight";
import { FontAwesomeIcon } from "@fortawesome/react-native-fontawesome";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BackButtonView } from "@/components/back-button-view";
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
        .then((currentGroup) => {
          if (isActive) setGroup(currentGroup);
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
    }, [groupId, token]),
  );

  const isOwner = !!group && !!user && group.owner === user.id;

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

        {isLoading ? (
          <ActivityIndicator color={Colors.heading} />
        ) : error || !group ? (
          <Text style={styles.error}>
            {error ?? "This group could not be found."}
          </Text>
        ) : (
          <View style={styles.list}>
            <SettingsRow
              label="Edit group"
              onPress={() =>
                router.push({
                  pathname: "/edit-group",
                  params: { groupId: String(group.id) },
                })
              }
            />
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
                  Alert.alert(
                    "Ownership transferred",
                    `${member.profile.displayName || member.username} is now the owner of this group.`,
                  );
                }}
              />
            )}
          </View>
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
