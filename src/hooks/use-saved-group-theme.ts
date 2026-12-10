import { useSyncExternalStore } from 'react';

import { isGroupThemeName } from '@/constants/theme';
import { getSavedGroupTheme, subscribeToGroupThemes } from '@/lib/group-theme-store';

export function useSavedGroupTheme(groupId: string | number | null | undefined, fallback?: string) {
  const getSnapshot = () => getSavedGroupTheme(Number(groupId));
  const savedTheme = useSyncExternalStore(subscribeToGroupThemes, getSnapshot, getSnapshot);
  return savedTheme ?? (isGroupThemeName(fallback) ? fallback : 'mintyMemories');
}
