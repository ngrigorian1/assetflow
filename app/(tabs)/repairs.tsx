import { StyleSheet, Text } from 'react-native';

import { Header } from '@/components/Header';
import { ScopedList } from '@/components/ScopedList';
import { Screen } from '@/components/Screen';
import { listOpenRepairs } from '@/data/lists';
import { useLocationScope } from '@/state/LocationScope';
import { colors, type } from '@/theme/tokens';

/** Open reports only for now. The full tab arrives with M6 to M9. */
export default function Repairs() {
  const { title } = useLocationScope();
  return (
    <Screen inTabs header={<Header title="Repairs" subtitle={title} />}>
      <Text accessibilityRole="header" style={styles.heading}>
        Open
      </Text>
      <ScopedList
        name="repairs"
        load={listOpenRepairs}
        empty={(location) =>
          location ? `No repairs in progress at ${location}.` : 'No repairs in progress.'
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ heading: { ...type.subtitle, color: colors.ink } });
