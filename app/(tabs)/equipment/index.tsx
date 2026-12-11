import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Package } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { listMachines } from '@/data/equipment';
import { equipmentStatus, groupByCategory } from '@/logic/equipment';
import { today } from '@/logic/today';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { useToast } from '@/state/ToastProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

export default function Equipment() {
  const router = useRouter();
  const toast = useToast();
  const profile = useProfile();
  const { title, scope, selected } = useLocationScope();
  const query = useQuery({
    queryKey: ['equipment', profile.id, scope],
    queryFn: () => listMachines(scope),
  });
  const canAdd = profile.role === 'admin' || profile.canAddEquipment;

  return (
    <Screen
      inTabs
      header={<Header title="Equipment" subtitle={title} />}
      footer={
        canAdd ? (
          <Button
            label="Add equipment"
            onPress={() => toast({ title: 'Not connected yet', sub: 'Arrives in M5.' })}
          />
        ) : undefined
      }
    >
      <QueryState query={query}>
        {(machines) =>
          machines.length === 0 ? (
            <View style={styles.empty}>
              <Package size={32} color={colors.slate500} />
              <Text style={styles.emptyTitle}>
                {selected ? `No equipment at ${selected.name} yet` : 'No equipment yet'}
              </Text>
              {canAdd ? (
                <Text style={styles.emptyText}>
                  Tap Add equipment below. Photograph a receipt or label and we fill in the rest.
                </Text>
              ) : null}
            </View>
          ) : (
            groupByCategory(machines).map((group) => (
              <View key={group.label} style={styles.group}>
                <Text accessibilityRole="header" style={styles.category}>
                  {group.label}
                </Text>
                {group.machines.map((machine) => {
                  const status = equipmentStatus(machine, today());
                  return (
                    <Pressable
                      key={machine.id}
                      onPress={() => router.push(`/equipment/${machine.id}`)}
                      accessibilityRole="button"
                      style={styles.row}
                    >
                      <View style={styles.text}>
                        <Text style={styles.name}>{machine.name}</Text>
                        {/* With every location on screen, each row says where it is. */}
                        {scope ? null : <Text style={styles.where}>{machine.locationName}</Text>}
                      </View>
                      <Text style={[styles.status, status.urgent ? styles.urgent : null]}>
                        {status.text}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))
          )
        }
      </QueryState>
      {canAdd ? null : (
        <Text style={styles.note}>
          Your admin decides who can add equipment. Ask them if you need a new machine added.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  category: { ...type.small, color: colors.slate500, paddingHorizontal: space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
  },
  text: { flex: 1 },
  name: { ...type.body, color: colors.ink },
  where: { ...type.small, color: colors.slate500 },
  status: { ...type.small, color: colors.slate500, flexShrink: 1, textAlign: 'right' },
  urgent: { color: colors.amber800 },
  empty: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
  emptyTitle: { ...type.subtitle, color: colors.ink, textAlign: 'center' },
  emptyText: { ...type.body, color: colors.slate600, textAlign: 'center' },
  note: { ...type.small, color: colors.slate500 },
});
