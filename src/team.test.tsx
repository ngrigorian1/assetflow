// Team, Add a location and the location header, with the server replaced by fakes.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LocationHeader } from '@/components/LocationHeader';
import { ScopedList } from '@/components/ScopedList';
import type { Profile } from '@/data/auth';
import { addLocation, DuplicateLocationError } from '@/data/locations';
import { createAccessCode, listLoggers, setRemoved } from '@/data/team';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import AddLocation from '../app/add-location';
import Team from '../app/team';

const admin: Profile = {
  id: 'u-dana',
  orgId: 'org',
  role: 'admin',
  name: 'Dana R.',
  username: 'dana',
  locationId: null,
  locationName: null,
  canAddEquipment: true,
};
const logger: Profile = {
  ...admin,
  id: 'u-maria',
  role: 'logger',
  name: 'Maria S.',
  username: 'maria',
  locationId: 'bur',
  locationName: 'Burbank',
};

let mockProfile = admin;
jest.mock('@/session/SessionProvider', () => ({
  useSession: () => ({ status: 'signedIn', profile: mockProfile, signOut: jest.fn() }),
  useProfile: () => mockProfile,
}));
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, Redirect: () => null }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockCopy = jest.fn(async () => true);
jest.mock('expo-clipboard', () => ({ setStringAsync: (...args: []) => mockCopy(...args) }));
jest.mock('@/data/locations', () => ({
  DuplicateLocationError: class extends Error {},
  listLocations: jest.fn(async () => [
    { id: 'bur', name: 'Burbank', address: '1 Olive Ave' },
    { id: 'gle', name: 'Glendale', address: '2 Brand Blvd' },
  ]),
  addLocation: jest.fn(),
}));
jest.mock('@/data/team', () => ({
  listLoggers: jest.fn(),
  setRemoved: jest.fn(async () => {}),
  setCanAddEquipment: jest.fn(async () => {}),
  createAccessCode: jest.fn(async () => 'ABC-234'),
  getAssetFlowEmail: jest.fn(async () => 'maplegrill@jobs.assetflow.example'),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(page: ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <LocationScopeProvider>
          <ToastProvider>{page}</ToastProvider>
        </LocationScopeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const maria = {
  id: 'u-maria',
  name: 'Maria S.',
  locationName: 'Burbank',
  canAddEquipment: true,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = admin;
  jest.mocked(listLoggers).mockResolvedValue([maria]);
});

describe('location header', () => {
  const rows = jest.fn(async (scope: string[] | null) => {
    const all = [
      { id: '1', title: 'Walk-in freezer', locationName: 'Burbank' },
      { id: '2', title: 'Ice machine', locationName: 'Glendale' },
    ];
    const names: Record<string, string> = { bur: 'Burbank', gle: 'Glendale' };
    return scope ? all.filter((r) => scope.some((id) => names[id] === r.locationName)) : all;
  });
  const page = (
    <>
      <LocationHeader />
      <ScopedList name="equipment" load={rows} empty={() => 'No equipment yet'} />
    </>
  );

  it('lets the admin switch, and the list follows', async () => {
    await show(page);
    // All locations: every machine, each tagged with where it is.
    await waitFor(() => expect(screen.getByText('Walk-in freezer')).toBeTruthy());
    expect(screen.getByText('Ice machine')).toBeTruthy();
    expect(screen.getByText('Admin · 2 locations')).toBeTruthy();
    expect(screen.getByText('Glendale')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'All locations. Switch location' }));
    expect(screen.getByText('Every location together')).toBeTruthy();
    expect(screen.getByText('2 Brand Blvd')).toBeTruthy();
    await fireEvent.press(screen.getByText('2 Brand Blvd'));

    await waitFor(() => expect(screen.queryByText('Walk-in freezer')).toBeNull());
    await waitFor(() => expect(screen.getByText('Ice machine')).toBeTruthy());
    expect(screen.getByText('Admin · Glendale')).toBeTruthy();
    expect(rows).toHaveBeenLastCalledWith(['gle']);
  });

  it('gives a logger no switcher and only their location', async () => {
    mockProfile = logger;
    await show(page);
    await waitFor(() => expect(screen.getByText('Walk-in freezer')).toBeTruthy());
    expect(screen.queryByText('Ice machine')).toBeNull();
    expect(screen.queryByRole('button', { name: /Switch location/ })).toBeNull();
    expect(screen.getByText('Logger · Burbank')).toBeTruthy();
    expect(rows).toHaveBeenCalledWith(['bur']);
    expect(rows).not.toHaveBeenCalledWith(null);
  });
});

describe('Team', () => {
  it('gives a logger the explanation and Sign out, with no controls', async () => {
    mockProfile = logger;
    await show(<Team />);
    expect(screen.getByText('What you can do')).toBeTruthy();
    expect(screen.getByText('Add new equipment')).toBeTruthy();
    expect(
      screen.getByText(
        "You only see Burbank's equipment. Your admin picks repair people and approves repairs.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    for (const text of ['Add a teammate', 'Your team', 'Add a location', 'Tell me when']) {
      expect(screen.queryByText(text)).toBeNull();
    }
    expect(listLoggers).not.toHaveBeenCalled();
  });

  it('leaves out "Add new equipment" without permission', async () => {
    mockProfile = { ...logger, canAddEquipment: false };
    await show(<Team />);
    expect(screen.queryByText('Add new equipment')).toBeNull();
  });

  it('makes a code for the chosen location, and hides it when the location changes', async () => {
    await show(<Team />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Burbank' })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Create access code' }));
    await waitFor(() => expect(screen.getByText('ABC-234')).toBeTruthy());
    expect(createAccessCode).toHaveBeenCalledWith('org', 'bur', 'u-dana');
    expect(screen.getByText('Logger at Burbank · works for 7 days · used once')).toBeTruthy();
    expect(screen.getByText('1 Olive Ave')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Copy code' }));
    expect(mockCopy).toHaveBeenCalledWith('ABC-234');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Code copied' })).toBeTruthy());

    await fireEvent.press(screen.getByRole('button', { name: 'Glendale' }));
    expect(screen.queryByText('ABC-234')).toBeNull();
  });

  it('asks before removing access, and Undo gives it back', async () => {
    await show(<Team />);
    await waitFor(() => expect(screen.getByText('Maria S.')).toBeTruthy());
    expect(screen.getByText('Can add equipment · On')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Remove access' }));
    expect(
      screen.getByText(
        "Remove Maria's access? They'll be signed out and their sign-up code stops working.",
      ),
    ).toBeTruthy();
    expect(setRemoved).not.toHaveBeenCalled();

    jest.mocked(listLoggers).mockResolvedValue([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.getByText('Maria S. removed')).toBeTruthy());
    expect(setRemoved).toHaveBeenCalledWith('u-maria', true);
    // They leave the list; Undo is only in the pop-up.
    await waitFor(() => expect(screen.queryByText('Maria S.')).toBeNull());

    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(setRemoved).toHaveBeenCalledWith('u-maria', false));
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});

describe('Add a location', () => {
  it('stays dimmed until it has a name and an address', async () => {
    await show(<AddLocation />);
    await fireEvent.changeText(screen.getByLabelText('Short name'), 'Pasadena');
    const button = screen.getByRole('button', { name: 'Enter the address to continue' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(addLocation).not.toHaveBeenCalled();
  });

  it('adds it and goes Home', async () => {
    jest.mocked(addLocation).mockResolvedValue({ id: 'pas', name: 'Pasadena', address: '3 Lake' });
    await show(<AddLocation />);
    await fireEvent.changeText(screen.getByLabelText('Short name'), 'Pasadena');
    await fireEvent.changeText(screen.getByLabelText('Street address'), '3 Lake');
    await fireEvent.press(screen.getByRole('button', { name: 'Add Pasadena' }));
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/'));
    expect(addLocation).toHaveBeenCalledWith('org', 'Pasadena', '3 Lake');
    await waitFor(() => expect(screen.getByText('Pasadena added')).toBeTruthy());
  });

  it('says when the name is taken', async () => {
    jest.mocked(addLocation).mockRejectedValue(new DuplicateLocationError());
    await show(<AddLocation />);
    await fireEvent.changeText(screen.getByLabelText('Short name'), 'burbank');
    await fireEvent.changeText(screen.getByLabelText('Street address'), '3 Lake');
    await fireEvent.press(screen.getByRole('button', { name: 'Add burbank' }));
    await waitFor(() => expect(screen.getByText('burbank already exists')).toBeTruthy());
    expect(screen.getByText('Pick a different name')).toBeTruthy();
  });
});
