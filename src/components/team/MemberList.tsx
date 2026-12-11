// "Your team": what each logger may do, and removing their access.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Toggle } from '@/components/Toggle';
import { listLoggers, setCanAddEquipment, setRemoved, type Member } from '@/data/team';
import { AUTH_ERRORS } from '@/logic/auth';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';
import { colors, radius, space, target, type } from '@/theme/tokens';

export function MemberList() {
  const { id: userId } = useProfile();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<string | null>(null);
  const key = ['loggers', userId];
  const { data: members = [] } = useQuery({ queryKey: key, queryFn: listLoggers });

  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onError: () => toast({ title: AUTH_ERRORS.offline }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const restore = (member: Member) => change.mutate(() => setRemoved(member.id, false));

  function remove(member: Member) {
    setAsking(null);
    change.mutate(async () => {
      await setRemoved(member.id, true);
      toast({
        title: `${member.name} removed`,
        sub: 'Create a new access code to add them again.',
        onUndo: () => restore(member),
      });
    });
  }

  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        Your team
      </Text>
      <Card>
        {members.map((member, index) => {
          const first = member.name.split(' ')[0];
          const permission = `Can add equipment · ${member.canAddEquipment ? 'On' : 'Off'}`;
          return (
            <View key={member.id} style={[styles.member, index > 0 ? styles.divided : null]}>
              <View>
                <Text style={styles.name}>{member.name}</Text>
                <Text style={styles.sub}>Logger · {member.locationName}</Text>
              </View>
              {member.removed ? (
                <View style={styles.line}>
                  <Text style={[styles.sub, styles.grow]}>
                    Access removed. They cannot sign in.
                  </Text>
                  <Pressable
                    onPress={() => restore(member)}
                    accessibilityRole="button"
                    accessibilityLabel={`Undo removing ${member.name}`}
                    style={styles.link}
                  >
                    <Text style={styles.linkText}>Undo</Text>
                  </Pressable>
                </View>
              ) : asking === member.id ? (
                <>
                  <Text style={styles.question}>
                    {`Remove ${first}'s access? They'll be signed out and their sign-up code stops working.`}
                  </Text>
                  <View style={styles.buttons}>
                    <SmallButton label="Keep" onPress={() => setAsking(null)} />
                    <SmallButton label="Remove" tone="danger" onPress={() => remove(member)} />
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.line}>
                    <Text style={[styles.permission, styles.grow]}>{permission}</Text>
                    <Toggle
                      label={`${member.name} can add equipment`}
                      value={member.canAddEquipment}
                      onChange={(value) =>
                        change.mutate(() => setCanAddEquipment(member.id, value))
                      }
                    />
                  </View>
                  <Pressable
                    onPress={() => setAsking(member.id)}
                    accessibilityRole="button"
                    style={styles.removeLink}
                  >
                    <Text style={styles.removeText}>Remove access</Text>
                  </Pressable>
                </>
              )}
            </View>
          );
        })}
      </Card>
    </>
  );
}

type SmallButtonProps = { label: string; onPress: () => void; tone?: 'danger' };

function SmallButton({ label, onPress, tone }: SmallButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.small, tone === 'danger' ? styles.danger : null]}
    >
      <Text style={[styles.smallText, tone === 'danger' ? styles.dangerText : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { ...type.body, color: colors.ink, paddingHorizontal: space.xs },
  member: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  name: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grow: { flex: 1 },
  permission: { ...type.small, color: colors.slate700 },
  question: { ...type.body, color: colors.red700 },
  // Still 44 tall to tap; the negative margins stop that height looking like a gap.
  removeLink: {
    alignSelf: 'flex-start',
    minHeight: target.min,
    justifyContent: 'center',
    marginTop: -space.md,
    marginBottom: -space.sm,
  },
  removeText: { ...type.small, color: colors.red700 },
  buttons: { flexDirection: 'row', gap: space.sm },
  small: {
    minHeight: target.min,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.slate400,
    backgroundColor: colors.white,
  },
  smallText: { ...type.body, color: colors.ink },
  danger: { backgroundColor: colors.red700, borderColor: colors.red700 },
  dangerText: { color: colors.white },
  link: { minHeight: target.min, minWidth: target.min, justifyContent: 'center' },
  linkText: { ...type.button, color: colors.tealDark },
});
