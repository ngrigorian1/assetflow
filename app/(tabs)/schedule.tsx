import { StyleSheet, Text } from 'react-native';

import { Header } from '@/components/Header';
import { ScopedList } from '@/components/ScopedList';
import { Screen } from '@/components/Screen';
import { listUpkeep } from '@/data/lists';
import { useLocationScope } from '@/state/LocationScope';
import { colors, type } from '@/theme/tokens';

/** Upkeep jobs in date order for now. Dates, Mark done and the rest arrive in M10. */
export default function Schedule() {
  const { title } = useLocationScope();
  return (
    <Screen inTabs header={<Header title="Schedule" subtitle={title} />}>
      <Text accessibilityRole="header" style={styles.heading}>
        Coming up
      </Text>
      <ScopedList
        name="upkeep"
        load={listUpkeep}
        empty={(location) =>
          `Nothing scheduled${location ? ` at ${location}` : ''}. Add equipment and we read its manual for the upkeep schedule.`
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ heading: { ...type.subtitle, color: colors.ink } });
