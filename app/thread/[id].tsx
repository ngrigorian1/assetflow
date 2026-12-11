// "Emails with companies": one conversation per company, oldest first (SPEC 15.6).
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Header } from '@/components/Header';
import { useBack, useJob } from '@/components/job/useJob';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { getThread, type ThreadMessage } from '@/data/jobs';
import { useProfile } from '@/session/SessionProvider';
import { colors, radius, space, type } from '@/theme/tokens';

export default function Thread() {
  const back = useBack();
  const profile = useProfile();
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useJob(id);
  const query = useQuery({
    queryKey: ['thread', profile.id, id],
    queryFn: () => getThread(id, profile.orgId),
    refetchInterval: 4000,
  });

  // Emails are the admin's.
  if (profile.role !== 'admin') return null;

  return (
    <Screen
      header={
        <Header title="Emails with companies" subtitle={job.data?.machine.name} onBack={back} />
      }
    >
      <QueryState query={query}>
        {({ from, messages }) => {
          const companies = [...new Map(messages.map((m) => [m.providerId, m.company]))];
          return (
            <>
              {companies.map(([providerId, company]) => (
                <View key={providerId} style={styles.conversation}>
                  <Text accessibilityRole="header" style={styles.company}>
                    {company}
                  </Text>
                  {messages
                    .filter((m) => m.providerId === providerId)
                    .map((message) => (
                      <Message key={message.id} message={message} from={from} />
                    ))}
                </View>
              ))}
              {messages.some((m) => m.direction === 'in') ? null : (
                <Text style={styles.empty}>No replies yet.</Text>
              )}
              <Text style={styles.note}>
                AssetFlow emails companies for you. Their replies show up here.
              </Text>
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

function Message({ message, from }: { message: ThreadMessage; from: string }) {
  const ours = message.direction === 'out';
  const who = !ours
    ? message.company
    : message.fromAssistant
      ? 'AssetFlow, for you'
      : `You, from ${from}`;
  return (
    <View style={[styles.bubble, ours ? styles.ours : styles.theirs]}>
      <Text style={[styles.who, ours ? styles.whoOurs : null]}>{who}</Text>
      <Text style={[styles.body, ours ? styles.bodyOurs : null]}>{message.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conversation: { gap: space.sm },
  company: { ...type.subtitle, color: colors.ink },
  bubble: { maxWidth: '90%', borderRadius: radius.row, padding: space.md, gap: space.xs },
  ours: { alignSelf: 'flex-end', backgroundColor: colors.ink },
  theirs: {
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.slate200,
  },
  who: { ...type.small, color: colors.tealDark },
  whoOurs: { color: colors.slate300 },
  body: { ...type.small, color: colors.ink },
  bodyOurs: { color: colors.slate50 },
  empty: { ...type.body, color: colors.ink },
  note: { ...type.small, color: colors.slate500 },
});
