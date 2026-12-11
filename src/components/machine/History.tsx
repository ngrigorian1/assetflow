import { StyleSheet, Text, View } from 'react-native';

import { estimateTag, partsTag, repairLine, type Repair } from '@/logic/equipment';
import { formatMoney } from '@/logic/money';
import { today } from '@/logic/today';
import { colors, radius, space, type } from '@/theme/tokens';

/** Service history, newest first, joined by a line like a timeline. */
export function History({ repairs }: { repairs: Repair[] }) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.heading}>
        Service history
      </Text>
      {repairs.map((repair, index) => {
        const tags = [estimateTag(repair), partsTag(repair, today())].filter(Boolean);
        return (
          <View key={repair.id} style={styles.entry}>
            <View style={styles.rail}>
              <View style={styles.dot} />
              {index < repairs.length - 1 ? <View style={styles.line} /> : null}
            </View>
            <View style={styles.text}>
              <View style={styles.top}>
                <Text style={styles.issue}>{repair.issue}</Text>
                <Text style={styles.amount}>{formatMoney(repair.totalCents)}</Text>
              </View>
              <Text style={styles.sub}>{repairLine(repair)}</Text>
              {tags.map((tag) => (
                <Text key={tag} style={styles.tag}>
                  {tag}
                </Text>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.body, color: colors.ink, marginBottom: space.md },
  entry: { flexDirection: 'row', gap: space.md },
  rail: { alignItems: 'center', width: 12, paddingTop: space.xs },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.ink },
  line: { flex: 1, width: 2, backgroundColor: colors.teal, marginTop: space.xs },
  text: { flex: 1, paddingBottom: space.lg, gap: space.xs },
  top: { flexDirection: 'row', gap: space.md },
  issue: { ...type.body, color: colors.ink, flex: 1 },
  amount: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  tag: {
    ...type.small,
    color: colors.amber800,
    backgroundColor: colors.amber100,
    alignSelf: 'flex-start',
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.control,
    overflow: 'hidden',
  },
});
