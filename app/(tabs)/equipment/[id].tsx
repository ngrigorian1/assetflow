// A machine's page (`Asset_Detail`).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { CoverageCard } from '@/components/machine/CoverageCard';
import { History } from '@/components/machine/History';
import { SpendCard } from '@/components/machine/SpendCard';
import { useMachine } from '@/components/machine/useMachine';
import { QueryState } from '@/components/QueryState';
import { Row } from '@/components/Row';
import { Screen } from '@/components/Screen';
import { emailCompany, getBusinessName, getInvoiceNumber, type Machine } from '@/data/equipment';
import { AUTH_ERRORS } from '@/logic/auth';
import {
  attachedLine,
  coverageEmail,
  coverageQuestion,
  machineNoun,
} from '@/logic/coverageQuestion';
import { documentsSummary, machineLine, repairOrReplaceChip, repairTotal } from '@/logic/equipment';
import { today } from '@/logic/today';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, space, type } from '@/theme/tokens';

export default function AssetDetail() {
  const router = useRouter();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const query = useMachine(id);

  return (
    <Screen
      inTabs
      footer={
        query.data ? (
          <Button
            label="Report a problem"
            onPress={() => router.push({ pathname: '/report-problem', params: { machine: id } })}
          />
        ) : undefined
      }
      header={
        <Header
          title=""
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/equipment'))}
        />
      }
    >
      <QueryState query={query}>
        {(machine) =>
          machine ? <Details machine={machine} from={from ? Number(from) : null} /> : null
        }
      </QueryState>
    </Screen>
  );
}

function Details({ machine, from }: { machine: Machine; from: number | null }) {
  const router = useRouter();
  const toast = useToast();
  const profile = useProfile();
  const isAdmin = profile.role === 'admin';
  const [busy, setBusy] = useState(false);
  const spent = repairTotal(machine.repairs);
  const question = isAdmin ? coverageQuestion(machine.coverage, machine.repairs, today()) : null;
  const company = machine.repairs.find((r) => r.id === question?.repairId)?.company;
  const later = (milestone: string) => () =>
    toast({ title: 'Not connected yet', sub: `Arrives in ${milestone}.` });

  async function ask() {
    if (!question || !company || busy) return;
    setBusy(true);
    try {
      const [number, business] = await Promise.all([
        getInvoiceNumber(question.repairId),
        getBusinessName(profile.orgId),
      ]);
      const attached = attachedLine(number, machine.serial);
      const email = coverageEmail({
        question: question.question,
        machineName: machine.name,
        attached,
        business,
      });
      await emailCompany(profile.orgId, company, email.subject, email.body);
      router.push({
        pathname: '/sent',
        params: {
          company: company.name,
          question: question.question,
          attached,
          noun: machineNoun(machine.name),
        },
      });
    } catch {
      toast({ title: AUTH_ERRORS.offline });
    } finally {
      setBusy(false);
    }
  }

  const documents = documentsSummary(machine.documents);

  return (
    <>
      <View>
        <Text accessibilityRole="header" style={styles.name}>
          {machine.name}
        </Text>
        <Text style={styles.sub}>{machineLine(machine)}</Text>
      </View>
      <SpendCard spentCents={spent} priceCents={machine.priceCents} fromCents={from} />
      {machine.coverage.length > 0 ? (
        <CoverageCard
          coverage={machine.coverage}
          ask={question && company ? { label: question.link, onPress: ask, busy } : undefined}
        />
      ) : null}
      {machine.repairs.length > 0 ? <History repairs={machine.repairs} /> : null}
      <Card>
        <Row
          title="Documents"
          sub={documents || undefined}
          onPress={() =>
            router.push({
              pathname: '/documents/[id]',
              // An invoice was just attached, so point it out.
              params: from === null ? { id: machine.id } : { id: machine.id, fresh: '1' },
            })
          }
        />
        <Row
          title="Log a repair"
          sub="Snap an invoice"
          onPress={() => router.push(`/log-repair/${machine.id}`)}
          divided
        />
        {isAdmin ? (
          <Row
            title="Repair or replace?"
            sub={repairOrReplaceChip(spent)}
            onPress={later('M12')}
            divided
          />
        ) : null}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  name: { ...type.display, color: colors.ink, marginBottom: space.xs },
  sub: { ...type.small, color: colors.slate500 },
});
