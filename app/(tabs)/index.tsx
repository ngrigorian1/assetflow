// Home (SPEC 8): a greeting on a dark top, then on a white sheet what needs you, what was
// fixed lately and what is coming up.
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { NeedsList } from '@/components/home/NeedsList';
import { ComingRow, FixedRow } from '@/components/home/PlainRows';
import { LocationHeader } from '@/components/LocationHeader';
import { QueryState } from '@/components/QueryState';
import { useSchedule } from '@/components/schedule/useSchedule';
import { listOpenInvoices } from '@/data/invoices';
import { listReviewsDue } from '@/data/repairs';
import { listFixedReports, listOpenReports } from '@/data/reports';
import { needsYou } from '@/logic/attention';
import { canUseDevTools } from '@/logic/devTools';
import { fixedSince, fixedWhen } from '@/logic/fixed';
import { firstName, greeting } from '@/logic/greeting';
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
  // The clock and battery need to be light on the dark top, and dark everywhere else.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, []),
  );

  const needs =
    query.data && schedule.query.data
      ? needsYou(profile, {
          ...query.data,
          upkeep: schedule.upkeep,
          today: schedule.now,
          showLocation: isAdmin && !selected,
        })
      : null;

  const report = <Button label="Report a problem" onPress={() => router.push('/report-problem')} />;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <LocationHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.top}>
          <Text accessibilityRole="header" style={styles.greeting}>
            {`${greeting(new Date().getHours())},\n${firstName(profile.name)}`}
          </Text>
          {needs ? <Text style={styles.status}>{needs.status}</Text> : null}
        </View>
        <View style={styles.sheet}>
          {/* Keeps the page white when it is pulled past its end. */}
          <View style={styles.below} />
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
                  const rows = needs?.rows ?? [];
                  // What needs you is not repeated under Coming up.
                  const listed = new Set(rows.map((row) => row.key));
                  const coming = schedule.items
                    .filter((i) => !listed.has(i.key))
                    .slice(0, COMING_UP);
                  const fixed = isAdmin
                    ? data.fixed
                    : data.fixed.filter((f) => f.reportedBy === profile.id);
                  return (
                    <>
                      {rows.length ? (
                        <View style={styles.section}>
                          <Text accessibilityRole="header" style={styles.heading}>
                            Needs you
                          </Text>
                          <NeedsList rows={rows} />
                        </View>
                      ) : null}
                      {fixed.length ? (
                        <View style={styles.section}>
                          <Text accessibilityRole="header" style={styles.heading}>
                            Recently fixed
                          </Text>
                          {fixed.map((f) => (
                            <FixedRow
                              key={f.id}
                              title={f.machineName}
                              sub={isAdmin ? undefined : 'Fixed. Thank you for reporting it.'}
                              when={fixedWhen(f.repairedOn)}
                              label={`${f.machineName} is fixed`}
                              onPress={() => router.push(`/job/${f.requestId}`)}
                            />
                          ))}
                        </View>
                      ) : null}
                      {coming.length ? (
                        <View style={styles.section}>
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
                          {coming.map((item) => (
                            <ComingRow
                              key={item.key}
                              item={item}
                              today={schedule.now}
                              showLocation={schedule.showLocation}
                              onPress={() => router.push('/schedule')}
                            />
                          ))}
                        </View>
                      ) : null}
                    </>
                  );
                }}
              </QueryState>
            )}
          </QueryState>
          {canUseDevTools(process.env.EXPO_PUBLIC_DEMO, profile.role) ? (
            <Button
              label="Dev tools"
              variant="secondary"
              onPress={() => router.push('/dev-tools')}
            />
          ) : null}
        </View>
      </ScrollView>
      {isAdmin ? <View style={styles.footer}>{report}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  scroll: { flexGrow: 1 },
  top: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.xl + space.xl,
    gap: space.xs,
  },
  greeting: { ...type.display, color: colors.slate50 },
  status: { ...type.body, color: colors.mint200 },
  sheet: {
    flexGrow: 1,
    marginTop: -space.xl,
    padding: space.lg,
    paddingTop: space.xl,
    gap: space.xl,
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  below: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -600,
    height: 600,
    backgroundColor: colors.white,
  },
  footer: {
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: colors.white,
  },
  section: { gap: space.sm },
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
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { ...type.small, color: colors.slate600 },
  link: { minHeight: target.min, minWidth: target.min, justifyContent: 'center' },
  linkText: { ...type.small, color: colors.tealDark },
});
