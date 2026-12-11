// Open problem reports on the Repairs tab, each with a progress bar and a line that says how
// far along it is (SPEC 15.6).
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { RepairSteps } from '@/components/job/RepairSteps';
import { QueryState } from '@/components/QueryState';
import { listOpenReports, type OpenReport } from '@/data/reports';
import { reportStage } from '@/logic/attention';
import { repairStage } from '@/logic/offers';
import { symptomText } from '@/logic/report';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, target, type } from '@/theme/tokens';

export function useOpenReports() {
  const profile = useProfile();
  const { scope } = useLocationScope();
  return useQuery({
    queryKey: ['openReports', profile.id, scope],
    queryFn: () => listOpenReports(scope),
  });
}

export function OpenReports() {
  const router = useRouter();
  const profile = useProfile();
  const { selected } = useLocationScope();
  const isAdmin = profile.role === 'admin';
  const query = useOpenReports();

  function open(report: OpenReport) {
    // The steps are already done, so the admin goes straight to asking for service.
    if (report.request) router.push(`/job/${report.request.id}`);
    else if (isAdmin) router.push(`/request-service/${report.id}`);
    else router.push(`/job/${report.id}`);
  }

  return (
    <QueryState query={query}>
      {(reports) => {
        if (!reports.length) {
          return (
            <Text style={styles.empty}>
              {selected || !isAdmin
                ? `No repairs in progress at ${selected?.name ?? profile.locationName}.`
                : 'No repairs in progress.'}
            </Text>
          );
        }
        return reports.map((report) => (
          <Card key={report.id}>
            <Pressable onPress={() => open(report)} accessibilityRole="button" style={styles.row}>
              <View style={styles.text}>
                <View>
                  <Text style={styles.title}>{report.machineName}</Text>
                  <Text style={styles.sub}>
                    {`${report.locationName} · ${symptomText(report.symptom, report.detail)}`}
                  </Text>
                </View>
                <RepairSteps compact stage={repairStage(report.request?.status ?? null)} />
                <Text style={styles.stage}>{stageLine(report.request, isAdmin)}</Text>
              </View>
              <ChevronRight size={20} color={colors.slate400} />
            </Pressable>
          </Card>
        ));
      }}
    </QueryState>
  );
}

/** A logger never gets prices, so a sent request reads "Waiting for replies" for them. */
function stageLine(request: OpenReport['request'], isAdmin: boolean) {
  if (!isAdmin && !request) return 'Your manager has been told';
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
  text: { flex: 1, gap: space.sm },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  stage: { ...type.small, color: colors.tealDark },
  empty: { ...type.body, color: colors.slate600 },
});
