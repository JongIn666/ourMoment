import { Colors } from '@/constants/theme';
import { useState } from 'react';

export function useTheme() { 
    const [theme, setTheme] = useState<keyof typeof Colors>('rainbowOfTheSky');
    return Colors[theme];
}