import { useRouter } from 'expo-router';
import { Plus, Wrench } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Row } from '@/components/Row';
import { useLocationScope } from '@/state/LocationScope';
import { useToast } from '@/state/ToastProvider';
import { colors, space, target, type } from '@/theme/tokens';

import { AssetFlowEmail } from './AssetFlowEmail';
import { InviteCard } from './InviteCard';
import { MemberList } from './MemberList';
import { NotifySettings } from './NotifySettings';

export function AdminTeam() {
  const router = useRouter();
  const toast = useToast();
  const { locations } = useLocationScope();
  const count = `${locations.length} ${locations.length === 1 ? 'location' : 'locations'} now`;

  return (
    <>
      <InviteCard />
      <Card>
        <Row
          title="Add a location"
          sub={count}
          left={<Plus size={22} color={colors.navy} />}
          onPress={() => router.push('/add-location')}
        />
      </Card>
      <AssetFlowEmail />
      <Card>
        <Row
          title="Repair companies"
          sub="Your usual and approved list"
          left={<Wrench size={22} color={colors.navy} />}
          onPress={() => router.push('/providers')}
        />
      </Card>
      <NotifySettings />
      {process.env.EXPO_PUBLIC_DEMO === '1' ? (
        <Pressable
          onPress={() => toast({ title: 'Not connected yet', sub: 'Arrives in M14.' })}
          accessibilityRole="button"
          style={styles.reset}
        >
          <Text style={styles.resetText}>Reset demo data</Text>
        </Pressable>
      ) : null}
      <MemberList />
      <View>
        <Text style={styles.note}>
          {
            "Loggers only see their own location's equipment. They can report problems, work through things to try, see the schedule and log invoices."
          }
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  reset: { minHeight: target.min, alignItems: 'center', justifyContent: 'center' },
  resetText: { ...type.small, color: colors.slate500 },
  note: { ...type.small, color: colors.slate600, paddingHorizontal: space.xs },
});
