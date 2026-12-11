// "Approved": telling everyone, then what was booked (SPEC 6.7, 15.6).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, FileText } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { invoiceArrives } from '@/components/invoice/arrival';
import { RepairSteps } from '@/components/job/RepairSteps';
import { useJob } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { StagedList } from '@/components/request/StagedList';
import { Screen } from '@/components/Screen';
import type { Job } from '@/data/jobs';
import { getLocationManager } from '@/data/addEquipment';
import { getInvoiceIdFor } from '@/data/invoices';
import { getAssetFlowEmail } from '@/data/team';
import { AUTH_ERRORS } from '@/logic/auth';
import { formatMoney } from '@/logic/money';
import { repairStage, shortName, type Offer } from '@/logic/offers';
import { PACE } from '@/logic/pace';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, space, target, type } from '@/theme/tokens';

const STAGES = 4;

export default function Approved() {
  const router = useRouter();
  const profile = useProfile();
  const params = useLocalSearchParams<{ id: string; fresh?: string }>();
  const query = useJob(params.id);
  const extras = useQuery({
    queryKey: ['approved', profile.id, params.id],
    enabled: !!query.data,
    queryFn: async () => ({
      from: await getAssetFlowEmail(profile.orgId),
      manager: await getLocationManager(query.data!.machine.locationId),
    }),
  });
  const [tick, setTick] = useState(params.fresh ? 0 : STAGES);
  useEffect(() => {
    if (tick >= STAGES) return;
    const timer = setTimeout(() => setTick(tick + 1), PACE.book);
    return () => clearTimeout(timer);
  }, [tick]);

  const job = query.data;
  const offer = job?.offers.find((o) => o.quoteId === job.chosenQuoteId);
  const booked = tick >= STAGES;
  const home = () => router.dismissTo('/');

  // Prices are the admin's.
  if (profile.role !== 'admin') return null;

  return (
    <Screen
      header={
        <Header
          title={booked ? 'Booked' : 'Approving'}
          subtitle={offer?.company}
          // Nothing to go back to while it is still being done.
          onBack={booked ? home : undefined}
        />
      }
      footer={booked ? <Button label="Back to home" onPress={home} /> : undefined}
    >
      <QueryState query={query}>
        {(data) => {
          const chosen = data?.offers.find((o) => o.quoteId === data.chosenQuoteId);
          if (!data || !chosen) return null;
          if (booked) return <Booked job={data} offer={chosen} />;
          const short = shortName(chosen.company);
          const repairs = data.machine.history.length;
          const manager = extras.data?.manager?.name;
          return (
            <>
              <Text accessibilityRole="header" style={styles.heading}>
                Telling everyone
              </Text>
              <StagedList
                current={tick}
                stages={[
                  {
                    label: `Telling ${short} you chose them`,
                    sub: extras.data ? `Sent from ${extras.data.from}` : 'By email',
                  },
                  { label: 'Thanking the other companies', sub: 'So they know it is taken' },
                  {
                    label: `Adding the visit to the ${data.machine.locationName} schedule`,
                    sub: manager ? `${manager} will see it` : 'On the schedule',
                  },
                  {
                    label: 'Sending the repair history',
                    sub: repairs
                      ? `${repairs} past ${repairs === 1 ? 'repair' : 'repairs'} attached`
                      : 'No repairs yet',
                  },
                ]}
              />
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

function Booked({ job, offer }: { job: Job; offer: Offer }) {
  const router = useRouter();
  const when = offer.visit ?? 'To be arranged';
  const rows = [
    ['When', when],
    ['Estimate', [formatMoney(offer.priceCents!), offer.fee].filter(Boolean).join(' · ')],
    ['Sent to them', 'Repair history and steps completed'],
    ['Schedule', `Added for ${job.machine.locationName}`],
  ];
  return (
    <>
      <Card>
        <View style={styles.hero}>
          <Text style={styles.note}>{`${job.machine.name} · ${job.machine.locationName}`}</Text>
          <Text accessibilityRole="header" style={styles.headline}>
            {offer.visit ? `${offer.company} is booked for ${when}` : `${offer.company} is booked`}
          </Text>
          <RepairSteps stage={repairStage(job.status)} />
        </View>
      </Card>
      <Card>
        {rows.map(([label, value], index) => (
          <View key={label} style={[styles.part, index > 0 ? styles.divided : null]}>
            <Text style={styles.note}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </Card>
      <Card>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/brief/${job.requestId}`)}
          style={styles.link}
        >
          <FileText size={24} color={colors.tealDark} />
          <View style={styles.linkText}>
            <Text style={styles.value}>Read your service brief</Text>
            <Text style={styles.note}>Typical price, what to ask, what to watch for.</Text>
          </View>
          <ChevronRight size={20} color={colors.slate400} />
        </Pressable>
      </Card>
      <Text style={styles.note}>We flag it if the final invoice is higher than the estimate.</Text>
      <AfterVisit job={job} />
    </>
  );
}

/** Waiting for the invoice, or the way to it once it has arrived. */
function AfterVisit({ job }: { job: Job }) {
  const router = useRouter();
  const client = useQueryClient();
  const toast = useToast();
  const profile = useProfile();
  const [coming, setComing] = useState(false);
  const arrived = job.status !== 'approved';
  const invoice = useQuery({
    queryKey: ['invoiceFor', profile.id, job.requestId],
    enabled: arrived,
    queryFn: () => getInvoiceIdFor(job.requestId!),
  });
  const open = (id: string) => router.push(`/invoice/${id}`);

  if (arrived) {
    return invoice.data ? (
      <Button label="Review the invoice" variant="secondary" onPress={() => open(invoice.data!)} />
    ) : null;
  }

  function skip() {
    setComing(true);
    // The email takes a moment, and still arrives if this screen has been left.
    setTimeout(() => {
      invoiceArrives({ userId: profile.id, client, toast, open }, job.requestId!).catch(() => {
        setComing(false);
        toast({ title: AUTH_ERRORS.offline });
      });
    }, PACE.visit);
  }

  return (
    <>
      <Text style={styles.waiting}>Waiting for the invoice email</Text>
      {process.env.EXPO_PUBLIC_DEMO === '1' ? (
        <Button
          label="Demo: skip to repair day"
          variant="secondary"
          disabled={coming}
          onPress={skip}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.subtitle, color: colors.ink },
  hero: { padding: space.lg, gap: space.md },
  headline: { ...type.title, color: colors.ink },
  part: { padding: space.lg, gap: space.xs },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  value: { ...type.body, color: colors.ink },
  note: { ...type.small, color: colors.slate500 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    padding: space.lg,
  },
  linkText: { flex: 1 },
  waiting: { ...type.body, color: colors.amber800 },
});
