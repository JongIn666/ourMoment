import { useTheme } from '@/hooks/use-theme';
import { StyleSheet, View, type ViewProps } from 'react-native';

export function WhiteBox({style, ...rest}: ViewProps) {
    const Colors = useTheme();

    return (
        <View 
            style={[
                styles.whiteBox,
                {backgroundColor: Colors.box.background, borderColor: Colors.box.border},
                style]}
            {...rest}   
        />
    )
}

const styles = StyleSheet.create({
    whiteBox: {
        borderWidth: 2,
        alignSelf: 'stretch'
    }
})