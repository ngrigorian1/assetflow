import { StyleSheet, Text } from 'react-native';

import { colors, type } from '@/theme/tokens';

/** A problem the person can fix. Read aloud by screen readers when it appears. */
export function ErrorText({ children }: { children: string }) {
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.text}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ text: { ...type.small, color: colors.red700 } });
