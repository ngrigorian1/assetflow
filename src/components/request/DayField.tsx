import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Card } from '@/components/Card';
import { Row } from '@/components/Row';
import { dayLabel } from '@/logic/email';
import { addDays, today } from '@/logic/today';
import { colors, space, type } from '@/theme/tokens';

const DAYS_AHEAD = 60;
/** Old paper invoices can be a while back. */
const DAYS_BACK = 366;

type Props = {
  value: string;
  onChange: (day: string) => void;
  label?: string;
  /** Days gone by, for logging something that already happened. */
  past?: boolean;
};

/** A day from a list: today or the next two months, or today and the past year. */
export function DayField({ value, onChange, label = 'Day', past = false }: Props) {
  const [open, setOpen] = useState(false);
  const days = Array.from({ length: past ? DAYS_BACK : DAYS_AHEAD }, (_, i) =>
    addDays(today(), past ? -i : i)
      .toISOString()
      .slice(0, 10),
  );
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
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
