// The repair shown by Job, Offers, Approved and the brief. Refetched every few seconds so
// replies appear on their own.
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { getJob } from '@/data/jobs';
import { useProfile } from '@/session/SessionProvider';

const REFRESH_MS = 4000;

export function useJob(id: string) {
  const profile = useProfile();
  return useQuery({
    queryKey: ['job', profile.id, id],
    queryFn: () => getJob(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'sent' || status === 'replied' ? REFRESH_MS : false;
    },
  });
}

/** Back, or Home when this screen was opened directly. */
export function useBack() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}
