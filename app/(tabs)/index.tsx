import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { InvoiceAlerts } from '@/components/invoice/InvoiceAlerts';
import { LocationHeader } from '@/components/LocationHeader';
import { OpenReports } from '@/components/report/OpenReports';
import { Screen } from '@/components/Screen';
import { canUseDevTools } from '@/logic/devTools';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, type } from '@/theme/tokens';

/** Home: report a problem, and what is open. The "needs you" list arrives in M11. */
export default function Home() {
  const router = useRouter();
  const profile = useProfile();
  const report = <Button label="Report a problem" onPress={() => router.push('/report-problem')} />;

  return (
    <Screen
      inTabs
      header={<LocationHeader />}
      footer={
        canUseDevTools(process.env.EXPO_PUBLIC_DEMO, profile.role) ? (
          <Button label="Dev tools" variant="secondary" onPress={() => router.push('/dev-tools')} />
        ) : undefined
      }
    >
      {profile.role === 'logger' ? (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            Something not working?
          </Text>
          <Text style={styles.line}>
            {
              "Tell us in a few taps. We'll walk you through safe things to try and let your manager know."
            }
          </Text>
          {report}
        </View>
      ) : null}
      <OpenReports place="home" />
      <InvoiceAlerts place="home" />
      {profile.role === 'admin' ? report : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.mint50,
    borderColor: colors.mint200,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.md,
  },
  title: { ...type.title, color: colors.ink },
  line: { ...type.body, color: colors.slate600 },
});
