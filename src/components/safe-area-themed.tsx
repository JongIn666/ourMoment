import { Colors } from '@/constants/theme';
import { Keyboard, Platform, StyleSheet, ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type ThemedProps = ViewProps;

export function SafeAreaViewThemed({ style, ...rest }: ThemedProps) {
    return (
        <SafeAreaView
            style={[styles.container, style]}
            onStartShouldSetResponder={() => {
                Keyboard.dismiss();
                return false;
            }}
            {...rest}
        />
    )
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: Colors.mintyMemories.background,
        fontFamily: Platform.select({
            android: 'NotoSans_400Regular',
            ios: 'NotoSans-Regular'
        }),
        flex: 1,
        alignItems: 'center',
        padding: 14
    }
});
