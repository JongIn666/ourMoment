import { useTheme } from '@/hooks/use-theme';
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
  const Colors = useTheme();
  return (
    <Pressable
      style={(state) => [
        styles.button,
        type === 'primary' ? [styles.primaryButton, { backgroundColor: Colors.button.primary.color, borderColor: Colors.button.primary.border }] : [styles.secondaryButton, { backgroundColor: Colors.button.secondary.color, borderColor: Colors.button.secondary.border }],
        rest.disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
      onPress={(event) => {
        Keyboard.dismiss();
        onPress?.(event);
      }}
    >
      <Text style={[styles.label, type === 'primary' ? [styles.primaryLabel, { color: Colors.button.primary.label }] : [styles.secondaryLabel, { color: Colors.button.secondary.label }], labelStyle]}>
        {text}
      </Text>
    </Pressable>
  );
}

export function DangerButton({ text, style, labelStyle, onPress, ...rest }: ButtonProps) {
  const Colors = useTheme();
  return (
    <Pressable
      style={(state) => [
        styles.button,
        [styles.dangerButton, { backgroundColor: Colors.button.danger.color, borderColor: Colors.button.danger.border }],
        rest.disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}
      onPress={(event) => {
        Keyboard.dismiss();
        onPress?.(event);
      }}
    >
      <Text style={[styles.label, [styles.dangerLabel, { color: Colors.button.danger.label }], labelStyle]}>{text}</Text>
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
  primaryButton: {},
  primaryLabel: {},
  secondaryButton: {},
  secondaryLabel: {},
  dangerButton: {},
  dangerLabel: {},
  disabled: {
    opacity: 0.5,
  },
});
