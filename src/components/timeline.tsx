import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

export function Timeline() {
    return (
        <View style={styles.timeLine}/>
    )
}

const styles = StyleSheet.create({
  timeLine: {
    backgroundColor: Colors.mintyMemories.timeLine,
    width: 10,
    borderRadius: 50,
    marginLeft: 60,
    marginRight: 10
  }
});
