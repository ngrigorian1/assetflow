import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, space, target, type } from '@/theme/tokens';

type Props = {
  title: string;
  sub?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  /** Rows after the first inside a Card get a divider above them. */
  divided?: boolean;
};

export function Row({ title, sub, left, right, onPress, divided }: Props) {
  const style = [styles.row, sub ? styles.withSub : null, divided ? styles.divided : null];
  const content = (
    <>
      {left}
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </View>
      {right}
      {onPress ? <ChevronRight size={20} color={colors.slate400} /> : null}
    </>
  );

  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={style}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.row,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  withSub: { minHeight: target.rowWithSub },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
});
