import { useRouter } from 'expo-router';
import { Check, Plus } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useLocationScope } from '@/state/LocationScope';
import { colors, radius, space, target, type } from '@/theme/tokens';

import { BottomSheet } from './BottomSheet';

type Props = { visible: boolean; onClose: () => void };

export function LocationSwitcher({ visible, onClose }: Props) {
  const router = useRouter();
  const { locations, selected, select } = useLocationScope();
  const options = [
    { id: 'all', name: 'All locations', sub: 'Every location together' },
    ...locations.map((l) => ({ id: l.id, name: l.name, sub: l.address })),
  ];

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text accessibilityRole="header" style={styles.heading}>
        Switch location
      </Text>
      <ScrollView style={styles.list}>
        {options.map((option) => {
          const checked = option.id === (selected?.id ?? 'all');
          return (
            <Pressable
              key={option.id}
              onPress={() => {
                select(option.id);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: checked }}
              style={[styles.option, checked ? styles.checked : null]}
            >
              <View style={styles.text}>
                <Text style={styles.name}>{option.name}</Text>
                <Text style={styles.sub}>{option.sub}</Text>
              </View>
              {checked ? <Check size={22} color={colors.tealDark} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable
        onPress={() => {
          onClose();
          router.push('/add-location');
        }}
        accessibilityRole="button"
        style={styles.add}
      >
        <Plus size={22} color={colors.tealDark} />
        <Text style={styles.addText}>Add a location</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink, paddingVertical: space.sm },
  list: { maxHeight: 400 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.chip,
  },
  checked: { backgroundColor: colors.mint50 },
  text: { flex: 1 },
  name: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.row,
    paddingHorizontal: space.md,
  },
  addText: { ...type.button, color: colors.tealDark },
});
