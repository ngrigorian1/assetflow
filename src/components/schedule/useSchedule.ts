// The Schedule's data and the three things you can do to a job.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { closeRepeat, getSchedule, removeTask } from '@/data/upkeep';
import { AUTH_ERRORS } from '@/logic/auth';
import { today } from '@/logic/today';
import { occurrences, scheduleItems, visibleFor, type Occurrence } from '@/logic/upkeep';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';
import { useToast } from '@/state/ToastProvider';

export function useSchedule() {
  const router = useRouter();
  const profile = useProfile();
  const { scope } = useLocationScope();
  const client = useQueryClient();
  const toast = useToast();
  const query = useQuery({
    queryKey: ['schedule', profile.id, scope],
    queryFn: () => getSchedule(scope),
  });

  // Coming back from sending a request or approving one, the jobs may have changed.
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const now = today();
  const mine = query.data
    ? visibleFor(profile, occurrences(query.data.tasks, query.data.exceptions, now))
    : [];
  const items = query.data ? scheduleItems(mine, query.data.visits, now) : [];

  const change = useMutation({
    mutationFn: (run: () => Promise<void>) => run(),
    onError: () => toast({ title: AUTH_ERRORS.offline }),
    // Equipment statuses follow the jobs too.
    onSettled: () => client.invalidateQueries(),
  });

  return {
    query,
    now,
    upkeep: mine,
    items,
    isAdmin: profile.role === 'admin',
    user: profile,
    showLocation: !scope,
    markDone: (o: Occurrence) =>
      change.mutate(async () => {
        await closeRepeat(profile.orgId, o.task.id, o.due, 'done');
        toast({ title: 'Marked done', sub: o.task.title });
      }),
    skip: (o: Occurrence) =>
      change.mutate(() => closeRepeat(profile.orgId, o.task.id, o.due, 'skipped')),
    remove: (o: Occurrence) => change.mutate(() => removeTask(o.task.id)),
    openRequest: (requestId: string) => router.push(`/job/${requestId}`),
    findTechnician: (o: Occurrence) =>
      router.push({
        pathname: '/request-service/[id]',
        params: { id: o.task.id, upkeep: '1' },
      }),
  };
}

export type ScheduleState = ReturnType<typeof useSchedule>;
