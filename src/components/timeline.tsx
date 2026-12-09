import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function Timeline() {
    const Colors = useTheme();
    return (
        <View style={[styles.timeLine, { backgroundColor: Colors.timeLine }]}/>
    )
}

const styles = StyleSheet.create({
  timeLine: {width: 10,
    borderRadius: 50,
    marginLeft: 60,
    marginRight: 10
  }
});
