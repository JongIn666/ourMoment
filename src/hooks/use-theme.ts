import { Colors } from '@/constants/theme';
import { useState } from 'react';

export function useTheme() { 
    const [theme, setTheme] = useState('testPalette');
    return Colors[theme];
}