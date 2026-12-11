// Reported, Quotes, Booked, Fixed: where one repair is (SPEC 15.6).
import { StyleSheet, Text, View } from 'react-native';

import { REPAIR_STEPS } from '@/logic/offers';
import { colors, space, type } from '@/theme/tokens';

type Props = {
  stage: 1 | 2 | 3 | 4;
  /** Only the bar, for the Repairs list. */
  compact?: boolean;
};

export function RepairSteps({ stage, compact }: Props) {
  const current = stage - 1;
  const finished = (index: number) => index < current || stage === 4;
  const label = `Step ${stage} of 4: ${REPAIR_STEPS[current]}`;
  return (
    <View accessible accessibilityLabel={label} style={styles.holder}>
      <View style={styles.row}>
        {REPAIR_STEPS.map((name, index) => (
          <View
            key={name}
            style={[
              styles.segment,
              finished(index) ? styles.done : index === current ? styles.current : null,
            ]}
          />
        ))}
      </View>
      {compact ? null : (
        <>
          <View style={styles.row}>
            {REPAIR_STEPS.map((name, index) => (
              <Text key={name} style={[styles.name, index === current ? styles.nameCurrent : null]}>
                {name}
              </Text>
            ))}
          </View>
          <Text style={styles.count}>{label}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  holder: { gap: space.xs },
  row: { flexDirection: 'row', gap: space.xs },
  segment: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.slate200 },
  done: { backgroundColor: colors.tealDark },
  current: { backgroundColor: colors.amber500 },
  name: { ...type.small, flex: 1, color: colors.slate500 },
  nameCurrent: { color: colors.ink },
  count: { ...type.small, color: colors.slate600 },
});
