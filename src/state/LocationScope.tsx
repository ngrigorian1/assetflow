// The location the person is looking at, shared by every tab.
import { useQuery } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { listLocations, type Location } from '@/data/locations';
import { headerSubtitle, scopeFilter, type SwitcherChoice } from '@/logic/scope';
import { useSession } from '@/session/SessionProvider';

type Scope = {
  locations: Location[];
  /** The one picked location, or null for "All locations". */
  selected: Location | null;
  /** Limit every list query to these ids. Null means every location. */
  scope: string[] | null;
  title: string;
  subtitle: string;
  select: (choice: SwitcherChoice) => void;
};

const ScopeContext = createContext<Scope | null>(null);

export function LocationScopeProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const profile = session.status === 'signedIn' ? session.profile : null;
  // Remember who picked, so the next person on this phone starts at "All locations".
  const [picked, setPicked] = useState<{ userId: string; choice: SwitcherChoice } | null>(null);
  const choice = profile && picked?.userId === profile.id ? picked.choice : 'all';

  const { data: locations = [] } = useQuery({
    queryKey: ['locations', profile?.id],
    queryFn: listLocations,
    enabled: profile !== null,
  });

  const userId = profile?.id;
  const select = useCallback(
    (next: SwitcherChoice) => {
      if (userId) setPicked({ userId, choice: next });
    },
    [userId],
  );

  const value = useMemo<Scope>(() => {
    const role = profile?.role ?? 'logger';
    const scope = scopeFilter(role, profile?.locationId ?? null, choice);
    const selected = scope ? (locations.find((l) => l.id === scope[0]) ?? null) : null;
    const name = selected?.name ?? (role === 'logger' ? (profile?.locationName ?? '') : null);
    return {
      locations,
      selected,
      scope,
      title: name ?? 'All locations',
      subtitle: headerSubtitle(role, name, locations.length),
      select,
    };
  }, [profile, choice, locations, select]);

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>;
}

export function useLocationScope(): Scope {
  const scope = useContext(ScopeContext);
  if (!scope) throw new Error('useLocationScope must be used inside LocationScopeProvider');
  return scope;
}
