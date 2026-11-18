import { useTheme } from '@/hooks/use-theme';
import { Keyboard, Platform, StyleSheet, ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type ThemedProps = ViewProps;

export function SafeAreaViewThemed({ style, ...rest }: ThemedProps) {
    const Colors = useTheme();
    return (
        <SafeAreaView
            style={[[styles.container, { backgroundColor: Colors.background }], style]}
            onStartShouldSetResponder={() => {
                Keyboard.dismiss();
                return false;
            }}
            {...rest}
        />
    )
}

const styles = StyleSheet.create({
    container: {fontFamily: Platform.select({
            android: 'NotoSans_400Regular',
            ios: 'NotoSans-Regular'
        }),
        flex: 1,
        alignItems: 'center',
        padding: 14
    }
});
