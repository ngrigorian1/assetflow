// "Invoice found": an invoice emailed by the company, read and matched (SPEC 6.9, 15.7).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { useBack } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { StagedList } from '@/components/request/StagedList';
import { Screen } from '@/components/Screen';
import { getMachine } from '@/data/equipment';
import { acceptInvoice, askAboutInvoice, getInvoice, type Invoice } from '@/data/invoices';
import { AUTH_ERRORS } from '@/logic/auth';
import { machineNoun } from '@/logic/coverageQuestion';
import { longDate } from '@/logic/dates';
import { repairTotal } from '@/logic/equipment';
import { differenceLine, differenceQuestion } from '@/logic/invoice';
import { formatMoney } from '@/logic/money';
import { shortName } from '@/logic/offers';
import { PACE } from '@/logic/pace';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, space, target, type } from '@/theme/tokens';

const STAGES = 4;

export default function InvoiceFound() {
  const router = useRouter();
  const back = useBack();
  const client = useQueryClient();
  const toast = useToast();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['invoice', profile.id, id],
    enabled: profile.role === 'admin',
    queryFn: () => getInvoice(id),
  });
  const invoice = query.data;
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  /** What had been spent before this invoice, once it has been attached here. */
  const [spentBefore, setSpentBefore] = useState<number | null>(null);
  const attached = spentBefore !== null || !!invoice?.attached;
  // An invoice already filed needs no reading.
  const reading = !!invoice && !attached && tick < STAGES;

  useEffect(() => {
    if (!reading) return;
    const timer = setTimeout(() => setTick((t) => t + 1), PACE.read);
    return () => clearTimeout(timer);
  }, [reading, tick]);

  // Invoices are the admin's.
  if (profile.role !== 'admin') return null;

  async function attach(found: Invoice) {
    setBusy(true);
    try {
      const machine = await getMachine(found.machine.id);
      const before = repairTotal(machine?.repairs ?? []);
      await acceptInvoice(found);
      setSpentBefore(before);
      void client.invalidateQueries();
      setTimeout(
        () =>
          toast({
            title: `Attached to ${found.machine.name}`,
            sub: `Total spent is now ${formatMoney(before + found.totalCents)}`,
          }),
        PACE.attached,
      );
    } catch {
      toast({ title: AUTH_ERRORS.offline });
    } finally {
      setBusy(false);
    }
  }

  async function ask(found: Invoice) {
    setBusy(true);
    try {
      const question = differenceQuestion(found.overByCents, found.lines);
      await askAboutInvoice(profile.orgId, found, question);
      void client.invalidateQueries();
      router.push({
        pathname: '/sent',
        params: {
          kind: 'diff',
          company: shortName(found.company.name),
          question,
          attached: 'Your approved estimate and the invoice',
        },
      });
    } catch {
      toast({ title: AUTH_ERRORS.offline });
    } finally {
      setBusy(false);
    }
  }

  const toMachine = (found: Invoice) =>
    router.dismissTo({
      pathname: '/equipment/[id]',
      params:
        spentBefore === null
          ? { id: found.machine.id }
          : { id: found.machine.id, from: String(spentBefore) },
    });

  return (
    <Screen
      header={
        <Header title="Invoice found" subtitle="Emailed to your AssetFlow address" onBack={back} />
      }
      footer={
        invoice && !reading ? (
          <>
            <Button
              label={
                attached
                  ? `Back to the ${machineNoun(invoice.machine.name)}`
                  : `Attach to ${invoice.machine.name}`
              }
              disabled={busy}
              onPress={() => (attached ? toMachine(invoice) : void attach(invoice))}
            />
            {invoice.overByCents > 0 ? (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void ask(invoice)}
                style={styles.link}
              >
                <Text style={styles.linkText}>
                  {`Ask ${shortName(invoice.company.name)} about the difference`}
                </Text>
              </Pressable>
            ) : null}
          </>
        ) : undefined
      }
    >
      <QueryState query={query}>
        {(found) => {
          if (!found) return null;
          const file = `Invoice_${found.number ?? 'email'}.pdf`;
          if (reading) {
            return (
              <>
                <Card>
                  <View style={styles.file}>
                    <FileText size={24} color={colors.navy} />
                    <View style={styles.fileText}>
                      <Text style={styles.value}>{file}</Text>
                      <Text style={styles.note}>
                        {`From ${found.company.name} · attached to their email`}
                      </Text>
                    </View>
                  </View>
                </Card>
                <StagedList
                  current={tick}
                  stages={[
                    { label: `Opening ${file}`, sub: 'Attached to their email' },
                    { label: 'Reading the amounts', sub: 'Visit fee, labor, parts' },
                    {
                      label: 'Matching it to your equipment',
                      sub: found.machine.serial
                        ? `Serial ${found.machine.serial}`
                        : found.machine.name,
                    },
                    {
                      label: 'Comparing with the estimate',
                      sub:
                        found.estimateCents === null
                          ? 'No estimate on file'
                          : `You approved ${formatMoney(found.estimateCents)}`,
                    },
                  ]}
                />
              </>
            );
          }
          return <Result invoice={found} />;
        }}
      </QueryState>
    </Screen>
  );
}

function Result({ invoice }: { invoice: Invoice }) {
  const rows = [
    ['From', invoice.company.name],
    [
      'Invoice',
      [invoice.number ? `#${invoice.number}` : null, longDate(invoice.date)]
        .filter(Boolean)
        .join(' · '),
    ],
    ...invoice.lines.map((line) => [line.label, formatMoney(line.cents)]),
    ['Total', formatMoney(invoice.totalCents)],
  ];
  return (
    <>
      <Card>
        <View style={styles.block}>
          <Text style={styles.note}>Matched to</Text>
          <Text style={styles.match}>
            {`${invoice.machine.name} · ${invoice.machine.locationName}`}
          </Text>
          <Text style={styles.note}>Same serial number and the repair you approved</Text>
        </View>
      </Card>
      <Card>
        {rows.map(([label, value], index) => (
          <View key={label} style={[styles.line, index > 0 ? styles.divided : null]}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </Card>
      {invoice.overByCents > 0 && invoice.estimateCents !== null ? (
        <Text style={styles.over}>
          {differenceLine(invoice.estimateCents, invoice.totalCents, invoice.lines)}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  file: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  fileText: { flex: 1 },
  block: { padding: space.lg, gap: space.xs },
  match: { ...type.subtitle, color: colors.ink },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  label: { ...type.body, color: colors.slate600, flexShrink: 1 },
  value: { ...type.body, color: colors.ink },
  note: { ...type.small, color: colors.slate500 },
  over: { ...type.body, color: colors.amber800 },
  link: { minHeight: target.min, alignItems: 'center', justifyContent: 'center' },
  linkText: { ...type.button, color: colors.tealDark },
});
