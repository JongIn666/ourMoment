import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/auth';
import * as authApi from '@/lib/auth-api';

export function GroupNotifications({ groupId }: { groupId: number }) {
  const Colors = useTheme();
  const styles = useMemo(() => createStyles(Colors), [Colors]);
  const { token } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    if (!token || !Number.isInteger(groupId) || groupId <= 0) return;

    setNotificationsEnabled(null);
    setError(null);
    authApi.getGroupNotifications(token, groupId)
      .then((settings) => {
        if (isActive) setNotificationsEnabled(settings.notificationsEnabled);
      })
      .catch((caughtError: unknown) => {
        if (isActive) setError(caughtError instanceof Error ? caughtError.message : 'Could not load notifications.');
      });

    return () => { isActive = false; };
  }, [groupId, token]);

  async function handleChange(enabled: boolean) {
    if (!token || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const settings = await authApi.updateGroupNotifications(token, groupId, enabled);
      setNotificationsEnabled(settings.notificationsEnabled);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Could not save notifications.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <Text style={styles.label}>Join notifications</Text>
        <Switch
          accessibilityLabel="Join notifications"
          disabled={notificationsEnabled === null || isSaving}
          onValueChange={handleChange}
          trackColor={{ true: Colors.button.primary.color }}
          value={notificationsEnabled ?? false}
        />
      </View>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
}

const createStyles = (Colors: ReturnType<typeof useTheme>) => StyleSheet.create({
  section: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: Colors.heading,
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    color: Colors.error.urgent,
    fontSize: 14,
  },
});
