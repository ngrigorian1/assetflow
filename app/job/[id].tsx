// "Repair request": how far along it is and who has answered (SPEC 6.6, 15.6).
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { RepairSteps } from '@/components/job/RepairSteps';
import { useBack, useJob } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import type { Job } from '@/data/jobs';
import { simulateReplies } from '@/data/replies';
import { isDemo } from '@/logic/demo';
import { formatMoney } from '@/logic/money';
import {
  compareLabel,
  jobSummary,
  priced,
  repairStage,
  shortFee,
  shortVisit,
} from '@/logic/offers';
import { useProfile } from '@/session/SessionProvider';
import { colors, space, target, type } from '@/theme/tokens';

export default function JobScreen() {
  const router = useRouter();
  const back = useBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isAdmin = useProfile().role === 'admin';
  const query = useJob(id);
  const job = query.data;

  let footer = null;
  // A finished repair has nothing left to do.
  if (job && isAdmin && repairStage(job.status) < 4) {
    if (!job.requestId) {
      footer = (
        <Button
          label="Get repair quotes"
          onPress={() => router.push(`/request-service/${job.reportId}`)}
        />
      );
    } else if (job.booking) {
      footer = (
        <Button
          label="See booking details"
          onPress={() => router.push(`/approved/${job.requestId}`)}
        />
      );
    } else {
      const waiting = job.status === 'sent' || job.status === 'replied';
      footer = (
        <>
          <Button
            label={compareLabel(job.offers)}
            disabled={!priced(job.offers).length}
            onPress={() => router.push(`/offers/${job.requestId}`)}
          />
          {isDemo() && waiting && job.companies.some((c) => !c.replied) ? (
            <SimulateReplies requestId={job.requestId} />
          ) : null}
        </>
      );
    }
  }

  return (
    <Screen
      header={
        <Header
          title="Repair request"
          subtitle={job ? `${job.machine.name} · ${job.machine.locationName}` : undefined}
          onBack={back}
        />
      }
      footer={footer}
    >
      <QueryState query={query}>
        {(data) => (data ? <Body job={data} isAdmin={isAdmin} /> : null)}
      </QueryState>
    </Screen>
  );
}

function Body({ job, isAdmin }: { job: Job; isAdmin: boolean }) {
  const router = useRouter();
  const replied = job.companies.filter((c) => c.replied).length;
  const waiting = job.status === 'sent' || job.status === 'replied';
  return (
    <>
      <Card>
        <View style={styles.progress}>
          <RepairSteps stage={repairStage(job.status)} />
          <Text style={styles.summary}>
            {repairStage(job.status) === 4
              ? 'This repair is done.'
              : jobSummary({ isAdmin, sent: job.companies.length, replied, offers: job.offers })}
          </Text>
        </View>
      </Card>
      {job.companies.length ? (
        <>
          <Text accessibilityRole="header" style={styles.heading}>
            Companies
          </Text>
          <Card>
            {job.companies.map((company, index) => {
              const offer = job.offers.find((o) => o.providerId === company.providerId);
              const hasPrice = offer?.priceCents != null;
              let line = 'Email sent · waiting';
              if (hasPrice) {
                line =
                  [
                    offer.visit ? shortVisit(offer.visit) : null,
                    offer.fee ? shortFee(offer.fee) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Replied';
              } else if (company.replied) {
                line = offer ? 'Replied. Read the email.' : 'Replied';
              }
              const row = (
                <>
                  <View style={styles.text}>
                    <Text style={styles.name}>{company.name}</Text>
                    <Text style={styles.sub}>{line}</Text>
                  </View>
                  {hasPrice ? (
                    <Text style={styles.price}>{formatMoney(offer.priceCents!)}</Text>
                  ) : null}
                  {isAdmin ? <ChevronRight size={20} color={colors.slate400} /> : null}
                </>
              );
              const style = [
                styles.row,
                index > 0 ? styles.divided : null,
                hasPrice ? styles.priced : null,
              ];
              // Offers and emails are the admin's.
              return isAdmin ? (
                <Pressable
                  key={company.providerId}
                  accessibilityRole="button"
                  onPress={() => router.push(`/${hasPrice ? 'offers' : 'thread'}/${job.requestId}`)}
                  style={style}
                >
                  {row}
                </Pressable>
              ) : (
                <View key={company.providerId} style={style}>
                  {row}
                </View>
              );
            })}
          </Card>
        </>
      ) : null}
      {isAdmin && waiting ? (
        <Text style={styles.note}>Replies you get by email are read for you.</Text>
      ) : null}
      {!isAdmin && waiting ? (
        <Text style={styles.note}>
          Your manager is waiting for prices and will pick a repair person.
        </Text>
      ) : null}
    </>
  );
}

function SimulateReplies({ requestId }: { requestId: string }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function simulate() {
    setBusy(true);
    setFailed(false);
    try {
      await simulateReplies(requestId);
      // The job, the lists and the notifications all changed.
      await client.invalidateQueries();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {failed ? <ErrorText>Couldn&apos;t simulate replies. Try again.</ErrorText> : null}
      <Button
        label="DEMO: Simulate replies"
        variant="secondary"
        disabled={busy}
        onPress={simulate}
      />
    </>
  );
}

const styles = StyleSheet.create({
  progress: { padding: space.lg, gap: space.md },
  summary: { ...type.body, color: colors.ink },
  heading: { ...type.subtitle, color: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  priced: { backgroundColor: colors.mint50 },
  text: { flex: 1 },
  name: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  price: { ...type.subtitle, color: colors.ink },
  note: { ...type.small, color: colors.slate600 },
});
