import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';
import type { JoinNotification } from '@/lib/auth-api';

export function JoinNotificationBanner({ notification, onDismiss }: {
  notification: JoinNotification | null;
  onDismiss: () => void;
}) {
  const Colors = useTheme();
  const insets = useSafeAreaInsets();
  if (!notification) return null;

  return (
    <View pointerEvents="box-none" style={[styles.container, { paddingTop: insets.top + 8 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={notification.message}
        accessibilityHint="Dismiss notification"
        onPress={onDismiss}
        style={[styles.banner, { borderColor: Colors.button.primary.border, backgroundColor: Colors.box.background }]}
      >
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.message, { color: Colors.heading }]}>
          {notification.message}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  banner: {
    width: '100%',
    maxWidth: 420,
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 2,
    elevation: 4,
  },
  message: {
    fontSize: 16,
    fontWeight: '600',
  },
});
