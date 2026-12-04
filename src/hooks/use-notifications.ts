import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import * as authApi from '@/lib/auth-api';

type Registration = {
  active: boolean;
  pending: Promise<void> | null;
};

export function useNotifications(token: string | null) {
  const currentRegistration = useRef<Registration | null>(null);

  useEffect(() => {
    if (!token || Constants.expoConfig?.extra?.pushNotificationsEnabled !== true || Platform.OS === 'web' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;

    const registration: Registration = { active: true, pending: null };
    currentRegistration.current = registration;
    let tokenSubscription: { remove: () => void } | null = null;

    async function register() {
      if (!registration.active || registration.pending) return;

      registration.pending = (async () => {
        const projectId = Constants.expoConfig?.extra?.eas?.projectId
          ?? Constants.easConfig?.projectId
          ?? process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
        if (!projectId) throw new Error('An Expo project ID is required for join notifications.');

        const Notifications = await import('expo-notifications');
        if (!registration.active) return;

        if (!tokenSubscription) {
          Notifications.setNotificationHandler({
            handleNotification: async () => ({
              shouldPlaySound: true,
              shouldSetBadge: false,
              shouldShowBanner: true,
              shouldShowList: true,
            }),
          });
          tokenSubscription = Notifications.addPushTokenListener(() => { void register(); });
        }

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('group-joins', {
            name: 'Join notifications',
            importance: Notifications.AndroidImportance.DEFAULT,
          });
        }

        let permission = await Notifications.getPermissionsAsync();
        if (!permission.granted && permission.canAskAgain) {
          permission = await Notifications.requestPermissionsAsync();
        }
        if (!permission.granted || !registration.active) return;

        const pushToken = await Notifications.getExpoPushTokenAsync({ projectId });
        if (registration.active) await authApi.registerPushToken(token!, pushToken.data);
      })();

      try {
        await registration.pending;
      } catch (error) {
        if (registration.active) console.warn('Could not register join notifications:', error);
      } finally {
        registration.pending = null;
      }
    }

    void register();
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void register();
    });

    return () => {
      registration.active = false;
      tokenSubscription?.remove();
      appStateSubscription.remove();
    };
  }, [token]);

  return useCallback(async () => {
    const registration = currentRegistration.current;
    if (!registration) return;
    registration.active = false;
    await registration.pending?.catch(() => undefined);
  }, []);
}
