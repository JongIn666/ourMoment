import { Platform } from 'react-native';

import type { JoinNotification } from '@/lib/auth-api';

const CHANNEL_ID = 'group-joins-local';
let deliveryNumber = 0;

export function createJoinDeviceNotifications(isActive: () => boolean) {
  let stopped = false;
  let ready: Promise<boolean> | null = null;
  let notifications: typeof import('expo-notifications') | null = null;
  const identifiers = new Set<string>();
  const delivered = new Set<number>();
  const prefix = `group-join-${Date.now()}-${++deliveryNumber}`;

  function prepare() {
    if (stopped || Platform.OS === 'web') return Promise.resolve(false);
    if (ready) return ready;
    ready = (async () => {
      notifications = await import('expo-notifications');
      if (stopped) return false;
      notifications.setNotificationHandler({
        handleNotification: async (notification) => {
          const show = !stopped && isActive() && identifiers.has(notification.request.identifier);
          return {
            shouldShowBanner: show,
            shouldShowList: show,
            shouldPlaySound: show,
            shouldSetBadge: false,
          };
        },
      });
      if (Platform.OS === 'android') {
        await notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Join notifications',
          importance: notifications.AndroidImportance.HIGH,
          sound: 'default',
        });
      }
      if (stopped || !isActive()) return false;
      let permission = await notifications.getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain && !stopped && isActive()) {
        permission = await notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        });
      }
      return permission.granted;
    })().catch(() => false);
    return ready;
  }

  async function remove(identifier: string) {
    identifiers.delete(identifier);
    if (!notifications) return;
    await Promise.allSettled([
      notifications.cancelScheduledNotificationAsync(identifier),
      notifications.dismissNotificationAsync(identifier),
    ]);
  }

  async function show(notification: JoinNotification, isCurrent = isActive) {
    if (stopped || !isCurrent()) return true;
    if (delivered.has(notification.id)) return true;
    const allowed = await prepare();
    if (stopped || !isCurrent()) return true;
    if (!allowed || !notifications) return false;

    const identifier = `${prefix}-${notification.id}`;
    identifiers.add(identifier);
    delivered.add(notification.id);
    try {
      await notifications.scheduleNotificationAsync({
        identifier,
        content: { body: notification.message, sound: 'default' },
        trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
      });
      if (stopped || !isCurrent()) await remove(identifier);
      return true;
    } catch {
      delivered.delete(notification.id);
      await remove(identifier);
      return false;
    }
  }

  function clear() {
    for (const identifier of identifiers) void remove(identifier);
    ready = null;
  }

  function stop() {
    stopped = true;
    clear();
  }

  return { prepare, show, clear, stop };
}
