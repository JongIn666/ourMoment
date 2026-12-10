import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import * as authApi from '@/lib/auth-api';
import { isUnauthorizedError } from '@/lib/auth-session';
import { createJoinDeviceNotifications } from '@/lib/join-device-notifications';

type Session = {
  active: boolean;
  pending: boolean;
  controller: AbortController | null;
  stop: () => void;
};

export function useJoinNotifications(token: string | null) {
  const sessionRef = useRef<Session | null>(null);
  const [queue, setQueue] = useState<{ token: string | null; items: authApi.JoinNotification[] }>({ token: null, items: [] });
  const notification = queue.token === token ? queue.items[0] ?? null : null;

  useEffect(() => {
    if (!token || Constants.expoConfig?.extra?.pushNotificationsEnabled === true) return;

    const session: Session = { active: true, pending: false, controller: null, stop: () => {} };
    sessionRef.current = session;
    let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    let cursor: number | undefined;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deviceNotifications = createJoinDeviceNotifications(() => session.active && foreground);

    session.stop = () => {
      session.active = false;
      session.controller?.abort();
      clearTimeout(timer);
      deviceNotifications.stop();
    };

    async function poll() {
      if (!session.active || !foreground || session.pending) return;
      session.pending = true;
      session.controller = new AbortController();
      const requestGeneration = generation;
      try {
        const feed = await authApi.getJoinNotifications(token!, cursor, session.controller.signal);
        if (!session.active || !foreground || requestGeneration !== generation) return;
        cursor = feed.cursor;
        for (const item of feed.notifications) {
          const isCurrent = () => session.active && foreground && requestGeneration === generation;
          if (!isCurrent()) return;
          const shown = await deviceNotifications.show(item, isCurrent);
          if (!shown && isCurrent()) {
            setQueue((current) => ({
              token,
              items: [...(current.token === token ? current.items : []), item],
            }));
          }
        }
      } catch (error) {
        if (isUnauthorizedError(error)) session.stop();
        if (!session.active) return;
      } finally {
        session.pending = false;
        session.controller = null;
        if (session.active && foreground) {
          if (requestGeneration !== generation) void poll();
          else timer = setTimeout(poll, 5000);
        }
      }
    }

    if (foreground) void deviceNotifications.prepare();
    void poll();
    const subscription = AppState.addEventListener('change', (state) => {
      const nextForeground = state === 'active';
      if (nextForeground === foreground) return;
      foreground = nextForeground;
      generation++;
      cursor = undefined;
      clearTimeout(timer);
      session.controller?.abort();
      deviceNotifications.clear();
      setQueue({ token, items: [] });
      if (foreground) {
        void deviceNotifications.prepare();
        void poll();
      }
    });

    return () => {
      session.stop();
      subscription.remove();
    };
  }, [token]);

  const dismissNotification = useCallback(() => {
    setQueue((current) => current.token === token ? { ...current, items: current.items.slice(1) } : current);
  }, [token]);

  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(dismissNotification, 4000);
    return () => clearTimeout(timer);
  }, [notification, dismissNotification]);

  const stopJoinNotifications = useCallback(() => {
    sessionRef.current?.stop();
    setQueue({ token: null, items: [] });
  }, []);

  return { notification, dismissNotification, stopJoinNotifications };
}
