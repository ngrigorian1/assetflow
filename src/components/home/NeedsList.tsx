// The one list on Home: everything that needs you, in the same kind of row.
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import type { Attention } from '@/logic/attention';
import { colors, space, target, type } from '@/theme/tokens';

export function NeedsList({ rows }: { rows: Attention[] }) {
  const router = useRouter();
  return (
    <Card>
      {rows.map((row, index) => (
        <Pressable
          key={row.key}
          accessibilityRole="button"
          accessibilityLabel={[row.title, row.sub, row.status].filter(Boolean).join(', ')}
          onPress={() =>
            router.push(
              row.to.params
                ? { pathname: row.to.pathname as '/request-service/[id]', params: row.to.params }
                : (row.to.pathname as '/'),
            )
          }
          style={[styles.row, index > 0 ? styles.divided : null]}
        >
          <View style={styles.text}>
            <Text style={styles.title}>{row.title}</Text>
            <Text style={[styles.sub, row.tone === 'money' ? styles.money : null]}>{row.sub}</Text>
          </View>
          {row.status ? (
            <Text style={[styles.sub, row.tone === 'late' ? styles.late : styles.soon]}>
              {row.status}
            </Text>
          ) : null}
          <ChevronRight size={20} color={colors.slate400} />
        </Pressable>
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
    paddingVertical: space.md,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  money: { color: colors.amber800 },
  late: { color: colors.red700 },
  soon: { color: colors.amber700 },
});
