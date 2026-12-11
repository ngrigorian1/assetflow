import { StyleSheet, Text, View } from 'react-native';

import { initials } from '@/logic/scope';
import { colors, type } from '@/theme/tokens';

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={styles.text}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  text: { ...type.small, color: colors.slate50 },
});
