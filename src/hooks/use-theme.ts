import { Colors } from '@/constants/theme';
import { useState } from 'react';

export function useTheme() { 
    const [theme, setTheme] = useState<keyof typeof Colors>('sonicSpeed');
    return Colors[theme];
}