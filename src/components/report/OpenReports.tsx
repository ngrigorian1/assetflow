// Open problem reports on the Repairs tab, with a line that says how far along each one is
// (SPEC 15.6).
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { QueryState } from '@/components/QueryState';
import { listFixedReports, listOpenReports, type OpenReport } from '@/data/reports';
import { reportStage } from '@/logic/attention';
import { fixedSince } from '@/logic/fixed';
import { formatMoney } from '@/logic/money';
import { symptomText } from '@/logic/report';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, target, type } from '@/theme/tokens';

export function OpenReports() {
  const router = useRouter();
  const profile = useProfile();
  const { scope, selected } = useLocationScope();
  const isAdmin = profile.role === 'admin';
  const query = useQuery({
    queryKey: ['openReports', profile.id, scope],
    queryFn: () => listOpenReports(scope),
  });

  const fixed = useQuery({
    queryKey: ['fixedReports', profile.id, scope],
    queryFn: () => listFixedReports(scope, fixedSince()),
  });

  function open(report: OpenReport) {
    // The steps are already done, so the admin goes straight to asking for service.
    if (report.request) router.push(`/job/${report.request.id}`);
    else if (isAdmin) router.push(`/request-service/${report.id}`);
    else router.push(`/job/${report.id}`);
  }

  return (
    <QueryState query={query}>
      {(reports) => {
        const done = fixed.data ?? [];
        if (!reports.length && !done.length) {
          return (
            <Text style={styles.empty}>
              {selected || !isAdmin
                ? `No repairs in progress at ${selected?.name ?? profile.locationName}.`
                : 'No repairs in progress.'}
            </Text>
          );
        }
        const rows = [
          ...reports.map((report) => ({
            report,
            stage: stageLine(report.request, isAdmin),
            onPress: () => open(report),
          })),
          // Finished in the last week. A logger never gets prices.
          ...done.map((report) => ({
            report,
            stage: isAdmin ? `Fixed · ${formatMoney(report.costCents)}` : 'Fixed',
            onPress: () => router.push(`/job/${report.requestId}`),
          })),
        ];
        return rows.map(({ report, stage, onPress }) => (
          <Card key={report.id}>
            <Pressable onPress={onPress} accessibilityRole="button" style={styles.row}>
              <View style={styles.text}>
                <Text style={styles.title}>{report.machineName}</Text>
                <Text style={styles.sub}>
                  {`${report.locationName} · ${symptomText(report.symptom, report.detail)}`}
                </Text>
                <Text style={styles.stage}>{stage}</Text>
              </View>
              <ChevronRight size={20} color={colors.slate400} />
            </Pressable>
          </Card>
        ));
      }}
    </QueryState>
  );
}

/** A logger who has not been answered yet reads the same words, without prices. */
function stageLine(request: OpenReport['request'], isAdmin: boolean) {
  if (!isAdmin && !request?.booking) return 'Your manager has been told';
  return reportStage(request, false);
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    padding: space.lg,
  },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  stage: { ...type.small, color: colors.tealDark },
  empty: { ...type.body, color: colors.slate600 },
});
