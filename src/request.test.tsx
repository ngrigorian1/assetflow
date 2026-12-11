// Asking companies for service: the choices, the email, sending it, and the company list.
// Jest's mock factories have to use require().
/* eslint-disable @typescript-eslint/no-require-imports */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Profile } from '@/data/auth';
import { addProvider, listProviders, makeUsual } from '@/data/providers';
import { listOpenReports } from '@/data/reports';
import { getServiceJob, sendRequest, type ServiceJob } from '@/data/requests';
import { integrations } from '@/integrations';
import { NEARBY_COMPANIES } from '@/integrations/fixtures';
import type { Company } from '@/logic/providers';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import Repairs from '../app/(tabs)/repairs';
import Dispatch from '../app/dispatch/[id]';
import Providers from '../app/providers';
import RequestService from '../app/request-service/[id]';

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
jest.mock('@/session/SessionProvider', () => ({
  useSession: () => ({ status: 'signedIn', profile: dana }),
  useProfile: () => dana,
}));
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn(() => true),
};
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/logic/pace', () => ({ PACE: { find: 1, draft: 1, send: 1 } }));
jest.mock('@/data/locations', () => ({ listLocations: jest.fn(async () => []) }));
jest.mock('@/data/reports', () => ({ listOpenReports: jest.fn() }));
jest.mock('@/data/requests', () => ({ getServiceJob: jest.fn(), sendRequest: jest.fn() }));
jest.mock('@/data/providers', () => ({
  listProviders: jest.fn(),
  addProvider: jest.fn(),
  makeUsual: jest.fn(),
}));

const company = (id: string, name: string, change: Partial<Company> = {}): Company => ({
  id,
  name,
  email: `${id}@example.com`,
  source: 'saved',
  isUsual: false,
  rating: null,
  distanceMiles: null,
  jobs: 1,
  review: null,
  ...change,
});
const arctic = company('arctic', 'Arctic Service Co.', {
  isUsual: true,
  jobs: 2,
  review: { face: 3, note: null },
});
const bright = company('bright', 'Brightline Refrigeration', { review: { face: 4, note: null } });
const cool = company('cool', 'Coolpoint Service', { review: { face: 2, note: null } });
const added = company('added', 'Added Repair', { jobs: 0 });

const job: ServiceJob = {
  kind: 'repair',
  sourceId: 'r1',
  machine: {
    id: 'e-freezer',
    name: 'Walk-in freezer',
    kind: 'cold',
    model: 'WF-2200',
    serial: '40918-C',
    locationName: 'Burbank',
    locationAddress: '4120 W Olive Ave',
    repairCount: 3,
    lastRepairOn: '2026-10-03',
  },
  from: 'maplegrill@jobs.assetflow.example',
  symptom: 0,
  detail: null,
  completedSteps: ['Check the door is fully closed', 'Clear anything blocking the vents'],
  stepsBy: 'Maria S.',
};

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

const press = async (text: string) => fireEvent.press(screen.getByText(text));
const see = (text: string | RegExp) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const toggle = async (value: boolean) =>
  fireEvent(screen.getByLabelText('Also look for companies near Burbank'), 'valueChange', value);

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: 'r1' };
  jest.mocked(getServiceJob).mockResolvedValue(job);
  jest.mocked(listProviders).mockResolvedValue([arctic, bright, cool, added]);
  jest.mocked(sendRequest).mockResolvedValue({ requestId: 'q1', failed: [] });
  jest.mocked(addProvider).mockResolvedValue();
  jest.mocked(makeUsual).mockResolvedValue();
  jest.spyOn(integrations, 'findNearbyCompanies').mockResolvedValue(NEARBY_COMPANIES);
});

describe('Request service', () => {
  it('shows the three best companies, ASAP and the nearby search', async () => {
    await show(<RequestService />);
    await see('Brightline Refrigeration');
    expect(screen.getByText('Your usual · 2 past jobs')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ASAP' })).toBeSelected();
    expect(screen.queryByText('Added Repair')).toBeNull();
    expect(screen.queryByText(/priority/i)).toBeNull();
    await press('Show all 4 companies');
    expect(screen.getByText('Added Repair')).toBeTruthy();
    expect(screen.getByText('Added by email')).toBeTruthy();
  });

  it('passes the choices on', async () => {
    await show(<RequestService />);
    await see('Coolpoint Service');
    await press('Coolpoint Service');
    await press('Pick a day');
    expect(screen.getByText('Day')).toBeTruthy();
    await press('Continue');
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/dispatch/[id]',
      params: expect.objectContaining({ picked: 'bright,arctic', nearby: '1' }),
    });
  });

  it('needs a company or the nearby search', async () => {
    await show(<RequestService />);
    await see('Coolpoint Service');
    await press('Brightline Refrigeration');
    await press('Arctic Service Co.');
    await press('Coolpoint Service');
    expect(screen.getByText('Continue')).toBeTruthy();
    await toggle(false);
    expect(screen.getByText('Pick at least one company')).toBeTruthy();
  });

  it('lets a first-time admin continue with the nearby search alone', async () => {
    jest.mocked(listProviders).mockResolvedValue([]);
    await show(<RequestService />);
    await see('Also look for companies near Burbank');
    await press('Continue');
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/dispatch/[id]',
      params: expect.objectContaining({ picked: '', nearby: '1' }),
    });
  });

  it('leaves out the steps for scheduled upkeep', async () => {
    mockParams = { id: 't1', upkeep: '1' };
    jest.mocked(getServiceJob).mockResolvedValue({
      kind: 'upkeep',
      sourceId: 't1',
      machine: { ...job.machine, name: 'Fryer', locationName: 'Glendale' },
      from: job.from,
      title: 'Gas line safety check',
    });
    await show(<RequestService />);
    await see('Fryer · Glendale');
    expect(screen.getByText('Job')).toBeTruthy();
    expect(screen.getByText('Gas line safety check')).toBeTruthy();
    expect(screen.queryByText(/Completed by/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/schedule');
  });
});

describe('Dispatch', () => {
  const twoSaved = { id: 'r1', picked: 'bright,arctic' };

  async function write(button = 'Write the email to 2 companies') {
    await see(button);
    await press(button);
    await see('Edit email');
  }

  it('previews the email with exactly the steps the logger completed', async () => {
    mockParams = twoSaved;
    await show(<Dispatch />);
    await write();
    expect(screen.getByText('2 companies, sent separately')).toBeTruthy();
    expect(screen.getByText('Brightline Refrigeration and Arctic Service Co.')).toBeTruthy();
    expect(screen.getByText('Walk-in freezer repair, Burbank: quote request')).toBeTruthy();
    const body = screen.getByText(/already completed these steps/).props.children as string;
    expect(body.split('\n').filter((line) => line.startsWith('•'))).toEqual([
      '• Check the door is fully closed',
      '• Clear anything blocking the vents',
    ]);
  });

  it('finds companies nearby and ticks them', async () => {
    mockParams = { ...twoSaved, nearby: '1' };
    await show(<Dispatch />);
    await see('Pick who to email');
    expect(screen.getByText('Companies you have used')).toBeTruthy();
    expect(screen.getByText('Near Burbank')).toBeTruthy();
    expect(screen.getByText('4.7 rating · 3 mi away')).toBeTruthy();
    expect(screen.getByText('Write the email to 5 companies')).toBeTruthy();
    // Companies already saved are not searched for again.
    expect(integrations.findNearbyCompanies).toHaveBeenCalledWith(
      '4120 W Olive Ave',
      'cold',
      15,
      expect.arrayContaining(['arctic@example.com', 'added@example.com']),
      'r1',
    );
  });

  it('lets a first-time admin send to companies found nearby', async () => {
    jest.mocked(listProviders).mockResolvedValue([]);
    mockParams = { id: 'r1', picked: '', nearby: '1' };
    await show(<Dispatch />);
    await write('Write the email to 3 companies');
    expect(screen.queryByText('Companies you have used')).toBeNull();
    await press('Send to 3 companies');
    await waitFor(() => expect(sendRequest).toHaveBeenCalled());
    expect(jest.mocked(sendRequest).mock.calls[0]![0].to).toHaveLength(3);
  });

  it('sends the edited text to each company, then goes to Repairs', async () => {
    mockParams = twoSaved;
    await show(<Dispatch />);
    await write();
    await press('Edit email');
    await fireEvent.changeText(screen.getByLabelText('Email message'), 'Please come soon.');
    await press('Save changes');
    await press('Send to 2 companies');
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/repairs'));
    // The repair's own page opens on top of Repairs.
    expect(mockRouter.push).toHaveBeenCalledWith('/job/q1');
    expect(sendRequest).toHaveBeenCalledTimes(1);
    expect(jest.mocked(sendRequest).mock.calls[0]![0]).toMatchObject({
      body: 'Please come soon.',
      subject: 'Walk-in freezer repair, Burbank: quote request',
      neededBy: null,
      to: [{ id: 'bright' }, { id: 'arctic' }],
    });
  });

  it('goes back to the written text with "Start over"', async () => {
    mockParams = twoSaved;
    await show(<Dispatch />);
    await write();
    await press('Edit email');
    await fireEvent.changeText(screen.getByLabelText('Email message'), 'Something else');
    await press('Start over');
    expect(screen.getByText(/already completed these steps/)).toBeTruthy();
  });

  it('says so when nothing could be sent, and offers to try again', async () => {
    mockParams = twoSaved;
    jest.mocked(sendRequest).mockRejectedValue(new Error('offline'));
    await show(<Dispatch />);
    await write();
    await press('Send to 2 companies');
    await see("Couldn't send. Nothing was sent. Try again.");
    expect(screen.getByText('Try again')).toBeTruthy();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
  });

  it('names the companies that did not get it', async () => {
    mockParams = twoSaved;
    jest.mocked(sendRequest).mockResolvedValue({ requestId: 'q1', failed: ['Arctic Service Co.'] });
    await show(<Dispatch />);
    await write();
    await press('Send to 2 companies');
    await see("Couldn't send to Arctic Service Co. Try again.");
  });
});

describe('Repair companies', () => {
  it('marks the usual one and changes it with a tap', async () => {
    await show(<Providers />);
    await see('Usual');
    expect(screen.getByText('added@example.com')).toBeTruthy();
    await press('Coolpoint Service');
    await waitFor(() => expect(jest.mocked(makeUsual).mock.calls[0]![0]).toBe('cool'));
  });

  it('adds a company only when the email looks like one', async () => {
    await show(<Providers />);
    await see('Add a company');
    await fireEvent.changeText(screen.getByLabelText('Their email'), 'nope');
    await press('Add company');
    expect(addProvider).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Their email'), 'service@new.example');
    await press('Add company');
    await waitFor(() => expect(addProvider).toHaveBeenCalledWith('org', 'service@new.example'));
  });
});

it('shows a sent request as waiting for replies', async () => {
  jest.mocked(listOpenReports).mockResolvedValue([
    {
      id: 'r1',
      machineName: 'Walk-in freezer',
      locationName: 'Burbank',
      symptom: 0,
      detail: null,
      reportedBy: 'u-maria',
      request: { id: 'q1', status: 'sent', prices: [], booking: null },
    },
  ]);
  await show(<Repairs />);
  await see('Waiting for replies');
  await press('Waiting for replies');
  expect(mockRouter.push).toHaveBeenCalledWith('/job/q1');
});
