import { useTheme } from '@/hooks/use-theme';
import { StyleSheet, View, ViewProps } from 'react-native';

export type ThemedProps = ViewProps;

export function ModalView({ style, ...rest }: ThemedProps) {
    const Colors = useTheme();
    return (
        <View
            style={[[styles.container, { backgroundColor: Colors.modalBG }], style]}
            {...rest}
        />
    )
}

const styles = StyleSheet.create({
    container: {flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 10
    }
});
