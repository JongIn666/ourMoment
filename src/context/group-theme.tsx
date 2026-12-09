import { createContext, useContext, type PropsWithChildren } from 'react';

import { isGroupThemeName, type GroupThemeName } from '@/constants/theme';

const GroupThemeContext = createContext<GroupThemeName>('mintyMemories');

export function GroupThemeProvider({
  theme,
  children,
}: PropsWithChildren<{ theme?: string }>) {
  const selectedTheme = isGroupThemeName(theme)
    ? theme
    : 'mintyMemories';

  return (
    <GroupThemeContext.Provider value={selectedTheme}>
      {children}
    </GroupThemeContext.Provider>
  );
}

export function useGroupTheme() {
  return useContext(GroupThemeContext);
}
