import { Check } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { colors, space, target, type } from '@/theme/tokens';

export type Stage = { label: string; sub: string };

/** Steps that finish one after another. `current` is the one in progress. */
export function StagedList({ stages, current }: { stages: Stage[]; current: number }) {
  return (
    <Card>
      {stages.map((stage, index) => (
        <View key={stage.label} style={[styles.row, index > 0 ? styles.divided : null]}>
          <View style={styles.mark}>
            {index < current ? <Check size={20} color={colors.tealDark} strokeWidth={3} /> : null}
            {index === current ? <ActivityIndicator color={colors.tealDark} /> : null}
            {index > current ? <View style={styles.waiting} /> : null}
          </View>
          <View style={styles.text}>
            <Text style={styles.label}>{stage.label}</Text>
            <Text style={styles.sub}>{stage.sub}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  mark: { width: 24, alignItems: 'center' },
  waiting: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.slate300 },
  text: { flex: 1 },
  label: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
});
