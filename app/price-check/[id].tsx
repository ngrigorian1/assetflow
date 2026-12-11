// "Price check": the approved quote beside an invoice that came in higher (SPEC 6.9, 15.7).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { useBack } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { acceptInvoice, askAboutInvoice, getInvoice, type Invoice } from '@/data/invoices';
import { AUTH_ERRORS } from '@/logic/auth';
import { explainQuestion, lineDiff, overText } from '@/logic/invoice';
import { formatMoney } from '@/logic/money';
import { shortName } from '@/logic/offers';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, space, type } from '@/theme/tokens';

export default function PriceCheck() {
  const router = useRouter();
  const back = useBack();
  const client = useQueryClient();
  const toast = useToast();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ['invoice', profile.id, id],
    enabled: profile.role === 'admin',
    queryFn: () => getInvoice(id),
  });
  const invoice = query.data;

  // Invoices are the admin's.
  if (profile.role !== 'admin') return null;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch {
      toast({ title: AUTH_ERRORS.offline });
    } finally {
      setBusy(false);
    }
  }

  const ask = (found: Invoice) =>
    run(async () => {
      const question = explainQuestion(found.quoteLines, found.lines, found.overByCents);
      await askAboutInvoice(profile.orgId, found, question);
      void client.invalidateQueries();
      router.push({
        pathname: '/sent',
        params: {
          kind: 'price',
          company: found.company.name,
          question,
          attached: 'Your approved quote and the invoice',
        },
      });
    });

  const accept = (found: Invoice) =>
    run(async () => {
      await acceptInvoice(found);
      void client.invalidateQueries();
      router.dismissTo('/repairs');
    });

  return (
    <Screen
      header={
        <Header
          title="Price check"
          subtitle={invoice ? `${invoice.machine.name} · ${invoice.company.name}` : undefined}
          onBack={back}
        />
      }
      footer={
        invoice && !invoice.accepted ? (
          <>
            <Button
              label={`Ask ${shortName(invoice.company.name)} to explain`}
              disabled={busy}
              onPress={() => void ask(invoice)}
            />
            <Button
              label="Accept the invoice"
              variant="secondary"
              disabled={busy}
              onPress={() => void accept(invoice)}
            />
          </>
        ) : undefined
      }
    >
      <QueryState query={query}>
        {(found) => (found ? <Comparison invoice={found} /> : null)}
      </QueryState>
    </Screen>
  );
}

function Comparison({ invoice }: { invoice: Invoice }) {
  // A quote that was one price has nothing to compare line by line.
  const rows = invoice.quoteLines.length
    ? lineDiff(invoice.quoteLines, invoice.lines)
    : [
        {
          label: 'Total',
          quoteCents: invoice.estimateCents ?? 0,
          invoiceCents: invoice.totalCents,
          changed: true,
        },
      ];
  return (
    <>
      <Text accessibilityRole="header" style={styles.headline}>
        {overText(invoice.overByCents)}
      </Text>
      <Card>
        <View style={styles.row}>
          <Text style={styles.label} />
          <Text style={styles.heading}>Quote</Text>
          <Text style={styles.heading}>Invoice</Text>
        </View>
        {rows.map((row) => (
          <View
            key={row.label}
            accessible
            accessibilityLabel={`${row.label}: quote ${formatMoney(row.quoteCents)}, invoice ${formatMoney(row.invoiceCents)}`}
            style={[styles.row, styles.divided]}
          >
            <Text style={styles.label}>{row.label}</Text>
            <Text style={styles.amount}>{formatMoney(row.quoteCents)}</Text>
            <Text style={[styles.amount, row.changed ? styles.changed : null]}>
              {formatMoney(row.invoiceCents)}
            </Text>
          </View>
        ))}
      </Card>
      <Text style={styles.note}>
        We flag any invoice that is higher than the quote you approved.
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  headline: { ...type.title, color: colors.ink },
  row: { flexDirection: 'row', paddingHorizontal: space.lg, paddingVertical: space.md },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  label: { ...type.body, color: colors.ink, flex: 1 },
  heading: { ...type.small, color: colors.slate500, width: 80, textAlign: 'right' },
  amount: { ...type.body, color: colors.ink, width: 80, textAlign: 'right' },
  changed: { color: colors.amber800 },
  note: { ...type.small, color: colors.slate500 },
});
