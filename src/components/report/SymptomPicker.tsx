import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Symptom } from '@/integrations/types';
import { SYMPTOM_CHIPS } from '@/logic/report';
import { colors, radius, space, target, type } from '@/theme/tokens';

type Props = { value: Symptom; onChange: (symptom: Symptom) => void };

/** One chip is always chosen. The tick means it does not rely on colour. */
export function SymptomPicker({ value, onChange }: Props) {
  return (
    <View style={styles.chips}>
      {SYMPTOM_CHIPS.map((label, index) => {
        const on = index === value;
        return (
          <Pressable
            key={label}
            onPress={() => onChange(index as Symptom)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on ? styles.chipOn : null]}
          >
            {on ? <Check size={16} color={colors.slate50} /> : null}
            <Text style={[styles.text, on ? styles.textOn : null]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: target.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.slate400,
    backgroundColor: colors.white,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { ...type.body, color: colors.ink },
  textOn: { color: colors.slate50 },
});
