// The amber reminder for a professional job due within 3 days (SPEC 7.3). Admins only.
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { cardKicker, type Occurrence } from '@/logic/upkeep';
import { colors, radius, space, type } from '@/theme/tokens';

import type { ScheduleState } from './useSchedule';

export function TechnicianCard({
  occurrence,
  schedule,
}: {
  occurrence: Occurrence;
  schedule: ScheduleState;
}) {
  const { title, equipmentName, locationName } = occurrence.task;
  const where = schedule.showLocation ? `${equipmentName} · ${locationName}` : equipmentName;
  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>{cardKicker(occurrence, schedule.now)}</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.line}>{`${where}. This is a job for a professional.`}</Text>
      <View style={styles.buttons}>
        <Button label="Find a technician" onPress={() => schedule.findTechnician(occurrence)} />
        <Button
          label="Skip this time"
          variant="secondary"
          onPress={() => schedule.skip(occurrence)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.amber50,
    borderColor: colors.amber500,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.xs,
  },
  kicker: { ...type.small, color: colors.amber800 },
  title: { ...type.subtitle, color: colors.amber900 },
  line: { ...type.body, color: colors.amber800 },
  buttons: { gap: space.sm, marginTop: space.sm },
});
