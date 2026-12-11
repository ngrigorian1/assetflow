import { Calendar, House, Package, Wrench } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space, type } from '@/theme/tokens';

const TABS = [
  { key: 'home', label: 'Home', Icon: House },
  { key: 'equipment', label: 'Equipment', Icon: Package },
  { key: 'repairs', label: 'Repairs', Icon: Wrench },
  { key: 'schedule', label: 'Schedule', Icon: Calendar },
] as const;

export type TabKey = (typeof TABS)[number]['key'];

type Props = {
  active: TabKey;
  onSelect: (tab: TabKey) => void;
};

/** Bottom tab bar. */
export function TabBar({ active, onSelect }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: bottom }]} accessibilityRole="tablist">
      {TABS.map(({ key, label, Icon }) => {
        const selected = key === active;
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={styles.tab}
          >
            <View style={[styles.indicator, selected ? styles.indicatorOn : null]} />
            <Icon size={22} color={selected ? colors.tealDark : colors.slate500} />
            <Text style={[styles.label, selected ? styles.labelOn : null]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    minHeight: 64,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.slate200,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: space.xs },
  indicator: { width: 32, height: 3, borderRadius: 2, marginBottom: space.xs },
  indicatorOn: { backgroundColor: colors.teal },
  label: { ...type.small, color: colors.slate500 },
  labelOn: { color: colors.tealDark },
});
