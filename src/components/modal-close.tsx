import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Pressable, PressableProps, StyleSheet } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type ModalCloseProps = PressableProps & {
  closeFunction: () => void,
};

export function ModalClose({ closeFunction, ...rest }: ModalCloseProps) {
    const Colors = useTheme();
    return (
            <Pressable
            style={[styles.closeButton, { backgroundColor: Colors.button.primary.color }]}
            onPress={closeFunction}
            accessibilityRole="button"
            hitSlop={10}
            {...rest}
        >
            <FontAwesomeIcon icon={faXmark} color={Colors.icon.white} size={24} />
        </Pressable>
    )
}

const styles = StyleSheet.create({
  closeButton: {
    position: 'absolute',
    top: 44,
    right: 14,
    zIndex: 10,
    elevation: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  }
})
