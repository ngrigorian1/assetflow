// Open problem reports, as shown on Home and on the Repairs tab, with a line that says
// how far along each one is (SPEC 15.6).
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { QueryState } from '@/components/QueryState';
import { listOpenReports, type OpenReport } from '@/data/reports';
import { pricesLine, shortName, shortVisit } from '@/logic/offers';
import { symptomText } from '@/logic/report';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, space, target, type } from '@/theme/tokens';

type Props = {
  /** Home shows a logger only the reports they made. */
  place: 'home' | 'repairs';
};

export function OpenReports({ place }: Props) {
  const router = useRouter();
  const profile = useProfile();
  const { scope, selected } = useLocationScope();
  const isAdmin = profile.role === 'admin';
  const loggerHome = place === 'home' && !isAdmin;
  const query = useQuery({
    queryKey: ['openReports', profile.id, scope],
    queryFn: () => listOpenReports(scope),
  });

  function open(report: OpenReport) {
    // The steps are already done, so the admin goes straight to asking for service.
    if (report.request) router.push(`/job/${report.request.id}`);
    else if (isAdmin) router.push(`/request-service/${report.id}`);
    else router.push(`/job/${report.id}`);
  }

  return (
    <QueryState query={query}>
      {(all) => {
        const reports = loggerHome ? all.filter((r) => r.reportedBy === profile.id) : all;
        if (!reports.length) {
          if (place === 'home') return null;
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
                <Text style={styles.title}>
                  {loggerHome ? `${report.machineName}: report open` : report.machineName}
                </Text>
                {loggerHome ? null : (
                  <Text style={styles.sub}>
                    {`${report.locationName} · ${symptomText(report.symptom, report.detail)}`}
                  </Text>
                )}
                <Text style={styles.stage}>{stageLine(report.request, loggerHome, isAdmin)}</Text>
              </View>
              <ChevronRight size={20} color={colors.slate400} />
            </Pressable>
          </Card>
        ));
      }}
    </QueryState>
  );
}

function stageLine(request: OpenReport['request'], loggerHome: boolean, isAdmin: boolean) {
  const booking = request?.booking;
  if (booking) {
    const who = shortName(booking.company);
    const when = booking.visit ? shortVisit(booking.visit) : null;
    if (loggerHome) return when ? `${who} comes ${when}.` : `${who} is booked.`;
    return when ? `${who} · ${when}` : who;
  }
  if (loggerHome) {
    return request ? 'Your manager is comparing prices.' : 'Your manager has been told.';
  }
  if (request) return pricesLine(request.prices.map((priceCents) => ({ priceCents })));
  return isAdmin ? 'Ready for quotes' : 'Your manager has been told';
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
