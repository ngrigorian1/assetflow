// "Notifications" (SPEC 9).
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Header } from '@/components/Header';
import { useBack } from '@/components/job/useJob';
import { useNotifications } from '@/components/notifications/useNotifications';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { markRead } from '@/data/notifications';
import { notificationRoute, timeAgo, type Notification } from '@/logic/notifications';
import { useProfile } from '@/session/SessionProvider';
import { colors, space, target, type } from '@/theme/tokens';

export default function Notifications() {
  const router = useRouter();
  const back = useBack();
  const client = useQueryClient();
  const { role } = useProfile();
  const { query, list } = useNotifications();

  function open(n: Notification) {
    if (!n.read) {
      // Opening it matters more than the dot, so a failure here is not worth interrupting.
      void markRead(n.id)
        .then(() => client.invalidateQueries({ queryKey: ['notifications'] }))
        .catch(() => {});
    }
    router.push(notificationRoute(n, role));
  }

  return (
    <Screen header={<Header title="Notifications" onBack={back} />}>
      <QueryState query={query}>
        {() =>
          list.length ? (
            <Card>
              {list.map((n, index) => (
                <Pressable
                  key={n.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}, ${n.body}`}
                  onPress={() => open(n)}
                  style={[styles.row, index > 0 ? styles.divided : null]}
                >
                  <View style={[styles.dot, n.read ? null : styles.unread]} />
                  <View style={styles.text}>
                    <Text style={styles.title}>{n.title}</Text>
                    <Text style={styles.sub}>{n.body}</Text>
                  </View>
                  <Text style={styles.sub}>{timeAgo(n.createdAt, new Date())}</Text>
                </Pressable>
              ))}
            </Card>
          ) : (
            <View style={styles.empty}>
              <Bell size={32} color={colors.slate400} />
              <Text accessibilityRole="header" style={styles.emptyTitle}>
                Nothing new
              </Text>
              <Text style={styles.emptyLine}>
                Replies from repair companies and invoices we find will show up here.
              </Text>
            </View>
          )
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: target.rowWithSub,
    padding: space.lg,
  },
  divided: { borderTopWidth: 1, borderTopColor: colors.slate200 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  unread: { backgroundColor: colors.teal },
  text: { flex: 1 },
  title: { ...type.body, color: colors.ink },
  sub: { ...type.small, color: colors.slate500 },
  empty: { alignItems: 'center', gap: space.sm, paddingTop: space.xl },
  emptyTitle: { ...type.title, color: colors.ink },
  emptyLine: { ...type.body, color: colors.slate600, textAlign: 'center' },
});
