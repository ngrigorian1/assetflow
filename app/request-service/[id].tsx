// "Request service" (`Request_Service`): when it is needed, who to ask, and what we send.
// `id` is a problem report, or an upkeep task when `upkeep` is set.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { CheckRow } from '@/components/request/CheckRow';
import { DayField } from '@/components/request/DayField';
import { Screen } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { listProviders } from '@/data/providers';
import { getServiceJob, type ServiceJob } from '@/data/requests';
import { rankSaved, ratingLine, savedLine } from '@/logic/providers';
import { machineSpec, pastRepairs, stepsLabel, symptomText } from '@/logic/report';
import { today } from '@/logic/today';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

const SHOWN = 3;

function summary(job: ServiceJob): [string, string][] {
  const rows: [string, string][] = [
    ['Machine', machineSpec(job.machine.model, job.machine.serial)],
    ['Past repairs', pastRepairs(job.machine.repairCount)],
  ];
  if (job.kind === 'repair') {
    const completed = stepsLabel(job.stepsBy ? [job.stepsBy] : [], job.completedSteps.length);
    rows.push([completed.label, completed.value]);
    rows.push(['Symptom', symptomText(job.symptom, job.detail)]);
  } else {
    rows.push(['Job', job.title]);
  }
  rows.push(['Sent from', job.from]);
  return rows;
}

export default function RequestService() {
  const router = useRouter();
  const profile = useProfile();
  const { id, upkeep } = useLocalSearchParams<{ id: string; upkeep?: string }>();
  const query = useQuery({
    queryKey: ['requestService', profile.id, id],
    queryFn: () => getServiceJob(id, !!upkeep, profile),
  });
  const providers = useQuery({ queryKey: ['providers', profile.id], queryFn: listProviders });
  const [pickDay, setPickDay] = useState(false);
  const [day, setDay] = useState(() => today().toISOString().slice(0, 10));
  const [unticked, setUnticked] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [nearby, setNearby] = useState(true);

  const job = query.data;
  const saved = rankSaved((providers.data ?? []).filter((c) => c.source === 'saved'));
  const shown = showAll ? saved : saved.slice(0, SHOWN);
  const picked = shown.filter((c) => !unticked.includes(c.id)).map((c) => c.id);
  const canContinue = picked.length > 0 || nearby;

  function back() {
    if (upkeep) router.dismissTo('/schedule');
    // Someone else's report was taken over: they already did the steps, so go Home.
    else if (job?.kind === 'repair' && job.stepsBy) router.dismissTo('/');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function next() {
    router.push({
      pathname: '/dispatch/[id]',
      params: {
        id,
        picked: picked.join(','),
        ...(upkeep ? { upkeep } : null),
        ...(pickDay ? { day } : null),
        ...(showAll ? { all: '1' } : null),
        ...(nearby ? { nearby: '1' } : null),
      },
    });
  }

  // Only admins ask companies. The database refuses a logger anyway.
  if (profile.role !== 'admin') return null;

  let subtitle: string | undefined;
  if (job) {
    const about =
      job.kind === 'repair' ? symptomText(job.symptom, job.detail) : job.machine.locationName;
    subtitle = `${job.machine.name} · ${about}`;
  }

  return (
    <Screen
      header={<Header title="Request service" subtitle={subtitle} onBack={back} />}
      footer={
        job && providers.data ? (
          <Button
            label={canContinue ? 'Continue' : 'Pick at least one company'}
            disabled={!canContinue}
            onPress={next}
          />
        ) : undefined
      }
    >
      <QueryState query={query}>
        {(data) =>
          data ? (
            <>
              <Text accessibilityRole="header" style={styles.heading}>
                When do you need it?
              </Text>
              <View style={styles.chips}>
                {['ASAP', 'Pick a day'].map((label, index) => {
                  const on = pickDay === (index === 1);
                  return (
                    <Pressable
                      key={label}
                      onPress={() => setPickDay(index === 1)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      style={[styles.chip, on ? styles.chipOn : null]}
                    >
                      <Text style={[styles.chipText, on ? styles.chipTextOn : null]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {pickDay ? <DayField value={day} onChange={setDay} /> : null}

              <Text accessibilityRole="header" style={styles.heading}>
                Who should we ask?
              </Text>
              <QueryState query={providers}>
                {() => (
                  <Card>
                    {shown.map((company, index) => (
                      <CheckRow
                        key={company.id}
                        title={company.name}
                        lines={[savedLine(company), ratingLine(company.review)]}
                        checked={!unticked.includes(company.id)}
                        divided={index > 0}
                        onToggle={() =>
                          setUnticked((list) =>
                            list.includes(company.id)
                              ? list.filter((x) => x !== company.id)
                              : [...list, company.id],
                          )
                        }
                      />
                    ))}
                    {saved.length > shown.length ? (
                      <Pressable
                        onPress={() => setShowAll(true)}
                        accessibilityRole="button"
                        style={[styles.more, styles.divided]}
                      >
                        <Text style={styles.moreText}>{`Show all ${saved.length} companies`}</Text>
                      </Pressable>
                    ) : null}
                    <View style={[styles.nearby, shown.length ? styles.divided : null]}>
                      <View style={styles.nearbyText}>
                        <Text style={styles.value}>
                          {`Also look for companies near ${data.machine.locationName}`}
                        </Text>
                        <Text style={styles.label}>Useful if you want more quotes to compare.</Text>
                      </View>
                      <Toggle
                        label={`Also look for companies near ${data.machine.locationName}`}
                        value={nearby}
                        onChange={setNearby}
                      />
                    </View>
                  </Card>
                )}
              </QueryState>

              <Text accessibilityRole="header" style={styles.heading}>
                What we send
              </Text>
              <Card>
                {summary(data).map(([label, value], index) => (
                  <View key={label} style={[styles.row, index > 0 ? styles.divided : null]}>
                    <Text style={styles.label}>{label}</Text>
                    <Text style={styles.value}>{value}</Text>
                  </View>
                ))}
              </Card>
            </>
          ) : null
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink },
  chips: { flexDirection: 'row', gap: space.sm },
  chip: {
    minHeight: target.min,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.slate400,
    backgroundColor: colors.white,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { ...type.body, color: colors.ink },
  chipTextOn: { color: colors.white },
  more: { minHeight: target.min, justifyContent: 'center', paddingHorizontal: space.lg },
  moreText: { ...type.small, color: colors.tealDark },
  nearby: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  nearbyText: { flex: 1 },
  row: { padding: space.lg, gap: space.xs },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  label: { ...type.small, color: colors.slate500 },
  value: { ...type.body, color: colors.ink },
});
