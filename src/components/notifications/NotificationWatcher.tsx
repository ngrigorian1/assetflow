// While the app is open: looks for new events, refreshes the screens, and pops up the
// ones an admin asked to be told about (SPEC 9).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { listNotifications, markRead } from '@/data/notifications';
import { loadPrefs } from '@/data/preferences';
import { notificationRoute, toToast } from '@/logic/notifications';
import { useProfile } from '@/session/SessionProvider';
import { useToast } from '@/state/ToastProvider';

const EVERY_MS = 5000;

export function NotificationWatcher() {
  const router = useRouter();
  const client = useQueryClient();
  const toast = useToast();
  const { id: userId, role } = useProfile();
  const { data } = useQuery({
    queryKey: ['notifications', userId],
    queryFn: listNotifications,
    refetchInterval: EVERY_MS,
  });
  const seen = useRef<{ userId: string; ids: Set<string> } | null>(null);

  useEffect(() => {
    if (!data) return;
    // What was already there when the app opened is not news.
    if (seen.current?.userId !== userId) {
      seen.current = { userId, ids: new Set(data.map((n) => n.id)) };
      return;
    }
    const before = seen.current.ids;
    const fresh = data.filter((n) => !before.has(n.id));
    if (!fresh.length) return;
    seen.current = { userId, ids: new Set([...before, ...fresh.map((n) => n.id)]) };
    void client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'notifications' });
    if (role !== 'admin') return;
    void loadPrefs(userId).then((wanted) => {
      const news = toToast(data, before, wanted);
      if (!news) return;
      toast({
        title: news.title,
        sub: news.body,
        onPress: () => {
          void markRead(news.id)
            .then(() => client.invalidateQueries({ queryKey: ['notifications'] }))
            .catch(() => {});
          router.push(notificationRoute(news, role));
        },
      });
    });
  }, [data, userId, role, client, router, toast]);

  return null;
}
