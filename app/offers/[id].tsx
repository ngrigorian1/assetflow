// "Compare prices": the replies side by side, and approving one (SPEC 6.6, 15.6).
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorText } from '@/components/ErrorText';
import { Header } from '@/components/Header';
import { useBack, useJob } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { approveOffer, type Job } from '@/data/jobs';
import { formatMoney } from '@/logic/money';
import {
  lowestPrice,
  offersSubtitle,
  priced,
  shortName,
  sortOffers,
  type Offer,
  type Sort,
} from '@/logic/offers';
import { today } from '@/logic/today';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

const SORTS: { key: Sort; label: string }[] = [
  { key: 'lowest', label: 'Lowest price' },
  { key: 'soonest', label: 'Soonest visit' },
];

export default function Offers() {
  const router = useRouter();
  const back = useBack();
  const client = useQueryClient();
  const profile = useProfile();
  const isAdmin = profile.role === 'admin';
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useJob(id);
  const [sort, setSort] = useState<Sort>('lowest');
  const [approving, setApproving] = useState('');
  const [failed, setFailed] = useState(false);

  async function approve(job: Job, offer: Offer) {
    if (approving) return;
    setApproving(offer.quoteId);
    setFailed(false);
    try {
      await approveOffer(profile.orgId, job, offer);
      router.replace(`/approved/${job.requestId}?fresh=1`);
      // Not awaited: the lists refresh while the next screen is already up.
      void client.invalidateQueries({ queryKey: ['job'] });
      void client.invalidateQueries({ queryKey: ['openReports'] });
    } catch {
      setFailed(true);
      setApproving('');
    }
  }

  return (
    <Screen
      header={
        <Header
          title="Compare prices"
          subtitle={
            query.data && isAdmin ? offersSubtitle(query.data.offers.length, sort) : undefined
          }
          onBack={back}
        />
      }
    >
      <QueryState query={query}>
        {(job) => {
          if (!job) return null;
          const offers = sortOffers(job.offers, sort, today());
          const cheapest = lowestPrice(offers);
          const soonest = sortOffers(priced(job.offers), 'soonest', today())[0]?.quoteId;
          const several = priced(offers).length > 1;
          const waiting = job.companies.filter((c) => !c.replied);
          return (
            <>
              {isAdmin ? (
                <View style={styles.sorts}>
                  {SORTS.map((option) => (
                    <Pressable
                      key={option.key}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sort === option.key }}
                      onPress={() => setSort(option.key)}
                      style={[styles.chip, sort === option.key ? styles.chipOn : null]}
                    >
                      <Text style={styles.chipText}>{option.label}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {failed ? <ErrorText>{"Couldn't approve. Try again."}</ErrorText> : null}
              {isAdmin && !offers.length ? (
                <View style={styles.empty}>
                  <Text accessibilityRole="header" style={styles.heading}>
                    No replies yet
                  </Text>
                  <Text style={styles.text}>We will tell you the moment one arrives.</Text>
                </View>
              ) : null}
              {offers.map((offer, index) => (
                <View key={offer.quoteId} style={[styles.card, index === 0 ? styles.first : null]}>
                  {several && offer.priceCents !== null ? (
                    <View style={styles.badges}>
                      {offer.priceCents === cheapest ? (
                        <Text style={styles.badge}>Lowest price</Text>
                      ) : null}
                      {offer.quoteId === soonest ? <Text style={styles.badge}>Soonest</Text> : null}
                    </View>
                  ) : null}
                  <View style={styles.top}>
                    <Text accessibilityRole="header" style={styles.company}>
                      {offer.company}
                    </Text>
                    {offer.priceCents !== null ? (
                      <Text style={styles.price}>{formatMoney(offer.priceCents)}</Text>
                    ) : null}
                  </View>
                  {offer.priceCents === null ? (
                    <Text style={styles.text}>Replied. Read the email.</Text>
                  ) : null}
                  {offer.visit ? <Text style={styles.visit}>{offer.visit}</Text> : null}
                  {offer.fee ? <Text style={styles.text}>{offer.fee}</Text> : null}
                  {offer.terms ? <Text style={styles.text}>{offer.terms}</Text> : null}
                  {isAdmin && offer.priceCents !== null && !job.booking ? (
                    <Button
                      label={`Approve ${shortName(offer.company)}`}
                      variant={index === 0 ? 'primary' : 'secondary'}
                      disabled={!!approving}
                      onPress={() => approve(job, offer)}
                    />
                  ) : null}
                </View>
              ))}
              {!isAdmin ? (
                <Text style={styles.text}>
                  Your manager will pick a provider and approve the repair.
                </Text>
              ) : null}
              {waiting.length && !job.booking ? (
                <Text style={styles.text}>
                  {`Still waiting: ${waiting.map((c) => shortName(c.name)).join(', ')}`}
                </Text>
              ) : null}
              {isAdmin ? (
                <Button
                  label="Read the emails"
                  variant="secondary"
                  onPress={() => router.push(`/thread/${job.requestId}`)}
                />
              ) : null}
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sorts: { flexDirection: 'row', gap: space.sm },
  chip: {
    minHeight: target.min,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.slate300,
    backgroundColor: colors.white,
  },
  chipOn: { borderColor: colors.tealDark, borderWidth: 2, backgroundColor: colors.mint50 },
  chipText: { ...type.body, color: colors.ink },
  empty: { gap: space.xs, paddingVertical: space.xl },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.xs,
  },
  first: { borderWidth: 2, borderColor: colors.teal },
  badges: { flexDirection: 'row', gap: space.sm },
  badge: {
    ...type.small,
    color: colors.tealDeep,
    backgroundColor: colors.mint100,
    borderRadius: radius.control,
    paddingHorizontal: space.sm,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  company: { ...type.subtitle, flex: 1, color: colors.ink },
  price: { ...type.title, color: colors.ink },
  heading: { ...type.subtitle, color: colors.ink },
  visit: { ...type.body, color: colors.ink },
  text: { ...type.small, color: colors.slate600 },
});
