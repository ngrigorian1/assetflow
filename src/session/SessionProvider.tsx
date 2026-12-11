import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import * as auth from '@/data/auth';
import { getSupabase } from '@/data/supabase';
import type { JoinForm } from '@/logic/auth';

type State =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; profile: auth.Profile };

type Session = State & {
  signIn: (username: string, password: string) => Promise<void>;
  join: (form: JoinForm) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const queryClient = useQueryClient();

  // On launch, pick up where the person left off.
  useEffect(() => {
    let cancelled = false;
    async function restore(): Promise<State> {
      const { data } = await getSupabase().auth.getSession();
      if (!data.session) return { status: 'signedOut' };
      const profile = await auth.loadProfile(data.session.user.id);
      if (profile) return { status: 'signedIn', profile };
      await auth.signOut();
      return { status: 'signedOut' };
    }
    restore()
      .catch((): State => ({ status: 'offline' }))
      .then((next) => {
        if (!cancelled) setState(next);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // If Supabase ends the session (for example access was removed), go to Sign In.
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined;
    try {
      subscription = getSupabase().auth.onAuthStateChange((event) => {
        if (event !== 'SIGNED_OUT') return;
        // The next person on this phone must not see this person's data.
        queryClient.clear();
        setState({ status: 'signedOut' });
      }).data.subscription;
    } catch {
      // .env is not filled in; restore() already shows the offline screen.
    }
    return () => subscription?.unsubscribe();
  }, [queryClient]);

  // When the app comes back to the front, make sure the person still has access
  // and pick up changes the admin made (for example "can add equipment").
  const userId = state.status === 'signedIn' ? state.profile.id : null;
  useEffect(() => {
    if (!userId) return;
    const watcher = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      auth
        .loadProfile(userId)
        .then(async (profile) => {
          if (profile) setState({ status: 'signedIn', profile });
          else await auth.signOut();
        })
        // No connection: leave things as they are.
        .catch(() => {});
    });
    return () => watcher.remove();
  }, [userId]);

  const signIn = useCallback(async (username: string, password: string) => {
    const profile = await auth.signInWithUsername(username, password);
    setState({ status: 'signedIn', profile });
  }, []);

  const join = useCallback(
    async (form: JoinForm) => {
      await auth.createAccount(form);
      await signIn(form.username, form.password);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    await auth.signOut();
    queryClient.clear();
    setState({ status: 'signedOut' });
  }, [queryClient]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(
    () => ({ ...state, signIn, join, signOut, retry }),
    [state, signIn, join, signOut, retry],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside SessionProvider');
  return session;
}

/** For screens behind the sign-in wall: role, orgId, locationId, name. */
export function useProfile(): auth.Profile {
  const session = useSession();
  if (session.status !== 'signedIn') throw new Error('useProfile needs a signed-in person');
  return session.profile;
}
