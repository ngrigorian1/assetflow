// Warranty and coverage: read once when a document is added, never on demand.
import { Check, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { coverageRow, type Coverage } from '@/logic/equipment';
import { today } from '@/logic/today';
import { colors, space, target, type } from '@/theme/tokens';

type Props = {
  coverage: Coverage[];
  /** The admin's "Ask Arctic about the fan motor" link, when there is something to ask. */
  ask?: { label: string; onPress: () => void; busy: boolean };
};

export function CoverageCard({ coverage, ask }: Props) {
  return (
    <Card>
      <View style={styles.body}>
        <Text accessibilityRole="header" style={styles.heading}>
          Warranty and coverage
        </Text>
        <Text style={styles.sub}>Read from your receipt and invoices when they were added.</Text>
        {coverage.map((item) => {
          const row = coverageRow(item, today());
          const Icon = row.covered ? Check : X;
          return (
            <View key={item.id} style={styles.item}>
              <View
                style={[styles.mark, row.covered ? styles.yes : styles.no]}
                accessible
                accessibilityLabel={row.covered ? 'Covered' : 'Not covered'}
              >
                <Icon size={16} color={row.covered ? colors.ink : colors.slate600} />
              </View>
              <View style={styles.text}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.sub}>{row.sub}</Text>
              </View>
            </View>
          );
        })}
        {ask ? (
          <Pressable
            onPress={ask.onPress}
            disabled={ask.busy}
            accessibilityRole="button"
            style={styles.ask}
          >
            <Text style={styles.askText}>{ask.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.lg, gap: space.md },
  heading: { ...type.body, color: colors.ink },
  item: { flexDirection: 'row', gap: space.md },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yes: { backgroundColor: colors.teal },
  no: { backgroundColor: colors.slate200 },
  text: { flex: 1 },
  title: { ...type.small, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  ask: {
    minHeight: target.min,
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.slate200,
  },
  askText: { ...type.body, color: colors.tealDark },
});
