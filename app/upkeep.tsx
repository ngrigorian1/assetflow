// "Upkeep" (`Upkeep_All`): the next 12 months, month by month.
import { useRouter } from 'expo-router';
import { Fragment } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { ScheduleRows } from '@/components/schedule/ScheduleRows';
import { useSchedule } from '@/components/schedule/useSchedule';
import { Screen } from '@/components/Screen';
import { groupByMonth } from '@/logic/upkeep';
import { useLocationScope } from '@/state/LocationScope';
import { colors, type } from '@/theme/tokens';

export default function Upkeep() {
  const router = useRouter();
  const { scope, title } = useLocationScope();
  const schedule = useSchedule();

  return (
    <Screen
      header={
        <Header
          title="Upkeep"
          subtitle={scope ? title : 'Next 12 months'}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/schedule'))}
        />
      }
    >
      <QueryState query={schedule.query}>
        {() =>
          groupByMonth(schedule.items).map((month) => (
            <Fragment key={month.title}>
              <Text accessibilityRole="header" style={styles.month}>
                {month.title}
              </Text>
              <ScheduleRows items={month.items} schedule={schedule} />
            </Fragment>
          ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({ month: { ...type.subtitle, color: colors.ink } });
