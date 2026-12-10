import type { GroupThemeName } from '@/constants/theme';

type GroupTheme = { id: number; theme: GroupThemeName };
const themes = new Map<number, { theme: GroupThemeName; revision: number }>();
const listeners = new Set<() => void>();
let revision = 0;

export function getGroupThemeRevision() {
  return revision;
}

export function getSavedGroupTheme(groupId: number) {
  return themes.get(groupId)?.theme;
}

export function rememberGroupTheme<T extends GroupTheme>(group: T, requestRevision?: number): T {
  if (!Number.isInteger(group.id) || group.id <= 0 || !group.theme) return group;
  const current = themes.get(group.id);
  if (current && requestRevision !== undefined && current.revision > requestRevision) {
    return current.theme === group.theme ? group : { ...group, theme: current.theme };
  }
  if (current?.theme === group.theme && requestRevision !== undefined) return group;

  themes.set(group.id, {
    theme: group.theme,
    revision: requestRevision === undefined ? ++revision : current?.revision ?? 0,
  });
  if (current?.theme !== group.theme) {
    for (const listener of listeners) listener();
  }
  return group;
}

export function subscribeToGroupThemes(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
