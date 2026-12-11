import { useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { OpenReports } from '@/components/report/OpenReports';
import { Screen } from '@/components/Screen';
import { useLocationScope } from '@/state/LocationScope';
import { colors, type } from '@/theme/tokens';

/** Open reports only for now. The rest of the tab arrives with M7 to M9. */
export default function Repairs() {
  const router = useRouter();
  const { title } = useLocationScope();
  return (
    <Screen
      inTabs
      header={<Header title="Repairs" subtitle={title} />}
      footer={<Button label="Report a problem" onPress={() => router.push('/report-problem')} />}
    >
      <Text accessibilityRole="header" style={styles.heading}>
        Open
      </Text>
      <OpenReports place="repairs" />
    </Screen>
  );
}

const styles = StyleSheet.create({ heading: { ...type.subtitle, color: colors.ink } });
