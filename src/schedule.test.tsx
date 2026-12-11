// The Schedule and Upkeep screens (SPEC 7), on the demo day.
// Jest's mock factories have to use require().
/* eslint-disable @typescript-eslint/no-require-imports */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Profile } from '@/data/auth';
import { closeRepeat, getSchedule, removeTask } from '@/data/upkeep';
import type { UpkeepTask } from '@/logic/upkeep';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import Schedule from '../app/(tabs)/schedule';
import Upkeep from '../app/upkeep';

const dana: Profile = {
  id: 'u-dana',
  orgId: 'org',
  role: 'admin',
  name: 'Dana R.',
  username: 'dana',
  locationId: null,
  locationName: null,
  canAddEquipment: true,
};
const maria: Profile = {
  ...dana,
  id: 'u-maria',
  role: 'logger',
  name: 'Maria S.',
  username: 'maria',
  locationId: 'burbank',
  locationName: 'Burbank',
};
let mockProfile = dana;
jest.mock('@/session/SessionProvider', () => ({
  useSession: () => ({ status: 'signedIn', profile: mockProfile }),
  useProfile: () => mockProfile,
}));
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useFocusEffect: () => {},
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/logic/today', () => ({
  ...jest.requireActual('@/logic/today'),
  today: () => new Date('2026-12-10T00:00:00Z'),
}));
jest.mock('@/data/locations', () => ({ listLocations: jest.fn(async () => []) }));
jest.mock('@/data/upkeep', () => ({
  getSchedule: jest.fn(),
  closeRepeat: jest.fn(),
  removeTask: jest.fn(),
}));

const task = (id: string, title: string, change: Partial<UpkeepTask>): UpkeepTask => ({
  id,
  title,
  frequency: 'Yearly',
  needsTechnician: false,
  assigneeId: 'u-maria',
  assigneeName: 'Maria S.',
  firstDue: '2026-12-11',
  agreement: null,
  equipmentName: 'Walk-in freezer',
  locationName: 'Burbank',
  booked: [],
  finding: false,
  ...change,
});
const gasket = task('gasket', 'Check door gasket', { firstDue: '2026-12-08' });
const coils = task('coils', 'Clean condenser coils', {});
const gas = task('gas', 'Gas line safety check', {
  needsTechnician: true,
  assigneeId: null,
  assigneeName: null,
  firstDue: '2026-12-13',
  equipmentName: 'Fryer',
  locationName: 'Glendale',
});
const filter = task('filter', 'Replace ice machine filter', {
  assigneeId: 'u-james',
  assigneeName: 'James T.',
  firstDue: '2026-12-18',
});
const descale = task('descale', 'Dish machine descale', { firstDue: '2027-01-06' });

const seed = (...tasks: UpkeepTask[]) =>
  jest.mocked(getSchedule).mockResolvedValue({ tasks, exceptions: [], visits: [] });

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(page: ReactNode) {
  const client = new QueryClient({
    // Without these, a finished save leaves a five minute timer that keeps Jest open.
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

const see = (text: string | RegExp) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = dana;
  seed(gasket, coils, gas, filter, descale);
  jest.mocked(closeRepeat).mockResolvedValue();
  jest.mocked(removeTask).mockResolvedValue();
});

describe('Schedule', () => {
  it('shows the technician card, three jobs and a "See all" link with no count', async () => {
    await show(<Schedule />);
    await see('Upkeep due in 3 days');
    expect(screen.getByText('Fryer · Glendale. This is a job for a professional.')).toBeTruthy();
    expect(screen.getByText('2 days late')).toBeTruthy();
    expect(screen.getByText('In 3 days')).toBeTruthy();
    expect(screen.queryByText('Replace ice machine filter')).toBeNull();
    expect(screen.getByRole('link', { name: 'See all' })).toBeTruthy();
    expect(screen.queryByText(/See all.*\d/)).toBeNull();
    await fireEvent.press(screen.getByText('See all'));
    expect(mockRouter.push).toHaveBeenCalledWith('/upkeep');
  });

  it('opens Request service for the job from the card', async () => {
    await show(<Schedule />);
    await see('Upkeep due in 3 days');
    await fireEvent.press(screen.getByRole('button', { name: 'Find a technician' }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/request-service/[id]',
      params: { id: 'gas', upkeep: '1' },
    });
  });

  it('skips only that date from the card', async () => {
    await show(<Schedule />);
    await see('Upkeep due in 3 days');
    await fireEvent.press(screen.getByRole('button', { name: 'Skip this time' }));
    await waitFor(() =>
      expect(closeRepeat).toHaveBeenCalledWith('org', 'gas', '2026-12-13', 'skipped'),
    );
  });

  it('has no amber card when no technician job is within 3 days', async () => {
    seed(gasket, coils, { ...gas, firstDue: '2026-12-20' });
    await show(<Schedule />);
    await see('Check door gasket');
    expect(screen.queryByText(/Upkeep due/)).toBeNull();
    expect(screen.queryByText(/job for a professional/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Find a technician' })).toBeNull();
  });

  it('marks a job done and says so', async () => {
    await show(<Schedule />);
    await see('Check door gasket');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Mark done' })[0]!);
    await see('Marked done');
    expect(closeRepeat).toHaveBeenCalledWith('org', 'gasket', '2026-12-08', 'done');
  });

  it('lets the admin remove a job from "More options"', async () => {
    seed(gasket);
    await show(<Schedule />);
    // Yearly from Dec 8, so it also repeats on Dec 8 next year.
    await waitFor(() => expect(screen.getAllByText('Check door gasket')).toHaveLength(2));
    await fireEvent.press(screen.getAllByRole('button', { name: 'More options' })[0]!);
    expect(screen.queryByText('Find a technician')).toBeNull();
    await fireEvent.press(screen.getByText('Remove task'));
    await waitFor(() => expect(removeTask).toHaveBeenCalledWith('gasket'));
  });

  it('shows a logger their own jobs, with no card, "Remove task" or technician choices', async () => {
    mockProfile = maria;
    await show(<Schedule />);
    await see('Check door gasket');
    expect(screen.getByText('Clean condenser coils')).toBeTruthy();
    expect(screen.queryByText('Gas line safety check')).toBeNull();
    expect(screen.queryByText('Replace ice machine filter')).toBeNull();
    expect(screen.queryByRole('button', { name: 'More options' })).toBeNull();
    expect(screen.queryByText('Remove task')).toBeNull();
    expect(screen.queryByText('Find a technician')).toBeNull();
    expect(screen.queryByText('Skip this time')).toBeNull();
  });

  it('opens the request again from a job that is finding a technician', async () => {
    seed({ ...gas, finding: true, requestId: 'req-gas' });
    await show(<Schedule />);
    await see('Fryer · Glendale · Finding a technician');
    await fireEvent.press(screen.getByText('Gas line safety check'));
    expect(mockRouter.push).toHaveBeenCalledWith('/job/req-gas');
  });

  it('does not open anything from other jobs', async () => {
    seed(gasket);
    await show(<Schedule />);
    await waitFor(() => expect(screen.getAllByText('Check door gasket')).toHaveLength(2));
    await fireEvent.press(screen.getAllByText('Check door gasket')[0]!);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('shows a booked repair visit', async () => {
    jest.mocked(getSchedule).mockResolvedValue({
      tasks: [],
      exceptions: [],
      visits: [
        {
          key: 'v1',
          date: '2026-12-12',
          company: 'Brightline Refrigeration',
          equipmentName: 'Walk-in freezer',
          locationName: 'Burbank',
        },
      ],
    });
    await show(<Schedule />);
    await see('Brightline visit');
    expect(screen.getByText('Walk-in freezer · Burbank · Booked')).toBeTruthy();
    expect(screen.getByText('Sat, Dec 12')).toBeTruthy();
  });

  it('says when nothing is scheduled', async () => {
    seed();
    await show(<Schedule />);
    await see('Nothing scheduled. Add equipment and we read its manual for the upkeep schedule.');
  });
});

describe('Upkeep', () => {
  it('groups the next 12 months under month headings and goes back', async () => {
    await show(<Upkeep />);
    await see('December 2026');
    expect(screen.getByText('Next 12 months')).toBeTruthy();
    expect(screen.getByText('January 2027')).toBeTruthy();
    expect(screen.getByText('December 2027')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
