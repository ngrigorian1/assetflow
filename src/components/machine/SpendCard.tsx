import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { spendShare } from '@/logic/equipment';
import { formatMoney } from '@/logic/money';
import { colors, space, type } from '@/theme/tokens';

import { useCountUp } from './useCountUp';

type Props = {
  spentCents: number;
  priceCents: number | null;
  /** What it was before an invoice was just attached, to count up from. */
  fromCents?: number | null;
};

export function SpendCard({ spentCents, priceCents, fromCents = null }: Props) {
  const shown = useCountUp(spentCents, fromCents);
  const share = priceCents ? spendShare(spentCents, priceCents) : null;
  return (
    <Card>
      <View style={styles.body}>
        <Text style={styles.spent}>
          {formatMoney(shown)} <Text style={styles.spentLabel}>spent on repairs</Text>
        </Text>
        {priceCents ? (
          <Text style={styles.sub}>Purchased for {formatMoney(priceCents)}</Text>
        ) : null}
        {share ? (
          <>
            <View
              style={styles.track}
              accessible
              accessibilityLabel={`Repairs equal ${share.percent} percent of the purchase price`}
            >
              <View
                style={[
                  styles.fill,
                  { width: `${Math.min(100, share.percent)}%` },
                  share.over ? styles.over : null,
                ]}
              />
            </View>
            <Text style={styles.sub}>{share.text}</Text>
          </>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.lg, gap: space.sm },
  spent: { ...type.display, color: colors.ink },
  spentLabel: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.slate200, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6, backgroundColor: colors.amber500 },
  over: { backgroundColor: colors.red600 },
});
