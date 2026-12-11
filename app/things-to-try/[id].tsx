// "Things to try" (`Troubleshooting`): safe steps to tick off, then how it turned out.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { getReport, saveSteps, type Report } from '@/data/reports';
import { loadThingsToTry } from '@/data/thingsToTry';
import { AUTH_ERRORS } from '@/logic/auth';
import { symptomText } from '@/logic/report';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

export default function ThingsToTry() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({ queryKey: ['report', id], queryFn: () => getReport(id) });
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (query.data) return <Steps report={query.data} onBack={back} />;
  return (
    <Screen header={<Header title="Things to try" onBack={back} />}>
      <QueryState query={query}>{() => null}</QueryState>
    </Screen>
  );
}

function Steps({ report, onBack }: { report: Report; onBack: () => void }) {
  const router = useRouter();
  const profile = useProfile();
  const client = useQueryClient();
  const isAdmin = profile.role === 'admin';
  const [done, setDone] = useState(
    () => new Set(report.steps.filter((s) => s.done).map((s) => s.title)),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const items = useQuery({
    queryKey: ['thingsToTry', report.id],
    queryFn: () => loadThingsToTry(report.machine.kind, report.symptom, report.machine.name),
    staleTime: Infinity,
  });

  function toggle(title: string) {
    const next = new Set(done);
    if (!next.delete(title)) next.add(title);
    setDone(next);
  }

  async function finish(working: boolean) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const steps = (items.data ?? []).map((i) => ({ title: i.title, done: done.has(i.title) }));
      await saveSteps(report.id, steps, working);
      await client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'thingsToTry' });
      if (working) router.dismissTo('/');
      else if (isAdmin) router.push(`/request-service/${report.id}`);
      else router.replace({ pathname: '/sent', params: { kind: 'mgr', report: report.id } });
      setSaving(false);
    } catch {
      setError(AUTH_ERRORS.offline);
      setSaving(false);
    }
  }

  return (
    <Screen
      header={
        <Header
          title="Things to try"
          subtitle={`${report.machine.name} · ${symptomText(report.symptom, report.detail)}`}
          onBack={onBack}
        />
      }
      footer={
        <>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button
            label={`Still a problem. ${isAdmin ? 'Request service' : 'Tell my manager'}`}
            onPress={() => finish(false)}
            disabled={saving || !items.data}
          />
          <Button
            label="It's working now"
            variant="secondary"
            onPress={() => finish(true)}
            disabled={saving}
          />
          <Text style={styles.footnote}>What you try goes with the request.</Text>
        </>
      }
    >
      <View style={styles.warning}>
        <TriangleAlert size={20} color={colors.amber700} />
        <Text style={styles.warningText}>
          Keep it safe. Never open a panel or touch wiring. If something smells like burning, stop
          and call your manager.
        </Text>
      </View>
      <Text style={styles.intro}>
        Suggested for this problem. Tap each one you have tried, and we pass them on to the repair
        company.
      </Text>

      {items.data ? (
        <Card>
          {items.data.map((item, index) => {
            const checked = done.has(item.title);
            return (
              <Pressable
                key={item.title}
                onPress={() => toggle(item.title)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                style={[styles.item, index > 0 ? styles.divided : null]}
              >
                <View style={[styles.circle, checked ? styles.circleOn : null]}>
                  {checked ? <Check size={16} color={colors.white} /> : null}
                </View>
                <View style={styles.itemText}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.sub}>{item.sub}</Text>
                </View>
              </Pressable>
            );
          })}
        </Card>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.tealDark} />
          <Text style={styles.intro}>Thinking about your {report.machine.name.toLowerCase()}</Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  warning: {
    flexDirection: 'row',
    gap: space.md,
    backgroundColor: colors.amber50,
    borderColor: colors.amber500,
    borderWidth: 1,
    borderRadius: radius.row,
    padding: space.md,
  },
  warningText: { ...type.small, color: colors.amber800, flex: 1 },
  intro: { ...type.body, color: colors.slate600 },
  loading: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    padding: space.lg,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.slate400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: { backgroundColor: colors.teal, borderColor: colors.teal },
  itemText: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  footnote: { ...type.small, color: colors.slate500, textAlign: 'center' },
});
