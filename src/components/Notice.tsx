import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, target, type } from '@/theme/tokens';

type Props = {
  title: string;
  sub: string;
  onPress: () => void;
  /** Amber is for money that needs looking at. */
  amber?: boolean;
};

/** A card on Home or Repairs saying something needs a look. */
export function Notice({ title, sub, onPress, amber = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.card, amber ? styles.amber : null]}
    >
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={[styles.sub, amber ? styles.amberSub : null]}>{sub}</Text>
      </View>
      <ChevronRight size={20} color={colors.slate500} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    padding: space.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
  },
  amber: { backgroundColor: colors.amber100, borderColor: colors.amber500 },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate600 },
  amberSub: { color: colors.amber800 },
});
