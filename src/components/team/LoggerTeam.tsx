import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, type } from '@/theme/tokens';

/** What a logger sees: a short explanation, no controls. */
export function LoggerTeam() {
  const { canAddEquipment, locationName } = useProfile();
  const abilities = [
    'Report a problem and try safe things first',
    'See upkeep reminders and visits',
    'Log a repair from an invoice',
    ...(canAddEquipment ? ['Add new equipment'] : []),
  ];

  return (
    <>
      <Card>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.heading}>
            What you can do
          </Text>
          {abilities.map((ability) => (
            <View key={ability} style={styles.item}>
              <View style={styles.tick}>
                <Check size={16} color={colors.ink} />
              </View>
              <Text style={styles.text}>{ability}</Text>
            </View>
          ))}
        </View>
      </Card>
      <Text style={styles.note}>
        {`You only see ${locationName}'s equipment. Your admin picks repair people and approves repairs.`}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  section: { padding: space.lg, gap: space.md },
  heading: { ...type.subtitle, color: colors.ink },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tick: {
    width: 24,
    height: 24,
    borderRadius: radius.control,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { ...type.body, color: colors.slate700, flex: 1 },
  note: { ...type.small, color: colors.slate600, paddingHorizontal: space.xs },
});
