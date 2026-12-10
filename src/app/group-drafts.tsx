import { BackButtonView } from '@/components/back-button-view';
import { SafeAreaViewThemed } from '@/components/safe-area-themed';
import { useAuth } from '@/context/auth';
import { GroupThemeProvider } from '@/context/group-theme';
import { getGroupThemeColors } from '@/constants/theme';
import { useSavedGroupTheme } from '@/hooks/use-saved-group-theme';
import * as authApi from '@/lib/auth-api';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function GroupDrafts() {
  const router = useRouter();
  const { groupId, theme: initialTheme } = useLocalSearchParams<{ groupId?: string; theme?: string }>();
  const theme = useSavedGroupTheme(groupId, initialTheme);
  const Colors = getGroupThemeColors(theme);
  const { token } = useAuth();
  const [drafts, setDrafts] = useState<authApi.UserPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftToDelete, setDraftToDelete] = useState<authApi.UserPost | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
      authApi.getGroupDrafts(token, id)
        .then((groupDrafts) => {
          if (isActive) setDrafts(groupDrafts);
        })
        .catch((caughtError: unknown) => {
          if (isActive) {
            setError(caughtError instanceof Error ? caughtError.message : 'Could not load drafts.');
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

  const id = Number(groupId);

  async function deleteDraft() {
    if (!token || !draftToDelete || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await authApi.deletePost(token, draftToDelete.id);
      setDrafts((currentDrafts) => currentDrafts.filter((draft) => draft.id !== draftToDelete.id));
      setDraftToDelete(null);
    } catch (caughtError) {
      setDeleteError(caughtError instanceof Error ? caughtError.message : 'Could not delete this draft.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <GroupThemeProvider theme={theme}>
    <SafeAreaProvider>
      <SafeAreaViewThemed style={styles.screen}>
        <BackButtonView />
        <Text style={[styles.heading, { color: Colors.heading }]}>Group drafts</Text>
        {isLoading ? (
          <View style={styles.state}>
            <ActivityIndicator color={Colors.heading} />
          </View>
        ) : error ? (
          <Text style={[styles.message, { color: Colors.interface.text }]}>{error}</Text>
        ) : drafts.length === 0 ? (
          <Text style={[styles.message, { color: Colors.interface.text }]}>No drafts for this group yet.</Text>
        ) : (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
            {drafts.map((draft) => (
              <View key={draft.id} style={[styles.draftCard, { borderColor: Colors.box.border, backgroundColor: Colors.box.background }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Open draft"
                  onPress={() => router.push({
                    pathname: '/create-post',
                    params: { groupId: String(id), draftId: String(draft.id), theme: theme ?? 'mintyMemories' },
                  })}
                  style={styles.draftBody}
                >
                  <Text numberOfLines={2} style={[styles.draftContent, { color: Colors.interface.text }]}>
                    {draft.content.trim() || draft.link || 'Untitled draft'}
                  </Text>
                  <Text style={[styles.draftDetails, { color: Colors.label }]}>
                    {new Date(draft.createdAt).toLocaleString()} · {draft.media.length} attachment{draft.media.length === 1 ? '' : 's'}
                  </Text>
                </Pressable>
                <View style={styles.draftActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Delete draft"
                    onPress={() => {
                      setDeleteError(null);
                      setDraftToDelete(draft);
                    }}
                    style={styles.actionButton}
                  >
                    <Text style={[styles.deleteText, {color: Colors.button.danger.color}]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </ScrollView>
        )}
        <Modal
          animationType="fade"
          transparent
          visible={draftToDelete !== null}
          onRequestClose={() => !isDeleting && setDraftToDelete(null)}
        >
          <View style={[styles.confirmationOverlay, { backgroundColor: Colors.modalBG }]}>
            <View accessibilityRole="alert" style={[styles.confirmationDialog, { backgroundColor: Colors.box.background }]}>
              <Text style={[styles.confirmationTitle, { color: Colors.heading }]}>Delete this draft?</Text>
              <Text style={[styles.message, { color: Colors.interface.text }]}>This draft will be permanently deleted.</Text>
              {deleteError && <Text accessibilityRole="alert" style={[styles.deleteError, { color: Colors.error.urgent }]}>{deleteError}</Text>}
              <View style={styles.confirmationActions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={isDeleting}
                  onPress={() => setDraftToDelete(null)}
                  style={styles.actionButton}
                >
                  <Text style={[styles.cancelText, { color: Colors.interface.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={isDeleting}
                  onPress={deleteDraft}
                  style={[styles.confirmDeleteButton, {backgroundColor: Colors.button.danger.color}]}
                >
                  <Text style={[styles.confirmDeleteText, {color: Colors.button.danger.color}]}>{isDeleting ? 'Deleting…' : 'Delete'}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaViewThemed>
    </SafeAreaProvider>
    </GroupThemeProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'stretch',
    gap: 14,
  },
  heading: {fontSize: 26,
    fontWeight: '700',
  },
  list: {
    gap: 12,
    paddingBottom: 24,
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  draftCard: {
    borderWidth: 2,
  },
  draftBody: {
    gap: 8,
    padding: 14,
  },
  draftActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingBottom: 6,
  },
  actionButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '700',
  },
  confirmationOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  confirmationDialog: {
    width: '100%',
    maxWidth: 400,
    gap: 12,
    padding: 22,
    borderRadius: 12,
  },
  confirmationTitle: {fontSize: 20,
    fontWeight: '700',
  },
  confirmationActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  cancelText: {fontWeight: '600',
  },
  confirmDeleteButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 6
  },
  confirmDeleteText: {
    fontWeight: '700',
  },
  deleteError: {
    fontSize: 14,
  },
  draftContent: {fontSize: 16,
    fontWeight: '600',
  },
  draftDetails: {fontSize: 12,
  },
  state: {
    paddingVertical: 20,
  },
  message: {paddingVertical: 12,
  },
});
