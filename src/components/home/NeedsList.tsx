// "Needs you" on Home: one card each, all the same shape, most urgent first.
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  Calendar,
  CircleAlert,
  FileText,
  Receipt,
  Star,
  Wrench,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Attention } from '@/logic/attention';
import { colors, lift, radius, space, target, type } from '@/theme/tokens';

const teal = { background: colors.mint100, color: colors.tealDark };
const amber = { background: colors.amber100, color: colors.amber700 };
const red = { background: colors.slate100, color: colors.red700 };

const LOOKS = {
  invoice: { Icon: Receipt, ...amber },
  repair: { Icon: Wrench, ...teal },
  late: { Icon: CircleAlert, ...red },
  technician: { Icon: Calendar, ...amber },
  review: { Icon: Star, ...amber },
  brief: { Icon: FileText, ...teal },
};

export function NeedsList({ rows }: { rows: Attention[] }) {
  const router = useRouter();
  return (
    <View style={styles.list}>
      {rows.map((row) => {
        const { Icon, background, color } = LOOKS[row.kind];
        return (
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
            style={styles.card}
          >
            <View style={[styles.tile, { backgroundColor: background }]}>
              <Icon size={22} color={color} />
            </View>
            <View style={styles.text}>
              <Text style={styles.title}>{row.title}</Text>
              <Text style={styles.sub}>
                {row.sub}
                {row.status ? (
                  <>
                    {' · '}
                    <Text style={{ color: row.kind === 'late' ? colors.red700 : colors.amber700 }}>
                      {row.status}
                    </Text>
                  </>
                ) : null}
              </Text>
            </View>
            <ArrowRight size={20} color={color} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    padding: space.md,
    backgroundColor: colors.white,
    borderColor: colors.slate100,
    borderWidth: 1,
    borderRadius: radius.card,
    ...lift,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
});
