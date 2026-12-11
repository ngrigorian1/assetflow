import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, target, type } from '@/theme/tokens';

type Props = {
  title: string;
  lines: (string | null)[];
  checked: boolean;
  onToggle: () => void;
  divided?: boolean;
};

/** A company that can be ticked. */
export function CheckRow({ title, lines, checked, onToggle, divided }: Props) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={[styles.row, divided ? styles.divided : null]}
    >
      <View style={[styles.box, checked ? styles.ticked : null]}>
        {checked ? <Check size={18} color={colors.ink} strokeWidth={3} /> : null}
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {lines.filter(Boolean).map((line) => (
          <Text key={line} style={styles.sub}>
            {line}
          </Text>
        ))}
      </View>
    </Pressable>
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
  box: {
    width: 24,
    height: 24,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.slate400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticked: { backgroundColor: colors.teal, borderColor: colors.teal },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
});
