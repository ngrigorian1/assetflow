import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { InvoiceAlerts } from '@/components/invoice/InvoiceAlerts';
import { OpenReports, useOpenReports } from '@/components/report/OpenReports';
import { QueryState } from '@/components/QueryState';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { listDoneRepairs } from '@/data/repairs';
import { shortDate } from '@/logic/dates';
import { formatMoney } from '@/logic/money';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, radius, space, target, type } from '@/theme/tokens';

type Show = 'open' | 'done';

export default function Repairs() {
  const router = useRouter();
  const profile = useProfile();
  const { title } = useLocationScope();
  const [show, setShow] = useState<Show>('open');
  const count = useOpenReports().data?.length;
  const tabs: { key: Show; label: string }[] = [
    { key: 'open', label: count ? `Open · ${count}` : 'Open' },
    { key: 'done', label: 'Done' },
  ];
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
      <InvoiceAlerts />
      <View accessibilityRole="tablist" style={styles.switch}>
        {tabs.map((tab) => (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: show === tab.key }}
            onPress={() => setShow(tab.key)}
            style={[styles.option, show === tab.key ? styles.optionOn : null]}
          >
            <Text style={[styles.optionText, show === tab.key ? styles.optionTextOn : null]}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {show === 'open' ? <OpenReports /> : <Done />}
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
  switch: {
    flexDirection: 'row',
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.row,
    backgroundColor: colors.slate200,
  },
  option: {
    flex: 1,
    minHeight: target.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.chip,
  },
  optionOn: { backgroundColor: colors.white },
  optionText: { ...type.body, color: colors.slate600 },
  optionTextOn: { ...type.button, color: colors.ink },
  past: { minHeight: target.min, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pastText: { ...type.button, color: colors.tealDark },
  amount: { ...type.small, color: colors.ink },
  empty: { ...type.body, color: colors.slate600 },
});
