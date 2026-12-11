import { StyleSheet, Switch } from 'react-native';

import { colors } from '@/theme/tokens';

type Props = { label: string; value: boolean; onChange: (value: boolean) => void };

export function Toggle({ label, value, onChange }: Props) {
  return (
    <Switch
      accessibilityLabel={label}
      style={styles.toggle}
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.teal, false: colors.slate400 }}
      ios_backgroundColor={colors.slate400}
    />
  );
}

// A switch pins itself to the top of its row unless told otherwise.
const styles = StyleSheet.create({ toggle: { alignSelf: 'center' } });
