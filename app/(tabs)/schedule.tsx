// "Schedule" (`Maintenance`): the technician reminder, then the next three jobs.
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { ScheduleRows } from '@/components/schedule/ScheduleRows';
import { TechnicianCard } from '@/components/schedule/TechnicianCard';
import { useSchedule } from '@/components/schedule/useSchedule';
import { Screen } from '@/components/Screen';
import { technicianCard } from '@/logic/upkeep';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, target, type } from '@/theme/tokens';

const SHOWN = 3;

export default function Schedule() {
  const router = useRouter();
  const { title, selected } = useLocationScope();
  const schedule = useSchedule();
  const card = schedule.isAdmin ? technicianCard(schedule.upkeep, schedule.now) : null;

  return (
    <Screen inTabs header={<Header title="Schedule" subtitle={title} />}>
      <QueryState query={schedule.query}>
        {() => (
          <>
            {card ? <TechnicianCard occurrence={card} schedule={schedule} /> : null}
            <View style={styles.headingRow}>
              <Text accessibilityRole="header" style={styles.heading}>
                Coming up
              </Text>
              {schedule.items.length > SHOWN ? (
                <Pressable
                  onPress={() => router.push('/upkeep')}
                  accessibilityRole="link"
                  style={styles.link}
                >
                  <Text style={styles.linkText}>See all</Text>
                </Pressable>
              ) : null}
            </View>
            {schedule.items.length ? (
              <ScheduleRows items={schedule.items.slice(0, SHOWN)} schedule={schedule} />
            ) : (
              <Text style={styles.empty}>
                {`Nothing scheduled${selected ? ` at ${selected.name}` : ''}. Add equipment and we read its manual for the upkeep schedule.`}
              </Text>
            )}
          </>
        )}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heading: { ...type.subtitle, color: colors.ink, flex: 1 },
  link: { minHeight: target.min, minWidth: target.min, justifyContent: 'center' },
  linkText: { ...type.small, color: colors.tealDark },
  empty: { ...type.body, color: colors.slate600 },
});
