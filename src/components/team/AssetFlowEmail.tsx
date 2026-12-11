import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { getAssetFlowEmail } from '@/data/team';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, type } from '@/theme/tokens';

export function AssetFlowEmail() {
  const { orgId } = useProfile();
  const { data } = useQuery({
    queryKey: ['assetflow-email', orgId],
    queryFn: () => getAssetFlowEmail(orgId),
  });

  return (
    <Card>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          AssetFlow email
        </Text>
        <Text style={styles.body}>
          Repair companies get your requests from this address, and their replies land in the app.
        </Text>
        <View style={styles.address}>
          <Mail size={20} color={colors.navy} />
          <Text selectable style={styles.addressText}>
            {data ?? '…'}
          </Text>
        </View>
        <Text style={styles.hint}>
          Forward any receipt or invoice here and we file it on the right machine.
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { padding: space.lg, gap: space.md },
  heading: { ...type.subtitle, color: colors.ink },
  body: { ...type.body, color: colors.slate700 },
  address: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.chip,
    backgroundColor: colors.slate100,
  },
  addressText: { ...type.body, color: colors.ink, flex: 1 },
  hint: { ...type.small, color: colors.slate500 },
});
