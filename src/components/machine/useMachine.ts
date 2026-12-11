import { useQuery } from '@tanstack/react-query';

import { getMachine } from '@/data/equipment';
import { useProfile } from '@/session/SessionProvider';

export function useMachine(id: string) {
  const { id: userId } = useProfile();
  return useQuery({ queryKey: ['machine', userId, id], queryFn: () => getMachine(id) });
}
