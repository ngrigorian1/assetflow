// "Request service" (`Request_Service`). For now it shows what we send; M7 adds
// when it is needed, who to ask, and the email.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { getPersonName, getReport } from '@/data/reports';
import { getAssetFlowEmail } from '@/data/team';
import { doneCount, machineSpec, pastRepairs, stepsLabel, symptomText } from '@/logic/report';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, space, type } from '@/theme/tokens';

export default function RequestService() {
  const router = useRouter();
  const toast = useToast();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['requestService', profile.id, id],
    queryFn: async () => {
      const report = await getReport(id);
      if (!report) return null;
      const [other, email] = await Promise.all([
        report.reportedBy === profile.id ? null : getPersonName(report.reportedBy),
        getAssetFlowEmail(profile.orgId),
      ]);
      return { report, other, email };
    },
  });
  const report = query.data?.report;
  const symptom = report ? symptomText(report.symptom, report.detail) : '';

  function back() {
    // Someone else's report was taken over: they already did the steps, so go Home.
    if (report && report.reportedBy !== profile.id) router.dismissTo('/');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // Only admins ask companies. The database refuses a logger anyway.
  if (profile.role !== 'admin') return null;

  return (
    <Screen
      header={
        <Header
          title="Request service"
          subtitle={report ? `${report.machine.name} · ${symptom}` : undefined}
          onBack={back}
        />
      }
      footer={
        report ? (
          <Button
            label="Continue"
            onPress={() => toast({ title: 'Not connected yet', sub: 'Arrives in M7.' })}
          />
        ) : undefined
      }
    >
      <QueryState query={query}>
        {(data) => {
          if (!data) return null;
          const { machine, steps } = data.report;
          const completed = stepsLabel(data.other ? [data.other] : [], doneCount(steps));
          const rows = [
            ['Machine', machineSpec(machine.model, machine.serial)],
            ['Past repairs', pastRepairs(machine.repairCount)],
            [completed.label, completed.value],
            ['Symptom', symptom],
            ['Sent from', data.email],
          ];
          return (
            <>
              <Text accessibilityRole="header" style={styles.heading}>
                What we send
              </Text>
              <Card>
                {rows.map(([label, value], index) => (
                  <View key={label} style={[styles.row, index > 0 ? styles.divided : null]}>
                    <Text style={styles.label}>{label}</Text>
                    <Text style={styles.value}>{value}</Text>
                  </View>
                ))}
              </Card>
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink },
  row: { padding: space.lg, gap: space.xs },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  label: { ...type.small, color: colors.slate500 },
  value: { ...type.body, color: colors.ink },
});
