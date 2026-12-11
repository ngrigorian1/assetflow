// "Service brief": a one-minute read before the technician arrives (SPEC 6.8).
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { useBack, useJob } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { integrations } from '@/integrations';
import type { Brief } from '@/integrations/types';
import { formatMoney } from '@/logic/money';
import { shortName } from '@/logic/offers';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

export default function ServiceBrief() {
  const router = useRouter();
  const back = useBack();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const offer = job.data?.offers.find((o) => o.quoteId === job.data?.chosenQuoteId);
  const short = offer ? shortName(offer.company) : '';

  const brief = useQuery({
    queryKey: ['brief', profile.id, id, offer?.quoteId],
    enabled: !!offer,
    queryFn: () =>
      integrations.generateServiceBrief(
        {
          companyShortName: short,
          visitText: offer!.visit ?? '',
          feeText: offer!.fee ?? '',
          priceCents: offer!.priceCents!,
          terms: offer!.terms ?? '',
          reportId: job.data!.reportId ?? undefined,
        },
        job.data!.machine.history,
      ),
  });

  // The brief quotes prices, which are the admin's.
  if (profile.role !== 'admin') return null;

  return (
    <Screen
      header={
        <Header
          title="Service brief"
          subtitle={offer ? [offer.company, offer.visit].filter(Boolean).join(' · ') : undefined}
          onBack={back}
        />
      }
      footer={
        offer ? (
          <Button
            label="Open the email thread"
            variant="secondary"
            onPress={() => router.push(`/thread/${id}`)}
          />
        ) : undefined
      }
    >
      {offer ? (
        <QueryState query={brief}>
          {(data) => <Sections brief={data} machine={job.data!.machine.name} short={short} />}
        </QueryState>
      ) : (
        <QueryState query={job}>{() => null}</QueryState>
      )}
    </Screen>
  );
}

function Sections({ brief, machine, short }: { brief: Brief; machine: string; short: string }) {
  const [asked, setAsked] = useState<string[]>([]);
  const agreed = [
    ['Visit', brief.agreed.visit],
    ['Estimate', brief.agreed.estimate],
    ['Parts', brief.agreed.parts],
    ['Guarantee', brief.agreed.guarantee],
  ];
  return (
    <>
      <View style={styles.intro}>
        <Text style={styles.value}>A one-minute read before they arrive</Text>
        <Text style={styles.text}>
          {`Based on your ${machine.toLowerCase()}'s history and what ${short} agreed to by email. Most charges are fair. These are the ones worth understanding before you approve work.`}
        </Text>
      </View>

      <Heading>What they agreed to</Heading>
      <Card>
        {agreed.map(([label, value], index) => (
          <View key={label} style={[styles.part, index > 0 ? styles.divided : null]}>
            <Text style={styles.note}>{label}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </Card>

      <Heading>Typical for this repair</Heading>
      <Card>
        <View style={styles.part}>
          <Text style={styles.range}>
            {`${formatMoney(brief.typical.lowCents)} to ${formatMoney(brief.typical.highCents)}`}
          </Text>
          <Text style={styles.note}>{`total, ${brief.typical.area}`}</Text>
          <Text style={styles.text}>{brief.typical.note}</Text>
        </View>
      </Card>

      {brief.history.length ? (
        <>
          <Heading>From your history</Heading>
          <Titled items={brief.history} />
        </>
      ) : null}

      <Heading>What to watch for</Heading>
      <Titled items={brief.watchFor} />

      <Heading>Questions to ask</Heading>
      <Card>
        {brief.questions.map((question, index) => {
          const done = asked.includes(question);
          return (
            <Pressable
              key={question}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              onPress={() =>
                setAsked(done ? asked.filter((q) => q !== question) : [...asked, question])
              }
              style={[styles.question, index > 0 ? styles.divided : null]}
            >
              <View style={[styles.box, done ? styles.boxOn : null]}>
                {done ? <Check size={16} color={colors.white} strokeWidth={3} /> : null}
              </View>
              <Text style={[styles.value, styles.questionText]}>{question}</Text>
            </Pressable>
          );
        })}
      </Card>

      <Text style={styles.text}>
        If the price changes on site, ask them to email the new total to AssetFlow before you
        approve it. It lands in your thread.
      </Text>
      <Text style={styles.note}>
        Estimates come from similar repairs and your own history. The cause and final cost are not
        known until the technician looks.
      </Text>
    </>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}

function Titled({ items }: { items: { title: string; detail: string }[] }) {
  return (
    <Card>
      {items.map((item, index) => (
        <View key={item.title} style={[styles.part, index > 0 ? styles.divided : null]}>
          <Text style={styles.value}>{item.title}</Text>
          <Text style={styles.text}>{item.detail}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  intro: { gap: space.xs },
  heading: { ...type.subtitle, color: colors.ink },
  part: { padding: space.lg, gap: space.xs },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  value: { ...type.body, color: colors.ink },
  text: { ...type.small, color: colors.slate600 },
  note: { ...type.small, color: colors.slate500 },
  range: { ...type.title, color: colors.ink },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.row,
    padding: space.lg,
  },
  questionText: { flex: 1 },
  box: {
    width: 24,
    height: 24,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.slate400,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.tealDark, borderColor: colors.tealDark },
});
