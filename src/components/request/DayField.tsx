import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Card } from '@/components/Card';
import { Row } from '@/components/Row';
import { dayLabel } from '@/logic/email';
import { addDays, today } from '@/logic/today';
import { colors, space, type } from '@/theme/tokens';

const DAYS_AHEAD = 60;

type Props = { value: string; onChange: (day: string) => void };

/** The "Day" field: today or any of the next two months. */
export function DayField({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) =>
    addDays(today(), i).toISOString().slice(0, 10),
  );
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Day</Text>
      <Card>
        <Row title={dayLabel(value)} onPress={() => setOpen(true)} />
      </Card>
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <ScrollView style={styles.list}>
          {days.map((day, index) => (
            <Row
              key={day}
              title={dayLabel(day)}
              divided={index > 0}
              onPress={() => {
                onChange(day);
                setOpen(false);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
  label: { ...type.small, color: colors.ink },
  list: { maxHeight: 420 },
});
