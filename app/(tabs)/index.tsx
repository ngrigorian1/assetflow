// Home (SPEC 8): how many things need you, one list of them, what is coming up, and one
// button to report a problem.
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { NeedsList } from '@/components/home/NeedsList';
import { LocationHeader } from '@/components/LocationHeader';
import { QueryState } from '@/components/QueryState';
import { Row } from '@/components/Row';
import { ScheduleRows } from '@/components/schedule/ScheduleRows';
import { useSchedule } from '@/components/schedule/useSchedule';
import { Screen } from '@/components/Screen';
import { listOpenInvoices } from '@/data/invoices';
import { listReviewsDue } from '@/data/repairs';
import { listFixedReports, listOpenReports } from '@/data/reports';
import { needsYou } from '@/logic/attention';
import { canUseDevTools } from '@/logic/devTools';
import { fixedSince } from '@/logic/fixed';
import { formatMoney } from '@/logic/money';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { colors, radius, space, target, type } from '@/theme/tokens';

const COMING_UP = 2;

export default function Home() {
  const router = useRouter();
  const profile = useProfile();
  const { scope, selected } = useLocationScope();
  const isAdmin = profile.role === 'admin';
  const schedule = useSchedule();
  const query = useQuery({
    queryKey: ['home', profile.id, scope],
    queryFn: async () => {
      const [reports, invoices, reviews, fixed] = await Promise.all([
        listOpenReports(scope),
        isAdmin ? listOpenInvoices(scope) : [],
        isAdmin ? listReviewsDue(scope) : [],
        listFixedReports(scope, fixedSince()),
      ]);
      return { reports, invoices, reviews, fixed };
    },
  });

  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const report = <Button label="Report a problem" onPress={() => router.push('/report-problem')} />;

  return (
    <Screen inTabs header={<LocationHeader />} footer={isAdmin ? report : undefined}>
      {isAdmin ? null : (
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
      )}
      <QueryState query={query}>
        {(data) => (
          <QueryState query={schedule.query}>
            {() => {
              const needs = needsYou(profile, {
                ...data,
                upkeep: schedule.upkeep,
                today: schedule.now,
                showLocation: isAdmin && !selected,
              });
              // What is already in the list above is not repeated below.
              const listed = new Set(needs.rows.map((row) => row.key));
              const coming = schedule.items.filter((i) => !listed.has(i.key)).slice(0, COMING_UP);
              const fixed = isAdmin
                ? data.fixed
                : data.fixed.filter((f) => f.reportedBy === profile.id);
              return (
                <>
                  <Text accessibilityRole="header" style={styles.headline}>
                    {needs.status}
                  </Text>
                  {needs.rows.length ? <NeedsList rows={needs.rows} /> : null}
                  {fixed.length ? (
                    <Card>
                      {fixed.map((f, index) => (
                        <Row
                          key={f.id}
                          title={isAdmin ? `${f.machineName} is fixed` : f.machineName}
                          sub={
                            isAdmin
                              ? `The repair cost ${formatMoney(f.costCents)}. You have spent ${formatMoney(f.spentCents)} on this machine in total.`
                              : 'Fixed. Thank you for reporting it.'
                          }
                          onPress={() => router.push(`/job/${f.requestId}`)}
                          divided={index > 0}
                        />
                      ))}
                    </Card>
                  ) : null}
                  {coming.length ? (
                    <>
                      <View style={styles.headingRow}>
                        <Text accessibilityRole="header" style={styles.heading}>
                          Coming up
                        </Text>
                        <Pressable
                          onPress={() => router.push('/schedule')}
                          accessibilityRole="link"
                          style={styles.link}
                        >
                          <Text style={styles.linkText}>See all</Text>
                        </Pressable>
                      </View>
                      <ScheduleRows items={coming} schedule={schedule} />
                    </>
                  ) : null}
                </>
              );
            }}
          </QueryState>
        )}
      </QueryState>
      {canUseDevTools(process.env.EXPO_PUBLIC_DEMO, profile.role) ? (
        <Button label="Dev tools" variant="secondary" onPress={() => router.push('/dev-tools')} />
      ) : null}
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
  headline: { ...type.display, color: colors.ink },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heading: { ...type.subtitle, color: colors.ink, flex: 1 },
  link: { minHeight: target.min, minWidth: target.min, justifyContent: 'center' },
  linkText: { ...type.small, color: colors.tealDark },
});
