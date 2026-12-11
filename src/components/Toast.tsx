import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, space, target, type } from '@/theme/tokens';

type Props = {
  title: string;
  sub?: string;
  onPress?: () => void;
  onUndo?: () => void;
};

export function Toast({ title, sub, onPress, onUndo }: Props) {
  return (
    <View style={styles.toast} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <Pressable style={styles.text} onPress={onPress} disabled={!onPress}>
        <Text style={styles.title}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
      </Pressable>
      {onUndo ? (
        <Pressable onPress={onUndo} accessibilityRole="button" style={styles.undo}>
          <Text style={styles.title}>Undo</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.ink,
    borderRadius: radius.row,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  text: { flex: 1 },
  title: { ...type.body, color: colors.white },
  sub: { ...type.small, color: colors.slate300 },
  undo: { minHeight: target.min, minWidth: target.min, justifyContent: 'center' },
});
