import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import * as authApi from '@/lib/auth-api';

type Session = {
  active: boolean;
  pending: boolean;
  controller: AbortController | null;
};

export function useJoinNotifications(token: string | null) {
  const sessionRef = useRef<Session | null>(null);
  const [queue, setQueue] = useState<{ token: string | null; items: authApi.JoinNotification[] }>({ token: null, items: [] });
  const notification = queue.token === token ? queue.items[0] ?? null : null;

  useEffect(() => {
    if (!token || Constants.expoConfig?.extra?.pushNotificationsEnabled === true) return;

    const session: Session = { active: true, pending: false, controller: null };
    sessionRef.current = session;
    setQueue({ token, items: [] });
    let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    let cursor: number | undefined;
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      if (!session.active || !foreground || session.pending) return;
      session.pending = true;
      session.controller = new AbortController();
      const requestGeneration = generation;
      try {
        const feed = await authApi.getJoinNotifications(token!, cursor, session.controller.signal);
        if (!session.active || !foreground || requestGeneration !== generation) return;
        cursor = feed.cursor;
        if (feed.notifications.length) {
          setQueue((current) => ({
            token,
            items: [...(current.token === token ? current.items : []), ...feed.notifications],
          }));
        }
      } catch {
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

    void poll();
    const subscription = AppState.addEventListener('change', (state) => {
      const nextForeground = state === 'active';
      if (nextForeground === foreground) return;
      foreground = nextForeground;
      generation++;
      cursor = undefined;
      clearTimeout(timer);
      session.controller?.abort();
      setQueue({ token, items: [] });
      if (foreground) void poll();
    });

    return () => {
      session.active = false;
      session.controller?.abort();
      clearTimeout(timer);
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
    if (sessionRef.current) {
      sessionRef.current.active = false;
      sessionRef.current.controller?.abort();
    }
    setQueue({ token: null, items: [] });
  }, []);

  return { notification, dismissNotification, stopJoinNotifications };
}
