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
                    <View style={styles.grow}>
                      <Text style={styles.permission}>{permission}</Text>
                      <Text style={styles.hint}>
                        Lets them photograph and add new equipment at their location.
                      </Text>
                    </View>
                    <Toggle
                      label={`${member.name} can add equipment`}
                      value={member.canAddEquipment}
                      onChange={(value) =>
                        change.mutate(() => setCanAddEquipment(member.id, value))
                      }
                    />
                  </View>
                  <View style={styles.buttons}>
                    <SmallButton
                      label="Remove access"
                      tone="warn"
                      onPress={() => setAsking(member.id)}
                    />
                  </View>
                </>
              )}
            </View>
          );
        })}
      </Card>
    </>
  );
}

type SmallButtonProps = { label: string; onPress: () => void; tone?: 'warn' | 'danger' };

function SmallButton({ label, onPress, tone }: SmallButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.small,
        tone === 'warn' ? styles.warn : null,
        tone === 'danger' ? styles.danger : null,
      ]}
    >
      <Text
        style={[
          styles.smallText,
          tone === 'warn' ? styles.warnText : null,
          tone === 'danger' ? styles.dangerText : null,
        ]}
      >
        {label}
      </Text>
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
  hint: { ...type.small, color: colors.slate500 },
  question: { ...type.body, color: colors.red700 },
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
  warn: { borderColor: colors.red600 },
  warnText: { color: colors.red700 },
  danger: { backgroundColor: colors.red700, borderColor: colors.red700 },
  dangerText: { color: colors.white },
  link: { minHeight: target.min, minWidth: target.min, justifyContent: 'center' },
  linkText: { ...type.button, color: colors.tealDark },
});
