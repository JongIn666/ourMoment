import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { faTrash } from '@fortawesome/free-solid-svg-icons/faTrash';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';

import { BackButtonView } from '@/components/back-button-view';
import { ConfirmModal } from '@/components/confirm-modal';
import { SafeAreaViewThemed } from '@/components/safe-area-themed';
import { WhiteBox } from '@/components/white-box';
import { GroupThemeProvider } from '@/context/group-theme';
import { getGroupThemeColors } from '@/constants/theme';
import { useSavedGroupTheme } from '@/hooks/use-saved-group-theme';
import { useAuth } from '@/context/auth';
import * as authApi from '@/lib/auth-api';

export default function GroupMembers() {
  const { groupId, theme: initialTheme } = useLocalSearchParams<{ groupId?: string; theme?: string }>();
  const { token, user } = useAuth();
  const [group, setGroup] = useState<authApi.UserGroup | null>(null);
  const groupTheme = useSavedGroupTheme(groupId, group?.id === Number(groupId) ? group.theme : initialTheme);
  const Colors = getGroupThemeColors(groupTheme);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<authApi.GroupMember | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removalError, setRemovalError] = useState<string | null>(null);
  const removalInProgress = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const id = Number(groupId);
      if (!token || !Number.isInteger(id) || id <= 0) {
        setError('This group could not be found.');
        setIsLoading(false);
        return () => {
          isActive = false;
        };
      }

      setIsLoading(true);
      setError(null);
      setMemberToRemove(null);
      setRemovalError(null);
      authApi.getGroup(token, id)
        .then((currentGroup) => {
          if (isActive) setGroup(currentGroup);
        })
        .catch((caughtError: unknown) => {
          if (isActive) {
            setError(caughtError instanceof Error ? caughtError.message : 'Could not load group members.');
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

  async function handleRemoveMember() {
    if (!token || !group || !memberToRemove || removalInProgress.current) return;
    removalInProgress.current = true;
    setIsRemoving(true);
    setRemovalError(null);
    try {
      await authApi.removeGroupMember(token, group.id, memberToRemove.id);
      setGroup((current) => current ? {
        ...current,
        members: current.members.filter((member) => member.id !== memberToRemove.id),
      } : current);
      setMemberToRemove(null);
    } catch (caughtError) {
      setRemovalError(caughtError instanceof Error ? caughtError.message : 'Could not remove this member.');
    } finally {
      removalInProgress.current = false;
      setIsRemoving(false);
    }
  }

  return (
    <GroupThemeProvider theme={groupTheme}>
    <SafeAreaProvider>
      <SafeAreaViewThemed style={styles.screen}>
        <BackButtonView />

        {!isLoading && !error && group && (
          <WhiteBox style={styles.inviteBox}>
            <Text style={[styles.eyebrow, { color: Colors.heading }]}>INVITE CODE</Text>
            <Text selectable style={[styles.inviteCode, { color: Colors.heading }]}>{group.inviteCode}</Text>
          </WhiteBox>
        )}

        {isLoading ? (
          <ActivityIndicator color={Colors.heading} />
        ) : error ? (
          <Text style={[styles.stateText, { color: Colors.interface.text }]}>{error}</Text>
        ) : group?.members.length ? (
          <ScrollView contentContainerStyle={styles.memberList}>
            {group.members.map((member) => {
              const age = member.profile.birthday ? calculateAge(member.profile.birthday) : null;
              const details = [
                member.profile.showBirthday && member.profile.birthday
                  ? new Date(`${member.profile.birthday}T00:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' })
                  : null,
                member.profile.showAge && age !== null ? `${getAgeEmoji(age)} ${age} years old` : null,
              ].filter(Boolean);

              return (
                <WhiteBox key={member.id} style={styles.memberRow}>
                  <Image
                    source={member.profile.profilePicUrl
                      ? { uri: member.profile.profilePicUrl }
                      : require('@/assets/images/placeholder/jet-the-hmmmawk.png')}
                    style={[styles.avatar, { borderColor: Colors.box.border }]}
                  />
                  <View style={styles.memberInfo}>
                    <Text style={styles.displayName} numberOfLines={1}>
                      {member.profile.displayName}
                    </Text>
                    <Text style={[styles.username, { color: Colors.interface.text }]} numberOfLines={1}>@{member.username}</Text>
                    {member.profile.bio.trim().length > 0 && (
                      <Text style={[styles.bio, { color: Colors.interface.text }]}>{member.profile.bio}</Text>
                    )}
                    {details.length > 0 && <Text style={[styles.birthday, { color: Colors.interface.text }]}>{details.join(' · ')}</Text>}
                  </View>
                  {group.owner === user?.id && member.id !== user?.id && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove @${member.username} from group`}
                      disabled={isRemoving}
                      onPress={() => {
                        setRemovalError(null);
                        setMemberToRemove(member);
                      }}
                      style={styles.removeButton}
                    >
                      <FontAwesomeIcon icon={faTrash} color={Colors.button.danger.color} size={20} />
                    </Pressable>
                  )}
                </WhiteBox>
              );
            })}
          </ScrollView>
        ) : (
          <Text style={[styles.stateText, { color: Colors.interface.text }]}>No members found.</Text>
        )}
      </SafeAreaViewThemed>
      <ConfirmModal
        visibleBoolean={memberToRemove !== null}
        closeFunction={() => { if (!isRemoving) setMemberToRemove(null); }}
        label={`Remove ${memberToRemove?.profile.displayName || memberToRemove?.username || ''} (@${memberToRemove?.username || ''}) from ${group?.name || ''}?`}
        danger
        yesLabel={isRemoving ? 'Removing…' : 'Remove'}
        noLabel="Cancel"
        confirmFunction={handleRemoveMember}
        isConfirming={isRemoving}
        error={removalError}
      />
    </SafeAreaProvider>
    </GroupThemeProvider>
  );
}

function calculateAge(birthday: string) {
  const birthDate = new Date(`${birthday}T00:00:00`);
  if (Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }
  return age;
}

function getAgeEmoji(age: number) {
  if (age <= 12) return '🧸';
  if (age <= 19) return '🎓';
  if (age <= 45) return '💪';
  return '🧓';
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'stretch',
    gap: 12,
  },
  heading: {
    gap: 3,
    paddingBottom: 4,
  },
  eyebrow: {fontSize: 12,
    fontWeight: '700',
  },
  title: {fontSize: 26,
    fontWeight: '700',
  },
  memberList: {
    gap: 12,
    paddingBottom: 20,
  },
  inviteBox: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 420,
    padding: 12,
    gap: 4,
  },
  inviteCode: {fontSize: 26,
    fontWeight: '700',
    letterSpacing: 2,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 420,
    padding: 12,
    gap: 12,
  },
  avatar: {
    width: 56,
    height: 56,
    borderWidth: 2,
  },
  memberInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  removeButton: {
    width: 44,
    minHeight: 44,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  displayName: {
    fontSize: 20,
  },
  username: {fontSize: 14,
  },
  bio: {fontSize: 14,
    marginTop: 4,
  },
  birthday: {fontSize: 13,
    marginTop: 2,
  },
  stateText: {
    alignSelf: 'stretch', textAlign: 'center',
  },
});
