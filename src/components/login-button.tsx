import { Colors } from '@/constants/theme';
import {
    Keyboard,
    Pressable,
    StyleSheet,
    Text,
    type PressableProps,
    type StyleProp,
    type TextStyle,
} from 'react-native';

export type ButtonProps = PressableProps & {
  text: string;
  type?: 'primary' | 'secondary';
  labelStyle?: StyleProp<TextStyle>;
};

export type LoginButtonProps = ButtonProps;

export function LoginButton({ text, type, style, labelStyle, onPress, ...rest }: LoginButtonProps) {
  return (
    <Pressable
      style={(state) => [
        styles.button,
        type === 'primary' ? styles.primaryButton : styles.secondaryButton,
        rest.disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
      onPress={(event) => {
        Keyboard.dismiss();
        onPress?.(event);
      }}
    >
      <Text style={[styles.label, type === 'primary' ? styles.primaryLabel : styles.secondaryLabel, labelStyle]}>
        {text}
      </Text>
    </Pressable>
  );
}

export function DangerButton({ text, style, labelStyle, onPress, ...rest }: ButtonProps) {
  return (
    <Pressable
      style={(state) => [
        styles.button,
        styles.dangerButton,
        rest.disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
      onPress={(event) => {
        Keyboard.dismiss();
        onPress?.(event);
      }}
    >
      <Text style={[styles.label, styles.dangerLabel, labelStyle]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 2,
    width: 248,
    height: 68,
  },
  label: {
    textAlign: 'center',
    margin: 'auto',
    fontSize: 28,
  },
  primaryButton: {
    backgroundColor: Colors.mintyMemories.button.primary.color,
    borderColor: Colors.mintyMemories.button.primary.border,
  },
  primaryLabel: {
    color: Colors.mintyMemories.button.primary.label,
  },
  secondaryButton: {
    backgroundColor: Colors.mintyMemories.button.secondary.color,
    borderColor: Colors.mintyMemories.button.secondary.border,
  },
  secondaryLabel: {
    color: Colors.mintyMemories.button.secondary.label,
  },
  dangerButton: {
    backgroundColor: Colors.mintyMemories.button.danger.color,
    borderColor: Colors.mintyMemories.button.danger.border,
  },
  dangerLabel: {
    color: Colors.mintyMemories.button.danger.label,
  },
  disabled: {
    opacity: 0.5,
  },
});
