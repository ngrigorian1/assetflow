import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { READ_STAGES, type ReadProgress } from '@/integrations/types';
import { barGlide, readingTitle } from '@/logic/capture';
import { colors, space, type } from '@/theme/tokens';

/** Full screen while the photos are read: a bar that fills, and the three stages. */
export function Reading({ count, progress }: { count: number; progress: ReadProgress }) {
  const current = READ_STAGES.indexOf(progress.stage);
  const [filled] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const { to, ms } = barGlide(progress.percent);
    const glide = Animated.timing(filled, {
      toValue: to,
      duration: ms,
      easing: Easing.linear,
      // Width cannot be animated by the native driver.
      useNativeDriver: false,
    });
    glide.start();
    return () => glide.stop();
  }, [filled, progress.percent]);

  const width = filled.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });
  return (
    <SafeAreaView style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        {readingTitle(count)}
      </Text>
      <View
        style={styles.track}
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: progress.percent }}
      >
        <Animated.View style={[styles.fill, { width }]} />
      </View>
      {READ_STAGES.map((stage, index) => {
        const done = index < current || progress.percent === 100;
        return (
          <View key={stage} style={styles.stage}>
            <View style={[styles.dot, done ? styles.done : null]}>
              {done ? <Check size={14} color={colors.ink} /> : null}
            </View>
            <Text style={[styles.text, index <= current ? null : styles.waiting]}>{stage}</Text>
          </View>
        );
      })}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.slate50,
    justifyContent: 'center',
    padding: space.xl,
    gap: space.lg,
  },
  title: { ...type.title, color: colors.ink },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.slate200, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6, backgroundColor: colors.teal },
  stage: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  done: { backgroundColor: colors.teal },
  text: { ...type.body, color: colors.ink },
  waiting: { color: colors.slate500 },
});
