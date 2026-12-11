import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { InvoiceAlerts } from '@/components/invoice/InvoiceAlerts';
import { OpenReports } from '@/components/report/OpenReports';
import { QueryState } from '@/components/QueryState';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { listDoneRepairs } from '@/data/repairs';
import { shortDate } from '@/logic/dates';
import { formatMoney } from '@/logic/money';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, target, type } from '@/theme/tokens';

export default function Repairs() {
  const router = useRouter();
  const profile = useProfile();
  const { title } = useLocationScope();
  return (
    <Screen
      inTabs
      header={
        <Header
          title="Repairs"
          subtitle={title}
          right={
            profile.role === 'admin' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/past-companies')}
                style={styles.past}
              >
                <Text style={styles.pastText}>See past companies</Text>
                <ChevronRight size={18} color={colors.tealDark} />
              </Pressable>
            ) : undefined
          }
        />
      }
      footer={<Button label="Report a problem" onPress={() => router.push('/report-problem')} />}
    >
      <InvoiceAlerts place="repairs" />
      <Text accessibilityRole="header" style={styles.heading}>
        Open
      </Text>
      <OpenReports place="repairs" />
      <Text accessibilityRole="header" style={styles.heading}>
        Done
      </Text>
      <Done />
    </Screen>
  );
}

function Done() {
  const router = useRouter();
  const profile = useProfile();
  const { scope, selected } = useLocationScope();
  const query = useQuery({
    queryKey: ['doneRepairs', profile.id, scope],
    queryFn: () => listDoneRepairs(scope),
  });
  const place = selected?.name ?? (profile.role === 'logger' ? profile.locationName : null);
  return (
    <QueryState query={query}>
      {(repairs) =>
        repairs.length ? (
          <Card>
            {repairs.map((repair, index) => (
              <Row
                key={repair.id}
                title={repair.issue}
                sub={`${repair.machineName} · ${shortDate(repair.repairedOn)}`}
                right={<Text style={styles.amount}>{formatMoney(repair.totalCents)}</Text>}
                onPress={() => router.push(`/equipment/${repair.machineId}`)}
                divided={index > 0}
              />
            ))}
          </Card>
        ) : (
          <Text style={styles.empty}>
            {place ? `No finished repairs at ${place} yet.` : 'No finished repairs yet.'}
          </Text>
        )
      }
    </QueryState>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink },
  past: { minHeight: target.min, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pastText: { ...type.button, color: colors.tealDark },
  amount: { ...type.small, color: colors.ink },
  empty: { ...type.body, color: colors.slate600 },
});
