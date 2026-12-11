import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, space, target, type } from '@/theme/tokens';

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
};

export function Header({ title, subtitle, onBack, right }: Props) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.back}
        >
          <ArrowLeft size={24} color={colors.ink} />
        </Pressable>
      ) : null}
      <View style={styles.titles}>
        <Text accessibilityRole="header" style={onBack ? styles.title : styles.display}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  back: {
    width: target.min,
    height: target.min,
    marginLeft: -space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: { flex: 1 },
  display: { ...type.display, color: colors.ink },
  title: { ...type.title, color: colors.ink },
  subtitle: { ...type.small, color: colors.slate500 },
});
