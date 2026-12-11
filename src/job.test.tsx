// After sending: the repair's page, comparing prices, the emails, approving and the brief.
// Jest's mock factories have to use require().
/* eslint-disable @typescript-eslint/no-require-imports */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Profile } from '@/data/auth';
import { approveOffer, getJob, getThread, type Job } from '@/data/jobs';
import { listOpenReports } from '@/data/reports';
import { LocationScopeProvider } from '@/state/LocationScope';
import { ToastProvider } from '@/state/ToastProvider';

import Repairs from '../app/(tabs)/repairs';
import Approved from '../app/approved/[id]';
import ServiceBrief from '../app/brief/[id]';
import JobScreen from '../app/job/[id]';
import Offers from '../app/offers/[id]';
import Thread from '../app/thread/[id]';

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
jest.mock('@/logic/pace', () => ({ PACE: { find: 1, draft: 1, send: 1, book: 1 } }));
jest.mock('@/data/locations', () => ({ listLocations: jest.fn(async () => []) }));
jest.mock('@/data/reports', () => ({ listOpenReports: jest.fn() }));
jest.mock('@/data/jobs', () => ({
  getJob: jest.fn(),
  getThread: jest.fn(),
  approveOffer: jest.fn(),
}));
jest.mock('@/data/team', () => ({
  getAssetFlowEmail: jest.fn(async () => 'maplegrill@jobs.assetflow.example'),
}));
jest.mock('@/data/addEquipment', () => ({
  getLocationManager: jest.fn(async () => ({ id: 'u-maria', name: 'Maria S.' })),
}));

const company = (providerId: string, name: string, replied: boolean) => ({
  providerId,
  name,
  email: `${providerId}@example.com`,
  replied,
});

const job: Job = {
  requestId: 'q1',
  reportId: 'r1',
  status: 'replied',
  machine: {
    name: 'Walk-in freezer',
    locationId: 'burbank',
    locationName: 'Burbank',
    history: ['2026-06-12: Evaporator fan motor'],
  },
  companies: [
    company('cool', 'Coolpoint Service', true),
    company('bright', 'Brightline Refrigeration', true),
    company('arctic', 'Arctic Service Co.', false),
  ],
  offers: [
    {
      quoteId: 'o-cool',
      providerId: 'cool',
      company: 'Coolpoint Service',
      priceCents: 23000,
      fee: '$230 flat, parts up to $100 included',
      visit: 'Sat, afternoon',
      terms: 'Parts up to $100 included. 30-day labor guarantee.',
    },
    {
      quoteId: 'o-bright',
      providerId: 'bright',
      company: 'Brightline Refrigeration',
      priceCents: 18000,
      fee: '$30 visit fee + $150 first hour',
      visit: 'Tomorrow, morning',
      terms: 'Parts extra. 90-day labor guarantee.',
    },
  ],
  booking: null,
  chosenQuoteId: null,
};

const booked: Job = {
  ...job,
  status: 'approved',
  chosenQuoteId: 'o-bright',
  booking: {
    providerId: 'bright',
    company: 'Brightline Refrigeration',
    visit: 'Tomorrow, morning',
  },
};

/** What a logger gets: who was asked and who answered, never prices. */
const forLogger: Job = { ...job, offers: [] };

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function show(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <LocationScopeProvider>{ui}</LocationScopeProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

const see = (text: string | RegExp) => waitFor(() => expect(screen.getByText(text)).toBeTruthy());
const press = async (text: string) => fireEvent.press(screen.getByText(text));

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = dana;
  mockParams = { id: 'q1' };
  jest.mocked(getJob).mockResolvedValue(job);
  jest.mocked(approveOffer).mockResolvedValue();
});

describe('Job', () => {
  it('shows who replied, who has not, and opens the prices', async () => {
    await show(<JobScreen />);
    await see('2 of 3 replied. Lowest is $180.');
    expect(screen.getByText('Sat afternoon · $230 flat')).toBeTruthy();
    expect(screen.getByText('Email sent · waiting')).toBeTruthy();
    await press('Compare 2 prices');
    expect(mockRouter.push).toHaveBeenCalledWith('/offers/q1');
    await press('Arctic Service Co.');
    expect(mockRouter.push).toHaveBeenCalledWith('/thread/q1');
  });

  it('shows a logger the waiting copy, with no prices and nothing to approve', async () => {
    mockProfile = maria;
    jest.mocked(getJob).mockResolvedValue(forLogger);
    await show(<JobScreen />);
    await see('Your manager is waiting for prices and will pick a repair person.');
    expect(screen.getByText('2 of 3 replied.')).toBeTruthy();
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(screen.queryByText(/Compare/)).toBeNull();
    await press('Arctic Service Co.');
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe('A finished repair', () => {
  const fixed: Job = { ...booked, status: 'fixed', booking: null };

  it('no longer asks anyone to compare prices', async () => {
    jest.mocked(getJob).mockResolvedValue(fixed);
    await show(<JobScreen />);
    await see('This repair is done.');
    expect(screen.queryByText(/Compare/)).toBeNull();
  });

  it('has nothing to approve', async () => {
    jest.mocked(getJob).mockResolvedValue(fixed);
    await show(<Offers />);
    await see('Coolpoint Service');
    expect(screen.queryByText(/^Approve /)).toBeNull();
    expect(screen.queryByText(/Still waiting/)).toBeNull();
  });
});

describe('Compare prices', () => {
  const buttons = () =>
    screen.getAllByText(/^Approve /).map((node) => node.props.children as string);

  it('puts the cheapest first, with nothing to re-sort', async () => {
    await show(<Offers />);
    await see('2 replies · sorted by lowest price');
    expect(buttons()).toEqual(['Approve Brightline', 'Approve Coolpoint']);
    expect(screen.getByText('Still waiting: Arctic')).toBeTruthy();
    expect(screen.queryByText('Soonest visit')).toBeNull();
  });

  it('approves the tapped company and moves on', async () => {
    await show(<Offers />);
    await see('Approve Coolpoint');
    await press('Approve Coolpoint');
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/approved/q1?fresh=1'));
    expect(jest.mocked(approveOffer).mock.calls[0]![2].quoteId).toBe('o-cool');
  });

  it('says so when approving fails', async () => {
    jest.mocked(approveOffer).mockRejectedValue(new Error('offline'));
    await show(<Offers />);
    await see('Approve Coolpoint');
    await press('Approve Coolpoint');
    await see("Couldn't approve. Try again.");
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('has an empty state', async () => {
    jest.mocked(getJob).mockResolvedValue({
      ...job,
      status: 'sent',
      offers: [],
      companies: [company('arctic', 'Arctic Service Co.', false)],
    });
    await show(<Offers />);
    await see('No replies yet');
    expect(screen.getByText('We will tell you the moment one arrives.')).toBeTruthy();
  });

  it('gives a logger no way to approve', async () => {
    mockProfile = maria;
    jest.mocked(getJob).mockResolvedValue(forLogger);
    await show(<Offers />);
    await see('Your manager will pick a provider and approve the repair.');
    expect(screen.queryByText(/^Approve /)).toBeNull();
  });
});

it('"Read the emails" shows the reply text', async () => {
  jest.mocked(getThread).mockResolvedValue({
    from: 'maplegrill@jobs.assetflow.example',
    messages: [
      {
        id: 'm1',
        providerId: 'cool',
        company: 'Coolpoint Service',
        direction: 'out',
        fromAssistant: false,
        body: 'Please send your price.',
      },
      {
        id: 'm2',
        providerId: 'cool',
        company: 'Coolpoint Service',
        direction: 'in',
        fromAssistant: false,
        body: 'We can be there Saturday afternoon.',
      },
    ],
  });
  await show(<Offers />);
  await see('Read the emails');
  await press('Read the emails');
  expect(mockRouter.push).toHaveBeenCalledWith('/thread/q1');

  await show(<Thread />);
  await see('We can be there Saturday afternoon.');
  expect(screen.getByText('You, from maplegrill@jobs.assetflow.example')).toBeTruthy();
});

it('Approved says who is booked, when, and the estimate', async () => {
  mockParams = { id: 'q1', fresh: '1' };
  jest.mocked(getJob).mockResolvedValue(booked);
  await show(<Approved />);
  await see('Brightline Refrigeration is booked for Tomorrow, morning');
  expect(screen.getByText('$180 · $30 visit fee + $150 first hour')).toBeTruthy();
  expect(screen.getByText('Added for Burbank')).toBeTruthy();
  await press('Read your service brief');
  expect(mockRouter.push).toHaveBeenCalledWith('/brief/q1');
  await press('Back to home');
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
});

it('the brief has questions you can tick', async () => {
  jest.mocked(getJob).mockResolvedValue(booked);
  await show(<ServiceBrief />);
  await see('What specifically caused it to run warm?');
  const question = () =>
    screen.getByRole('checkbox', { name: 'What specifically caused it to run warm?' });
  expect(question().props.accessibilityState.checked).toBe(false);
  await fireEvent.press(question());
  expect(question().props.accessibilityState.checked).toBe(true);
});

describe('The Repairs list', () => {
  const row = (request: NonNullable<Awaited<ReturnType<typeof listOpenReports>>[0]['request']>) =>
    jest.mocked(listOpenReports).mockResolvedValue([
      {
        id: 'r1',
        machineName: 'Walk-in freezer',
        locationName: 'Burbank',
        symptom: 0,
        detail: null,
        reportedBy: maria.id,
        request,
      },
    ]);

  it('counts the prices that are in', async () => {
    row({ id: 'q1', status: 'replied', prices: [23000, 18000], booking: null });
    await show(<Repairs />);
    await see('2 prices in. Lowest is $180.');
  });

  it('names who is booked', async () => {
    row({
      id: 'q1',
      status: 'approved',
      prices: [18000],
      booking: { company: 'Brightline Refrigeration', visit: 'Tomorrow, morning' },
    });
    await show(<Repairs />);
    await see('Brightline · Tomorrow morning');
  });
});
