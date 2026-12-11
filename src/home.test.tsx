// Home, the notifications list and the pop-ups, with the server replaced by a fake.
// Jest's mock factories have to use require().
/* eslint-disable @typescript-eslint/no-require-imports */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationWatcher } from '@/components/notifications/NotificationWatcher';
import type { Profile } from '@/data/auth';
import { listOpenInvoices } from '@/data/invoices';
import { listNotifications, markRead } from '@/data/notifications';
import { listFixedReports, listOpenReports } from '@/data/reports';
import { getSchedule } from '@/data/upkeep';
import type { Notification } from '@/logic/notifications';
import type { UpkeepTask } from '@/logic/upkeep';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import Home from '../app/(tabs)/index';
import Notifications from '../app/notifications';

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

let mockProfile = dana;
jest.mock('@/session/SessionProvider', () => ({
  useSession: () => ({ status: 'signedIn', profile: mockProfile }),
  useProfile: () => mockProfile,
}));
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/data/locations', () => ({ listLocations: jest.fn(async () => []) }));
jest.mock('@/data/reports', () => ({ listOpenReports: jest.fn(), listFixedReports: jest.fn() }));
jest.mock('@/data/invoices', () => ({ listOpenInvoices: jest.fn() }));
jest.mock('@/data/repairs', () => ({ listReviewsDue: jest.fn(async () => []) }));
jest.mock('@/data/upkeep', () => ({ getSchedule: jest.fn() }));
jest.mock('@/data/notifications', () => ({
  listNotifications: jest.fn(),
  markRead: jest.fn(async () => {}),
}));

const task = (id: string, title: string, firstDue: string, more: Partial<UpkeepTask> = {}) => ({
  id,
  title,
  frequency: 'Yearly' as const,
  needsTechnician: false,
  assigneeId: 'u-maria',
  assigneeName: 'Maria S.',
  firstDue,
  agreement: null,
  equipmentName: 'Walk-in freezer',
  locationName: 'Burbank',
  booked: [],
  finding: false,
  ...more,
});

const freezerReport = {
  id: 'r1',
  machineName: 'Walk-in freezer',
  locationName: 'Burbank',
  symptom: 0 as const,
  detail: null,
  reportedBy: 'u-maria',
  request: null,
};

const iceInvoice = {
  id: 'i1',
  requestId: null,
  machine: { id: 'e-ice', name: 'Ice machine', serial: null, locationName: 'Glendale' },
  company: { id: 'p1', name: 'Coolpoint Service', email: 'a@coolpoint.example' },
  number: '1187',
  date: '2026-12-08',
  totalCents: 31000,
  estimateCents: 24000,
  overByCents: 7000,
  lines: [],
  quoteLines: [],
  terms: null,
  attached: true,
  accepted: false,
};

const note: Notification = {
  id: 'n1',
  kind: 'problem',
  title: 'Maria S. reported a problem',
  body: 'Walk-in freezer is running warm',
  refType: 'problem_report',
  refId: 'r1',
  locationId: 'bur',
  read: false,
  createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  requestId: null,
};

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function show(page: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <LocationScopeProvider>
          <ToastProvider>{page}</ToastProvider>
        </LocationScopeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  return { client, view };
}

const see = (text: string) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());

beforeAll(() => {
  process.env.EXPO_PUBLIC_DEMO_TODAY = '2026-12-10';
});

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = dana;
  jest.mocked(listOpenReports).mockResolvedValue([freezerReport]);
  jest.mocked(listFixedReports).mockResolvedValue([]);
  jest.mocked(listOpenInvoices).mockResolvedValue([iceInvoice]);
  jest.mocked(listNotifications).mockResolvedValue([note]);
  jest.mocked(getSchedule).mockResolvedValue({
    tasks: [
      task('coils', 'Clean condenser coils', '2026-12-11'),
      task('gasket', 'Check the door gasket', '2026-12-08'),
      task('gas', 'Gas line safety check', '2026-12-13', {
        needsTechnician: true,
        assigneeId: null,
        equipmentName: 'Fryer',
        locationName: 'Glendale',
      }),
      task('filter', 'Replace ice machine filter', '2026-12-18'),
    ],
    exceptions: [],
    visits: [],
  });
});

describe('Home', () => {
  it('counts what needs the admin, and says late in words', async () => {
    await show(<Home />).view;
    await see('4 things to take care of');
    expect(
      screen.getByRole('button', {
        name: 'Check the door gasket, Walk-in freezer · Burbank, 2 days late',
      }),
    ).toBeTruthy();
    expect(screen.getByText('2 days late')).toBeTruthy();
    // Coming up holds the next two that are not already listed.
    expect(screen.getByText('Clean condenser coils')).toBeTruthy();
    expect(screen.getByText('Replace ice machine filter')).toBeTruthy();
    expect(screen.getAllByText('Gas line safety check')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('link', { name: 'See all' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/schedule');
  });

  it('opens the thing that was tapped', async () => {
    await show(<Home />).view;
    await see('4 things to take care of');
    await fireEvent.press(screen.getByText('Ice machine invoice is $70 over the quote'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/price-check/i1');
    await fireEvent.press(screen.getByText('Walk-in freezer is running warm'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/request-service/r1');
  });

  it('drops the invoice once it is accepted', async () => {
    const { client, view } = show(<Home />);
    await view;
    await see('4 things to take care of');
    jest.mocked(listOpenInvoices).mockResolvedValue([]);
    await act(() => client.invalidateQueries());
    await see('3 things to take care of');
    expect(screen.queryByText('Ice machine invoice is $70 over the quote')).toBeNull();
  });

  it('says so when there is nothing to do, and shows a finished repair', async () => {
    jest.mocked(listOpenReports).mockResolvedValue([]);
    jest.mocked(listOpenInvoices).mockResolvedValue([]);
    jest.mocked(getSchedule).mockResolvedValue({ tasks: [], exceptions: [], visits: [] });
    jest
      .mocked(listFixedReports)
      .mockResolvedValue([
        { ...freezerReport, requestId: 'q1', repairedOn: '2026-12-10', costCents: 21500 },
      ]);
    await show(<Home />).view;
    await see('You’re all caught up');
    await fireEvent.press(screen.getByRole('button', { name: 'Walk-in freezer is fixed, Today' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/job/q1');
  });

  it('thanks a logger for a report that was fixed', async () => {
    mockProfile = { ...dana, id: 'u-maria', role: 'logger', locationId: 'bur' };
    jest.mocked(listOpenReports).mockResolvedValue([]);
    jest
      .mocked(listFixedReports)
      .mockResolvedValue([
        { ...freezerReport, requestId: 'q1', repairedOn: '2026-12-10', costCents: 21500 },
      ]);
    await show(<Home />).view;
    await see('Fixed. Thank you for reporting it.');
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(listOpenInvoices).not.toHaveBeenCalled();
  });
});

describe('Notifications', () => {
  it('lists them, and opening one marks it read', async () => {
    await show(<Notifications />).view;
    await see('Maria S. reported a problem');
    expect(screen.getByText('2h ago')).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Unread. Maria S. reported a problem, Walk-in freezer is running warm',
      }),
    );
    expect(markRead).toHaveBeenCalledWith('n1');
    expect(mockRouter.push).toHaveBeenCalledWith('/request-service/r1');
  });

  it('says when there is nothing new', async () => {
    jest.mocked(listNotifications).mockResolvedValue([]);
    await show(<Notifications />).view;
    await see('Nothing new');
  });

  const reply: Notification = {
    ...note,
    id: 'n2',
    kind: 'reply',
    title: 'Coolpoint replied: $230',
    body: 'Sat afternoon · $230 flat',
    refType: 'repair_request',
    refId: 'q1',
  };

  async function arrive() {
    const { client, view } = show(<NotificationWatcher />);
    await view;
    // The first look: what is already there is remembered, not announced.
    await waitFor(() =>
      expect(client.getQueryData(['notifications', mockProfile.id])).toBeTruthy(),
    );
    await act(() => new Promise((done) => setTimeout(done, 20)));
    jest.mocked(listNotifications).mockResolvedValue([reply, note]);
    await act(() => client.invalidateQueries({ queryKey: ['notifications'] }));
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }

  it('pops up a new event for an admin, but not the old ones', async () => {
    await arrive();
    await see('Coolpoint replied: $230');
    expect(screen.queryByText('Maria S. reported a problem')).toBeNull();
    await fireEvent.press(screen.getByText('Coolpoint replied: $230'));
    expect(mockRouter.push).toHaveBeenCalledWith('/offers/q1');
  });

  it('never pops up for a logger', async () => {
    mockProfile = { ...dana, id: 'u-maria', role: 'logger', locationId: 'bur' };
    await arrive();
    expect(screen.queryByText('Coolpoint replied: $230')).toBeNull();
  });
});
