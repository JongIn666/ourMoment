import { useTheme } from '@/hooks/use-theme';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

export function TextInputThemed({style, ...rest }: TextInputProps) {
    const Colors = useTheme();
    return (
        <TextInput
            style={[ [styles.input, { borderColor: Colors.interface.border }] , style]}
            placeholderTextColor={Colors.interface.text}
            { ...rest }
        />
    )
}

const styles = StyleSheet.create({
    input: {borderWidth: 1,
        padding: 14,
        fontSize: 22,
        alignSelf: 'stretch'
    }
});