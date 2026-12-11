import { useQuery } from '@tanstack/react-query';

import { listNotifications } from '@/data/notifications';
import { inScope } from '@/logic/notifications';
import { useProfile } from '@/session/SessionProvider';
import { useLocationScope } from '@/state/LocationScope';

/** This person's notifications for the location being looked at. */
export function useNotifications() {
  const profile = useProfile();
  const { scope } = useLocationScope();
  const query = useQuery({
    queryKey: ['notifications', profile.id],
    queryFn: listNotifications,
  });
  return { query, list: inScope(query.data ?? [], scope) };
}
