import { getGroupThemeColors } from '@/constants/theme';
import { useGroupTheme } from '@/context/group-theme';

export function useTheme() {
    return getGroupThemeColors(useGroupTheme());
}
