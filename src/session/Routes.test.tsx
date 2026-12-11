// Which screen people land on, using the real router.
import { act } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { Routes } from './Routes';

let mockStatus = 'signedOut';
const mockListeners = new Set<() => void>();

jest.mock('./SessionProvider', () => ({
  useSession: () => ({
    status: jest.requireActual<typeof import('react')>('react').useSyncExternalStore(
      (listener: () => void) => {
        mockListeners.add(listener);
        return () => mockListeners.delete(listener);
      },
      () => mockStatus,
    ),
    retry: () => {},
  }),
}));

const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>;
  };

const app = {
  _layout: Routes,
  '(tabs)/index': page('Home screen'),
  team: page('Team screen'),
  'add-location': page('Add location screen'),
  'add-equipment': page('Add equipment screen'),
  'documents/[id]': page('Documents screen'),
  sent: page('Sent screen'),
  'report-problem': page('Report screen'),
  'things-to-try/[id]': page('Things to try screen'),
  'request-service/[id]': page('Request service screen'),
  'dispatch/[id]': page('Dispatch screen'),
  providers: page('Providers screen'),
  'dev-tools': page('Dev tools screen'),
  'sign-in': page('Log in screen'),
  join: page('Join screen'),
};

async function setStatus(status: string) {
  await act(async () => {
    mockStatus = status;
    mockListeners.forEach((listener) => listener());
  });
}

it('opens on Log in when signed out', async () => {
  mockStatus = 'signedOut';
  await renderRouter(app, { initialUrl: '/' });
  expect(screen).toHavePathname('/sign-in');
});

it('goes to Home after signing in, and back to Log in after signing out', async () => {
  mockStatus = 'signedOut';
  await renderRouter(app, { initialUrl: '/' });
  await setStatus('signedIn');
  expect(screen).toHavePathname('/');
  await setStatus('signedOut');
  expect(screen).toHavePathname('/sign-in');
});
