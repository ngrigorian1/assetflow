// "Repair or replace?": what has been spent against the price of a new one (SPEC 5.5, 15.7).
// Admin only.
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { useBack } from '@/components/job/useJob';
import { useMachine } from '@/components/machine/useMachine';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { emailCompany, getBookedEstimate, getBusinessName, type Machine } from '@/data/equipment';
import { getAssetFlowEmail } from '@/data/team';
import { AUTH_ERRORS } from '@/logic/auth';
import { machineNoun } from '@/logic/coverageQuestion';
import { longDate } from '@/logic/dates';
import { repairTotal } from '@/logic/equipment';
import { formatMoney } from '@/logic/money';
import {
  companiesToAsk,
  replacementEmail,
  replacementQuestion,
  verdict,
  verdictText,
} from '@/logic/replace';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

const CARD = {
  replace: {
    fill: colors.red50,
    border: colors.red300,
    kicker: colors.red800,
    text: colors.red900,
  },
  close: {
    fill: colors.amber50,
    border: colors.amber500,
    kicker: colors.amber800,
    text: colors.amber900,
  },
  keep: {
    fill: colors.mint50,
    border: colors.mint200,
    kicker: colors.tealDeep,
    text: colors.teal900,
  },
};

const METER = { replace: colors.red600, close: colors.amber500, keep: colors.teal };

/** One colour per repair, oldest first. */
const SEGMENTS = [colors.ink, colors.amber500, colors.sky400, colors.teal];

export default function RepairOrReplace() {
  const router = useRouter();
  const back = useBack();
  const toast = useToast();
  const profile = useProfile();
  const isAdmin = profile.role === 'admin';
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useMachine(id);
  const booked = useQuery({
    queryKey: ['bookedEstimate', profile.id, id],
    queryFn: () => getBookedEstimate(id),
    enabled: isAdmin,
  });
  const [busy, setBusy] = useState(false);

  if (!isAdmin) return null;
  const machine = query.data;
  const companies = machine ? companiesToAsk(machine.repairs) : [];

  async function ask(machine: Machine) {
    if (busy) return;
    setBusy(true);
    try {
      const [business, from] = await Promise.all([
        getBusinessName(profile.orgId),
        getAssetFlowEmail(profile.orgId),
      ]);
      const question = replacementQuestion(machine.name, machine.model);
      const email = replacementEmail({ question, business });
      for (const company of companies) {
        await emailCompany(
          profile.orgId,
          company,
          email.subject,
          email.body,
          'replacement_request',
        );
      }
      router.push({ pathname: '/sent', params: { kind: 'replace', question, from } });
    } catch {
      toast({ title: AUTH_ERRORS.offline });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={
        <Header
          title="Repair or replace?"
          subtitle={machine ? `${machine.name} · Admin only` : undefined}
          onBack={back}
        />
      }
      footer={
        machine?.replacementCents ? (
          <>
            <Button
              label="Ask providers for replacement prices"
              disabled={busy || !companies.length}
              onPress={() => ask(machine)}
            />
            <Button label="Keep repairing" variant="secondary" onPress={back} />
          </>
        ) : undefined
      }
    >
      <QueryState query={query}>
        {(data) =>
          data?.replacementCents ? (
            <Body
              machine={data}
              replacementCents={data.replacementCents}
              bookedCents={booked.data ?? null}
            />
          ) : null
        }
      </QueryState>
    </Screen>
  );
}

function Body({
  machine,
  replacementCents,
  bookedCents,
}: {
  machine: Machine;
  replacementCents: number;
  bookedCents: number | null;
}) {
  const spent = repairTotal(machine.repairs);
  const state = verdict(spent);
  const look = CARD[state];
  const text = verdictText({
    spentCents: spent,
    priceCents: machine.priceCents,
    replacementCents,
    noun: machineNoun(machine.name),
    bookedCents,
  });
  const repairs = [...machine.repairs]
    .reverse()
    .map((repair, i) => ({ ...repair, color: SEGMENTS[i % SEGMENTS.length]! }));
  const whole = Math.max(machine.priceCents ?? replacementCents, spent);
  const count = `${repairs.length} ${repairs.length === 1 ? 'repair' : 'repairs'}`;
  const half = formatMoney(replacementCents / 2);
  const facts = [
    ['A new one costs about', formatMoney(replacementCents)],
    ['Repair spending so far', formatMoney(spent)],
    ['Half of a new one', half],
    ...(machine.nextRepairCents
      ? [
          [
            `Spent plus next repair (about ${formatMoney(machine.nextRepairCents)})`,
            formatMoney(spent + machine.nextRepairCents),
          ],
        ]
      : []),
  ];

  return (
    <>
      <View style={[styles.verdict, { backgroundColor: look.fill, borderColor: look.border }]}>
        <Text style={[styles.kicker, { color: look.kicker }]}>{text.kicker}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {text.title}
        </Text>
        <Text style={[styles.line, { color: look.text }]}>{text.line}</Text>
      </View>
      <Card>
        <View style={styles.spend}>
          <Text style={styles.spent}>
            {formatMoney(spent)} <Text style={styles.spentLabel}>{`spent on ${count}`}</Text>
          </Text>
          <View
            style={styles.bar}
            accessible
            accessibilityLabel={repairs.map((r) => formatMoney(r.totalCents)).join(', ')}
          >
            {repairs.map((r) => (
              <View
                key={r.id}
                style={{ width: `${(r.totalCents / whole) * 100}%`, backgroundColor: r.color }}
              />
            ))}
          </View>
          <View>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  {
                    width: `${Math.min(100, (spent / replacementCents) * 100)}%`,
                    backgroundColor: METER[state],
                  },
                ]}
              />
            </View>
            <View style={styles.mark} />
            <Text style={styles.halfLabel}>{`${half} is half of a new one`}</Text>
          </View>
        </View>
      </Card>
      {repairs.length ? (
        <Card>
          {[...repairs].reverse().map((r, i) => (
            <View key={r.id} style={[styles.row, i > 0 ? styles.divided : null]}>
              <View style={[styles.dot, { backgroundColor: r.color }]} />
              <View style={styles.grow}>
                <Text style={styles.name}>{r.issue}</Text>
                <Text style={styles.sub}>{longDate(r.repairedOn)}</Text>
              </View>
              <Text style={styles.name}>{formatMoney(r.totalCents)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      <Card>
        {facts.map(([label, value], i) => (
          <View key={label} style={[styles.row, i > 0 ? styles.divided : null]}>
            <Text style={[styles.sub, styles.grow]}>{label}</Text>
            <Text style={styles.name}>{value}</Text>
          </View>
        ))}
      </Card>
      <Text style={styles.sub}>
        Rule of thumb: when repairs pass half the price of a new machine, replacing usually costs
        less over time. Its age and how much you depend on it matter too.
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  verdict: { borderWidth: 1, borderRadius: radius.card, padding: space.lg, gap: space.sm },
  kicker: { ...type.small },
  title: { ...type.display, color: colors.ink },
  line: { ...type.body },
  spend: { padding: space.lg, gap: space.md },
  spent: { ...type.display, color: colors.ink },
  spentLabel: { ...type.body, color: colors.ink },
  bar: {
    flexDirection: 'row',
    gap: 2,
    height: 16,
    borderRadius: radius.control,
    overflow: 'hidden',
    backgroundColor: colors.slate200,
  },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.slate200, overflow: 'hidden' },
  fill: { height: 12 },
  mark: {
    position: 'absolute',
    left: '50%',
    top: -4,
    height: 20,
    width: 2,
    backgroundColor: colors.ink,
  },
  halfLabel: { ...type.small, color: colors.ink, textAlign: 'center', marginTop: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.row,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  dot: { width: 12, height: 12, borderRadius: 3 },
  grow: { flex: 1 },
  name: { ...type.small, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
});
